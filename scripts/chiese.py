"""Segna come chiesa (u = k) gli edifici che il rilievo dà per case o box e che OpenStreetMap conosce come chiese o cappelle.

    python3 scripts/chiese.py            fa vedere che cosa cambierebbe
    python3 scripts/chiese.py --scrivi   lo scrive in public/piste/*.json

Le coordinate vengono da OpenStreetMap (amenity=place_of_worship, © i suoi contributori, ODbL), entro 150 m dal percorso, lette
il 29 dicembre 2026. Restano fuori le sale di culto dentro case o capannoni: da fuori non sembrano chiese, ed è giusto così.
"""
import json, math, sys

CHIESE = [
    ('lario-1', 'Cappella della Madonna di Lourdes', 45.813084, 9.424674),
    ('lario-5', 'Cappella senza nome', 45.917464, 9.324936),
    ('valsassina-1', "Sant'Anna", 45.922572, 9.442204),
    ('valsassina-2', "Sant'Anna", 45.922572, 9.442204),
    ('valsassina-3', 'Cappella ossario', 45.97023, 9.453169),
    ('valsassina-3', 'Chiesa di San Giovanni Bosco', 45.971965, 9.452177),
    ('valsassina-3', "Chiesa di Sant'Andrea", 45.953597, 9.44526),
    ('valsassina-4', 'Cappella senza nome', 45.98553, 9.436292),
    ('valsassina-4', 'Cappella senza nome', 45.988124, 9.420519),
    ('valsassina-6', 'Chiesa di Santa Margherita', 46.047126, 9.394235),
]


def dentro(p, x, z):
    d, j = False, len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]:
            d = not d
        j = i
    return d


for tappa, nome, lat, lon in CHIESE:
    f = f'public/piste/{tappa}.json'
    testo = open(f, encoding='utf-8').read()
    dati = json.loads(testo)
    lat0, lon0 = dati['origine'][:2]
    x, z = (lon - lon0) * 111320 * math.cos(math.radians(lat0)), -(lat - lat0) * 110574
    e = next((e for e in dati['edifici'] if dentro(e['p'], x, z)), None)
    if not e:
        print(f'{tappa}: {nome}, nessun edificio lì')
        continue
    print(f"{tappa}: {nome}, {e.get('u')} → k, alta {e['h']} m")
    e['u'] = 'k'
    if '--scrivi' in sys.argv:
        open(f, 'w', encoding='utf-8').write(json.dumps(dati, ensure_ascii=False, separators=(',', ':')) + ('\n' if testo.endswith('\n') else ''))
