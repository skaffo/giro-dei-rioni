"""Larghezze vere delle strade di gara: Database Geo-Topografico di Regione Lombardia (CC-BY 4.0).

Ogni due metri misura la carreggiata rilevata (solo i tronchi: incroci, piazze e parcheggi no, lì si sfuma fra i tratti
vicini) e la mette nel percorso di public/piste/*.json. Nel gioco la strada resta fra 6 m, perché due auto si affianchino,
e 10,5 m; non entra nelle case e nelle curve strette non si allarga oltre il raggio. Dove il rilievo manca resta com'era.
Il terreno accanto si abbassa sotto il nuovo bordo. Si può rilanciare.

  python scripts/larghezze.py --dbgt <cartella> [--prova] [tappe...]        (gli stessi pacchetti di topografia.py)
"""
import argparse, glob, json, math, os, sqlite3

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import LineString, Polygon

from topografia import QUI, geometria

MINIMA, MASSIMA, LIBERO, PASSO = 6.0, 10.5, 0.35, 2.0


def tronchi(cartella):
    tr = Transformer.from_crs(7791, 4326, always_xy=True); out = []
    for f in sorted(glob.glob(os.path.join(cartella, '*', 'dbgt.gpkg'))):
        c = sqlite3.connect(f'file:{f}?mode=ro', uri=True)
        for s, in c.execute("select Shape from AC_VEI_AC_VEI_SUP_SR where AC_VEI_ZON like '01%'"):
            if s: out.append(shapely.transform(shapely.force_2d(geometria(s)), lambda q: np.stack(tr.transform(q[:, 0], q[:, 1]), 1)))
    return out


def mobile(v, n, f):
    k = np.pad(v, n, mode='edge')
    return f(np.lib.stride_tricks.sliding_window_view(k, 2 * n + 1), axis=1)


def misura(X, T, U):
    """Larghezza rilevata punto per punto, nan dove non c'è."""
    w = np.full(len(X), np.nan); N = np.c_[-T[:, 1], T[:, 0]]
    for i, (x, m) in enumerate(zip(X, N)):
        g = U.intersection(LineString([x - m * 12, x + m * 12])); vicina = 1.5
        for q in getattr(g, 'geoms', [g]):
            if q.geom_type != 'LineString' or q.length < 3: continue
            a, b = np.sort((np.array(q.coords)[[0, -1]] - x) @ m); fuori = max(a, -b, 0)
            if fuori < vicina and b - a < 14: vicina, w[i] = fuori, b - a
    return w


def tra_rami(X, y, larg, G):
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; P = shapely.STRtree(shapely.points(X)); fuori = np.full(len(G), 1e9)
    a, b = P.query(shapely.points(X), predicate='dwithin', distance=17.0)
    ok = (np.abs(s[a] - s[b]) > 30) & (y[b] - y[a] > 2.5)  # a sotto, b sopra
    sotto = np.unique(a[ok]); sopra = np.unique(b[ok])
    if not len(sotto): return fuori
    pg = shapely.points(G); i, k = shapely.STRtree(shapely.points(X[sotto])).query(pg, predicate='dwithin', distance=15.0)
    vicino = shapely.STRtree(shapely.points(X[sopra])).query_nearest(pg, return_distance=True, all_matches=False)
    D = np.full(len(G), 1e9); D[vicino[0][0]] = vicino[1]
    k = sotto[k]; m = (D[i] < 13) & (np.linalg.norm(G[i] - X[k], axis=1) < larg[k] / 2 + 10.5)
    np.minimum.at(fuori, i[m], y[k[m]] - 0.25)
    return fuori


