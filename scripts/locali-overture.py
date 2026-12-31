#!/usr/bin/env python3
"""I bar, i caffè, le gelaterie, le pizzerie, i ristoranti e i pub veri lungo i percorsi, da Overture Maps
(tema places, licenza CDLA Permissive 2.0): quelli aperti, entro 40 m dal percorso.

Scrive public/piste/locali.json:   { "<tappa>": [[x, z, tipo], …] }
tipo: 0 bar, 1 caffè, 2 gelateria, 3 pizzeria, 4 ristorante, 5 pub. Il gioco mette insegna (la parola, non il nome
del locale), tenda e dehors con tavolini e ombrelloni sulla facciata più vicina (src/strada-viva.ts).

    python3 scripts/locali-overture.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
SORGENTE = os.path.expanduser('~/.cache/giro-lecco/places.json')
DENTRO = 40
TIPI = {'bar': 0, 'bar_tabac': 0, 'wine_bar': 0, 'cocktail_bar': 0, 'beer_bar': 5, 'dive_bar': 0,
        'cafe': 1, 'coffee_shop': 1, 'ice_cream_shop': 2, 'gelato_shop': 2, 'pizza_restaurant': 3,
        'restaurant': 4, 'italian_restaurant': 4, 'trattoria': 4, 'pub': 5, 'gastropub': 5}


def main():
    punti = []
    for f in json.load(open(SORGENTE)):
        if f.get('operating_status') in ('permanently_closed', 'temporarily_closed') or (f.get('confidence') or 0) < 0.5:
            continue
        t = (f.get('taxonomy') or {}).get('primary') or ''
        tipo = TIPI.get(t)
        if tipo is None and (f.get('basic_category') or '') == 'restaurant':
            tipo = 4
        if tipo is None or f['geometry']['type'] != 'Point':
            continue
        punti.append((*f['geometry']['coordinates'][:2], tipo))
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
        out = []
        for i in np.flatnonzero((X > P[:, 0].min() - DENTRO) & (X < P[:, 0].max() + DENTRO) & (Z > P[:, 1].min() - DENTRO) & (Z < P[:, 1].max() + DENTRO)):
            if np.hypot(P[:, 0] - X[i], P[:, 1] - Z[i]).min() < DENTRO:
                out.append([round(float(X[i]), 1), round(float(Z[i]), 1), int(A[i, 2])])
        if out:
            uscita[nome[:-5]] = out
            print(nome[:-5], len(out))
    with open(os.path.join(PISTE, 'locali.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
