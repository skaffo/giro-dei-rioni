"""Allarga le case lontane (public/piste/paesi.bin) a tutto il territorio che si vede dalle gare, da Montevecchia a Colico.

  python3 -I scripts/paesi-allarga.py <paesi.bin vecchio> <uscita.bin> <edifici.json di Overture>

Le case già nel file (con le altezze vere del dbgt della Regione Lombardia, CC BY 4.0) restano com'erano; da Overture Maps
(OpenStreetMap, ODbL) si aggiungono solo quelle che non ci sono ancora, con l'altezza di Overture o dai piani, se no dalla pianta
come fa scripts/paesi.py. Il file vecchio era su 40 km attorno a (45.95, 9.41); il nuovo è su 62 km attorno a (45.93, 9.38),
gli stessi numeri di src/paesi.ts. Stesso formato: nove byte per casa. Serve: numpy shapely.
"""
import json, math, struct, sys
import numpy as np
from shapely.geometry import shape
from shapely.affinity import affine_transform

VECCHIO, LATO_V = (45.95, 9.41), 40000
CENTRO, LATO = (45.93, 9.38), 62000
KY = 110574
kx_v, kx = 111320 * math.cos(math.radians(VECCHIO[0])), 111320 * math.cos(math.radians(CENTRO[0]))
entrata, uscita, overture = sys.argv[1:]

b = open(entrata, 'rb').read(); a = np.frombuffer(b, dtype=np.uint8).reshape(-1, 9).copy()
u = (a[:, 0].astype(float) + a[:, 1].astype(float) * 256) / 65535; v = (a[:, 2].astype(float) + a[:, 3].astype(float) * 256) / 65535
lon = VECCHIO[1] + (u - .5) * LATO_V / kx_v; lat = VECCHIO[0] - (v - .5) * LATO_V / KY
x = ((lon - CENTRO[1]) * kx / LATO + .5) * 65535; z = (-(lat - CENTRO[0]) * KY / LATO + .5) * 65535
assert x.min() > 0 and x.max() < 65535 and z.min() > 0 and z.max() < 65535
xi, zi = np.round(x).astype(np.uint16), np.round(z).astype(np.uint16)
a[:, 0], a[:, 1], a[:, 2], a[:, 3] = (xi & 255).astype(np.uint8), (xi >> 8).astype(np.uint8), (zi & 255).astype(np.uint8), (zi >> 8).astype(np.uint8)
righe = [a.tobytes()]
# caselle di 12 m già occupate da una casa vecchia: lì non si aggiunge niente
passo = 12 / LATO * 65535
occupate = set(zip((x // passo).astype(int), (z // passo).astype(int)))
print('vecchie', len(a))

nuove = campanili = scartate = 0
visti = set()
for e in json.load(open(overture)):
    if e['id'] in visti or e.get('is_underground'): continue
    visti.add(e['id']); g = shape(e['geometry'])
    g = affine_transform(g, [kx, 0, 0, -KY, -CENTRO[1] * kx, CENTRO[0] * KY])
    if g.area < 40: continue
    c = list(g.minimum_rotated_rectangle.exterior.coords); p, q = [(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]) for i in (0, 1)]
    if math.hypot(*p) < math.hypot(*q): p, q = q, p
    l, w = math.hypot(*p), math.hypot(*q); pieno = g.area / (l * w); w *= max(.55, pieno)
    m = g.representative_point() if pieno < .5 else g.centroid; X, Z = (m.x / LATO + .5) * 65535, (m.y / LATO + .5) * 65535
    if not (0 < X < 65535 and 0 < Z < 65535): continue
    gx, gz = int(X // passo), int(Z // passo)
    if any((gx + i, gz + j) in occupate for i in (-1, 0, 1) for j in (-1, 0, 1)): scartate += 1; continue
    occupate.add((gx, gz))
    h = e.get('height') or (e.get('num_floors') or 0) * 3.1
    if not h: h = 6.2 if g.area < 260 else 9 if g.area < 900 else 8
    k = e.get('class') or e.get('subtype') or ''
    sacro = k in ('church', 'chapel', 'cathedral', 'religious')
    piano = not sacro and (g.area > 750 or h > 13.5)
    ang = int(round((math.atan2(p[1], p[0]) % math.pi) / math.pi * 256)) % 256
    r = lambda val, un: max(1, min(255, int(round(val / un))))
    righe.append(struct.pack('<HHBBBBB', int(X), int(Z), r(l, .5), r(w, .5), ang, r(h, .25), 1 if piano else 0)); nuove += 1
    if sacro and g.area > 160:
        s = (m.x + p[0] / l * l * .42 - p[1] / l * w * .5, m.y + p[1] / l * l * .42 + p[0] / l * w * .5)
        righe.append(struct.pack('<HHBBBBB', int((s[0] / LATO + .5) * 65535), int((s[1] / LATO + .5) * 65535), 10, 10, ang, r(max(20, h * 2.1), .25), 2)); campanili += 1
tutto = b''.join(righe); open(uscita, 'wb').write(tutto)
print('nuove', nuove, 'campanili', campanili, 'già presenti', scartate, 'case in tutto', len(tutto) // 9, 'byte', len(tutto))
