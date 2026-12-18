#!/usr/bin/env python3
"""Le facciate vere delle case, ritagliate dalle foto di strada di Mapillary.

Per ogni muro di casa che guarda la strada della tappa (entro 25 m) cerca la foto di Mapillary
che lo vede meglio: vicina, di fronte, recente e senza altre case in mezzo. Con la posizione e
l'orientamento della fotocamera calcolati da Mapillary proietta il muro nella foto e ne ricava
un'immagine dritta, come se lo si guardasse di fronte. Tutte le facciate di una tappa finiscono
in un atlante:

    public/piste/facciate-<tappa>.jpg   l'atlante
    public/piste/facciate.json          { tappa: { atlante, muri: [{k, n, r}], autori } }

k è la chiave del muro (i due vertici, come nel file della tappa), n i pezzi in cui è diviso
(da sinistra a destra guardandolo da fuori), r il rettangolo di ogni pezzo nell'atlante o null.
Foto © i loro autori su Mapillary, CC BY-SA 4.0: l'atlante è distribuito con la stessa licenza.

    MAPILLARY_TOKEN=MLY|... python3 scripts/facciate-mapillary.py [--cache cartella] [tappa…]
"""
import argparse
import hashlib
import io
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

import base64

import cv2
import mapbox_vector_tile
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
VICINO = 25         # muri entro questa distanza dal bordo della strada
PEZZO = 7           # i muri lunghi si dividono in pezzi di circa 7 m
PIXEL_METRO = 20    # risoluzione delle facciate
ALTEZZA_CAMERA = 2.2
LARGO_ATLANTE = 4096


def chiave(a, b):
    ka, kb = f'{a[0]:.1f},{a[1]:.1f}', f'{b[0]:.1f},{b[1]:.1f}'
    return '|'.join(sorted([ka, kb]))


def rodrigues(v):
    v = np.asarray(v, float)
    t = np.linalg.norm(v)
    if t < 1e-12:
        return np.eye(3)
    k = v / t
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(t) * K + (1 - math.cos(t)) * K @ K


def proietta(foto, Pc):
    """Punti nel sistema della fotocamera → coordinate normalizzate dell'immagine (0…1)."""
    x, y, z = Pc[..., 0], Pc[..., 1], Pc[..., 2]
    W, H = foto['width'], foto['height']
    if foto.get('camera_type', 'perspective') in ('spherical', 'equirectangular'):
        lon = np.arctan2(x, z)
        lat = np.arctan2(-y, np.hypot(x, z))
        return lon / (2 * np.pi) + 0.5, 0.5 - lat / np.pi, np.ones_like(z, bool)
    f, k1, k2 = (list(foto.get('camera_parameters') or [0.85, 0, 0]) + [0, 0])[:3]
    davanti = z > 0.3
    zz = np.where(davanti, z, 1)
    xn, yn = x / zz, y / zz
    r2 = xn * xn + yn * yn
    if foto.get('camera_type') == 'fisheye':
        r = np.sqrt(r2) + 1e-12
        th = np.arctan(r)
        d = th * (1 + k1 * th ** 2 + k2 * th ** 4) / r
    else:
        d = 1 + k1 * r2 + k2 * r2 * r2
    s = max(W, H)
    return (W / 2 + f * d * xn * s) / W, (H / 2 + f * d * yn * s) / H, davanti


def campiona(img, u, v):
    """Lettura bilineare di img (h, w, 3) nei punti normalizzati u, v."""
    h, w = img.shape[:2]
    X = np.clip(u * w - 0.5, 0, w - 1.001)
    Y = np.clip(v * h - 0.5, 0, h - 1.001)
    x0, y0 = X.astype(int), Y.astype(int)
    fx, fy = (X - x0)[..., None], (Y - y0)[..., None]
    a = img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx
    b = img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx
    return a * (1 - fy) + b * fy


