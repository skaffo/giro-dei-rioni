#!/usr/bin/env python3
"""Le rotte vere dei battelli di linea sul lago, da OpenStreetMap (route=ferry, via Overture Maps
transportation/segment, subtype water; © OpenStreetMap contributors, ODbL): Lecco – Valmadrera, Lecco – Abbadia,
Lecco – Mandello, Onno – Lecco, Bellagio – Onno…, ognuna da un pontile all'altro.

Scrive public/piste/battelli.json:   { "<tappa>": [{"nome": "...", "p": [x0, z0, x1, z1, …]}, …] }
con le rotte che passano entro 4 km dal percorso. Il gioco ci fa andare avanti e indietro i battelli (src/lago.ts).

    python3 scripts/battelli-osm.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
SORGENTE = os.path.expanduser('~/.cache/giro-lecco/segmenti.json')
DENTRO = 4000


def main():
    rotte = [((s.get('names') or {}).get('primary') or 'battello', np.array(s['geometry']['coordinates']))
             for s in json.load(open(SORGENTE)) if s.get('subtype') == 'water' and s['geometry']['type'] == 'LineString']
    uscita = {}
    for nome in sorted(os.listdir(PISTE)):
        if not nome.endswith('.json'):
            continue
        dati = json.load(open(os.path.join(PISTE, nome)))
        if not isinstance(dati, dict) or 'percorso' not in dati or 'origine' not in dati or dati.get('acqua') is None:
            continue
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']])[::10]
        out = []
        for n, c in rotte:
            q = np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky])
            d = np.hypot(P[None, :, 0] - q[:, None, 0], P[None, :, 1] - q[:, None, 1]).min()
            if d < DENTRO:
                out.append((d, {'nome': n, 'p': [round(float(v), 1) for p in q for v in p]}))
        if out:
            uscita[nome[:-5]] = [o for _, o in sorted(out, key=lambda o: o[0])]
            print(nome[:-5], ', '.join(o['nome'] for _, o in sorted(out, key=lambda o: o[0])))
    with open(os.path.join(PISTE, 'battelli.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
