#!/usr/bin/env python3
"""Diario di viaggio: i nomi delle vie percorse e una foto di strada vera per vie e porte.

Per ogni tappa già costruita (public/piste/<id>.json):
  - trova il nome di ogni tratto del percorso dai segmenti di Overture/OpenStreetMap
    (la cache scaricata da piste-rioni.py --scarica) e lo divide in vie;
  - per ogni via e ogni porta sceglie la foto di Mapillary più vicina, preferendo quelle
    recenti e le panoramiche a 360°.
Scrive public/piste/diario.json. Le foto restano su Mapillary (CC BY-SA 4.0): il gioco
le apre con MapillaryJS e cita sempre l'autore.

Serve il Client Token di Mapillary in MAPILLARY_TOKEN (non va mai scritto nel codice).

    MAPILLARY_TOKEN=MLY|... python3 scripts/diario-strade.py --cache /percorso/cache
"""
import argparse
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
RAGGIO_PORTA = 60  # metri
VIA_MINIMA = 40  # tratti più corti non diventano una via a sé


class Proiezione:
    """La stessa di piste-rioni.py: x verso est, z verso sud, in metri."""

    def __init__(self, lat0, lon0):
        self.lon0, self.lat0 = lon0, lat0
        self.kx = 111320 * math.cos(math.radians(lat0))
        self.ky = 110574

    def xy(self, lon, lat):
        return (lon - self.lon0) * self.kx, -(lat - self.lat0) * self.ky

    def ll(self, x, z):
        return self.lon0 + x / self.kx, self.lat0 - z / self.ky


def nome_a(seg, t):
    """Nome del segmento nel punto t (0…1): Overture dà nomi diversi a pezzi diversi."""
    nomi = seg.get('names') or {}
    for r in nomi.get('rules') or []:
        a, b = r.get('between') or (0, 1)
        if a <= t <= b and r.get('value'):
            return r['value']
    # le provinciali fuori dai paesi non hanno nome di via: vale quello della strada
    return nomi.get('primary') or next((r['name'] for r in seg.get('routes') or [] if r.get('name')), None)


def nomi_vie(dati, segmenti, pr):
    P = np.array([[p[0], p[2]] for p in dati['percorso']])
    passo = dati['lunghezza'] / max(1, len(P) - 1)
    x0, z0 = P.min(0) - 50
    x1, z1 = P.max(0) + 50
    migliore = np.full(len(P), 12.0)  # oltre 12 m dalla strada il nome non vale
    nomi = [None] * len(P)
    for sg in segmenti:
        if sg.get('subtype') != 'road' or not nome_a(sg, 0.5):
            continue
        Q = np.array([pr.xy(*c[:2]) for c in sg['geometry']['coordinates']])
        if Q[:, 0].max() < x0 or Q[:, 0].min() > x1 or Q[:, 1].max() < z0 or Q[:, 1].min() > z1:
            continue
        lung = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]
        tot = max(lung[-1], 1e-6)
        for k in range(len(Q) - 1):
            a, b = Q[k], Q[k + 1]
            ab = b - a
            l2 = max(ab @ ab, 1e-9)
            t = np.clip(((P - a) @ ab) / l2, 0, 1)
            d = np.hypot(*(P - (a + t[:, None] * ab)).T)
            for i in np.nonzero(d < migliore)[0]:
                migliore[i] = d[i]
                nomi[i] = nome_a(sg, (lung[k] + t[i] * math.sqrt(l2)) / tot)
    # buchi brevi (incroci) prendono il nome dei vicini, poi si raggruppa in vie
    for i in range(1, len(nomi)):
        if nomi[i] is None:
            nomi[i] = nomi[i - 1]
    vie = []
    for i, n in enumerate(nomi):
        if vie and vie[-1]['nome'] == n:
            vie[-1]['s1'] = round(i * passo, 1)
        else:
            vie.append({'nome': n, 's0': round(i * passo, 1), 's1': round(i * passo, 1)})
    vie = [v for v in vie if v['nome'] and v['s1'] - v['s0'] >= VIA_MINIMA]
    # due pezzi della stessa via separati da un tratto corto tornano una via sola
    unite = []
    for v in vie:
        if unite and unite[-1]['nome'] == v['nome']:
            unite[-1]['s1'] = v['s1']
        else:
            unite.append(v)
    return unite, P, passo


