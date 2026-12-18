#!/usr/bin/env python3
"""Costruisce una tappa del Giro dei Rioni: da dati veri a data/piste/<rione>.json.

Fonti:
  - strade ed edifici: Overture Maps (che contiene OpenStreetMap, licenza ODbL),
    scaricati una volta sola con --scarica e tenuti in una cartella cache;
  - rilievo: tessere Terrarium (Mapzen / AWS Open Data), pubbliche.

Uso:
  python3 scripts/piste-rioni.py --scarica --cache /percorso/cache       # una volta
  python3 scripts/piste-rioni.py --cache /percorso/cache laorca           # una tappa

Le tappe (punti di passaggio e porte dei luoghi) sono descritte in scripts/tappe.json.
Servono: numpy, pillow, shapely, pyarrow.
"""
import argparse, heapq, io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(QUI)
RILASCIO_OVERTURE = '2026-12-16.0'
LECCO = (9.355, 45.815, 9.47, 45.895)  # lon min, lat min, lon max, lat max

# ---------------------------------------------------------------- scaricamento

def scarica_overture(tipo, uscita):
    import pyarrow.fs as pafs, pyarrow.parquet as pq, pyarrow.compute as pc
    from shapely import wkb
    from concurrent.futures import ThreadPoolExecutor
    fs = pafs.S3FileSystem(anonymous=True, region='us-west-2',
                           proxy_options=os.environ.get('HTTPS_PROXY'),
                           tls_ca_file_path=os.environ.get('SSL_CERT_FILE'))
    base = f'overturemaps-us-west-2/release/{RILASCIO_OVERTURE}/theme={tipo}'
    files = [f.path for f in fs.get_file_info(pafs.FileSelector(base)) if f.path.endswith('.parquet')]
    B = LECCO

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
            open(p, 'wb').write(r.read())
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


CLASSI_GUIDABILI = {'primary': 8, 'secondary': 7.5, 'tertiary': 7, 'unclassified': 6,
                    'residential': 6, 'living_street': 5, 'service': 4.5}


def grafo_strade(segmenti, classi):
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
        for a, b in zip(cc, cc[1:]):
            ia, ib = nodo(a), nodo(b)
            lat = math.radians(a[1])
            d = math.hypot((a[0] - b[0]) * 111320 * math.cos(lat), (a[1] - b[1]) * 110574)
            archi[ia].append((ib, d, (s['class'], ponte)))
            archi[ib].append((ia, d, (s['class'], ponte)))
    coord = [None] * len(nodi)
    for k, i in nodi.items():
        coord[i] = k
    return coord, archi


def percorso_minimo(coord, archi, da, a):
    dist, prec = {da: 0}, {}
    q = [(0, da)]
    while q:
        d, u = heapq.heappop(q)
        if u == a:
            break
        if d > dist.get(u, 1e18):
            continue
        for v, w, _ in archi[u]:
            nd = d + w
            if nd < dist.get(v, 1e18):
                dist[v], prec[v] = nd, (u, _)
                heapq.heappush(q, (nd, v))
    if a not in prec and a != da:
        raise SystemExit('nessun percorso tra due punti di passaggio')
    strada, classi, u = [a], [], a
    while u != da:
        u, c = prec[u]
        strada.append(u); classi.append(c)
    return strada[::-1], classi[::-1]


def nodo_vicino(coord, lon, lat):
    c = np.array(coord)
    d = (c[:, 0] - lon) ** 2 * math.cos(math.radians(lat)) ** 2 + (c[:, 1] - lat) ** 2
    return int(np.argmin(d))


def ricampiona(punti, passo):
    p = np.asarray(punti, dtype=float)
    seg = np.linalg.norm(np.diff(p, axis=0), axis=1)
    s = np.concatenate([[0], np.cumsum(seg)])
    nuovi = np.arange(0, s[-1], passo)
    return np.stack([np.interp(nuovi, s, p[:, i]) for i in range(p.shape[1])], axis=1)


