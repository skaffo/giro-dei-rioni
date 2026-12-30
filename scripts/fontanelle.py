#!/usr/bin/env python3
"""Le fontanelle vere lungo i percorsi, da Overture Maps (tema base, infrastructure: drinking_water e fountain,
che vengono da OpenStreetMap, © OpenStreetMap contributors, ODbL).

Legge la copia locale scaricata con scarica_overture('base/type=infrastructure', …) di piste-rioni.py
(~/.cache/giro-lecco/infrastrutture.json) e scrive public/piste/fontane.json:

    { "<tappa>": [[tipo, x, z, null], …] }   tipo: 'fontanella' (da bere) o 'vasca' (fontana in piazza)

    python3 scripts/fontanelle.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
SORGENTE = os.path.expanduser('~/.cache/giro-lecco/infrastrutture.json')
DISTANZA = 18  # metri dal bordo della strada: oltre, dalla macchina non si vedono


def main():
    punti = []
    for f in json.load(open(SORGENTE)):
        c = (f.get('subtype'), f.get('class'))
        tipo = 'fontanella' if c == ('water', 'drinking_water') else 'vasca' if c == ('water', 'fountain') else None
        g = f['geometry']
        if not tipo or g['type'] != 'Point':
            continue
        punti.append((tipo, g['coordinates'][0], g['coordinates'][1]))
    uscita = {}
    for voce in json.load(open(os.path.join(PISTE, 'indice.json'))):
        tid = voce['id']
        dati = json.load(open(os.path.join(PISTE, f'{tid}.json')))
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']])
        W = np.array([p[3] for p in dati['percorso']])
        lista = []
        for tipo, lon, lat in punti:
            x, z = (lon - lon0) * kx, -(lat - lat0) * ky
            d = np.hypot(P[:, 0] - x, P[:, 1] - z)
            i = int(np.argmin(d))
            if d[i] <= W[i] / 2 + DISTANZA:
                lista.append([tipo, round(x, 2), round(z, 2), None])
        if lista:
            uscita[tid] = lista
            print(f'{tid}: ' + ', '.join(f'{t} {sum(1 for o in lista if o[0] == t)}' for t in ('fontanella', 'vasca')))
    with open(os.path.join(PISTE, 'fontane.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
