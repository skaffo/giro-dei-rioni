#!/usr/bin/env python3
"""Il fondo vero della strada di gara: dove OpenStreetMap (via Overture) dice «paving_stones»
(porfido, cubetti, lastre) il gioco disegna la pietra invece dell'asfalto.

Legge public/piste/<tappa>.json e la cache Overture dei segmenti (la stessa di piste-rioni.py) e
aggiunge al JSON della tappa il campo
  "fondo": [[s0, s1, "pietra"], …]   tratti in metri dalla partenza
Va rifatto dopo ogni piste-rioni.py (che riscrive il JSON della tappa).

Uso:  python3 scripts/fondo-strade.py [cartella cache Overture] [tappa …]
"""
import json
import math
import os
import sys

import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
PIETRA = {'paving_stones', 'sett', 'cobblestone', 'unhewn_cobblestone'}


def superficie(sg):
    r = sg.get('road_surface') or []
    # la superficie che vale per la maggior parte del segmento
    migliore, lung = None, 0
    for v in r:
        a, b = (v.get('between') or [0, 1])
        if b - a > lung:
            migliore, lung = v.get('value'), b - a
    return migliore


def main():
    cache = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('OVERTURE_CACHE', 'ov')
    tappe = sys.argv[2:] or [t['id'] for t in json.load(open(os.path.join(PISTE, 'indice.json')))]
    segmenti = [s for s in json.load(open(os.path.join(cache, 'segmenti.json')))
                if s.get('subtype') == 'road' and s['geometry']['type'] == 'LineString']
    for tappa in tappe:
        f = os.path.join(PISTE, f'{tappa}.json')
        d = json.load(open(f))
        lat0, lon0 = d['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in d['percorso']])
        s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        # per ogni punto del percorso: il segmento più vicino e la sua superficie
        best = np.full(len(P), 1e9)
        pietra = np.zeros(len(P), bool)
        for sg in segmenti:
            c = np.array([((lo - lon0) * kx, -(la - lat0) * ky) for lo, la in sg['geometry']['coordinates']])
            if len(c) < 2:
                continue
            if (c[:, 0].max() < P[:, 0].min() - 20 or c[:, 0].min() > P[:, 0].max() + 20 or
                    c[:, 1].max() < P[:, 1].min() - 20 or c[:, 1].min() > P[:, 1].max() + 20):
                continue
            A, B = c[:-1], c[1:]
            AB = B - A
            l2 = np.maximum((AB ** 2).sum(1), 1e-9)
            t = np.clip(((P[:, None, :] - A[None]) * AB[None]).sum(2) / l2[None], 0, 1)
            Q = A[None] + t[..., None] * AB[None]
            dist = np.hypot(*(P[:, None, :] - Q).transpose(2, 0, 1)).min(1)
            meglio = dist < best
            best = np.where(meglio, dist, best)
            pietra = np.where(meglio, superficie(sg) in PIETRA, pietra)
        pietra &= best < 8
        tratti = []
        i = 0
        while i < len(P):
            if not pietra[i]:
                i += 1
                continue
            j = i
            while j + 1 < len(P) and pietra[j + 1]:
                j += 1
            if s[j] - s[i] >= 12:
                tratti.append([round(float(s[i]), 1), round(float(s[j]), 1), 'pietra'])
            i = j + 1
        d['fondo'] = tratti
        json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
        print(f'{tappa}: {len(tratti)} tratti di pietra, {sum(b - a for a, b, _ in tratti):.0f} m')


if __name__ == '__main__':
    main()
