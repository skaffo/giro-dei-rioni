#!/usr/bin/env python3
"""Costruisce una tappa del Giro dei Rioni: da dati veri a data/piste/<rione>.json.

Fonti:
  - strade ed edifici: Overture Maps (che contiene OpenStreetMap, licenza ODbL),
    scaricati una volta sola con --scarica e tenuti in una cartella cache;
  - rilievo: tessere Terrarium (Mapzen / AWS Open Data), pubbliche.

Uso:
  python3 scripts/piste-rioni.py --scarica --cache /percorso/cache       # una volta
  python3 scripts/piste-rioni.py --cache /percorso/cache laorca           # una tappa

Le tappe (punti di passaggio e porte dei luoghi) sono descritte in scripts/tappe.json,
le prove speciali dei rally in scripts/rally.json (non entrano in indice.json): una prova è lunga, quindi
è tagliata in settori che si sovrappongono, uno per file, e il gioco passa dall'uno all'altro in corsa.
Servono: numpy, pillow, shapely, pyarrow.
"""
import argparse, heapq, io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
RILASCIO_OVERTURE = '2026-12-16.0'
# settori dei rally: metri di strada in più prima dell'inizio e dopo la fine (gli stessi di src/pista.ts)
PRIMA_DEL_SETTORE, DOPO_IL_SETTORE = 40, 200
LECCO = (9.295, 45.795, 9.47, 45.935)  # lon min, lat min, lon max, lat max

# ---------------------------------------------------------------- scaricamento

