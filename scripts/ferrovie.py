"""Le ferrovie e la funivia vere attorno a Lecco, per il gioco: public/piste/ferrovie.json.

  python3 scripts/ferrovie-overture.py rail 9.25 9.50 45.77 46.07     # -> rail.json   (binari)
  python3 scripts/ferrovie-overture.py aria 9.38 9.48 45.83 45.90     # -> aria.json   (impianti a fune)
  python3 scripts/ferrovie.py rail.json aria.json

I dati sono di OpenStreetMap (© OpenStreetMap contributors, ODbL), presi dall'estratto di Overture Maps su S3
(ferrovie-overture.py legge solo i pezzi dei file parquet che cadono nel riquadro). Si tengono i binari a scartamento
normale ancora in uso, con gallerie e ponti; ogni linea con nome diventa una catena sola (lì passano i treni), i binari
senza nome (secondi binari, scali, raccordi) restano pezzi da disegnare. Un punto ogni 20 m al massimo, e uno in più
dove comincia e finisce una galleria o un ponte.
Formato: {"linee": [{"n": nome o null, "p": [[lat, lon, tipo], ...]}], "funivia": {...}} con tipo 0 a terra,
1 in galleria, 2 su un ponte.
"""
import json, math, sys

rail, aria = json.load(open(sys.argv[1])), json.load(open(sys.argv[2]))
M = lambda a, b: math.hypot((b[0] - a[0]) * 77650, (b[1] - a[1]) * 111170)

def tipi(r):
    # gli intervalli (frazioni della lunghezza) di galleria e ponte
    out = []
    for f in r.get('rail_flags') or []:
        v = f['values']; t = 1 if ('is_tunnel' in v or 'is_covered' in v) else 2 if 'is_bridge' in v else 0
        if t: a, b = f['between'] or [0, 1]; out.append((a, b, t))
    return out

def punti(r):
    g = r['geometry']; L = [0]
    for a, b in zip(g, g[1:]): L.append(L[-1] + M(a, b))
    tot = L[-1] or 1; iv = tipi(r)
    tipo = lambda s: next((t for a, b, t in iv if a <= s / tot <= b), 0)
    tagli = sorted({x * tot for a, b, _ in iv for x in (a, b)})
    out = []
    for i in range(len(g) - 1):
        s0, s1 = L[i], L[i + 1]
        cuts = sorted({s0, *[c for c in tagli if s0 < c < s1], *[s0 + k * 20 for k in range(1, int((s1 - s0) / 20) + 1) if s0 + k * 20 < s1 - 3]})
        for s in cuts:
            t = (s - s0) / ((s1 - s0) or 1)
            # sul taglio vale il tipo di quel che viene dopo
            out.append([round(g[i][1] + (g[i + 1][1] - g[i][1]) * t, 6), round(g[i][0] + (g[i + 1][0] - g[i][0]) * t, 6), tipo(s + 0.01)])
    out.append([round(g[-1][1], 6), round(g[-1][0], 6), tipo(tot - 0.01)])
    return out

buoni = [r for r in rail if r['class'] == 'standard_gauge' and not any(set(f['values']) & {'is_abandoned', 'is_disused'} for f in r.get('rail_flags') or [])]
per_nome = {}
for r in buoni: per_nome.setdefault((r['names'] or {}).get('primary'), []).append(punti(r))

def catene(pezzi):
    # unisce i pezzi che si toccano in fondo, girandoli se serve
    pezzi = [p[:] for p in pezzi]; out = []
    chiave = lambda q: (round(q[0], 5), round(q[1], 5))
    while pezzi:
        c = pezzi.pop(0); cambiato = True
        while cambiato:
            cambiato = False
            for i, p in enumerate(pezzi):
                if chiave(p[0]) == chiave(c[-1]): c += p[1:]
                elif chiave(p[-1]) == chiave(c[-1]): c += p[::-1][1:]
                elif chiave(p[-1]) == chiave(c[0]): c = p + c[1:]
                elif chiave(p[0]) == chiave(c[0]): c = p[::-1] + c[1:]
                else: continue
                pezzi.pop(i); cambiato = True; break
        out.append(c)
    return out

linee = []
for nome, pezzi in per_nome.items():
    for c in (catene(pezzi) if nome else pezzi):
        if nome is None and sum(M(a[:2][::-1], b[:2][::-1]) for a, b in zip(c, c[1:])) < 60: continue
        linee.append({'n': nome, 'p': c})
f = next(r for r in aria if r['class'] == 'cable_car' and 'Erna' in str((r['names'] or {}).get('primary')))
st = [r for r in aria if r['class'] == 'aerialway_station' and r['tipo'] == 'Polygon']
funivia = {'nome': f['names']['primary'], 'da': [round(f['geometry'][0][1], 7), round(f['geometry'][0][0], 7)], 'a': [round(f['geometry'][-1][1], 7), round(f['geometry'][-1][0], 7)],
           'stazioni': [[[round(q[1], 7), round(q[0], 7)] for q in s['geometry']] for s in st if M(s['geometry'][0], f['geometry'][0]) < 60 or M(s['geometry'][0], f['geometry'][-1]) < 60]}
json.dump({'fonte': '© OpenStreetMap contributors, ODbL (via Overture Maps)', 'linee': linee, 'funivia': funivia}, open('public/piste/ferrovie.json', 'w'), separators=(',', ':'))
print(len(linee), 'linee,', sum(len(l['p']) for l in linee), 'punti;', [(l['n'], len(l['p'])) for l in linee if l['n']])
