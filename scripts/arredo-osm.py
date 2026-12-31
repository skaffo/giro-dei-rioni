#!/usr/bin/env python3
"""L'arredo vero lungo i percorsi da OpenStreetMap (via Overture Maps, tema base/infrastructure; © OpenStreetMap contributors, ODbL):
idranti, panchine, cestini, fermate dell'autobus (con la pensilina dove c'è davvero), e le recinzioni, i muretti e le siepi.

Legge ~/.cache/giro-lecco/infrastrutture.json (scarica_overture('base/type=infrastructure', …) di piste-rioni.py)
e scrive public/piste/osm.json:

    { "<tappa>": { "punti": [[tipo, x, z, null], …], "linee": [[tipo, altezza, [x0, z0, x1, z1, …]], …],
                   "aree": [["parcheggio", [x0, z0, x1, z1, …]], …] } }

    tipi dei punti: idrante, panchina, panchina-pietra, cestino, fermata, pensilina, semaforo, lampione
    tipi delle linee: muro (pietra), muro-cemento, rete (rete metallica), staccionata (legno), ringhiera, siepe
    aree: i parcheggi all'aperto (amenity=parking, non sotterranei, a più piani o sui tetti) entro 60 m dalla strada

    python3 scripts/arredo-osm.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
SORGENTE = os.path.expanduser('~/.cache/giro-lecco/infrastrutture.json')
VICINO_PUNTI = 14   # metri dal bordo della strada: oltre, dalla macchina non si notano
VICINO_LINEE = 30   # le recinzioni si vedono anche più in là
VICINO_AREE = 60
COPERTI = {'underground', 'multi-storey', 'rooftop', 'garage_boxes'}


def tags(f):
    return dict(f.get('source_tags') or [])


def punto(f):
    c, t = f.get('class'), tags(f)
    if c == 'fire_hydrant':
        return 'idrante' if t.get('fire_hydrant:type', 'pillar') == 'pillar' else None
    if c == 'bench':
        return 'panchina-pietra' if t.get('material') in ('stone', 'concrete') or t.get('backrest') == 'no' else 'panchina'
    if c == 'waste_basket':
        return 'cestino'
    if c == 'bus_stop':
        return 'pensilina' if t.get('shelter') == 'yes' else 'fermata'
    if c == 'traffic_signals':
        return 'semaforo'
    if c == 'street_lamp' and t.get('lamp_mount') != 'wall':
        return 'lampione'
    return None


def linea(f):
    c, t = f.get('class'), tags(f)
    h = f.get('height')
    try:
        h = float(h or t.get('height', '').replace('m', '').strip() or 0) or None
    except ValueError:
        h = None
    if c == 'wall':
        cem = t.get('material') == 'concrete' or t.get('wall') == 'concrete'
        return ('muro-cemento' if cem else 'muro'), min(h or 1.1, 2.5)
    if c == 'hedge':
        return 'siepe', min(h or 1.5, 3)
    if c == 'fence':
        ft, mat = t.get('fence_type', ''), t.get('material', '')
        if ft in ('wood', 'post_and_rail', 'split_rail', 'pole') or mat == 'wood':
            return 'staccionata', min(h or 1.1, 2)
        if ft in ('railing', 'metal', 'bars') or mat == 'metal':
            return 'ringhiera', min(h or 1.2, 2.2)
        return 'rete', min(h or 1.6, 2.5)
    return None


def main():
    punti, linee, aree = [], [], []
    for f in json.load(open(SORGENTE)):
        g = f['geometry']
        if f.get('class') == 'parking' and g['type'] == 'Polygon' and tags(f).get('parking') not in COPERTI and tags(f).get('access') not in ('private',):
            aree.append(np.array(g['coordinates'][0]))
            continue
        if g['type'] == 'Point':
            t = punto(f)
            if t:
                punti.append((t, *g['coordinates']))
        elif g['type'] == 'LineString':
            t = linea(f)
            if t:
                linee.append((*t, np.array(g['coordinates'])))
    uscita = {}
    for nome in sorted(os.listdir(PISTE)):
        if not nome.endswith('.json'):
            continue
        dati = json.load(open(os.path.join(PISTE, nome)))
        if not isinstance(dati, dict) or 'percorso' not in dati or 'origine' not in dati:
            continue
        tid = nome[:-5]
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']]); W = np.array([p[3] for p in dati['percorso']])
        lo, hi = P.min(0) - 60, P.max(0) + 60

        def bordo(q):
            """distanza di ogni punto q (n×2) dal bordo della strada"""
            d = np.hypot(P[None, :, 0] - q[:, None, 0], P[None, :, 1] - q[:, None, 1]) - W[None, :] / 2
            return d.min(1)

        lp = []
        for t, lon, lat in punti:
            x, z = (lon - lon0) * kx, -(lat - lat0) * ky
            if not (lo[0] < x < hi[0] and lo[1] < z < hi[1]):
                continue
            if bordo(np.array([[x, z]]))[0] <= VICINO_PUNTI:
                lp.append([t, round(x, 2), round(z, 2), None])
        ll = []
        for t, h, c in linee:
            q = np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky])
            if (q.max(0) < lo).any() or (q.min(0) > hi).any():
                continue
            # ogni lato lungo diviso in passi di 3 m, così si può tagliare dove si allontana dalla strada
            fitto = [q[0]]
            for a, b in zip(q[:-1], q[1:]):
                k = max(1, int(np.ceil(np.hypot(*(b - a)) / 3)))
                fitto += [a + (b - a) * (i / k) for i in range(1, k + 1)]
            fitto = np.array(fitto)
            dentro = bordo(fitto) <= VICINO_LINEE
            pezzo = []
            for p, ok in zip(fitto, dentro):
                if ok:
                    pezzo.append(p)
                elif pezzo:
                    if len(pezzo) > 1: ll.append([t, round(h, 2), [round(float(v), 2) for p2 in pezzo for v in p2]])
                    pezzo = []
            if len(pezzo) > 1:
                ll.append([t, round(h, 2), [round(float(v), 2) for p2 in pezzo for v in p2]])
        la = []
        for c in aree:
            q = np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky])
            if (q.max(0) < lo).any() or (q.min(0) > hi).any():
                continue
            area = 0.5 * abs(np.dot(q[:-1, 0], q[1:, 1]) - np.dot(q[1:, 0], q[:-1, 1]))
            if area < 60 or area > 25000 or bordo(q).min() > VICINO_AREE:
                continue
            la.append(['parcheggio', [round(float(v), 2) for p2 in q[:-1] for v in p2]])
        if lp or ll or la:
            uscita[tid] = {'punti': lp, 'linee': ll, 'aree': la}
            metri = sum(sum(math.hypot(l[2][i + 2] - l[2][i], l[2][i + 3] - l[2][i + 1]) for i in range(0, len(l[2]) - 2, 2)) for l in ll)
            print(f'{tid}: {len(lp)} punti, {metri:.0f} m di recinti, {len(la)} parcheggi')
    with open(os.path.join(PISTE, 'osm.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