def cerca(lat, lon, raggio, token):
    if not token:  # senza token restano i nomi delle vie, senza foto
        return []
    dlat = raggio / 110574
    dlon = raggio / (111320 * math.cos(math.radians(lat)))
    q = urllib.parse.urlencode({
        'fields': 'id,captured_at,computed_geometry,is_pano,creator',
        'bbox': f'{lon - dlon},{lat - dlat},{lon + dlon},{lat + dlat}',
        'limit': 200,
    })
    req = urllib.request.Request(f'https://graph.mapillary.com/images?{q}')
    if token:
        req.add_header('Authorization', f'OAuth {token}')
    for prova in range(3):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return [f for f in json.load(r).get('data', []) if f.get('computed_geometry')]
        except Exception as e:  # rete lenta o limite di richieste: si riprova
            print(f'    Mapillary: {e}, riprovo', file=sys.stderr)
            time.sleep(3 * (prova + 1))
    return []


def scegli(foto, lat, lon, adesso):
    def punteggio(f):
        x, y = f['computed_geometry']['coordinates']
        d = math.hypot((x - lon) * 111320 * math.cos(math.radians(lat)), (y - lat) * 110574)
        anni = (adesso - f['captured_at'] / 1000) / (365 * 86400)
        return d + 6 * anni - (15 if f.get('is_pano') else 0)
    if not foto:
        return None
    f = min(foto, key=punteggio)
    return {
        'id': f['id'],
        'autore': (f.get('creator') or {}).get('username', ''),
        'data': time.strftime('%Y-%m-%d', time.gmtime(f['captured_at'] / 1000)),
        'pano': bool(f.get('is_pano')),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--cache', required=True, help='cartella con segmenti.json (vedi piste-rioni.py --scarica)')
    ap.add_argument('--solo', nargs='*', help='solo queste piste (anche le prove dei rally); le altre restano come sono')
    ap.add_argument('--senza-foto', action='store_true', help='solo i nomi delle vie, senza chiedere a Mapillary')
    a = ap.parse_args()
    token = os.environ.get('MAPILLARY_TOKEN', '')
    segmenti = json.load(open(os.path.join(a.cache, 'segmenti.json')))
    indice = json.load(open(os.path.join(PISTE, 'indice.json')))
    tappe = {t['id']: t for t in json.load(open(os.path.join(QUI, 'tappe.json')))}
    adesso = time.time()
    uscita = {}
    if a.solo:
        uscita = json.load(open(os.path.join(PISTE, 'diario.json')))
        indice = [{'id': i} for i in a.solo]
        tappe |= {s['id']: s for r in json.load(open(os.path.join(QUI, 'rally.json'))) for p in r['prove'] for s in p['settori']}
    for voce in indice:
        tid = voce['id']
        dati = json.load(open(os.path.join(PISTE, f'{tid}.json')))
        pr = Proiezione(*dati['origine'])
        vie, P, passo = nomi_vie(dati, segmenti, pr)
        print(f'{tid}: ' + ' → '.join(f"{v['nome']} ({v['s1'] - v['s0']:.0f} m)" for v in vie))
        porte = {}
        if not a.senza_foto:
            for v in vie:
                i = int((v['s0'] + v['s1']) / 2 / passo)
                lon, lat = pr.ll(*P[min(i, len(P) - 1)])
                raggio = min(80, max(25, (v['s1'] - v['s0']) / 3))
                v['foto'] = scegli(cerca(lat, lon, raggio, token), lat, lon, adesso)
            for p in tappe[tid]['porte']:
                f = scegli(cerca(p['lat'], p['lon'], RAGGIO_PORTA, token), p['lat'], p['lon'], adesso)
                if f:
                    porte[p['nome']] = f
            senza = [v['nome'] for v in vie if not v.get('foto')] + \
                [p['nome'] for p in tappe[tid]['porte'] if p['nome'] not in porte]
            if senza:
                print('  senza foto: ' + ', '.join(senza))
        uscita[tid] = {'vie': vie, 'porte': porte}
    dest = os.path.join(PISTE, 'diario.json')
    with open(dest, 'w') as fh:
        json.dump(uscita, fh, ensure_ascii=False, indent=1)
    print('scritto', os.path.normpath(dest))


if __name__ == '__main__':
    main()