class Mapillary:
    def __init__(self, token, cache):
        self.token, self.cache = token, cache
        os.makedirs(cache, exist_ok=True)

    def _apri(self, url, auth=True):
        req = urllib.request.Request(url)
        if auth and self.token:
            req.add_header('Authorization', f'OAuth {self.token}')
        for prova in range(4):
            try:
                with urllib.request.urlopen(req, timeout=90) as r:
                    return r.read()
            except Exception as e:
                print(f'    rete: {e}, riprovo', file=sys.stderr)
                time.sleep(3 * (prova + 1))
        return None

    def immagini(self, bbox):
        lon0, lat0, lon1, lat1 = bbox
        q = urllib.parse.urlencode({
            'fields': 'id,captured_at,computed_geometry,computed_rotation,camera_type,camera_parameters,'
                      'width,height,creator,thumb_2048_url',
            'bbox': f'{lon0},{lat0},{lon1},{lat1}', 'limit': 2000})
        dati = self._apri(f'https://graph.mapillary.com/images?{q}')
        lista = json.loads(dati).get('data', []) if dati else []
        if len(lista) >= 2000 and lon1 - lon0 > 0.0006:
            mx, my = (lon0 + lon1) / 2, (lat0 + lat1) / 2
            return [f for b in [(lon0, lat0, mx, my), (mx, lat0, lon1, my), (lon0, my, mx, lat1), (mx, my, lon1, lat1)]
                    for f in self.immagini(b)]
        return lista

    def foto(self, f):
        p = os.path.join(self.cache, f"{f['id']}.jpg")
        if not os.path.exists(p):
            dati = self._apri(f['thumb_2048_url'], auth=False)
            if not dati:
                return None
            open(p, 'wb').write(dati)
        return np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)

    def maschere(self, f, w, h):
        """Cosa c'è davanti ai muri nella foto, dai riconoscimenti di Mapillary: una maschera (h, w)
        con 0 = muro libero, 1 = auto, persone, bici (da togliere), 2 = alberi, 3 = pali e cartelli."""
        p = os.path.join(self.cache, f"det-{f['id']}.json")
        if os.path.exists(p):
            det = json.load(open(p))
        else:
            dati = self._apri(f"https://graph.mapillary.com/{f['id']}/detections?fields=value,geometry")
            if dati is None:
                return None
            det = json.loads(dati).get('data', [])
            json.dump(det, open(p, 'w'))
        tela = Image.new('L', (w, h), 0)
        disegno = ImageDraw.Draw(tela)
        for x in det:
            v = x.get('value', '')
            if v.startswith('void--ego-vehicle'):
                k = 4  # il cofano: foto da dietro il parabrezza (riflessi, gocce di pioggia)
            elif v.startswith(('object--vehicle', 'human--', 'object--bike-rack', 'construction--barrier--temporary')):
                k = 1
            elif v.startswith('nature--vegetation'):
                k = 2
            elif v.startswith(('object--support', 'object--traffic-sign', 'object--traffic-light', 'object--street-light', 'object--sign')):
                k = 3
            else:
                continue
            for strato in mapbox_vector_tile.decode(base64.b64decode(x['geometry'])).values():
                ext = strato.get('extent', 4096)
                for ft in strato['features']:
                    g = ft['geometry']
                    poligoni = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
                    for pol in poligoni:
                        # nei riquadri vettoriali la y va verso l'alto
                        anello = [(px / ext * w, (1 - py / ext) * h) for px, py in pol[0]]
                        if len(anello) >= 3:
                            disegno.polygon(anello, fill=k)
        return np.asarray(tela)