def addolcisci(p, larg, margine=2.5, giri=1500):
    """Arrotonda le curve troppo strette per la larghezza della strada: dove il raggio è minore di
    mezza carreggiata più un margine, il bordo interno si ripiegherebbe su se stesso. Si liscia
    solo lì (e un po' intorno), finché tutte le curve hanno il raggio giusto."""
    p = p.copy()
    for _ in range(giri):
        d1, d2 = p[1:-1] - p[:-2], p[2:] - p[1:-1]
        a = np.arctan2(d2[:, 1], d2[:, 0]) - np.arctan2(d1[:, 1], d1[:, 0])
        a = (a + np.pi) % (2 * np.pi) - np.pi
        ds = (np.linalg.norm(d1, axis=1) + np.linalg.norm(d2, axis=1)) / 2
        raggio = ds / np.maximum(np.abs(a), 1e-9)
        stretta = np.zeros(len(p), bool)
        stretta[1:-1] = raggio < larg[1:-1] / 2 + margine
        if not stretta.any():
            break
        m = np.convolve(stretta, np.ones(11), 'same') > 0
        m[0] = m[-1] = False
        nuovo = p.copy()
        nuovo[1:-1] = 0.5 * p[1:-1] + 0.25 * (p[:-2] + p[2:])
        p[m] = nuovo[m]
    return p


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


def acque(cache, pr, riquadro):
    """Lago e fiume (poligoni Overture) in metri locali, ritagliati sul riquadro dato."""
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

