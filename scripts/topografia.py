"""Altezze, usi e volumi veri delle case: Database Geo-Topografico di Regione Lombardia (CC-BY 4.0).

Pacchetti per Comune (Lecco, Malgrate, Vercurago, Abbadia Lariana, Mandello del Lario) dal Geoportale: ognuno scompattato in una cartella
di --dbgt, col suo dbgt.gpkg. Lo script non tocca strade né perimetri già in public/piste/*.json (le facciate con le foto
dipendono dagli spigoli): arricchisce gli edifici con
  h   altezza misurata; h0 è quella di prima (OpenStreetMap o stimata)
  u   uso: r casa, c negozi, i fabbrica, a agricolo, k chiesa, t campanile o torre, s servizi e uffici, m box, baracche e tettoie
e aggiunge (n: 1) i volumi che mancano: campanili, corpi più alti, case non ancora disegnate.
Si può rilanciare: riparte sempre dai valori di prima.

  python scripts/topografia.py --dbgt <cartella> [tappe...]        (servono shapely, numpy, pyproj)
"""
import argparse, collections, glob, json, math, os, sqlite3

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree

QUI = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'piste')
CREDITO = 'Altezze e usi degli edifici, larghezza delle strade: Regione Lombardia, Database Geo-Topografico (CC-BY 4.0)'
USI = {'01': 'r', '02': 's', '03': 's', '04': 's', '05': 'k', '06': 's', '07': 'c', '08': 'i', '09': 'a', '10': 's', '11': 's'}


def geometria(b):
    """Dal formato GeoPackage (intestazione + WKB) a shapely."""
    salta = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(b[3] >> 1) & 7]
    return shapely.from_wkb(b[8 + salta:])


class Dbgt:
    def __init__(self, cartella):
        self.volumi, self.corpi, self.strade = [], [], []
        tr = Transformer.from_crs(7791, 4326, always_xy=True)
        def ll(b):
            g = shapely.force_2d(geometria(b))
            return shapely.transform(g, lambda c: np.stack(tr.transform(c[:, 0], c[:, 1]), 1))
        for f in sorted(glob.glob(os.path.join(cartella, '*', 'dbgt.gpkg'))):
            c = sqlite3.connect(f'file:{f}?mode=ro', uri=True)
            self.volumi += [(ll(s), h, p) for s, h, p in c.execute('select Shape, UN_VOL_AV, UN_VOL_POR from UN_VOL') if s and h and h > 0]
            uso = dict(c.execute('select CLASSREF, EDIFC_USO from EDIFC_EDIFC_USO')); tipo = dict(c.execute('select CLASSID, EDIFC_TY from EDIFC'))
            self.corpi += [(ll(s), uso.get(k) or '', tipo.get(k) or '', 0) for s, k in c.execute('select Shape, CLASSREF from EDIFC_CR_EDF_IS') if s]
            tipo = dict(c.execute('select CLASSID, EDI_MIN_TY from EDI_MIN'))
            self.corpi += [(ll(s), 'm', tipo.get(k) or '', 1) for s, k in c.execute('select Shape, CLASSREF from EDI_MIN_CR_EDF_IS') if s]
            self.strade += [ll(s) for s, in c.execute('select Shape from AC_VEI') if s]

    def intorno(self, d):
        """Quello che serve a una tappa, in metri locali."""
        lat0, lon0 = d['origine']; kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([q for e in d['edifici'] if not e.get('n') for q in e['p']])
        a, b = P.min(0) - 40, P.max(0) + 40
        q = shapely.box(lon0 + a[0] / kx, lat0 - b[1] / ky, lon0 + b[0] / kx, lat0 - a[1] / ky)
        qui = lambda g: shapely.transform(g, lambda c: np.stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky], 1)).buffer(0)
        f = lambda L: [(qui(t[0]), *t[1:]) for t in L if t[0].intersects(q)]
        return f(self.volumi), f(self.corpi), [g for g, in f([(m,) for m in self.strade])]


def quota(t, x, z):
    """Quota del terreno della tappa, bilineare sulla griglia."""
    n, r = t['nx'], t['nz']
    u = min(max((x - t['x0']) / t['cella'], 0), n - 1.001); v = min(max((z - t['z0']) / t['cella'], 0), r - 1.001)
    i, j = int(u), int(v); a, b = u - i, v - j; q = t['h']
    return (q[j * n + i] * (1 - a) + q[j * n + i + 1] * a) * (1 - b) + (q[(j + 1) * n + i] * (1 - a) + q[(j + 1) * n + i + 1] * a) * b


def pezzi(g, minimo):
    return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area >= minimo and not q.buffer(-0.9).is_empty]


def anello(g):
    q = np.array(g.simplify(0.3).exterior.coords)[:-1]
    return [[round(float(x), 1), round(float(z), 1)] for x, z in q]