def facciate(tid, mly):
    dati = json.load(open(os.path.join(PISTE, f'{tid}.json')))
    lat0, lon0 = dati['origine']
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    xy = lambda lon, lat: ((lon - lon0) * kx, -(lat - lat0) * ky)
    P = np.array([[p[0], p[2]] for p in dati['percorso']])
    Y = np.array([p[1] for p in dati['percorso']])
    Wd = np.array([p[3] for p in dati['percorso']])
    strada = LineString(P)

    case = [Polygon(e['p']) for e in dati['edifici']]
    albero = STRtree(case)

    # le foto lungo la strada, a riquadri di circa 300 m
    foto = {}
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    for s0 in np.arange(0, s[-1], 300):
        sel = P[(s >= s0 - 20) & (s <= s0 + 320)]
        x0, z0 = sel.min(0) - 45
        x1, z1 = sel.max(0) + 45
        for f in mly.immagini((lon0 + x0 / kx, lat0 - z1 / ky, lon0 + x1 / kx, lat0 - z0 / ky)):
            if f.get('computed_rotation') and f.get('computed_geometry') and f.get('thumb_2048_url'):
                foto[f['id']] = f
    camere = []
    adesso = time.time()
    for f in foto.values():
        cx, cz = xy(*f['computed_geometry']['coordinates'])
        d = np.hypot(P[:, 0] - cx, P[:, 1] - cz)
        i = int(np.argmin(d))
        if d[i] > Wd[i] / 2 + 12:  # solo foto fatte dalla strada (o dal marciapiede)
            continue
        R = rodrigues(f['computed_rotation'])
        # le miniature sono già raddrizzate, la rotazione di Mapillary no: si capisce dove guarda
        # il «su» del mondo nella fotocamera. Capovolte si girano, quelle di lato si lasciano.
        su = R @ [0, 0, 1]
        if su[1] < -0.8:
            giro = False
        elif su[1] > 0.8 and f.get('camera_type', 'perspective') not in ('spherical', 'equirectangular'):
            giro = True
        else:
            continue
        camere.append({'f': f, 'C': np.array([cx, cz]), 'y': Y[i] + ALTEZZA_CAMERA, 'R': R, 'giro': giro,
                       'anni': (adesso - f['captured_at'] / 1000) / (365 * 86400)})
    print(f'{tid}: {len(foto)} foto vicine, {len(camere)} scattate dalla strada')
    if not camere:
        return None
    CC = np.array([c['C'] for c in camere])

    pezzi_fatti, muri = [], []
    for ie, e in enumerate(dati['edifici']):
        pts = e['p']
        cx, cz = np.mean(pts, axis=0)
        for i in range(len(pts)):
            a, b = np.array(pts[i]), np.array(pts[(i + 1) % len(pts)])
            L = float(np.linalg.norm(b - a))
            if L < 2.5:
                continue
            mid = (a + b) / 2
            t = (b - a) / L
            n = np.array([t[1], -t[0]])
            if n @ (mid - [cx, cz]) < 0:
                n = -n
            vicino = strada.interpolate(strada.project(_p(mid)))
            verso = np.array([vicino.x, vicino.y]) - mid
            if np.linalg.norm(verso) > VICINO + 5 or n @ verso <= 0:
                continue
            # da sinistra a destra guardando il muro da fuori
            R2 = np.array([n[1], -n[0]])  # destra di chi guarda verso -n
            sx, dx = (a, b) if R2 @ a < R2 @ b else (b, a)
            k = max(1, round(L / PEZZO))
            rett = []
            for j in range(k):
                A = sx + (dx - sx) * j / k
                B = sx + (dx - sx) * (j + 1) / k
                rett.append(pezzo(A, B, n, e, ie, albero, case, camere, CC, mly, pezzi_fatti))
            if any(r is not None for r in rett):
                muri.append({'k': chiave(pts[i], pts[(i + 1) % len(pts)]), 'n': k, 'r': rett})
    return dati, muri, pezzi_fatti


def _p(q):
    from shapely.geometry import Point
    return Point(float(q[0]), float(q[1]))


