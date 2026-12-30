#!/usr/bin/env python3
"""Cerca, sulle strade vere di un rione, i giri più belli da correre: tante curve, pochi rettilinei lunghi, davanti alle
chiese e ai luoghi che la tappa ha già. Non cambia niente: stampa i candidati coi loro passaggi (da copiare in
scripts/tappe.json) e disegna una mappa per sceglierli a occhio.

    python3 scripts/cerca-giri.py --cache ~/.cache/giro-lecco santostefano bonacina maggianico chiuso

Il percorso si fa solo per strade che esistono e che una macchina può fare (le stesse classi delle tappe); le strade
senza nome, i vicoli sotto i 4 m e i parcheggi restano fuori. Per ogni rione si provano decine di migliaia di
passeggiate a caso (con la preferenza per le strade che girano) e si tengono le migliori, diverse fra loro.
"""
import argparse, json, math, os, random, sys
import importlib.util

QUI = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('pr', os.path.join(QUI, 'piste-rioni.py'))
pr = importlib.util.module_from_spec(spec); spec.loader.exec_module(pr)


def metri(lat0):
    k = math.cos(math.radians(lat0))
    return lambda lon, lat: ((lon - pr.LECCO[0]) * 111320 * k, (lat - pr.LECCO[1]) * 110574)


