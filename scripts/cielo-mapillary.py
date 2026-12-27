#!/usr/bin/env python3
"""Il cielo e i riflessi veri: una foto sferica (360°) di Mapillary scattata vicino all'arrivo.

Sceglie la panoramica più luminosa e recente entro 120 m dall'arrivo della tappa e la ruota
in modo che il nord della foto sia il nord del gioco, nel formato equirettangolare che usa
three.js. Il gioco la usa per i riflessi su auto e acqua e come sfondo del menu.

    public/piste/cielo-<tappa>.jpg
    public/piste/cielo.json   { tappa: { file, id, autore, data } }

Foto © il suo autore su Mapillary, CC BY-SA 4.0 (la versione ruotata ha la stessa licenza).

    MAPILLARY_TOKEN=MLY|... python3 scripts/cielo-mapillary.py [--cache cartella]
"""
import argparse
import importlib.util
import json
import math
import os
import time

import numpy as np
from PIL import Image

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
spec = importlib.util.spec_from_file_location('facciate', os.path.join(QUI, 'facciate-mapillary.py'))
F = importlib.util.module_from_spec(spec)
spec.loader.exec_module(F)

LARGO, ALTO = 2048, 1024


def raddrizza(img, foto, R, giro):
    """Dalla panoramica della fotocamera a quella del mondo (x est, y su, z sud), come la legge three.js."""
    u = (np.arange(LARGO) + 0.5) / LARGO
    v = 1 - (np.arange(ALTO) + 0.5) / ALTO
    U, V = np.meshgrid(u, v)
    phi = (U - 0.5) * 2 * np.pi
    lat = (V - 0.5) * np.pi
    x, y, z = np.cos(phi) * np.cos(lat), np.sin(lat), np.sin(phi) * np.cos(lat)
    enu = np.stack([x, -z, y], axis=-1)
    iu, iv, _ = F.proietta(foto, enu @ R.T)
    if giro:
        iu, iv = 1 - iu, 1 - iv
    return F.campiona(img, iu % 1.0, np.clip(iv, 0, 1))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--cache', default=os.path.expanduser('~/.cache/giro/mapillary'))
    a = ap.parse_args()
    mly = F.Mapillary(os.environ.get('MAPILLARY_TOKEN', ''), a.cache)
    uscita = {}
    adesso = time.time()
    for voce in json.load(open(os.path.join(PISTE, 'indice.json'))):
        tid = voce['id']
        dati = json.load(open(os.path.join(PISTE, f'{tid}.json')))
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        fx, _, fz, _ = dati['percorso'][-1]
        lon, lat = lon0 + fx / kx, lat0 - fz / ky
        d = 120
        bbox = (lon - d / kx, lat - d / ky, lon + d / kx, lat + d / ky)
        scelte = []
        for f in mly.immagini(bbox):
            if f.get('camera_type') not in ('spherical', 'equirectangular') or not f.get('computed_rotation'):
                continue
            R = F.rodrigues(f['computed_rotation'])
            if (R @ [0, 0, 1])[1] > -0.8:  # solo panoramiche dritte
                continue
            x, y = f['computed_geometry']['coordinates']
            dist = math.hypot((x - lon) * kx, (y - lat) * ky)
            anni = (adesso - f['captured_at'] / 1000) / (365 * 86400)
            scelte.append((dist / 20 + anni, f, R))
        scelte.sort(key=lambda t: t[0])
        migliore = None
        for _, f, R in scelte[:15]:
            img = mly.foto(f)
            if img is None:
                continue
            cielo = img[: img.shape[0] // 3]
            luce = cielo.mean()
            azzurro = (cielo[..., 2] > cielo[..., 0] + 10).mean()
            punti = luce / 255 + azzurro
            if luce > 110 and (migliore is None or punti > migliore[0]):
                migliore = (punti, f, R, img)
        if not migliore:
            print(f'{tid}: nessuna panoramica adatta')
            continue
        _, f, R, img = migliore
        tela = np.clip(raddrizza(img, f, R, False), 0, 255).astype(np.uint8)
        nome = f'cielo-{tid}.jpg'
        Image.fromarray(tela).save(os.path.join(PISTE, nome), quality=82, optimize=True, progressive=True)
        uscita[tid] = {'file': nome, 'id': f['id'], 'autore': (f.get('creator') or {}).get('username', ''),
                       'data': time.strftime('%Y-%m-%d', time.gmtime(f['captured_at'] / 1000))}
        print(f"{tid}: panoramica {f['id']} di {uscita[tid]['autore']} ({uscita[tid]['data']}), tra {len(scelte)}")
    with open(os.path.join(PISTE, 'cielo.json'), 'w') as fh:
        json.dump(uscita, fh, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