def pezzo(A, B, n, e, ie, albero, case, camere, CC, mly, fatti):
    """Sceglie la foto migliore per il pezzo di muro A-B e ne ritaglia la facciata."""
    mid = (A + B) / 2
    L = float(np.linalg.norm(B - A))
    H = e['h']
    dist = np.hypot(CC[:, 0] - mid[0], CC[:, 1] - mid[1])
    candidati = []
    for ic in np.nonzero((dist > 6) & (dist < 32))[0]:
        c = camere[ic]
        v = c['C'] - mid
        cos = (v @ n) / np.linalg.norm(v)
        if cos < 0.4:
            continue
        candidati.append((dist[ic] + (1 - cos) * 25 + c['anni'] * 1.5, ic))
    candidati.sort()
    colore_fatto = False
    buone = []
    for _, ic in candidati[:30]:
        c = camere[ic]
        # niente case in mezzo tra la fotocamera e il muro
        dentro = mid + n * 0.4
        linea = LineString([tuple(c['C']), tuple(dentro)])
        if any(j != ie and case[j].intersects(linea) for j in albero.query(linea)):
            continue
        tw = int(np.clip(round(L * PIXEL_METRO), 16, 400))
        th = int(np.clip(round(H * PIXEL_METRO), 16, 400))
        u = (np.arange(tw) + 0.5) / tw
        v = (np.arange(th) + 0.5) / th
        U, V = np.meshgrid(u, v)
        X = A[0] + (B[0] - A[0]) * U
        Z = A[1] + (B[1] - A[1]) * U
        Yw = e['b'] + H * (1 - V)
        enu = np.stack([X - c['C'][0], -(Z - c['C'][1]), Yw - c['y']], axis=-1)
        Pc = enu @ c['R'].T
        iu, iv, ok = proietta(c['f'], Pc)
        if c['giro']:
            iu, iv = 1 - iu, 1 - iv
        dentro_img = ok & (iu > 0.01) & (iu < 0.99) & (iv > 0.01) & (iv < 0.99)
        # basta che la foto veda quasi tutto il muro: in alto (sotto il tetto) può mancare un pezzo
        if not colore_fatto and dentro_img.mean() > 0.3:
            colore_fatto = colore_muro(c, iu, iv, dentro_img, th, mid, mly)
        if dentro_img.mean() < 0.7 or dentro_img[-max(1, th // 3):].mean() < 0.95:
            continue
        img = mly.foto(c['f'])
        if img is None:
            continue
        # risoluzione: quanti pixel della foto per metro di muro (sotto i 15 è una macchia)
        hi, wi = img.shape[:2]
        largo = np.ptp(iu[th // 2]) * wi if c['f'].get('camera_type') not in ('spherical', 'equirectangular') \
            else np.ptp(np.unwrap(iu[th // 2] * 2 * np.pi)) / (2 * np.pi) * wi
        alto = np.ptp(iv[:, tw // 2]) * hi
        if largo / L < 15 or alto / H < 15:
            continue
        tex = campiona(img, iu, iv)
        if not dentro_img.all():
            # quello che la foto non vede prende il colore medio della parte alta della facciata
            alto_ok = dentro_img[: th // 2]
            media = tex[: th // 2][alto_ok].mean(0) if alto_ok.any() else tex[dentro_img].mean(0)
            tex[~dentro_img] = media
        # niente foto di notte o controsole, e niente muri che nella foto sono cielo o asfalto
        luce = tex.mean()
        cielo = ((tex[..., 2] > tex[..., 0] + 18) & (tex.mean(-1) > 140)).mean()
        grigio = (np.abs(tex - tex.mean(-1, keepdims=True)).max(-1) < 10).mean()
        verde = ((tex[..., 1] > tex[..., 0] + 12) & (tex[..., 1] > tex[..., 2] + 12)).mean()
        if luce < 75 or luce > 215 or cielo > 0.25 or grigio > 0.7 or verde > 0.3:
            continue
        # cosa copre il muro in questa foto (auto, persone, alberi, pali)
        mask = mly.maschere(c['f'], wi, hi)
        if mask is None:
            mask = np.zeros((hi, wi), np.uint8)
        mt = mask[np.clip((iv * hi).astype(int), 0, hi - 1), np.clip((iu * wi).astype(int), 0, wi - 1)]
        mt[~dentro_img] = 0
        togli, alberi, pali = (mt == 1).mean(), (mt == 2).mean(), (mt == 3).mean()
        if togli + alberi > 0.55:
            continue
        parabrezza = 0.35 if (mask == 4).mean() > 0.12 else 0.0
        buone.append((togli + alberi * 0.8 + pali * 0.3 + parabrezza + len(buone) * 0.03, tex, mt, c['f']))
        if len(buone) >= 6:
            break
    if not buone:
        fatti_vuoti.append(1)
        return None
    # la foto con il muro più libero; quello che lo copre si ricostruisce col muro intorno
    _, tex, mt, f = min(buone, key=lambda b: b[0])
    tex = np.clip(tex, 0, 255).astype(np.uint8)
    da_rifare = ((mt == 1) | (mt == 2) | (mt == 3)).astype(np.uint8)
    if da_rifare.any():
        da_rifare = cv2.dilate(da_rifare, np.ones((3, 3), np.uint8))
        tex = cv2.inpaint(tex, da_rifare * 255, 6, cv2.INPAINT_TELEA)
    pulizia['pezzi'] += 1
    pulizia['pixel'] += float(da_rifare.mean())
    fatti.append({'tex': tex, 'foto': f})
    return len(fatti) - 1


fatti_vuoti = []
pulizia = {'pezzi': 0, 'pixel': 0.0}
colori = []  # [x, z, '#rrggbb']: il colore dell'intonaco visto nelle foto


def colore_muro(c, iu, iv, dentro, th, mid, mly):
    """Il colore tipico dell'intonaco: mediana della parte alta del muro (sotto ci sono auto e vetrine),
    senza cielo, verde, ombre nere e riflessi bianchi. Schiarito: le foto hanno la loro luce, il gioco la sua."""
    img = mly.foto(c['f'])
    if img is None:
        return False
    tex = campiona(img, iu, iv)[: max(2, int(th * 0.6))]
    ok = dentro[: tex.shape[0]].copy()
    R, G, B = tex[..., 0], tex[..., 1], tex[..., 2]
    lum = tex.mean(-1)
    ok &= (lum > 60) & (lum < 235) & ~((B > R + 15) & (lum > 120)) & ~((G > R + 10) & (G > B + 10))
    if ok.sum() < 40:
        return False
    m = np.median(tex[ok], axis=0)
    m = np.clip(m * (215 / max(m.max(), 1)), 0, 255)
    if m[2] > m[0] + 4 or m[1] > m[0] + 6:  # azzurrini e verdini: vetri, cielo, piante, non intonaci
        return False
    colori.append([round(float(mid[0]), 1), round(float(mid[1]), 1), '#%02x%02x%02x' % tuple(int(v) for v in m)])
    return True


def atlante(pezzi):
    """Impacchetta le facciate a scaffali in un'immagine larga 4096 px."""
    ordine = sorted(range(len(pezzi)), key=lambda i: -pezzi[i]['tex'].shape[0])
    x = y = alto = 0
    pos = {}
    for i in ordine:
        h, w = pezzi[i]['tex'].shape[:2]
        if x + w + 2 > LARGO_ATLANTE:
            x, y, alto = 0, y + alto + 2, 0
        pos[i] = (x, y)
        x += w + 2
        alto = max(alto, h)
    altezza = 1 << math.ceil(math.log2(max(16, y + alto)))
    tela = np.full((altezza, LARGO_ATLANTE, 3), 200, np.uint8)
    rett = {}
    for i, (x, y) in pos.items():
        t = pezzi[i]['tex']
        h, w = t.shape[:2]
        tela[y:y + h, x:x + w] = t
        rett[i] = [round(x / LARGO_ATLANTE, 6), round(y / altezza, 6),
                   round((x + w) / LARGO_ATLANTE, 6), round((y + h) / altezza, 6)]
    return tela, rett


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('tappe', nargs='*')
    ap.add_argument('--cache', default=os.path.expanduser('~/.cache/giro/mapillary'))
    a = ap.parse_args()
    mly = Mapillary(os.environ.get('MAPILLARY_TOKEN', ''), a.cache)
    dest = os.path.join(PISTE, 'facciate.json')
    uscita = json.load(open(dest)) if os.path.exists(dest) else {}
    tappe = a.tappe or [t['id'] for t in json.load(open(os.path.join(PISTE, 'indice.json')))]
    for tid in tappe:
        r = facciate(tid, mly)
        if not r:
            continue
        dati, muri, pezzi = r
        if not pezzi:
            print(f'  {tid}: nessuna facciata')
            continue
        tela, rett = atlante(pezzi)
        nome = f'facciate-{tid}.jpg'
        Image.fromarray(tela).save(os.path.join(PISTE, nome), quality=80, optimize=True, progressive=True)
        autori = {}
        for p in pezzi:
            f = p['foto']
            autori.setdefault((f.get('creator') or {}).get('username', ''), set()).add(f['id'])
        for m in muri:
            m['r'] = [rett[i] if i is not None else None for i in m['r']]
        print(f'  {tid}: {len(colori)} colori di intonaco')
        uscita_colori = list(colori)
        colori.clear()
        uscita[tid] = {'atlante': nome, 'muri': muri, 'colori': uscita_colori,
                       'autori': [{'autore': k, 'foto': sorted(v)} for k, v in sorted(autori.items())]}
        print(f'  {tid}: pezzi di muro senza foto adatta: {len(fatti_vuoti)}; '
              f'ripuliti in media {100 * pulizia["pixel"] / max(1, pulizia["pezzi"]):.0f}% dei pixel')
        pulizia.update(pezzi=0, pixel=0.0)
        fatti_vuoti.clear()
        print(f'  {tid}: {len(pezzi)} facciate su {len(muri)} muri, atlante {tela.shape[1]}×{tela.shape[0]}, '
              f'{len(set(p["foto"]["id"] for p in pezzi))} foto di {len(autori)} autori')
    with open(dest, 'w') as fh:
        json.dump(uscita, fh, ensure_ascii=False, separators=(',', ':'))
    print('scritto', os.path.normpath(dest))


if __name__ == '__main__':
    main()
