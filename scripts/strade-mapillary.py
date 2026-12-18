#!/usr/bin/env python3
"""L'arredo vero delle strade, dagli oggetti che Mapillary riconosce nelle foto.

Mapillary trova nelle foto di strada lampioni, cartelli, semafori, strisce pedonali,
insegne dei negozi, panchine, cestini… e li mette in mappa. Per ogni tappa già costruita
(public/piste/<id>.json) questo script prende quelli entro 30 m dal percorso, li porta
nelle coordinate del gioco e scrive public/piste/arredo.json:

    { "<tappa>": [[tipo, x, z, angolo], …] }

angolo è la direzione in cui guarda il cartello (radianti, come θ delle auto) o null.
Dati © Mapillary, CC BY-SA 4.0.

    MAPILLARY_TOKEN=MLY|... python3 scripts/strade-mapillary.py
"""
import json
import math
import os
import sys
import time
import urllib.parse
import urllib.request

import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
DISTANZA = 30  # metri dal bordo della strada

# dal nome di Mapillary al tipo del gioco (il primo prefisso che combacia vince)
TIPI = [
    ('object--street-light', 'lampione'),
    ('object--traffic-light', 'semaforo'),
    ('marking--discrete--crosswalk-zebra', 'strisce'),
    ('marking--discrete--arrow--left', 'freccia-sx'),
    ('marking--discrete--arrow--right', 'freccia-dx'),
    ('marking--discrete--arrow--straight', 'freccia'),
    ('marking--discrete--stop-line', 'linea-stop'),
    ('marking--discrete--give-way', 'triangoli'),
    ('object--manhole', 'tombino'),
    ('object--catch-basin', 'tombino'),
    ('object--sign--store', 'insegna'),
    ('object--bench', 'panchina'),
    ('object--trash-can', 'cestino'),
    ('object--bike-rack', 'rastrelliera'),
    ('object--fire-hydrant', 'idrante'),
    ('object--mailbox', 'buca'),
    ('object--support--utility-pole', 'palo'),
    ('object--junction-box', 'centralina'),
    ('object--traffic-cone', 'cono'),
    ('regulatory--yield', 'precedenza'),
    ('regulatory--stop', 'stop'),
    ('regulatory--no-entry', 'senso-vietato'),
    ('regulatory--no-parking', 'sosta'),
    ('regulatory--no-stopping', 'sosta'),
    ('regulatory--keep', 'obbligo'),
    ('regulatory--roundabout', 'obbligo'),
    ('regulatory--one-way', 'obbligo'),
    ('regulatory--turn', 'obbligo'),
    ('regulatory--go-straight', 'obbligo'),
    ('regulatory--pass-on', 'obbligo'),
    ('regulatory--', 'divieto'),
    ('warning--', 'pericolo'),
    ('information--pedestrians-crossing', 'pedoni'),
    ('information--parking', 'parcheggio'),
    ('object--traffic-sign--information-parking', 'parcheggio'),
    ('information--', 'indicazione'),
    ('object--traffic-sign--direction', 'indicazione'),
    ('object--traffic-sign--front', 'cartello'),
    ('object--traffic-sign--back', 'retro'),
    ('complementary--', 'cartello'),
]


def tipo_di(valore):
    for prefisso, tipo in TIPI:
        if valore.startswith(prefisso):
            return tipo
    return None


def scarica(bbox, token):
    """Gli oggetti di un riquadro; quelli troppo fitti si chiedono a pezzi più piccoli."""
    lon0, lat0, lon1, lat1 = bbox
    q = urllib.parse.urlencode({
        'fields': 'id,object_value,geometry,aligned_direction',
        'bbox': f'{lon0},{lat0},{lon1},{lat1}', 'limit': 2000,
    })
    req = urllib.request.Request(f'https://graph.mapillary.com/map_features?{q}')
    if token:
        req.add_header('Authorization', f'OAuth {token}')
    for prova in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                dati = json.load(r).get('data', [])
            break
        except Exception as e:
            print(f'    Mapillary: {e}, riprovo', file=sys.stderr)
            time.sleep(4 * (prova + 1))
    else:
        return []
    if len(dati) >= 2000 and (lon1 - lon0) > 0.001:
        mx, my = (lon0 + lon1) / 2, (lat0 + lat1) / 2
        return [f for b in [(lon0, lat0, mx, my), (mx, lat0, lon1, my), (lon0, my, mx, lat1), (mx, my, lon1, lat1)]
                for f in scarica(b, token)]
    return dati


def main():
    token = os.environ.get('MAPILLARY_TOKEN', '')
    indice = json.load(open(os.path.join(PISTE, 'indice.json')))
    uscita = {}
    for voce in indice:
        tid = voce['id']
        dati = json.load(open(os.path.join(PISTE, f'{tid}.json')))
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']])
        W = np.array([p[3] for p in dati['percorso']])
        x0, z0 = P.min(0) - DISTANZA - 20
        x1, z1 = P.max(0) + DISTANZA + 20
        bbox = (lon0 + x0 / kx, lat0 - z1 / ky, lon0 + x1 / kx, lat0 - z0 / ky)
        oggetti, conta = [], {}
        visti = set()
        for f in scarica(bbox, token):
            if f['id'] in visti:
                continue
            visti.add(f['id'])
            t = tipo_di(f.get('object_value', ''))
            if not t:
                continue
            lon, lat = f['geometry']['coordinates']
            x, z = (lon - lon0) * kx, -(lat - lat0) * ky
            d = np.hypot(P[:, 0] - x, P[:, 1] - z)
            i = int(np.argmin(d))
            if d[i] > W[i] / 2 + DISTANZA:
                continue
            a = f.get('aligned_direction')
            # Mapillary: gradi dal nord in senso orario → θ del gioco (0 = verso sud, +x = est)
            ang = None if a is None else round(math.pi - math.radians(a), 3)
            oggetti.append([t, round(x, 2), round(z, 2), ang])
            conta[t] = conta.get(t, 0) + 1
        print(f'{tid}: {len(oggetti)} oggetti · ' + ', '.join(f'{k} {v}' for k, v in sorted(conta.items(), key=lambda kv: -kv[1])))
        uscita[tid] = oggetti
    dest = os.path.join(PISTE, 'arredo.json')
    with open(dest, 'w') as fh:
        json.dump(uscita, fh, ensure_ascii=False, separators=(',', ':'))
    print('scritto', os.path.normpath(dest))


if __name__ == '__main__':
    main()