def costruisci(tappa, cache):
    segmenti = json.load(open(os.path.join(cache, 'segmenti.json')))
    coord, archi = grafo_strade(segmenti, set(CLASSI_GUIDABILI) - {'service'})

    nodi, classi = [], []
    wp = tappa['passaggi']
    for (lat1, lon1), (lat2, lon2) in zip(wp, wp[1:]):
        a, b = nodo_vicino(coord, lon1, lat1), nodo_vicino(coord, lon2, lat2)
        n, c = percorso_minimo(coord, archi, a, b)
        if nodi:
            n, c = n[1:], c
        nodi += n; classi += c
    ll = np.array([coord[i] for i in nodi])
    lon0, lat0 = ll[0]
    pr = Proiezione(lon0, lat0)
    xy = np.array([pr.xy(*p) for p in ll])

    # larghezza per tipo di strada, allargata per il gioco (strade chiuse, due auto affiancate)
    ponte_nodo = np.array([float(c[1]) for c in classi] + [float(classi[-1][1])])
    classi = [c[0] for c in classi]
    larg_nodo = np.array([CLASSI_GUIDABILI[c] for c in classi] + [CLASSI_GUIDABILI[classi[-1]]])
    s_nodo = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))])

    passo = 2.0
    pts = ricampiona(xy, passo)
    pts = liscia(liscia(pts, 7), 5)  # toglie gli spigoli dei nodi OSM
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    larg = np.interp(s * s_nodo[-1] / s[-1], s_nodo, larg_nodo)
    larg = liscia(np.maximum(7.0, larg * 1.35), 25)
    # curve con il raggio giusto per la larghezza, poi di nuovo un punto ogni 2 m
    for _ in range(3):
        pts = ricampiona(addolcisci(pts, larg), passo)
        s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
        larg = np.interp(s * s_nodo[-1] / s[-1], s_nodo, larg_nodo)
        larg = liscia(np.maximum(7.0, larg * 1.35), 25)
    ponte = np.interp(s * s_nodo[-1] / s[-1], s_nodo, ponte_nodo) > 0.5

    vicino = Rilievo(15, cache)
    quote = np.array([vicino.quota(*pr.ll(x, z)) for x, z in pts])
    quote = liscia(liscia(liscia(quote, 21), 21), 11)
    # sui ponti la strada resta sopra l'acqua
    mx = 2500
    acqua_g = acque(cache, pr, (pts[:, 0].min() - mx, pts[:, 1].min() - mx, pts[:, 0].max() + mx, pts[:, 1].max() + mx))
    sul_ponte = in_acqua(acqua_g, pts[:, 0], pts[:, 1]) & ponte
    # vicino al lago il rilievo «vede» il fondo: nessuna strada di Lecco sta sotto il pelo dell'acqua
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

    # edifici entro 160 m dalla strada
    edifici_tutti = json.load(open(os.path.join(cache, 'edifici.json')))
    edifici = []
    for e in edifici_tutti:
        g = e['geometry']
        if g['type'] != 'Polygon' or e.get('is_underground'):
            continue
        anello = np.array([pr.xy(*c) for c in g['coordinates'][0][:-1]])
        if len(anello) < 3:
            continue
        c = anello.mean(0)
        if not (x0 < c[0] < x1 and z0 < c[1] < z1):
            continue
        dd, jj = distanza_da_polilinea(anello, pts)
        if dd.min() > 160 or (dd < larg[jj] / 2 + 0.8).any():
            continue
        area = 0.5 * abs(np.dot(anello[:, 0], np.roll(anello[:, 1], 1)) - np.dot(anello[:, 1], np.roll(anello[:, 0], 1)))
        if area < 12:
            continue
        alt = e.get('height') or (e.get('num_floors') or 0) * 3.1 or None
        if alt is None or alt < 2.5:
            alt = 6.5 if area < 120 else 9.5  # stima: case di due o tre piani
        base = min(vicino.quota(*pr.ll(x, z)) for x, z in anello)
        # se vicino alla strada, la base segue la strada
        if dd.min() < 25:
            base = min(base, quote[jj[dd.argmin()]])
        edifici.append({'p': [[round(x, 1), round(z, 1)] for x, z in anello],
                        'b': round(float(base), 1), 'h': round(float(alt), 1),
                        'f': e.get('roof_shape') or ''})

    # altre strade intorno (solo da vedere)
    contorno = []
    for sg in segmenti:
        if sg['subtype'] != 'road' or sg['class'] not in CLASSI_GUIDABILI:
            continue
        cc = np.array([pr.xy(*c) for c in sg['geometry']['coordinates']])
        if not ((cc[:, 0] > x0) & (cc[:, 0] < x1) & (cc[:, 1] > z0) & (cc[:, 1] < z1)).any():
            continue
        contorno.append({'w': CLASSI_GUIDABILI[sg['class']],
                         'p': [[round(x, 1), round(z, 1)] for x, z in cc]})

    print(f"  percorso {s[-1]:.0f} m, dislivello {quote.max() - quote.min():.0f} m, "
          f"{len(edifici)} edifici, {len(contorno)} strade intorno")
    return {
        'id': tappa['id'], 'nome': tappa['nome'], 'numero': tappa.get('numero'),
        'sottotitolo': tappa.get('sottotitolo', ''), 'citazione': tappa.get('citazione'),
        'colore': tappa.get('colore', '#c8553d'),
        'origine': [round(lat0, 7), round(lon0, 7)],
        'lunghezza': round(float(s[-1]), 1),
        'percorso': [[round(float(x), 2), round(float(y), 2), round(float(z), 2), round(float(w), 2)]
                     for (x, z), y, w in zip(pts, quote, larg)],
        'porte': porte,
        'terreno': {'x0': round(x0, 1), 'z0': round(z0, 1), 'cella': cella, 'nx': nx, 'nz': nz,
                    'h': [round(float(v), 1) for v in h]},
        'lontano': {'x0': round(cx - R, 1), 'z0': round(cz - R, 1), 'cella': cl, 'n': nl,
                    'h': [round(float(v)) for v in hl]},
        'acqua': acqua,
        'edifici': edifici,
        'strade': contorno,
        'crediti': ['Strade ed edifici: © OpenStreetMap contributors (ODbL), tramite Overture Maps',
                    'Rilievo: Terrarium, Mapzen / AWS Open Data'],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True)
    ap.add_argument('--scarica', action='store_true')
    ap.add_argument('tappe', nargs='*')
    a = ap.parse_args()
    os.makedirs(a.cache, exist_ok=True)
    if a.scarica:
        scarica_overture('transportation/type=segment', os.path.join(a.cache, 'segmenti.json'))
        scarica_overture('buildings/type=building', os.path.join(a.cache, 'edifici.json'))
        scarica_overture('base/type=water', os.path.join(a.cache, 'acqua.json'))
    tappe = json.load(open(os.path.join(QUI, 'tappe.json')))
    for t in tappe:
        if a.tappe and t['id'] not in a.tappe:
            continue
        print(f"Tappa {t['id']}")
        dati = costruisci(t, a.cache)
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