def svolta(pts, passo=8.0):
    """gradi di svolta per km, rettilineo più lungo, numero di curve (oltre 35° in 30 m) di una polilinea in metri"""
    # ricampiona
    L = [0.0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + math.dist(a, b))
    if L[-1] < 50: return 0, L[-1], 0, L[-1]
    q, i, s = [], 0, 0.0
    while s <= L[-1]:
        while L[i + 1] < s: i += 1
        t = (s - L[i]) / max(L[i + 1] - L[i], 1e-6)
        q.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t)); s += passo
    h = [math.atan2(b[1] - a[1], b[0] - a[0]) for a, b in zip(q, q[1:])]
    d = [(b - a + math.pi) % (2 * math.pi) - math.pi for a, b in zip(h, h[1:])]
    tot = sum(abs(x) for x in d)
    run = best = 0.0
    for x in d:
        if abs(x) < math.radians(2.5): run += passo; best = max(best, run)
        else: run = 0.0
    curve, j, w = 0, 0, max(1, int(30 / passo))
    while j < len(d):
        if abs(sum(d[j:j + w])) > math.radians(35): curve += 1; j += w + 1
        else: j += 1
    return math.degrees(tot) / (L[-1] / 1000), best, curve, L[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', required=True)
    ap.add_argument('--prove', type=int, default=40000)
    ap.add_argument('--raggio', type=float, default=750)
    ap.add_argument('--da', type=float, default=1700); ap.add_argument('--a', type=float, default=2600)
    ap.add_argument('--uscita', default='/tmp/giri')
    ap.add_argument('tappe', nargs='+')
    a = ap.parse_args()
    os.makedirs(a.uscita, exist_ok=True)
    TAPPE = {t['id']: t for t in json.load(open(os.path.join(QUI, 'tappe.json')))}
    segmenti = json.load(open(os.path.join(a.cache, 'segmenti.json')))
    coord, archi = pr.grafo_strade(segmenti, pr.CLASSI_GUIDABILI)
    xy = metri(45.85)
    P = [xy(*c) for c in coord]

    for tid in a.tappe:
        t = TAPPE[tid]
        wp = t['passaggi']
        luoghi = [xy(p['lon'], p['lat']) for p in t.get('porte', []) if 'lat' in p]
        cx = sum(xy(p[1], p[0])[0] for p in wp) / len(wp); cz = sum(xy(p[1], p[0])[1] for p in wp) / len(wp)
        partenza = pr.nodo_vicino(coord, wp[0][1], wp[0][0], archi, wp[0][2] if len(wp[0]) > 2 else None)
        # la tappa di adesso, per confronto
        nodi = []
        for p1, p2 in zip(wp, wp[1:]):
            u = pr.nodo_vicino(coord, p1[1], p1[0], archi, p1[2] if len(p1) > 2 else None)
            v = pr.nodo_vicino(coord, p2[1], p2[0], archi, p2[2] if len(p2) > 2 else None)
            n, _ = pr.percorso_minimo(coord, archi, u, v)
            nodi += n[1:] if nodi else n
        ora = svolta([P[i] for i in nodi])
        dentro = lambda i: math.hypot(P[i][0] - cx, P[i][1] - cz) < a.raggio
        buono = lambda info: info['nome'] and info['larg'] >= 4.0
        # partenze possibili: quella di adesso e i nodi su strade con nome vicino ai luoghi della tappa
        starts = [partenza] + [pr.nodo_vicino(coord, *pr_ll(l)) for l in []]
        rnd = random.Random(7)
        migliori = []
        for k in range(a.prove):
            u = starts[0] if k % 3 else rnd.choice([i for i in range(len(P)) if dentro(i)] or [partenza])
            path, usati, L, h0 = [u], set(), 0.0, None
            fatte, via = set(), None  # in una via si entra una volta sola: niente zigzag avanti e indietro fra gli stessi isolati
            while L < a.a:
                scelte = []
                for v, w, info in archi[u]:
                    e = (min(u, v), max(u, v))
                    if e in usati or not buono(info) or not dentro(v) or v in path[-6:]: continue
                    if info['nome'] != via and info['nome'] in fatte: continue
                    h = math.atan2(P[v][1] - P[u][1], P[v][0] - P[u][0])
                    dh = 0 if h0 is None else abs((h - h0 + math.pi) % (2 * math.pi) - math.pi)
                    if dh > math.radians(140): continue  # niente inversioni a U agli incroci
                    peso = 1 + 2.5 * min(dh, math.radians(100)) + (0.4 if info['classe'] in ('primary',) else 1)
                    # verso i luoghi del rione che mancano
                    if luoghi:
                        dl = min(math.dist(P[v], l) for l in luoghi); peso *= 1 + 1.5 * math.exp(-dl / 120)
                    scelte.append((peso, v, w, h, info['nome']))
                if not scelte: break
                tot = sum(s[0] for s in scelte); r = rnd.random() * tot
                for peso, v, w, h, nome in scelte:
                    r -= peso
                    if r <= 0: break
                if nome != via: fatte.add(via); via = nome
                usati.add((min(u, v), max(u, v))); path.append(v); L += w; h0 = h; u = v
            if L < a.da: continue
            pts = [P[i] for i in path]
            gpk, rett, curve, lung = svolta(pts)
            vicino = sum(1 for l in luoghi if min(math.dist(l, p) for p in pts) < 30)
            punteggio = gpk + 160 * vicino - 1.2 * max(0, rett - 200) + 25 * curve / (lung / 1000) - (400 if luoghi and vicino < min(2, len(luoghi)) else 0)
            migliori.append((punteggio, gpk, rett, curve, lung, vicino, path))
        migliori.sort(key=lambda m: -m[0])
        scelti = []
        for m in migliori:
            s = set(m[6])
            if all(len(s & set(x[6])) / len(s) < 0.5 for x in scelti): scelti.append(m)
            if len(scelti) == 3: break
        print(f'\n== {tid} ({t["nome"]})  adesso: {ora[0]:.0f}°/km, rettilineo {ora[1]:.0f} m, {ora[2]} curve, {ora[3]:.0f} m')
        out = []
        for j, (sc, gpk, rett, curve, lung, vicino, path) in enumerate(scelti):
            # passaggi: ogni 200 m e a ogni cambio di via, col nome della via
            pas, ultimo, acc = [], None, 0.0
            for i0, i1 in zip(path, path[1:]):
                info = next(e[2] for e in archi[i0] if e[0] == i1)
                acc += next(e[1] for e in archi[i0] if e[0] == i1)
                if info['nome'] != ultimo or acc > 200:
                    lon, lat = coord[i1]; pas.append([round(lat, 5), round(lon, 5), info['nome']]); ultimo = info['nome']; acc = 0.0
            lon, lat = coord[path[0]]; pas.insert(0, [round(lat, 5), round(lon, 5), next(e[2]['nome'] for e in archi[path[0]] if e[0] == path[1])])
            lon, lat = coord[path[-1]]; pas.append([round(lat, 5), round(lon, 5), pas[-1][2]])
            vie = []
            for p in pas:
                if not vie or vie[-1] != p[2]: vie.append(p[2])
            print(f'  {j + 1}. {gpk:.0f}°/km, rettilineo {rett:.0f} m, {curve} curve, {lung:.0f} m, luoghi {vicino}/{len(luoghi)}: {" → ".join(vie)}')
            out.append({'passaggi': pas, 'vie': vie, 'gradi_km': round(gpk), 'rettilineo': round(rett), 'curve': curve, 'metri': round(lung), 'luoghi': vicino})
        json.dump({'adesso': {'gradi_km': round(ora[0]), 'rettilineo': round(ora[1]), 'curve': ora[2], 'metri': round(ora[3]), 'nodi': [coord[i] for i in nodi]}, 'candidati': out}, open(os.path.join(a.uscita, f'{tid}.json'), 'w'), ensure_ascii=False)
        disegna(a.uscita, tid, t, segmenti, xy, [P[i] for i in nodi], [[P[i] for i in m[6]] for m in scelti], luoghi, (cx, cz), a.raggio)


def pr_ll(l): return l


def disegna(cartella, tid, t, segmenti, xy, adesso, candidati, luoghi, c, R):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, assi = plt.subplots(1, 1 + len(candidati), figsize=(5 * (1 + len(candidati)), 5.4), dpi=110, squeeze=False); assi = assi[0]
    for k, ax in enumerate(assi):
        for s in segmenti:
            if s['subtype'] != 'road': continue
            cc = [xy(*p) for p in s['geometry']['coordinates']]
            if not any(math.dist(p, c) < R * 1.25 for p in cc): continue
            ax.plot([p[0] for p in cc], [p[1] for p in cc], color='#c9c9c9', lw=0.8 if s['class'] in pr.CLASSI_GUIDABILI else 0.4, zorder=1)
        linea = adesso if k == 0 else candidati[k - 1]
        ax.plot([p[0] for p in linea], [p[1] for p in linea], color='#1f9bff' if k == 0 else '#e6002e', lw=3, zorder=3)
        ax.plot(*linea[0], 'o', color='#111', ms=8, zorder=4); ax.plot(*linea[-1], 's', color='#111', ms=7, zorder=4)
        for l in luoghi: ax.plot(*l, '*', color='#ffb000', ms=13, mec='#333', zorder=5)
        ax.set_xlim(c[0] - R * 1.1, c[0] + R * 1.1); ax.set_ylim(c[1] - R * 1.1, c[1] + R * 1.1); ax.set_aspect('equal'); ax.axis('off')
        ax.set_title('Adesso' if k == 0 else f'Proposta {k}', fontsize=15, weight='bold')
    fig.suptitle(t['nome'], fontsize=18, weight='bold'); fig.tight_layout()
    fig.savefig(os.path.join(cartella, f'{tid}.png')); plt.close(fig)


if __name__ == '__main__':
    main()