def scarica_overture(tipo, uscita, B=LECCO):
    import pyarrow.fs as pafs, pyarrow.parquet as pq, pyarrow.compute as pc
    from shapely import wkb
    from concurrent.futures import ThreadPoolExecutor
    fs = pafs.S3FileSystem(anonymous=True, region='us-west-2',
                           proxy_options=os.environ.get('HTTPS_PROXY'),
                           tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
    base = f'overturemaps-us-west-2/release/{RILASCIO_OVERTURE}/theme={tipo}'
    files = [f.path for f in fs.get_file_info(pafs.FileSelector(base)) if f.path.endswith('.parquet')]

    def leggi(p):
        pf = pq.ParquetFile(fs.open_input_file(p)); md = pf.metadata
        idx = {md.schema.column(i).path: i for i in range(md.num_columns)}
        righe = []
        for r in range(md.num_row_groups):
            rg = md.row_group(r)
            st = lambda n: rg.column(idx[n]).statistics
            if st('bbox.xmin').min <= B[2] and st('bbox.xmax').max >= B[0] and \
               st('bbox.ymin').min <= B[3] and st('bbox.ymax').max >= B[1]:
                t = pf.read_row_group(r); bb = t.column('bbox')
                f = lambda k: pc.struct_field(bb, k)
                m = pc.and_(pc.and_(pc.less_equal(f('xmin'), B[2]), pc.greater_equal(f('xmax'), B[0])),
                            pc.and_(pc.less_equal(f('ymin'), B[3]), pc.greater_equal(f('ymax'), B[1])))
                for riga in t.filter(m).to_pylist():
                    riga['geometry'] = wkb.loads(riga['geometry']).__geo_interface__
                    righe.append(riga)
        return righe

    tutte = []
    with ThreadPoolExecutor(8) as ex:
        for rs in ex.map(leggi, files):
            tutte += rs
    json.dump(tutte, open(uscita, 'w'), default=str)
    print(f'{tipo}: {len(tutte)} elementi -> {uscita}')


def tessera_terrarium(z, x, y, cache):
    os.makedirs(os.path.join(cache, 'terrarium'), exist_ok=True)
    p = os.path.join(cache, 'terrarium', f'{z}_{x}_{y}.png')
    if not os.path.exists(p):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        with urllib.request.urlopen(url, timeout=60) as r:
            tmp = f'{p}.{os.getpid()}'  # più tappe insieme: mai lasciare a metà il file che un'altra sta leggendo
            open(tmp, 'wb').write(r.read()); os.replace(tmp, p)
    a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


class Rilievo:
    """Quote del terreno da tessere Terrarium, con interpolazione bilineare."""

    def __init__(self, z, cache):
        self.z, self.cache, self.tess = z, cache, {}

    def _px(self, lon, lat):
        n = 2 ** self.z
        x = (lon + 180) / 360 * n
        y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        return x * 256, y * 256

    def _val(self, X, Y):
        tx, ty = X // 256, Y // 256
        k = (tx, ty)
        if k not in self.tess:
            self.tess[k] = tessera_terrarium(self.z, tx, ty, self.cache)
        return self.tess[k][Y % 256, X % 256]

    def quota(self, lon, lat):
        X, Y = self._px(lon, lat)
        X -= 0.5; Y -= 0.5
        x0, y0 = int(math.floor(X)), int(math.floor(Y))
        fx, fy = X - x0, Y - y0
        a = self._val(x0, y0); b = self._val(x0 + 1, y0)
        c = self._val(x0, y0 + 1); d = self._val(x0 + 1, y0 + 1)
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

# ---------------------------------------------------------------- geometria

class Proiezione:
    """Metri locali: x verso est, z verso sud (come three.js guardando a nord)."""

    def __init__(self, lon0, lat0):
        self.lon0, self.lat0 = lon0, lat0
        self.kx = 111320 * math.cos(math.radians(lat0))
        self.ky = 110574

    def xy(self, lon, lat):
        return (lon - self.lon0) * self.kx, -(lat - self.lat0) * self.ky

    def ll(self, x, z):
        return self.lon0 + x / self.kx, self.lat0 - z / self.ky


# larghezze vere della carreggiata per tipo di strada (m), quando OSM non ha il tag width
LARGHEZZE_VERE = {'trunk': 8.0, 'primary': 8.0, 'secondary': 7.0, 'tertiary': 6.5, 'unclassified': 5.5,
                  'residential': 5.5, 'living_street': 4.5, 'service': 3.5, 'pedestrian': 5.0,
                  'footway': 2.0, 'steps': 2.0}
CLASSI_GUIDABILI = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street'}
# classi percorribili in gara solo se la tappa lo chiede (zone pedonali, chiuse al traffico per la gara)
CLASSI_PEDONALI = {'pedestrian'}
# la superstrada (la 36): solo per le prove che la chiedono, chiusa per la gara come le altre
CLASSI_SUPERSTRADA = {'trunk'}
# in galleria: la volta sta tanto sopra la strada; sopra, almeno tanta roccia o terra (le gallerie artificiali)
ALTEZZA_GALLERIA, COPERTURA_GALLERIA = 6.8, 2.5
# per il gioco: carreggiata minima (due auto affiancate nei vicoli) e massima
LARGHEZZA_MIN, LARGHEZZA_MAX = 6.0, 9.0
SCARTO_MAX = 1.5      # di quanto la linea della pista può allontanarsi dall'asse OSM per smussare le curve
SCARTO_LIMITE = 3.0   # solo negli spigoli secchi degli incroci, se serve al raggio minimo


def senso_unico(s):
    """+1 se il segmento si percorre solo nel suo verso, -1 solo al contrario, 0 a doppio senso."""
    for r in s.get('access_restrictions') or []:
        w = r.get('when') or {}
        if r.get('access_type') == 'denied' and w.get('heading') and not w.get('mode') and not w.get('vehicle'):
            return 1 if w['heading'] == 'backward' else -1
    return 0


def larghezza_tag(s):
    """Larghezza dal tag width di OSM (Overture width_rules), se plausibile per una carreggiata."""
    for r in s.get('width_rules') or []:
        v = r.get('value')
        if v and 3.0 <= v <= 25 and not r.get('between'):
            return float(v)
    return None


def grafo_strade(segmenti, classi):
    """Grafo dei nodi OSM. Ogni arco porta: classe, ponte, nome, larghezza vera, contromano sì/no."""
    nodi, archi = {}, {}

    def nodo(c):
        k = (round(c[0], 7), round(c[1], 7))
        if k not in nodi:
            nodi[k] = len(nodi)
            archi[nodi[k]] = []
        return nodi[k]

    for s in segmenti:
        if s['subtype'] != 'road' or s['class'] not in classi:
            continue
        cc = s['geometry']['coordinates']
        ponte = any('is_bridge' in (f.get('values') or []) for f in (s.get('road_flags') or []))
        # i tratti in galleria (anche artificiale), come frazioni della lunghezza del segmento
        buchi = [f.get('between') or [0, 1] for f in (s.get('road_flags') or []) if {'is_tunnel', 'is_covered'} & set(f.get('values') or [])]
        lunghi = np.r_[0, np.cumsum([math.hypot((a[0] - b[0]) * math.cos(math.radians(a[1])), a[1] - b[1]) for a, b in zip(cc, cc[1:])])]
        lunghi = lunghi / lunghi[-1] if lunghi[-1] > 0 else lunghi
        # senza nome di via (le provinciali fuori dai paesi) vale il nome della strada: «Strada provinciale 62 della Valsassina»
        nome = (s.get('names') or {}).get('primary') or next((r['name'] for r in s.get('routes') or [] if r.get('name')), '')
        larg = larghezza_tag(s) or LARGHEZZE_VERE.get(s['class'], 5.5)
        ow = senso_unico(s)
        for k, (a, b) in enumerate(zip(cc, cc[1:])):
            ia, ib = nodo(a), nodo(b)
            if ia == ib:
                continue
            lat = math.radians(a[1])
            d = math.hypot((a[0] - b[0]) * 111320 * math.cos(lat), (a[1] - b[1]) * 110574)
            metà = (lunghi[k] + lunghi[k + 1]) / 2
            info = dict(classe=s['class'], ponte=ponte, nome=nome, larg=larg, id=s['id'], galleria=any(x0 <= metà <= x1 for x0, x1 in buchi))
            archi[ia].append((ib, d, info | {'contro': ow == -1}))
            archi[ib].append((ia, d, info | {'contro': ow == 1}))
    coord = [None] * len(nodi)
    for k, i in nodi.items():
        coord[i] = k
    return coord, archi


def percorso_minimo(coord, archi, da, a, vietati=frozenset()):
    """Dijkstra: il contromano costa quattro volte (si usa solo se non c'è altro), ripassare su un arco già fatto venti."""
    dist, prec = {da: 0}, {}
    q = [(0, da)]
    while q:
        d, u = heapq.heappop(q)
        if u == a:
            break
        if d > dist.get(u, 1e18):
            continue
        for v, w, info in archi[u]:
            nd = d + w * (4 if info['contro'] else 1) * (20 if (min(u, v), max(u, v)) in vietati else 1)
            if nd < dist.get(v, 1e18):
                dist[v], prec[v] = nd, (u, info)
                heapq.heappush(q, (nd, v))
    if a not in prec and a != da:
        raise SystemExit('nessun percorso tra due punti di passaggio')
    strada, infos, u = [a], [], a
    while u != da:
        u, c = prec[u]
        strada.append(u); infos.append(c)
    return strada[::-1], infos[::-1]


def nodo_vicino(coord, lon, lat, archi=None, via=None):
    """Nodo più vicino; con `via` solo fra i nodi di quella strada (utile sulle carreggiate doppie)."""
    c = np.array(coord)
    d = (c[:, 0] - lon) ** 2 * math.cos(math.radians(lat)) ** 2 + (c[:, 1] - lat) ** 2
    if via and archi is not None:
        ok = np.array([any(e[2]['nome'] == via for e in archi[i]) for i in range(len(c))])
        if ok.any():
            d = np.where(ok, d, np.inf)
    return int(np.argmin(d))


def intervalli(flag, m):
    """Da un sì/no per arco (fra il nodo i e l'i+1) agli intervalli [da, a] in metri, uniti se li separano meno di 30 m."""
    out = []
    for i, f in enumerate(flag):
        if not f:
            continue
        if out and m[i] - out[-1][1] < 30:
            out[-1][1] = m[i + 1]
        else:
            out.append([m[i], m[i + 1]])
    return [[float(a), float(b)] for a, b in out if b - a > 15]


def in_intervalli(x, iv):
    x = np.asarray(x, float); r = np.zeros(x.shape, bool)
    for a, b in iv:
        r |= (x >= a) & (x <= b)
    return r


def quota_in_galleria(q, dentro):
    """Dentro la montagna il rilievo dà la cima, non la strada: fra i due imbocchi la quota va in linea retta."""
    q = np.array(q, float); i = 0
    while i < len(q):
        if not dentro[i]:
            i += 1; continue
        j = i
        while j < len(q) and dentro[j]:
            j += 1
        a, b = q[max(i - 1, 0)], q[min(j, len(q) - 1)]
        q[i:j] = np.interp(np.arange(i, j), [i - 1, j], [a, b])
        i = j
    return q


def ricampiona(punti, passo):
    p = np.asarray(punti, dtype=float)
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    nuovi = np.arange(0, s[-1], passo)
    return np.stack([np.interp(nuovi, s, p[:, i]) for i in range(p.shape[1])], axis=1)


def raggi(p):
    """Raggio di curvatura in ogni punto (infinito agli estremi), medio su qualche metro."""
    r = np.full(len(p), np.inf)
    d1, d2 = p[1:-1] - p[:-2], p[2:] - p[1:-1]
    a = np.arctan2(d2[:, 1], d2[:, 0]) - np.arctan2(d1[:, 1], d1[:, 0])
    a = (a + np.pi) % (2 * np.pi) - np.pi
    ds = (np.linalg.norm(d1, axis=1) + np.linalg.norm(d2, axis=1)) / 2
    k = np.zeros(len(p)); k[1:-1] = np.abs(a) / np.maximum(ds, 1e-9)
    k = np.convolve(np.pad(k, 2, mode='edge'), np.ones(5) / 5, 'valid')
    with np.errstate(divide='ignore'):
        r = 1 / k
    r[0] = r[-1] = np.inf
    return r


def smussa_vincolato(asse, larg, margine=1.5, giri=3000):
    """Arrotonda gli spigoli dell'asse OSM (un punto ogni metro) solo dove serve: dove il raggio è minore
    di mezza carreggiata più un margine, si liscia lì intorno, restando a non più di SCARTO_MAX m
    dall'asse vero. Dove anche così non basta (spigoli secchi degli incroci), il limite cresce a passi
    di 0,5 m fino a SCARTO_LIMITE. Restituisce la linea smussata e lo scarto concesso punto per punto."""
    lim = np.full(len(asse), SCARTO_MAX)
    p = asse.copy()
    for _ in range(2):  # via i piccoli spigoli dei nodi OSM
        p[1:-1] = 0.5 * p[1:-1] + 0.25 * (p[:-2] + p[2:])
    for k in range(giri):
        stretto = raggi(p) < larg / 2 + margine
        stretto[:2] = stretto[-2:] = False
        if not stretto.any():
            break
        m = np.convolve(stretto, np.ones(9), 'same') > 0
        m[0] = m[-1] = False
        nuovo = p.copy()
        nuovo[1:-1] = 0.5 * p[1:-1] + 0.25 * (p[:-2] + p[2:])
        p[m] = nuovo[m]
        d = p - asse
        n = np.linalg.norm(d, axis=1)
        al_limite = m & (n >= lim - 1e-6)
        p = asse + d * np.minimum(1, lim / np.maximum(n, 1e-9))[:, None]
        # dove si è al limite e la curva è ancora stretta, si concede un po' di più
        if k % 200 == 199:
            allarga = np.convolve(al_limite & stretto, np.ones(15), 'same') > 0
            lim[allarga] = np.minimum(SCARTO_LIMITE, lim[allarga] + 0.5)
    return p, lim


LARGHEZZA_TORNANTE = 7.0   # nelle curve raccordate la carreggiata è almeno così
MARGINE_CURVA = 3.0        # controllo: raggio dell'asse >= mezza carreggiata + questo
RAGGIO_TORNANTE = 7.6      # asse dei tornanti veri di una salita (tappe con «quote_rilevate»)
RAGGIO_INTERNO = 6.0       # nelle curve raccordate: raggio del bordo interno


def _sinistra(t):
    return np.array([-math.sin(t), math.cos(t)])


def _dubins(p0, t0, p1, t1, R):
    """Le curve di Dubins da (p0, verso t0) a (p1, verso t1) con raggio minimo R: archi e rettilinei, come guida
    un'auto vera. Ognuna è una lista di pezzi (curva +1 sinistra / −1 destra / 0 dritto, lunghezza); si tengono
    solo quelle che, ripercorse, arrivano davvero in p1 col verso giusto."""
    cand = []
    for k0 in (1, -1):
        for k1 in (1, -1):
            c0, c1 = p0 + k0 * R * _sinistra(t0), p1 + k1 * R * _sinistra(t1)
            v = c1 - c0; d = float(np.hypot(*v)); al = math.atan2(v[1], v[0])
            if k0 == k1:
                psi = [al]
            elif d >= 2 * R:
                psi = [al + k0 * math.asin(2 * R / d)]
            else:
                psi = []
            for ps in psi:
                a0 = ((ps - t0) * k0) % (2 * math.pi)
                L = d if k0 == k1 else d * math.cos(ps - al)
                a1 = ((t1 - ps) * k1) % (2 * math.pi)
                cand.append([(k0, a0 * R), (0, L), (k1, a1 * R)])
            if k0 == k1 and d <= 4 * R:  # tre archi: destra-sinistra-destra o il contrario (il «buco della serratura»)
                for seg in (1, -1):
                    b = math.acos(min(1.0, d / (4 * R)))
                    c2 = c0 + 2 * R * np.array([math.cos(al + seg * b), math.sin(al + seg * b)])
                    for m1 in (0, 1):
                        pz, t, ok = [], t0, True
                        q0, q1 = (c0 + c2) / 2, (c2 + c1) / 2
                        # verso nei punti di contatto fra i cerchi
                        u0 = (q0 - c0) / R; tA = math.atan2(u0[1], u0[0]) - k0 * math.pi / 2
                        u1 = (q1 - c1) / R; tB = math.atan2(u1[1], u1[0]) - k1 * math.pi / 2
                        a0 = ((tA - t0) * k0) % (2 * math.pi); am = ((tB - tA) * -k0) % (2 * math.pi); a1 = ((t1 - tB) * k1) % (2 * math.pi)
                        cand.append([(k0, a0 * R), (-k0, am * R), (k1, a1 * R)])
                        break
    buone = []
    for c in cand:
        pts = _percorri(p0, t0, c, R)
        fine = pts[-1]
        tf = math.atan2(*(pts[-1] - pts[-2])[::-1])
        if np.hypot(*(fine - p1)) < 0.5 and abs((tf - t1 + math.pi) % (2 * math.pi) - math.pi) < 0.08:
            buone.append((sum(l for _, l in c), c, pts))
    return buone


def _percorri(p0, t, pezzi, R, passo=0.5):
    out, p = [p0.copy()], p0.copy()
    for k, L in pezzi:
        n = max(1, int(math.ceil(L / passo)))
        for _ in range(n):
            ds = L / n
            if k == 0:
                p = p + ds * np.array([math.cos(t), math.sin(t)])
            else:
                c = p + k * R * _sinistra(t); t2 = t + k * ds / R
                p = c - k * R * _sinistra(t2); t = t2
            out.append(p.copy())
    return np.array(out)


def tornante_dubins(p, a, b, R, max_scarto=30.0):
    """Raccordo di un tornante vero di montagna, quando la lisciatura semplice stringe l'ansa finché si chiude:
    fra un punto prima e uno dopo (sempre più lontani) si mette la curva di Dubins più corta di raggio R che gira
    quanto la strada vera e non se ne allontana più di max_scarto. Restituisce (linea, mezza finestra) o None."""
    n = len(p)
    for w in range(10, 160, 5):
        i0, i1 = a - w, b + w
        if i0 < 3 or i1 > n - 4:
            break
        t0 = math.atan2(*(p[i0 + 2] - p[i0 - 2])[::-1]); t1 = math.atan2(*(p[i1 + 2] - p[i1 - 2])[::-1])
        d = np.diff(p[i0 - 2:i1 + 3], axis=0); h = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        giro = h[-1] - h[0]
        orig = p[i0:i1 + 1]
        scelta = None
        for L, c, pts in sorted(_dubins(p[i0], t0, p[i1], t1, R), key=lambda x: x[0]):
            gc = sum(k * l / R for k, l in c if k)
            if abs(gc - giro) > 0.7:
                continue
            sc, _ = distanza_da_polilinea(pts, orig)
            if sc.max() <= max_scarto:
                scelta = pts; break
        if scelta is not None:
            q = ricampiona(scelta, 1.0)
            # tanti punti quanti erano: gli indici dei tornanti dopo restano buoni (la spaziatura cambia di poco)
            s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
            u = np.linspace(0, s_[-1], i1 - i0 + 1)
            nuovo = np.stack([np.interp(u, s_, q[:, 0]), np.interp(u, s_, q[:, 1])], 1)
            p = p.copy(); p[i0:i1 + 1] = nuovo
            return p, w
    return None


def tornante_vero(p, a, b, R, minimo):
    """Un tornante di una salita vera: fra tutte le curve di Dubins di raggio R, da finestre diverse, anche non simmetriche,
    quella che resta più vicina alla strada (misurata nei due versi: la punta non si taglia), con raggio almeno `minimo`
    anche negli innesti. Restituisce (linea, mezza finestra) o None."""
    n, meglio = len(p), None
    for wa in range(6, 62, 4):
        for wb in range(6, 62, 4):
            i0, i1 = a - wa, b + wb
            if i0 < 8 or i1 > n - 9:
                continue
            v0, v1 = p[i0 + 4] - p[i0 - 4], p[i1 + 4] - p[i1 - 4]
            t0, t1 = math.atan2(v0[1], v0[0]), math.atan2(v1[1], v1[0])
            d = np.diff(p[i0 - 4:i1 + 5], axis=0); h = np.unwrap(np.arctan2(d[:, 1], d[:, 0])); giro = h[-1] - h[0]
            orig = p[i0:i1 + 1]
            for L, c, pts in _dubins(p[i0], t0, p[i1], t1, R):
                if abs(sum(k * l / R for k, l in c if k) - giro) > 0.9 or L > (i1 - i0) + 45:
                    continue
                sc = max(distanza_da_polilinea(pts, orig)[0].max(), distanza_da_polilinea(orig, pts)[0].max())
                if meglio and sc >= meglio[0]:
                    continue
                q = ricampiona(pts, 1.0); s_ = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; u = np.linspace(0, s_[-1], i1 - i0 + 1)
                g = p.copy(); g[i0:i1 + 1] = np.stack([np.interp(u, s_, q[:, 0]), np.interp(u, s_, q[:, 1])], 1)
                for _ in range(6):  # gli innesti, appena ammorbiditi
                    g[i0 - 6:i1 + 7] = 0.5 * g[i0 - 6:i1 + 7] + 0.25 * (g[i0 - 7:i1 + 6] + g[i0 - 5:i1 + 8])
                if raggi(g)[i0 - 6:i1 + 7].min() >= minimo:
                    meglio = (sc, g, max(wa, wb))
    return meglio and meglio[1:]


def raccorda_tornanti(p, larg, giri=4000, veri=False):
    """Controllo dei tornanti impossibili. Dove il raggio dell'asse è minore di mezza carreggiata più
    MARGINE_CURVA (spigoli di 90° negli incroci, tornanti in un solo nodo OSM, inversioni secche) la curva
    si raccorda davvero: si liscia solo lì intorno, allargando la finestra finché il raggio dell'asse non
    arriva a LARGHEZZA_TORNANTE/2 + RAGGIO_INTERNO. Qui si accetta di uscire dall'asse OSM quanto serve
    (le case che restano sotto la carreggiata si tagliano dopo). Restituisce la linea e la maschera dei
    punti raccordati (dove la carreggiata va portata ad almeno LARGHEZZA_TORNANTE).
    `veri`: una salita di tornanti (Piani Resinelli): lisciare ne mangerebbe la punta, anche 50 m l'uno. Si mette subito
    la curva di raggio RAGGIO_TORNANTE più vicina possibile alla punta, e la strada resta lunga quanto è."""
    p = p.copy()
    n = len(p)
    raccordo = np.zeros(n, bool)
    soglia = larg / 2 + MARGINE_CURVA
    obiettivo = LARGHEZZA_TORNANTE / 2 + RAGGIO_INTERNO
    r = raggi(p)
    cattive = np.flatnonzero(r < soglia)
    cattive = cattive[(cattive > 3) & (cattive < n - 4)]
    if not len(cattive):
        return p, raccordo, []
    # gruppi di punti vicini: una curva ciascuno
    if veri:  # le punte possono avere due spigoli vicini: un tornante solo
        vicini = 26
    else:
        vicini = 15
    gruppi, g = [], [cattive[0]]
    for i in cattive[1:]:
        if i - g[-1] <= vicini:
            g.append(i)
        else:
            gruppi.append(g); g = [i]
    gruppi.append(g)
    rapporto = []
    for g in gruppi:
        a, b = g[0], g[-1]
        r0 = r[a:b + 1].min()
        w = 8
        prima = p.copy()
        d = np.diff(p[max(0, a - 14):b + 15], axis=0); h = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
        subito = tornante_vero(p, a, b, RAGGIO_TORNANTE, LARGHEZZA_TORNANTE / 2 + MARGINE_CURVA + 0.05) if veri and abs(h[-1] - h[0]) > 1.9 else None
        if subito:
            p, w = subito
        for k in range(0 if subito else giri):
            i0, i1 = max(1, a - w), min(n - 2, b + w)
            r = raggi(p)
            if r[max(0, a - 5):min(n, b + 6)].min() >= obiettivo:
                break
            q = p.copy()
            q[i0:i1 + 1] = 0.5 * p[i0:i1 + 1] + 0.25 * (p[i0 - 1:i1] + p[i0 + 1:i1 + 2])
            p = q
            if k % 60 == 59:
                w = min(w + 4, 80)
        if not subito and raggi(p)[max(0, a - 5):min(n, b + 6)].min() < obiettivo:
            # tornante vero di montagna (Valsassina): la lisciatura semplice stringe l'ansa finché si chiude.
            # Si riparte dalla linea di prima e si mette una curva di raggio giusto (Dubins) fra i due rami
            fatto = tornante_dubins(prima, a, b, obiettivo + 0.5)
            if fatto:
                p, w = fatto
        i0, i1 = max(1, a - w), min(n - 2, b + w)
        raccordo[i0:i1 + 1] = True
        rapporto.append((a, r0, raggi(p)[max(0, a - 5):min(n, b + 6)].min(), w))
    return p, raccordo, rapporto


def profilo_quote(dem, passo, scala=40.0, serie=(), peso_dem=0.01):
    """Profilo della strada. Il DEM (30 m circa) sulle strade a mezza costa e nei tornanti vede il pendio
    e fa gobbe finte; le quote delle foto Mapillary (computed_altitude, o altitude se manca) seguono invece la strada ma hanno
    un errore costante e una deriva diversi per ogni sequenza. Si risolve tutto insieme ai minimi quadrati:
      dove ci sono foto la forma viene dalle foto (con offset e deriva liberi per sequenza),
      altrove e per il livello assoluto dal DEM; più una penalità sulla derivata seconda (niente scalini).
    `serie` è un elenco di (indici dei punti, quote). Le foto che restano lontane più di 6 m si scartano."""
    n = len(dem)
    lam = (scala / passo) ** 4 / 16
    D = np.zeros((n - 2, n))
    i = np.arange(n - 2)
    D[i, i], D[i, i + 1], D[i, i + 2] = 1, -2, 1
    y0 = np.linalg.solve(np.eye(n) + lam * D.T @ D, dem)
    # le sequenze devono somigliare al DEM (a meno di offset e deriva): via le foto fuori di più di 8 m
    # e le sequenze incoerenti (per esempio a piedi su una scala o un sottopasso vicino)
    buone_serie = []
    for ii, aa in serie:
        ii, aa = np.asarray(ii), np.asarray(aa, float)
        if len(ii) < 6:
            continue
        A = np.stack([np.ones(len(ii)), (ii - ii.mean()) * passo / 1000], 1)
        for _ in range(2):
            c, *_ = np.linalg.lstsq(A, aa - y0[ii], rcond=None)
            r = aa - y0[ii] - A @ c
            ok = np.abs(r) < 8
            if ok.sum() < 6:
                break
            ii, aa, A = ii[ok], aa[ok], A[ok]
        if len(ii) >= 6 and np.sqrt(np.mean(r[np.abs(r) < 8] ** 2)) < 4.5:
            buone_serie.append((ii, aa))
    serie = buone_serie
    if not serie:
        return y0
    buone = [np.ones(len(ii), bool) for ii, _ in serie]
    m = n + 2 * len(serie)
    for _ in range(4):
        A = np.zeros((m, m)); b = np.zeros(m)
        A[:n, :n] += lam * D.T @ D
        A[np.arange(n), np.arange(n)] += peso_dem; b[:n] += peso_dem * dem
        for k, ((ii, aa), ok) in enumerate(zip(serie, buone)):
            ii, aa = ii[ok], aa[ok]
            t = (ii - ii.mean()) * passo / 1000  # deriva per km
            # residuo: y[i] + o + g t - a
            o, g = n + 2 * k, n + 2 * k + 1
            for j, tj, aj in zip(ii, t, aa):
                idx = [j, o, g]; c = np.array([1.0, 1.0, tj])
                A[np.ix_(idx, idx)] += np.outer(c, c); b[idx] += c * aj
            A[g, g] += 1.0  # la deriva resta piccola (pochi metri al km)
        sol = np.linalg.solve(A, b)
        y = sol[:n]
        nuove = []
        for k, (ii, aa) in enumerate(serie):
            t = (ii - ii.mean()) * passo / 1000
            nuove.append(np.abs(y[ii] + sol[n + 2 * k] + sol[n + 2 * k + 1] * t - aa) < 6.0)
        if all((p == q).all() for p, q in zip(nuove, buone)):
            break
        buone = nuove
    return y


def quote_mapillary(pts, pr, cache, nome, token=''):
    """Quote delle foto Mapillary entro 4 m dalla strada, per sequenza: [(indici dei punti, quote)].
    Si scaricano una volta (serve MAPILLARY_TOKEN, oppure un proxy che lo aggiunge) e si tengono in cache."""
    import urllib.parse
    f = os.path.join(cache, f'quote-mapillary-{nome}.json')
    if not os.path.exists(f):
        lon = [pr.ll(x, z)[0] for x, z in pts]; lat = [pr.ll(x, z)[1] for x, z in pts]
        foto, passo = {}, 0.004
        lo = min(lon) - 0.0005
        try:
            while lo < max(lon) + 0.0005:
                la = min(lat) - 0.0005
                while la < max(lat) + 0.0005:
                    q = urllib.parse.urlencode({'bbox': f'{lo:.5f},{la:.5f},{lo + passo:.5f},{la + passo:.5f}',
                                                'fields': 'id,sequence,computed_geometry,computed_altitude,altitude,captured_at',
                                                'limit': 2000})
                    req = urllib.request.Request(f'https://graph.mapillary.com/images?{q}')
                    if token:
                        req.add_header('Authorization', f'OAuth {token}')
                    for im in json.load(urllib.request.urlopen(req, timeout=60)).get('data', []):
                        g = (im.get('computed_geometry') or {}).get('coordinates')
                        alt = im.get('computed_altitude', im.get('altitude'))
                        if g and alt is not None:
                            foto[im['id']] = [im['sequence'], im['captured_at'], g[0], g[1], alt]
                    la += passo
                lo += passo
        except Exception as e:
            print(f'  quote Mapillary non disponibili ({type(e).__name__}): solo DEM')
            return []
        json.dump(list(foto.values()), open(f, 'w'))
    seq = {}
    for sq, t, lo, la, alt in json.load(open(f)):
        x, z = pr.xy(lo, la)
        d = np.hypot(pts[:, 0] - x, pts[:, 1] - z); i = int(d.argmin())
        if d[i] < 4:
            seq.setdefault(sq, []).append((i, alt))
    serie = []
    for v in seq.values():
        v.sort()
        ii = np.array([p[0] for p in v]); aa = np.array([p[1] for p in v])
        if len(ii) >= 6 and ii[-1] - ii[0] > 30:
            serie.append((ii, aa))
    return serie


PASSO_PROFILO = 6.0  # metri fra i punti del profilo unico di un percorso del rally


def profilo_percorso(ll, m, tappa, cache, rilevate=None):
    """Quote di tutto un percorso del rally, calcolate una volta sola e uguali per tutti i suoi settori: se ogni settore
    facesse le sue, nel cambio di settore (dove i file si sovrappongono) l'auto troverebbe la strada più alta o più bassa
    anche di 20 m. Stesso metodo di un settore (DEM e foto Mapillary ai minimi quadrati, poi il limite di pendenza di
    ogni settore), con un punto ogni PASSO_PROFILO m. Restituisce (lon, lat, quote) e lo tiene nella cache."""
    # nel nome anche la lunghezza: se cambiano i punti di passaggio il profilo si rifà
    f = os.path.join(cache, f"profilo-{tappa['profilo']}-{m[-1]:.0f}.json")
    if os.path.exists(f):
        lon, lat, q = (np.array(v) for v in json.load(open(f)))
        return lon, lat, q
    sm = np.arange(0, m[-1], PASSO_PROFILO)
    lon, lat = np.interp(sm, m, ll[:, 0]), np.interp(sm, m, ll[:, 1])
    pr = Proiezione(lon[0], lat[0])
    pts = np.array([pr.xy(a, b) for a, b in zip(lon, lat)])
    vicino = Rilievo(15, cache)
    dem = np.array([vicino.quota(a, b) for a, b in zip(lon, lat)])
    serie = quote_mapillary(pts, pr, cache, f"percorso-{tappa['profilo']}", os.environ.get('MAPILLARY_TOKEN', '')) if rilevate is None else []
    if tappa.get('gallerie_m'):
        # in galleria il GPS delle foto non vale, e il rilievo è la montagna sopra
        dentro = in_intervalli(sm, tappa['gallerie_m'])
        dem = quota_in_galleria(dem, dentro)
        serie = [(ii[~dentro[ii]], aa[~dentro[ii]]) for ii, aa in serie]
        print(f"  gallerie: {', '.join(f'{a:.0f}–{b:.0f} m' for a, b in tappa['gallerie_m'])}")
    if rilevate is None:
        q = profilo_quote(np.maximum(dem, QUOTA_LAGO + 1.2), PASSO_PROFILO, serie=serie)
    else:
        z = rilevate.strada(lon, lat); c = np.isfinite(z)
        print(f'  quote rilevate sul {100 * c.mean():.0f} % della strada, scarto dal modello fino a {np.nanmax(np.abs(z - dem)):.0f} m')
        q = liscia(np.interp(sm, sm[c], z[c]), 5)
    # pendenza massima di ogni tratto (quella del suo settore): stessi profili più alto e più basso del settore,
    # in due passate (avanti e indietro) invece della matrice di tutte le distanze
    g = np.full(len(sm), max(t[2] for t in tappa['pendenze'])) * 0.9
    for da, a, pend in tappa['pendenze']:
        g[(sm >= da) & (sm < (m[-1] + 1 if a is None else a))] = pend * 0.9
    alto, basso = q.copy(), q.copy()
    for i in range(1, len(q)):
        alto[i] = min(alto[i], alto[i - 1] + g[i] * PASSO_PROFILO); basso[i] = max(basso[i], basso[i - 1] - g[i] * PASSO_PROFILO)
    for i in range(len(q) - 2, -1, -1):
        alto[i] = min(alto[i], alto[i + 1] + g[i] * PASSO_PROFILO); basso[i] = max(basso[i], basso[i + 1] - g[i] * PASSO_PROFILO)
    q = liscia((alto + basso) / 2, 4)
    print(f"  profilo unico del percorso {tappa['profilo']}: {m[-1]:.0f} m, {len(serie)} sequenze Mapillary, "
          f"quote {q.min():.0f}–{q.max():.0f} m")
    json.dump([np.round(lon, 7).tolist(), np.round(lat, 7).tolist(), np.round(q, 2).tolist()], open(f, 'w'))
    return lon, lat, q


def quote_dal_profilo(pts, pr, profilo, m0, m1):
    """Quota di ogni punto del settore dal profilo unico. Il settore va da m0 a m1 metri del percorso: ogni punto si
    cerca sul profilo solo a ±18 m da dove lo mette la sua distanza dall'inizio (nei tornanti i due rami sono vicini e
    la ricerca libera salterebbe sull'altro), e lì si prende il punto più vicino. Nei tornanti raccordati la strada
    taglia l'ansa dell'asse OSM: lo scarto fra i metri del settore e quelli del percorso si sfuma su 60 m, così la
    salita che manca si spalma sulla curva invece di diventare un gradino."""
    lon, lat, q = profilo
    pf = Proiezione(lon[0], lat[0])
    P = np.array([pf.xy(*pr.ll(x, z)) for x, z in pts])
    A = np.array([pf.xy(a, b) for a, b in zip(lon, lat)])
    sp = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    atteso = (m0 + sp * (m1 - m0) / sp[-1]) / PASSO_PROFILO
    mv = np.zeros(len(P))
    for i, p in enumerate(P):
        lo, hi = max(0, int(atteso[i]) - 3), min(len(A) - 1, int(atteso[i]) + 4)
        best, bm = 1e18, 0.0
        for k in range(lo, hi):
            ab = A[k + 1] - A[k]; t = float(np.clip((p - A[k]) @ ab / max(ab @ ab, 1e-9), 0, 1))
            d = float(np.hypot(*(A[k] + t * ab - p)))
            if d < best:
                best, bm = d, (k + t) * PASSO_PROFILO
        mv[i] = bm
    mv = np.maximum.accumulate(mv)
    passo = sp[-1] / max(1, len(sp) - 1)
    mv = sp + liscia(mv - sp, int(60 / passo) | 1)
    return np.interp(mv, np.arange(len(q)) * PASSO_PROFILO, q)


def distanze_laterali(pts, tang, case, portata=14.0):
    """Distanza dal centro della strada al primo muro, a sinistra e a destra (raggi perpendicolari)."""
    from shapely.geometry import LineString, Point
    sx, dx = np.full(len(pts), portata), np.full(len(pts), portata)
    if case is None:
        return sx, dx
    for i, ((x, z), (tx, tz)) in enumerate(zip(pts, tang)):
        nx, nz = -tz, tx
        for lato, arr in ((1, dx), (-1, sx)):
            g = LineString([(x, z), (x + nx * portata * lato, z + nz * portata * lato)]).intersection(case)
            if not g.is_empty:
                arr[i] = g.distance(Point(x, z))
    return sx, dx


def minimo_mobile(v, r):
    out = v.copy()
    for k in range(1, r + 1):
        out[k:] = np.minimum(out[k:], v[:-k]); out[:-k] = np.minimum(out[:-k], v[k:])
    return out


def liscia(v, finestra):
    if finestra < 2:
        return v
    k = np.ones(finestra) / finestra
    pad = finestra // 2
    vp = np.pad(v, ((pad, pad),) + ((0, 0),) * (v.ndim - 1), mode='edge')
    if v.ndim == 1:
        return np.convolve(vp, k, mode='valid')[:len(v)]
    return np.stack([np.convolve(vp[:, i], k, mode='valid')[:len(v)] for i in range(v.shape[1])], axis=1)


def distanza_da_polilinea(P, Q):
    """Distanza (e indice del punto più vicino) di ogni punto P da una polilinea densa Q."""
    best = np.full(len(P), np.inf); idx = np.zeros(len(P), dtype=int)
    for i in range(0, len(Q), 256):
        q = Q[i:i + 256]
        d = np.sqrt(((P[:, None, :] - q[None, :, :]) ** 2).sum(-1))
        j = d.argmin(1); m = d[np.arange(len(P)), j]
        mig = m < best
        best[mig] = m[mig]; idx[mig] = j[mig] + i
    return best, idx

QUOTA_LAGO = 198.0  # lago di Como, lago di Garlate e Adda a Lecco


def acque(cache, pr, riquadro, rilievo=None):
    """Lago e fiume (poligoni Overture) in metri locali, ritagliati sul riquadro dato.
    Con `rilievo` si tengono solo le acque alla quota del lago: in montagna (Valsassina) torrenti e pozze
    starebbero centinaia di metri sopra il pelo del Lario e scaverebbero buche fino a lì."""
    import shapely
    from shapely.geometry import shape, box
    from shapely.ops import transform, unary_union
    p = os.path.join(cache, 'acqua.json')
    if not os.path.exists(p):
        return None
    pezzi = []
    for a in json.load(open(p)):
        if a['geometry']['type'] not in ('Polygon', 'MultiPolygon') or a['subtype'] not in ('lake', 'river', 'water'):
            continue
        if rilievo is not None:
            c = shape(a['geometry']).representative_point()
            if rilievo.quota(c.x, c.y) > QUOTA_LAGO + 25:
                continue
        g = transform(lambda x, y, z=None: pr.xy(x, y), shape(a['geometry']))
        pezzi.append(g.intersection(box(*riquadro)))
    g = unary_union([q for q in pezzi if not q.is_empty])
    if g.is_empty:
        return None
    shapely.prepare(g)
    return g


def in_acqua(g, X, Z):
    import shapely
    if g is None:
        return np.zeros(len(X), dtype=bool)
    return shapely.contains_xy(g, X, Z)


# ---------------------------------------------------------------- tappa

def carica_edifici(cache, pr, riquadro):
    """Edifici (Overture: OSM e, dove OSM manca, Microsoft ML) in metri locali dentro il riquadro."""
    x0, z0, x1, z1 = riquadro
    out = []
    for e in json.load(open(os.path.join(cache, 'edifici.json'))):
        g = e['geometry']
        if g['type'] != 'Polygon' or e.get('is_underground'):
            continue
        anello = np.array([pr.xy(*c) for c in g['coordinates'][0][:-1]])
        if len(anello) < 3:
            continue
        c = anello.mean(0)
        if x0 < c[0] < x1 and z0 < c[1] < z1:
            out.append((anello, e))
    return out


def corridoio(pts, larg, margine, salta=None):
    """Poligono della carreggiata (più un margine per lato), unione di quadrilateri tra punti successivi."""
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    t = np.gradient(pts, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    n = np.stack([-t[:, 1], t[:, 0]], 1)
    h = (larg / 2 + margine)[:, None]
    L, R = pts - n * h, pts + n * h
    quad = [Polygon([L[i], R[i], R[i + 1], L[i + 1]]).buffer(0.05) for i in range(len(pts) - 1) if salta is None or not salta[i]]
    return unary_union(quad)


def costruisci(tappa, cache, dbgt=None):
    import shapely
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    segmenti = json.load(open(os.path.join(cache, 'segmenti.json')))
    classi_gara = CLASSI_GUIDABILI | (CLASSI_PEDONALI if tappa.get('pedonali') else set()) | (CLASSI_SUPERSTRADA if tappa.get('superstrada') else set())
    coord, archi = grafo_strade(segmenti, classi_gara)

    # percorso: il più breve tra un passaggio e l'altro, senza ripassare sugli archi già fatti
    nodi, infos, usati = [], [], set()
    wp = tappa['passaggi']
    # un passaggio è [lat, lon] oppure [lat, lon, "nome della via"]
    for p1, p2 in zip(wp, wp[1:]):
        (lat1, lon1), (lat2, lon2) = p1[:2], p2[:2]
        a = nodo_vicino(coord, lon1, lat1, archi, p1[2] if len(p1) > 2 else None)
        b = nodo_vicino(coord, lon2, lat2, archi, p2[2] if len(p2) > 2 else None)
        n, c = percorso_minimo(coord, archi, a, b, frozenset(usati))
        doppi = sum(1 for u, v in zip(n, n[1:]) if (min(u, v), max(u, v)) in usati)
        if doppi:
            print(f'  attenzione: {doppi} archi ripassati tra {lat1},{lon1} e {lat2},{lon2}')
        usati |= {(min(u, v), max(u, v)) for u, v in zip(n, n[1:])}
        if nodi:
            n = n[1:]
        nodi += n; infos += c
    ll = np.array([coord[i] for i in nodi])
    profilo = rilevate = None
    if tappa.get('quote_rilevate'):
        # strade di montagna: quote della strada e del versante dal rilievo della Regione, non dal modello
        if not dbgt:
            raise SystemExit(f"{tappa['id']}: servono le quote della Regione, con --dbgt CARTELLA")
        from rilievo_dbgt import Quote
        rilevate = Quote(dbgt, (*(ll.min(0) - 0.004), *(ll.max(0) + 0.004)))
    if tappa.get('tratto'):
        # un settore: solo da un metro all'altro del percorso, con un po' di strada in più prima e dopo
        m = np.r_[0, np.cumsum(np.hypot(np.diff(ll[:, 0]) * 111320 * math.cos(math.radians(ll[0][1])), np.diff(ll[:, 1]) * 110574))]
        tappa['gallerie_m'] = intervalli([c.get('galleria') for c in infos], m)
        if tappa.get('profilo'):
            profilo = profilo_percorso(ll, m, tappa, cache, rilevate)
        da, a = tappa['tratto']
        da, a = max(0, da - PRIMA_DEL_SETTORE), m[-1] if a is None else min(m[-1], a + DOPO_IL_SETTORE)
        dentro = np.nonzero((m > da + 0.5) & (m < a - 0.5))[0]
        capo = lambda x: [np.interp(x, m, ll[:, 0]), np.interp(x, m, ll[:, 1])]
        infos = infos[dentro[0] - 1:dentro[-1] + 1]
        ll = np.array([capo(da), *ll[dentro], capo(a)])
        tratto_m = (da, a)
    lon0, lat0 = ll[0]
    pr = Proiezione(lon0, lat0)
    xy = np.array([pr.xy(*p) for p in ll])
    s_nodo = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))])
    # le vie, nell'ordine
    vie = []
    for (u, v), c, d in zip(zip(s_nodo, s_nodo[1:]), infos, np.diff(s_nodo)):
        nome = c['nome'] or (vie[-1][0] if vie else '(senza nome)')  # rotonde e raccordi senza nome
        if not vie or vie[-1][0] != nome:
            vie.append([nome, 0.0, c['classe']])
        vie[-1][1] += d
    print('  vie: ' + ' → '.join(f'{n} ({l:.0f} m)' for n, l, _ in vie))
    contro = sum(d for c, d in zip(infos, np.diff(s_nodo)) if c['contro'])
    pedonali = sum(d for c, d in zip(infos, np.diff(s_nodo)) if c['classe'] in CLASSI_PEDONALI)
    if contro:
        print(f'  attenzione: {contro:.0f} m in contromano (in gara le strade sono chiuse)')
    if pedonali:
        print(f'  zone pedonali percorse (chiuse per la gara): {pedonali:.0f} m')

    # proprietà per nodo (l'ultimo nodo prende quelle dell'ultimo arco)
    ponte_nodo = np.array([float(c['ponte']) for c in infos] + [float(infos[-1]['ponte'])])
    larg_nodo = np.array([c['larg'] for c in infos] + [infos[-1]['larg']])
    gall_nodo = np.array([float(c.get('galleria', False)) for c in infos] + [float(infos[-1].get('galleria', False))])

    # asse OSM vero, un punto ogni metro; larghezza da gioco: quella vera, ma almeno LARGHEZZA_MIN
    asse = ricampiona(xy, 1.0)
    sa = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(asse, axis=0), axis=1))])
    vera_a = np.interp(sa, s_nodo, larg_nodo, right=larg_nodo[-1])
    # a gradini, con gli incroci: si prende la minore delle due nei 6 m intorno e si sfuma
    gioco_a = np.clip(vera_a, LARGHEZZA_MIN, LARGHEZZA_MAX)
    gioco_a = liscia(minimo_mobile(gioco_a, 6), 13)
    smussata, lim = smussa_vincolato(asse, gioco_a)
    smussata, raccordo_a, tornanti = raccorda_tornanti(smussata, gioco_a, veri=bool(tappa.get('quote_rilevate') or tappa.get('tornanti_veri')))
    for i, r0, r1, w in tornanti:
        if r1 >= LARGHEZZA_TORNANTE / 2 + MARGINE_CURVA:
            print(f'  curva impossibile a {i:.0f} m (raggio {r0:.1f} m): raccordata, ora raggio {r1:.1f} m, '
                  f'su ±{w} m, carreggiata almeno {LARGHEZZA_TORNANTE:.0f} m')
        else:
            print(f'  ERRORE: inversione secca a {i:.0f} m (raggio {r0:.1f} m) che non si può raccordare: '
                  f'cambiare i punti di passaggio')
    if any(r1 < LARGHEZZA_TORNANTE / 2 + MARGINE_CURVA for _, _, r1, _ in tornanti) and not os.environ.get('PROVA'):
        raise SystemExit('percorso con inversioni secche')
    passo = 2.0
    pts = ricampiona(smussata, passo)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    f = s_nodo[-1] / s[-1]
    vera = np.interp(s * f, s_nodo, larg_nodo)
    larg = np.interp(s * f, sa, gioco_a)
    ponte = np.interp(s * f, s_nodo, ponte_nodo) > 0.5
    galleria = np.interp(s * f, s_nodo, gall_nodo) > 0.5
    gallerie = intervalli(galleria[:-1], s)
    sm = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(smussata, axis=0), axis=1))])
    raccordo = np.interp(s * sm[-1] / s[-1], sm, raccordo_a.astype(float)) > 0.5
    # scarto dall'asse vero
    scarto, _ = distanza_da_polilinea(pts, asse)
    print(f'  lunga {len(smussata) and np.hypot(*np.diff(smussata, axis=0).T).sum():.0f} m, sull\'asse OSM {sa[-1]:.0f} m')
    if tappa.get('quote_rilevate') or tappa.get('tornanti_veri'):
        fuori, _ = distanza_da_polilinea(asse, smussata)
        g = pts[::2]; lontani = np.abs(np.subtract.outer(np.arange(len(g)), np.arange(len(g)))) * 4 > 45
        rami = np.where(lontani, np.hypot(*(g[:, None] - g[None]).transpose(2, 0, 1)), 999).min(1)
        print(f'  punte dei tornanti: la strada vera dista al massimo {fuori.max():.1f} m; rami vicini: minimo {rami.min():.1f} m a {s[::2][rami.argmin()]:.0f} m, sotto 9 m su {(rami < 9).sum() * 4} m')
    print(f'  scarto dall\'asse OSM: medio {scarto.mean():.2f} m, massimo {scarto.max():.2f} m'
          f' (oltre {SCARTO_MAX} m su {(scarto > SCARTO_MAX + 0.05).sum() * passo:.0f} m)')

    # case: la carreggiata non entra nei muri. Prima si restringe la strada (mai sotto LARGHEZZA_MIN),
    # poi si taglia dalle case solo la parte che resta sovrapposta (errori dei dati)
    marg = 260
    x0, x1 = pts[:, 0].min() - marg, pts[:, 0].max() + marg
    z0, z1 = pts[:, 1].min() - marg, pts[:, 1].max() + marg
    tutte = carica_edifici(cache, pr, (x0, z0, x1, z1))
    vicine = [i for i, (an, _) in enumerate(tutte) if distanza_da_polilinea(an, pts)[0].min() < 30]
    case = unary_union([Polygon(tutte[i][0]).buffer(0) for i in vicine]) if vicine else None
    tang = np.gradient(pts, axis=0); tang /= np.linalg.norm(tang, axis=1)[:, None]
    sx, dx = distanze_laterali(pts, tang, case)
    sx[galleria] = dx[galleria] = 14.0  # le case sopra la galleria non stringono la strada
    LIBERO = 0.35  # dal bordo della carreggiata al muro: la transenna sta a 25 cm
    spazio = 2 * (np.minimum(sx, dx) - LIBERO)
    larg = np.maximum(LARGHEZZA_MIN, np.minimum(larg, spazio))
    # il raggio delle curve deve bastare alla mezza carreggiata
    r = raggi(pts)
    larg = np.maximum(4.8, np.minimum(larg, 2 * (r - 0.8)))
    # nelle curve raccordate la carreggiata resta larga: sono le case a essere tagliate
    larg[raccordo] = np.maximum(larg[raccordo], LARGHEZZA_TORNANTE)
    larg = liscia(minimo_mobile(larg, 4), 7)
    larg[raccordo] = np.maximum(larg[raccordo], LARGHEZZA_TORNANTE)
    # controllo finale: nessuna curva più stretta di mezza carreggiata + MARGINE_CURVA
    r = raggi(pts)
    strette = (r < larg / 2 + MARGINE_CURVA)
    strette[:3] = strette[-3:] = False
    if strette.any():
        print(f'  ATTENZIONE: restano {strette.sum()} punti con raggio < metà carreggiata + {MARGINE_CURVA:.0f} m, '
              f'minimo {r[strette].min():.1f} m a {s[strette][np.argmin(r[strette])]:.0f} m')
    print(f'  larghezza: vera {vera.min():.1f}–{vera.max():.1f} m, in gioco {larg.min():.1f}–{larg.max():.1f} m, '
          f'ristretta per le case su {(larg < np.clip(vera, LARGHEZZA_MIN, LARGHEZZA_MAX) - 0.2).sum() * passo:.0f} m')

    vicino = rilevate.terreno(Rilievo(15, cache)) if rilevate else Rilievo(15, cache)
    dem_strada = quota_in_galleria(np.array([vicino.quota(*pr.ll(x, z)) for x, z in pts]), galleria)
    serie = quote_mapillary(pts, pr, cache, tappa['id'], os.environ.get('MAPILLARY_TOKEN', '')) if profilo is None else []
    # vicino al lago il rilievo «vede» il fondo: nessuna strada di Lecco sta sotto il pelo dell'acqua
    if profilo is not None:
        # le stesse quote del percorso intero: nel cambio di settore la strada non fa scalini
        quote = liscia(quote_dal_profilo(pts, pr, profilo, *tratto_m), 3)
    else:
        quote = profilo_quote(np.maximum(dem_strada, QUOTA_LAGO + 1.2), passo, serie=serie)
    if tappa.get('pendenza') and profilo is None:
        # senza foto resta solo il rilievo, che sulle scarpate sbaglia: si dice quanto può salire al massimo la strada vera
        # (media fra il profilo più alto e il più basso che rispettano quella pendenza)
        lim = tappa['pendenza'] * 0.9 * np.abs(np.subtract.outer(s, s))
        quote = liscia(((quote[None] + lim).min(1) + (quote[None] - lim).max(1)) / 2, 11)
    print(f'  quote: DEM e {len(serie)} sequenze Mapillary vicine ({sum(len(i) for i, _ in serie)} foto)')
    pend = np.abs(np.gradient(quote, passo))
    print(f'  pendenza: media {np.abs(quote[-1] - quote[0]) / s[-1] * 100:.1f} %, massima {pend.max() * 100:.1f} % '
          f'a {s[pend.argmax()]:.0f} m; scarto dal DEM medio {np.abs(quote - dem_strada).mean():.1f} m')
    # sui ponti la strada resta sopra l'acqua
    mx = 2500
    acqua_g = acque(cache, pr, (pts[:, 0].min() - mx, pts[:, 1].min() - mx, pts[:, 0].max() + mx, pts[:, 1].max() + mx),
                    Rilievo(12, cache) if tappa.get('solo_lago') else None)
    sul_ponte = in_acqua(acqua_g, pts[:, 0], pts[:, 1]) & ponte
    quote = np.maximum(quote, QUOTA_LAGO + 1.2)
    if sul_ponte.any():
        quote = np.where(liscia(sul_ponte.astype(float), 15) > 0, np.maximum(quote, QUOTA_LAGO + 2.0), quote)
        quote = liscia(quote, 9)

    # porte dei luoghi: punto della strada più vicino al luogo
    porte = []
    for p in tappa['porte']:
        lx, lz = pr.xy(p['lon'], p['lat'])
        d = np.hypot(pts[:, 0] - lx, pts[:, 1] - lz)
        i = int(np.argmin(d))
        porte.append({k: p[k] for k in p if k not in ('lat', 'lon')} |
                     {'s': round(float(s[i]), 1), 'luogo': [round(lx, 1), round(lz, 1)],
                      'distanza': round(float(d[i]), 1)})
        print(f"  porta «{p['nome']}» a {s[i]:.0f} m, luogo a {d[i]:.0f} m dalla strada")

    # terreno vicino: griglia da 6 m, appiattita sotto la strada
    marg = 260
    x0, x1 = pts[:, 0].min() - marg, pts[:, 0].max() + marg
    z0, z1 = pts[:, 1].min() - marg, pts[:, 1].max() + marg
    cella = 6.0
    nx, nz = int((x1 - x0) / cella) + 1, int((z1 - z0) / cella) + 1
    gx, gz = np.meshgrid(x0 + np.arange(nx) * cella, z0 + np.arange(nz) * cella)
    G = np.stack([gx.ravel(), gz.ravel()], 1)
    dem = np.array([vicino.quota(*pr.ll(x, z)) for x, z in G])
    d, j = distanza_da_polilinea(G, pts)
    mezza = larg[j] / 2
    t = np.clip((d - mezza - 3) / 30, 0, 1)
    t = t * t * (3 - 2 * t)
    h = (quote[j] - 0.25) * (1 - t) + dem * t
    # niente terreno che sporge sopra la strada vicino ai bordi
    h = np.where(d < mezza + 3, np.minimum(h, quote[j] - 0.25), h)
    # in galleria invece la montagna resta, e sopra la volta c'è sempre un po' di copertura
    sopra = galleria[j] & (d < mezza + 40)
    copre = quote[j] + ALTEZZA_GALLERIA + COPERTURA_GALLERIA
    h = np.where(sopra, np.maximum(dem, np.where(d < mezza + 6, copre, copre - (d - mezza - 6) * 0.6)), h)
    # sotto il pelo dell'acqua il fondo scende, così il lago si vede pulito (anche sotto i ponti)
    # (ma lungo la strada, se non è un ponte, la riva resta asciutta: i poligoni dell'acqua sono approssimati)
    bagnato = in_acqua(acqua_g, G[:, 0], G[:, 1]) & ~((d < mezza + 10) & ~ponte[j])
    h = np.where(bagnato, np.minimum(h, QUOTA_LAGO - 2.5), h)
    # riva: il terreno asciutto non scende sotto il livello del lago
    h = np.where(~bagnato, np.maximum(h, QUOTA_LAGO + 0.4), h)

    # terreno lontano: montagne vere fino a 14 km (Resegone, Grigne, San Martino, lago)
    lontano = Rilievo(12, cache)
    R, cl = 14000, 140
    nl = int(2 * R / cl) + 1
    cx, cz = (x0 + x1) / 2, (z0 + z1) / 2
    lx, lz = np.meshgrid(cx - R + np.arange(nl) * cl, cz - R + np.arange(nl) * cl)
    hl = np.array([lontano.quota(*pr.ll(x, z)) for x, z in zip(lx.ravel(), lz.ravel())])
    dentro = (lx.ravel() > x0 + 40) & (lx.ravel() < x1 - 40) & (lz.ravel() > z0 + 40) & (lz.ravel() < z1 - 40)
    hl = np.where(dentro, hl - 30, hl)  # sotto il terreno vicino, per non vederlo spuntare
    hl = np.where(in_acqua(acqua_g, lx.ravel(), lz.ravel()), np.minimum(hl, QUOTA_LAGO - 6), hl)

    # quota del lago (per l'acqua): la più bassa del terreno lontano, se c'è un lago
    acqua = QUOTA_LAGO

    # edifici entro 160 m dalla strada; quelli che la carreggiata (ormai ristretta) tocca ancora
    # perdono solo la parte sovrapposta, così le case restano dove sono
    via = corridoio(pts, larg, LIBERO, galleria)  # le case sopra una galleria non si tagliano
    shapely.prepare(via)
    edifici, tagliati, tolti, m2_tagliati = [], 0, 0, 0.0

    def area_di(an):
        return 0.5 * abs(np.dot(an[:, 0], np.roll(an[:, 1], 1)) - np.dot(an[:, 1], np.roll(an[:, 0], 1)))

    for anello, e in tutte:
        dd, jj = distanza_da_polilinea(anello, pts)
        if dd.min() > 160:
            continue
        pezzi = [anello]
        if dd.min() < LARGHEZZA_MAX:
            g = Polygon(anello).buffer(0)
            if g.intersects(via):
                resto = g.difference(via)
                m2_tagliati += g.area - resto.area
                parti = [q for q in getattr(resto, 'geoms', [resto]) if q.geom_type == 'Polygon' and q.area >= 8]
                # via le schegge sottili (meno di 1,5 m)
                parti = [q for q in parti if q.buffer(-0.75).area > 0]
                if not parti:
                    tolti += 1
                    continue
                tagliati += 1
                pezzi = [np.array(q.simplify(0.15).exterior.coords)[:-1] for q in parti]
        for an in pezzi:
            area = area_di(an)
            if area < 12 or len(an) < 3:
                continue
            dd, jj = distanza_da_polilinea(an, pts)
            alt = e.get('height') or (e.get('num_floors') or 0) * 3.1 or None
            if alt is None or alt < 2.5:
                alt = 6.5 if area < 120 else 9.5  # stima: case di due o tre piani
            base = min(vicino.quota(*pr.ll(x, z)) for x, z in an)
            # se vicino alla strada, la base segue la strada
            if dd.min() < 25 and not galleria[jj[dd.argmin()]]:
                base = min(base, quote[jj[dd.argmin()]])
            edifici.append({'p': [[round(float(x), 1), round(float(z), 1)] for x, z in an],
                            'b': round(float(base), 1), 'h': round(float(alt), 1),
                            'f': e.get('roof_shape') or ''})
    print(f'  case: {tagliati} tagliate dove la carreggiata le toccava ({m2_tagliati:.0f} m²), {tolti} tolte (quasi tutte dentro la strada)')

    # altre strade intorno (solo da vedere), con la larghezza vera; i marciapiedi disegnati a parte no
    contorno = []
    for sg in segmenti:
        if sg['subtype'] != 'road' or sg['class'] not in LARGHEZZE_VERE or sg.get('subclass') in ('sidewalk', 'crosswalk'):
            continue
        cc = np.array([pr.xy(*c) for c in sg['geometry']['coordinates']])
        if not ((cc[:, 0] > x0) & (cc[:, 0] < x1) & (cc[:, 1] > z0) & (cc[:, 1] < z1)).any():
            continue
        if sg['class'] in ('footway', 'steps', 'pedestrian', 'service') and distanza_da_polilinea(cc, pts)[0].min() > 120:
            continue
        contorno.append({'w': larghezza_tag(sg) or LARGHEZZE_VERE[sg['class']],
                         'p': [[round(x, 1), round(z, 1)] for x, z in cc]})

    print(f"  percorso {s[-1]:.0f} m, dislivello {quote.max() - quote.min():.0f} m, "
          f"{len(edifici)} edifici, {len(contorno)} strade intorno")
    return {
        **{k: tappa[k] for k in ('sigla', 'gara', 'settore', 'monti') if k in tappa},
        'id': tappa['id'], 'nome': tappa['nome'], 'numero': tappa.get('numero'),
        'sottotitolo': tappa.get('sottotitolo', ''), 'citazione': tappa.get('citazione'),
        'colore': tappa.get('colore', '#c8553d'),
        'origine': [round(lat0, 7), round(lon0, 7)],
        'lunghezza': round(float(s[-1]), 1),
        'percorso': [[round(float(x), 2), round(float(y), 2), round(float(z), 2), round(float(w), 2)]
                     for (x, z), y, w in zip(pts, quote, larg)],
        'porte': porte,
        **({'gallerie': [[round(a, 1), round(b, 1)] for a, b in gallerie]} if gallerie else {}),
        'terreno': {'x0': round(x0, 1), 'z0': round(z0, 1), 'cella': cella, 'nx': nx, 'nz': nz,
                    'h': [round(float(v), 1) for v in h]},
        'lontano': {'x0': round(cx - R, 1), 'z0': round(cz - R, 1), 'cella': cl, 'n': nl,
                    'h': [round(float(v)) for v in hl]},
        'acqua': acqua,
        'edifici': edifici,
        'strade': contorno,
        'vie': [[n, round(l), c] for n, l, c in vie],
        'crediti': ['Strade ed edifici: © OpenStreetMap contributors (ODbL), tramite Overture Maps',
                    'Rilievo: Terrarium, Mapzen / AWS Open Data'],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True)
    ap.add_argument('--scarica', action='store_true')
    # un'altra zona in un'altra cache, per esempio la Valsassina del rally: lon min,lat min,lon max,lat max
    ap.add_argument('--riquadro', help='con --scarica: lon0,lat0,lon1,lat1 (di base Lecco)')
    ap.add_argument('--dbgt', help='pacchetti della Regione (vedi topografia.py), per le prove con «quote_rilevate»')
    ap.add_argument('tappe', nargs='*')
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    if a.scarica:
        B = tuple(float(v) for v in a.riquadro.split(',')) if a.riquadro else LECCO
        scarica_overture('transportation/type=segment', os.path.join(a.cache, 'segmenti.json'), B)
        scarica_overture('buildings/type=building', os.path.join(a.cache, 'edifici.json'), B)
        scarica_overture('base/type=water', os.path.join(a.cache, 'acqua.json'), B)
    tappe = json.load(open(os.path.join(QUI, 'tappe.json')))
    prove = [{**s, 'nome': p['nome'], 'sottotitolo': p['sottotitolo'], 'passaggi': p['percorsi'][s['percorso']], 'numero': None,
              **{k: p[k] for k in ('monti', 'solo_lago', 'quote_rilevate', 'tornanti_veri', 'superstrada') if k in p},
              # profilo unico: le quote di tutto il percorso del settore, uguali per tutti i settori che ci stanno sopra
              **({'profilo': f"{p['id']}-{s['percorso']}",
                  'pendenze': [[t['tratto'][0], t['tratto'][1], t['pendenza']] for t in p['settori'] if t['percorso'] == s['percorso']]}
                 if p.get('profilo_unico') else {}),
              'colore': r['colore'], 'citazione': None, 'sigla': f"Gara {r['numero']}",
              'settore': {'n': k + 1, 'di': len(p['settori']), 'nome': s['nome']}}
             for r in json.load(open(os.path.join(QUI, 'rally.json'))) for i, p in enumerate(r['prove']) for k, s in enumerate(p['settori'])]
    for t in tappe + prove:
        if a.tappe and t['id'] not in a.tappe:
            continue
        print(f"Tappa {t['id']}")
        dati = costruisci(t, a.cache, a.dbgt)
        out = os.path.join(RADICE, 'public', 'piste', f"{t['id']}.json")
        os.makedirs(os.path.dirname(out), exist_ok=True)
        json.dump(dati, open(out, 'w'), separators=(',', ':'), ensure_ascii=False)
        print(f'  -> {out} ({os.path.getsize(out) // 1024} kB)')
    # indice delle tappe pronte, per il menu del gioco
    cartella = os.path.join(RADICE, 'public', 'piste')
    indice = []
    for t in tappe:
        f = os.path.join(cartella, f"{t['id']}.json")
        if os.path.exists(f):
            indice.append({'id': t['id'], 'nome': t['nome'], 'numero': t.get('numero'), 'colore': t.get('colore')})
    indice.sort(key=lambda t: t['numero'] or 99)
    json.dump(indice, open(os.path.join(cartella, 'indice.json'), 'w'), ensure_ascii=False)


if __name__ == '__main__':
    main()
