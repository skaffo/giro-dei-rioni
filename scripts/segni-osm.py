#!/usr/bin/env python3
"""La segnaletica orizzontale vera lungo i percorsi, da OpenStreetMap (via Overture Maps, © OpenStreetMap contributors, ODbL).

- i tratti a senso unico: lì la riga di mezzo non c'è (in città, a Lecco, le vie a senso unico non hanno mezzeria);
- gli attraversamenti pedonali segnati (zebre): le strisce, in aggiunta a quelle che Mapillary ha visto nelle foto.

Legge le copie locali di Overture scaricate con scarica_overture() di piste-rioni.py:
~/.cache/giro-lecco/segmenti.json (transportation/segment) e ~/.cache/giro-lecco/infrastrutture.json (base/infrastructure),
e scrive public/piste/segni.json:

    { "<tappa>": { "unico": [[s0, s1], …], "strisce": [[x, z], …] } }

s in metri lungo il percorso, come Pista.S (distanza in pianta, punto dopo punto).

    python3 scripts/segni-osm.py
"""
import json, math, os
import numpy as np

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
CACHE = os.path.expanduser('~/.cache/giro-lecco')
CORTO = 25  # un senso unico più corto di così è un errore di aggancio: si ignora
VIE = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service'}


def senso_unico(f):
    for r in f.get('access_restrictions') or []:
        w = r.get('when') or {}
        if r.get('access_type') == 'denied' and w.get('heading') in ('backward', 'forward') and not w.get('mode') and not w.get('using'):
            return True
    return False


def segnato(tags):
    t = dict(tags or [])
    if t.get('crossing:markings', '') not in ('', 'no'):
        return True
    if t.get('crossing') in ('marked', 'zebra', 'uncontrolled', 'traffic_signals') or t.get('crossing_ref') == 'zebra':
        return t.get('crossing:markings') != 'no'
    return False


def main():
    strade = []
    for f in json.load(open(os.path.join(CACHE, 'segmenti.json'))):
        if f.get('subtype') != 'road' or f.get('class') not in VIE or f['geometry']['type'] != 'LineString':
            continue
        strade.append((senso_unico(f), np.array(f['geometry']['coordinates'])))
    passaggi = [f['geometry']['coordinates'] for f in json.load(open(os.path.join(CACHE, 'infrastrutture.json')))
                if f.get('class') == 'crossing' and f['geometry']['type'] == 'Point' and segnato(f.get('source_tags'))]
    uscita = {}
    for nome in sorted(os.listdir(PISTE)):
        if not nome.endswith('.json'):
            continue
        dati = json.load(open(os.path.join(PISTE, nome)))
        if not isinstance(dati, dict) or 'percorso' not in dati or 'origine' not in dati:
            continue  # indice, arredo, diario…: non sono piste
        tid = nome[:-5]
        lat0, lon0 = dati['origine']
        kx, ky = 111320 * math.cos(math.radians(lat0)), 110574
        P = np.array([[p[0], p[2]] for p in dati['percorso']]); W = np.array([p[3] for p in dati['percorso']])
        S = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(P, axis=0).T))])
        T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
        lo, hi = P.min(0) - 60, P.max(0) + 60
        # i segmenti vicini al percorso, in metri del gioco, spezzati in tratti a due punti
        A, B, U = [], [], []
        for unico, c in strade:
            q = np.column_stack([(c[:, 0] - lon0) * kx, -(c[:, 1] - lat0) * ky])
            if (q.max(0) < lo).any() or (q.min(0) > hi).any():
                continue
            A.append(q[:-1]); B.append(q[1:]); U.append(np.full(len(q) - 1, unico))
        unico = np.zeros(len(P), bool)
        if A:
            A, B, U = np.concatenate(A), np.concatenate(B), np.concatenate(U)
            D = B - A; L2 = np.maximum((D ** 2).sum(1), 1e-9); Dn = D / np.sqrt(L2)[:, None]
            for i, p in enumerate(P):
                t = np.clip(((p - A) * D).sum(1) / L2, 0, 1)
                d = np.hypot(*(A + D * t[:, None] - p).T)
                # la via giusta: vicina e nella stessa direzione del percorso (non quella che lo incrocia)
                buone = (d < W[i] / 2 + 4) & (np.abs((Dn * T[i]).sum(1)) > 0.8)
                if buone.any():
                    unico[i] = U[np.flatnonzero(buone)[np.argmin(d[buone])]]
        tratti, i = [], 0
        while i < len(P):
            if not unico[i]:
                i += 1; continue
            j = i
            while j + 1 < len(P) and unico[j + 1]:
                j += 1
            if S[j] - S[i] >= CORTO:
                tratti.append([round(float(S[i]), 1), round(float(S[j]), 1)])
            i = j + 1
        strisce = []
        for lon, lat in passaggi:
            x, z = (lon - lon0) * kx, -(lat - lat0) * ky
            d = np.hypot(P[:, 0] - x, P[:, 1] - z); i = int(np.argmin(d))
            if d[i] <= W[i] / 2 + 1.5 and all(math.hypot(x - a, z - b) > 6 for a, b in strisce):
                strisce.append([round(x, 2), round(z, 2)])
        if tratti or strisce:
            uscita[tid] = {'unico': tratti, 'strisce': strisce}
        print(f'{tid}: {sum(b - a for a, b in tratti):.0f} m a senso unico su {S[-1]:.0f}, {len(strisce)} strisce')
    with open(os.path.join(PISTE, 'segni.json'), 'w') as fh:
        json.dump(uscita, fh, separators=(',', ':'))


if __name__ == '__main__':
    main()
