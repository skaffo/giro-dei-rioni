#!/usr/bin/env python3
"""Gli alberi veri lungo i percorsi, da OpenStreetMap (via Overture Maps base/land, © OpenStreetMap contributors, ODbL).

Gli alberi mappati uno per uno (natural=tree) e i filari (natural=tree_row, un albero ogni 8 m) entro 70 m dal percorso.
Scrive public/piste/alberi.json:

    { "<tappa>": [[x, z, tipo], …] }      tipo: 0 latifoglia (o non detto), 1 conifera (leaf_type=needleleaved)

Il gioco li pianta lì al posto di quelli inventati (src/suolo.ts, piantaAlberi). La specie non si legge: quasi mai è mappata.

    python3 scripts/alberi-osm.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
CACHE = os.path.expanduser('~/.cache/giro-lecco')
DENTRO = 70


def main():
    punti = []  # lon, lat, tipo
    for f in json.load(open(os.path.join(CACHE, 'terre.json'))):
        if f.get('class') not in ('tree', 'tree_row'):
            continue
        tipo = 1 if dict(f.get('source_tags') or []).get('leaf_type') == 'needleleaved' else 0
        g = f['geometry']
        if g['type'] == 'Point':
            punti.append((*g['coordinates'][:2], tipo))
        elif g['type'] == 'LineString':
            c = g['coordinates']
            for (a, b), (e, d) in zip(c, c[1:]):
                l = math.hypot((e - a) * 77700, (d - b) * 110574); n = max(1, round(l / 8))
                for k in range(n + 1 if (e, d) == tuple(c[-1][:2]) else n):
                    punti.append((a + (e - a) * k / n, b + (d - b) * k / n, tipo))
    A = np.array(punti)
    uscita = {}
    for nome in sorted(os.listdir(PISTE)):
        if not nome.endswith('.json'):
            continue
        dati = json.load(open(os.path.join(PISTE, nome)))
        if not isinstance(dati, dict) or 'percorso' not in dati or 'origine' not in dati:
            continue
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']])
        X = (A[:, 0] - lon0) * kx; Z = -(A[:, 1] - lat0) * ky
        lo, hi = P.min(0) - DENTRO, P.max(0) + DENTRO
        sel = np.flatnonzero((X > lo[0]) & (X < hi[0]) & (Z > lo[1]) & (Z < hi[1]))
        out = []
        for i in sel:
            if np.hypot(P[:, 0] - X[i], P[:, 1] - Z[i]).min() < DENTRO:
                out.append([round(float(X[i]), 1), round(float(Z[i]), 1), int(A[i, 2])])
        if out:
            uscita[nome[:-5]] = out
        print(f'{nome[:-5]}: {len(out)} alberi')
    with open(os.path.join(PISTE, 'alberi.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
