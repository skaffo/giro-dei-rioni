#!/usr/bin/env python3
"""Gli elettrodotti veri attorno ai percorsi, da OpenStreetMap (via Overture Maps base/infrastructure, © OpenStreetMap
contributors, ODbL): le linee (power=line, minor_line) con i loro sostegni, tralicci (power=tower) o pali (power=pole).

Scrive public/piste/elettrodotti.json:

    { "<tappa>": [[tipo, [x0, z0, x1, z1, …]], …] }

    tipo: 380, 220, 132 (kV: alta tensione su tralicci, dal tag voltage o, se manca, 132 dove ci sono tralicci)
          15 (media tensione su pali)

Ogni vertice della linea è un sostegno (in OSM la linea passa per i tralicci). Si tengono i pezzi entro 700 m dal
percorso: le linee alte si vedono da lontano, sui versanti.

    python3 scripts/elettrodotti-osm.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
SORGENTE = os.path.expanduser('~/.cache/giro-lecco/infrastrutture.json')
DENTRO = 700


def main():
    I = json.load(open(SORGENTE))
    tralicci = {tuple(round(v, 6) for v in f['geometry']['coordinates'][:2]) for f in I if f.get('class') == 'power_tower'}
    linee = []
    for f in I:
        if f.get('class') not in ('power_line', 'minor_line') or f['geometry']['type'] != 'LineString':
            continue
        c = f['geometry']['coordinates']
        t = dict(f.get('source_tags') or [])
        try:
            kv = max(int(v) for v in t.get('voltage', '').split(';') if v.strip().isdigit()) // 1000
        except ValueError:
            kv = 0
        su = sum(tuple(round(v, 6) for v in p[:2]) in tralicci for p in c) / len(c)
        if f.get('class') == 'minor_line' or (kv and kv < 60) or (not kv and su < 0.5):
            tipo = 15
        else:
            tipo = 380 if kv >= 380 else 220 if kv >= 220 else 132
        linee.append((tipo, np.array([p[:2] for p in c])))
    uscita = {}
    for nome in sorted(os.listdir(PISTE)):
        if not nome.endswith('.json'):
            continue
        dati = json.load(open(os.path.join(PISTE, nome)))
        if not isinstance(dati, dict) or 'percorso' not in dati or 'origine' not in dati:
            continue
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']])[::3]
        lo, hi = P.min(0) - DENTRO, P.max(0) + DENTRO
        out = []
        for tipo, c in linee:
            q = np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky])
            if (q.max(0) < lo).any() or (q.min(0) > hi).any():
                continue
            vicino = np.hypot(P[None, :, 0] - q[:, None, 0], P[None, :, 1] - q[:, None, 1]).min(1) < DENTRO
            # un vertice in più a ogni capo del pezzo: la campata che esce dalla zona si vede intera
            tieni = vicino.copy(); tieni[1:] |= vicino[:-1]; tieni[:-1] |= vicino[1:]
            pezzo = []
            for p, ok in zip(q, tieni):
                if ok:
                    pezzo.append(p)
                else:
                    if len(pezzo) > 1: out.append([tipo, [round(float(v), 1) for p2 in pezzo for v in p2]])
                    pezzo = []
            if len(pezzo) > 1:
                out.append([tipo, [round(float(v), 1) for p2 in pezzo for v in p2]])
        if out:
            uscita[nome[:-5]] = out
            print(f'{nome[:-5]}: ' + ', '.join(f'{t} kV {sum(len(l[1]) // 2 for l in out if l[0] == t)}' for t in (380, 220, 132, 15) if any(l[0] == t for l in out)))
    with open(os.path.join(PISTE, 'elettrodotti.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