def tappa(f, R, albero, prova):
    d = json.load(open(f)); lat0, lon0 = d['origine']; kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
    P = np.array(d['percorso']); X, y, prima = P[:, [0, 2]], P[:, 1], P[:, 3].copy()
    a, b = X.min(0) - 30, X.max(0) + 30
    qui = albero.query(shapely.box(lon0 + a[0] / kx, lat0 - b[1] / ky, lon0 + b[0] / kx, lat0 - a[1] / ky))
    if not len(qui): return print(f"{d['id']:12} fuori dal rilievo")
    U = shapely.unary_union([shapely.transform(R[i], lambda c: np.stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky], 1)).buffer(0.05) for i in qui]); shapely.prepare(U)
    T = np.gradient(X, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    w = misura(X, T, U); ok = ~np.isnan(w); n = np.arange(len(w))
    if ok.sum() < 20: return print(f"{d['id']:12} fuori dal rilievo")
    # i buchi fino a 70 m (incroci, piazze) si riempiono fra i due lati; oltre resta la larghezza di prima
    piena = np.interp(n, n[ok], w[ok]); prec = np.maximum.accumulate(np.where(ok, n, -10**6)); succ = np.minimum.accumulate(np.where(ok, n, 10**6)[::-1])[::-1]
    noto = ok | (succ - prec <= 70 / PASSO)
    vera = mobile(np.where(noto, piena, prima), 7, np.median)
    larg = np.clip(vera, MINIMA, MASSIMA)
    # case: non ci si allarga oltre il muro più vicino (dove si toccava già, resta com'era)
    case = shapely.unary_union([Polygon(e['p']).buffer(0) for e in d['edifici'] if len(e['p']) > 2])
    spazio = 2 * (shapely.distance(case, shapely.points(X)) - LIBERO)
    larg = np.minimum(larg, np.maximum(spazio, np.minimum(prima, larg)))
    # curve: raggio dell'asse su 8 m
    A, C = X[np.maximum(n - 2, 0)], X[np.minimum(n + 2, len(n) - 1)]
    u, v = X - A, C - X; ar = np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0])
    r = np.linalg.norm(u, axis=1) * np.linalg.norm(v, axis=1) * np.linalg.norm(C - A, axis=1) / np.maximum(2 * ar, 1e-6)
    r = mobile(np.where(r > 0, r, 1e6), 2, np.min)
    larg = np.where(r < 16, np.maximum(np.minimum(larg, np.maximum(2 * (r - 2), prima)), prima), larg)
    larg = mobile(mobile(larg, 2, np.min), 4, np.mean); larg = np.where(r < 16, np.maximum(larg, prima), larg)
    larg = np.maximum(larg, 4.8).round(1)
    # terreno: accanto al nuovo bordo non sporge sopra la strada (stessa regola di piste-rioni.py)
    t = d['terreno']; h = np.array(t['h'], float); gx, gz = np.meshgrid(t['x0'] + np.arange(t['nx']) * t['cella'], t['z0'] + np.arange(t['nz']) * t['cella'])
    G = np.stack([gx.ravel(), gz.ravel()], 1); giu = 0
    dist, idx = shapely.STRtree(shapely.points(X)).query_nearest(shapely.points(G), all_matches=False, return_distance=True)[::-1]
    j = np.empty(len(G), int); D = np.empty(len(G)); j[idx[0]] = idx[1]; D[idx[0]] = dist
    nuovo = np.where(D < larg[j] / 2 + 3, np.minimum(h, y[j] - 0.25), h)
    # nei tornanti il ramo di sotto può non essere il più vicino: vale il più basso fra quelli a portata
    vic = shapely.STRtree(shapely.points(G)).query(shapely.points(X), predicate='dwithin', distance=larg / 2 + 3)
    np.minimum.at(nuovo, vic[1], y[vic[0]] - 0.25)
    # fra due rami di un tornante a pochi metri l'uno dall'altro resterebbero punte di terra davanti al muro
    # di sostegno (Scena.sostegni): lì il terreno sta alla quota del ramo di sotto
    nuovo = np.minimum(nuovo, tra_rami(X, y, larg, G))
    # e se la maglia spunta ancora dall'asfalto si abbassano le quattro quote di quella cella
    nx, k = t['nx'], np.linspace(-0.5, 0.5, 7)[:, None]
    Q = np.concatenate([X + np.c_[-T[:, 1], T[:, 0]] * larg[:, None] * o for o in k]); qy = np.tile(y, 7)
    u, v = (Q[:, 0] - t['x0']) / t['cella'], (Q[:, 1] - t['z0']) / t['cella']; c = v.astype(int) * nx + u.astype(int); u, v = u % 1, v % 1
    for _ in range(6):
        A, B, C, E = nuovo[c], nuovo[c + nx], nuovo[c + nx + 1], nuovo[c + 1]
        su = np.where(u + v <= 1, A + (E - A) * u + (B - A) * v, C + (B - C) * (1 - u) + (E - C) * (1 - v)) > qy - 0.08
        if not su.any(): break
        for o in (0, 1, nx, nx + 1): np.minimum.at(nuovo, c[su] + o, qy[su] - 0.25)
    giu = int((nuovo < h - 0.01).sum())
    q = lambda v: '/'.join(f'{x:.1f}' for x in np.percentile(v, [10, 50, 90]))
    print(f"{d['id']:12} misurata {ok.mean():4.0%} | vera {q(w[ok])} | prima {q(prima)} | ora {q(larg)} | contro le case {(np.minimum(np.clip(vera, MINIMA, MASSIMA), 99) > larg + .5).mean():.0%} | terreno: {giu} nodi abbassati")
    if prova: return
    for p, l in zip(d['percorso'], larg): p[3] = float(l)
    t['h'] = [round(float(x), 1) for x in nuovo]
    json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('--dbgt', required=True); a.add_argument('--prova', action='store_true'); a.add_argument('tappe', nargs='*'); a = a.parse_args()
    R = tronchi(a.dbgt); albero = shapely.STRtree(R)
    for f in sorted(glob.glob(os.path.join(QUI, '*.json'))):
        n = os.path.basename(f)[:-5]
        if (not a.tappe or n in a.tappe) and 'percorso' in open(f).read(4000): tappa(f, R, albero, a.prova)