def altezze(g, V, tv, foto):
    """(altezza del corpo, parti più alte) dai volumi che stanno sotto il perimetro g, o None se il rilievo non lo copre."""
    L = [(V[i][0].intersection(g), V[i][1]) for i in tv.query(g) if V[i][2] not in ('03', '04', '06')]
    L = sorted([(q, h) for q, h in L if q.area > 0.5], key=lambda t: t[1])
    A = sum(q.area for q, _ in L)
    if A < 0.45 * g.area: return None
    s, media = 0, L[-1][1]
    for q, h in L:
        s += q.area
        if s >= A / 2: media = h; break
    bassi = [(q, h) for q, h in L if h < media - 3.5]; ab = sum(q.area for q, _ in bassi)
    if not foto and ab > 0.3 * A: media = sum(q.area * h for q, h in bassi) / ab
    # le parti alte: volumi vicini di altezza simile diventano un corpo solo
    alti, gruppi = [(q, h) for q, h in L if h > media + 3], []
    for q, h in alti:
        if gruppi and h - gruppi[-1][1] < 2.5: gruppi[-1][0].append(q); gruppi[-1][2].append((q.area, h))
        else: gruppi.append(([q], h, [(q.area, h)]))
    parti = []
    for qq, _, m in gruppi:
        u = unary_union([q.buffer(0.15) for q in qq]).buffer(-0.15).intersection(g.buffer(-0.15))
        parti += [(p, sum(a * h for a, h in m) / sum(a for a, _ in m)) for p in pezzi(u, 7)]
    return media, parti


def tappa(D, f, foto):
    d = json.load(open(f)); V, C, S = D.intorno(d)
    tv, tc = STRtree([v[0] for v in V]), STRtree([c[0] for c in C])
    P = np.array(d['percorso'])[:, [0, 2]]; larg = np.array(d['percorso'])[:, 3]; linea = LineString(P)
    via = unary_union([LineString(P[i:i + 9]).buffer(larg[i:i + 9].max() / 2 + 1.6) for i in range(0, len(P) - 1, 8)]); shapely.prepare(via)
    out, conta = [], collections.Counter()

    def uso(g, h):
        m = max(((C[i][0].intersection(g).area, i) for i in tc.query(g)), default=(0, 0))
        if m[0] < 0.3 * g.area: return ''
        _, u, t, _ = C[m[1]]
        return 't' if t == '07' and h > 9 else 'k' if t == '11' else u if u == 'm' else USI.get(u[:2], '')

    def aggiungi(g, b, h, u):
        an = anello(g)
        if len(an) >= 3 and not g.intersects(via): out.append({'p': an, 'b': round(float(b), 1), 'h': round(float(h), 1), 'f': '', **({'u': u} if u else {}), 'n': 1}); return True

    vecchi = []
    for e in d['edifici']:
        if e.get('n'): continue
        e['h'] = e.pop('h0', e['h']); e.pop('u', None)
        if e.pop('piatto', None): e['f'] = ''
        g = Polygon(e['p']).buffer(0); vecchi.append(g); out.append(e)
        K = lambda p: f'{p[0]:.1f},{p[1]:.1f}'
        r = altezze(g, V, tv, any('|'.join(sorted((K(a), K(b)))) in foto for a, b in zip(e['p'], e['p'][1:] + e['p'][:1])))
        if not r: conta['senza rilievo'] += 1; continue
        h, parti = max(2.2, r[0]), r[1]
        if abs(h - e['h']) > 0.2: e['h0'] = e['h']; conta['corrette'] += 1; conta['oltre 3 m'] += abs(h - e['h']) > 3
        e['h'] = round(h, 1); u = uso(g, h)
        if u: e['u'] = u
        if not e['f'] and sum(q.area for q, _ in parti) > 0.3 * g.area: e['f'] = 'flat'; e['piatto'] = 1
        for q, hq in parti: conta['parti alte'] += bool(aggiungi(q, e['b'], hq, uso(q, hq) or u))
    tutti = unary_union(vecchi)
    for g0, _, _, minore in C:
        for g in pezzi(g0, 14 if minore else 20):
            if g.distance(linea) > 160 or g.intersection(tutti).area > 0.12 * g.area: continue
            r = altezze(g, V, tv, False)
            if not r or r[0] < 2: continue
            g = g.difference(tutti.buffer(0.2)); g = max(pezzi(g, 12), key=lambda q: q.area, default=None)
            if g is None: continue
            b = min(quota(d['terreno'], x, z) for x, z in g.exterior.coords)
            if aggiungi(g, b, r[0], uso(g, r[0])):
                conta['nuove minori' if minore else 'nuove'] += 1
                for q, hq in r[1]: aggiungi(q, b, hq, uso(q, hq))
    d['edifici'] = out; d['crediti'] = [c for c in d['crediti'] if 'Regione Lombardia' not in c] + [CREDITO]
    # quanto la strada del gioco coincide con quella rilevata, e quanto è larga davvero
    s = unary_union(S); dentro = np.mean(shapely.contains_xy(s.buffer(1), P[:, 0], P[:, 1])) if S else 0
    print(f"{d['id']:12} {len(vecchi)} case;", ', '.join(f'{v} {k}' for k, v in conta.items()), f"; asse sulla carreggiata rilevata {dentro:.0%}; usi", dict(collections.Counter(e.get('u', '?') for e in out)))
    return d


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--dbgt', required=True); a.add_argument('--prova', action='store_true'); a.add_argument('tappe', nargs='*'); a = a.parse_args()
    D = Dbgt(a.dbgt)
    facciate = json.load(open(os.path.join(QUI, 'facciate.json')))
    for f in sorted(glob.glob(os.path.join(QUI, '*.json'))):
        n = os.path.basename(f)[:-5]
        if (a.tappe and n not in a.tappe) or 'edifici' not in open(f).read(): continue
        d = tappa(D, f, {m['k'] for m in (facciate.get(n) or {}).get('muri', [])} if isinstance(facciate, dict) else set())
        if not a.prova: json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
