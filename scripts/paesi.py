"""Le case lontane di tutto il territorio, per vedere Malgrate, Parè e Valmadrera dall'altra parte del lago (src/paesi.ts).

  python3 -I scripts/paesi.py <uscita.bin> <cartella dbgt> <edifici.json> [altri.json …]

edifici.json: gli edifici di Overture Maps (OpenStreetMap, ODbL) scaricati con piste-rioni.py; dbgt: le cartelle dei comuni
col dbgt.gpkg della Regione Lombardia (CC BY 4.0), da cui vengono le altezze vere dove ci sono.
Nove byte per casa: est e sud (uint16, su 40 km attorno a CENTRO), lunghezza e larghezza (mezzo metro), direzione (180°/256),
altezza (un quarto di metro), genere: 0 a due falde, 1 tetto piano, 2 campanile. Serve: numpy shapely pyproj.
"""
import glob, json, math, sqlite3, struct, sys
import numpy as np
from pyproj import Transformer
from shapely import wkb
from shapely.geometry import shape
from shapely.strtree import STRtree
from shapely.affinity import affine_transform

CENTRO, LATO = (45.95, 9.41), 40000
kx, ky = 111320 * math.cos(math.radians(CENTRO[0])), 110574
uscita, dbgt, *elenchi = sys.argv[1:]
P, H, tr = [], [], Transformer.from_crs(7791, 4326, always_xy=True)
def gpkg(b): return wkb.loads(b[8 + [0, 32, 48, 48, 64][(b[3] >> 1) & 7]:])
for f in sorted(glob.glob(dbgt + '/*/dbgt.gpkg')):
    for s, h in sqlite3.connect(f'file:{f}?mode=ro', uri=True).execute('select Shape, UN_VOL_AV from UN_VOL'):
        if s and h and h > 2:
            p = gpkg(s).representative_point(); P.append((p.x, p.y)); H.append(h)
lon, lat = tr.transform(*np.array(P).T)
from shapely import points
alb = STRtree(points((lon - CENTRO[1]) * kx, -(lat - CENTRO[0]) * ky)); H = np.array(H); print('altezze', len(H))
visti, righe, misurate = set(), [], 0
for f in elenchi:
    for e in json.load(open(f)):
        if e['id'] in visti or e.get('is_underground'): continue
        visti.add(e['id']); g = shape(e['geometry'])
        g = affine_transform(g, [kx, 0, 0, -ky, -CENTRO[1] * kx, CENTRO[0] * ky])
        if g.area < 40: continue
        c = list(g.minimum_rotated_rectangle.exterior.coords); a, b = [(c[i + 1][0] - c[i][0], c[i + 1][1] - c[i][1]) for i in (0, 1)]
        if math.hypot(*a) < math.hypot(*b): a, b = b, a
        l, w = math.hypot(*a), math.hypot(*b); pieno = g.area / (l * w); w *= max(.55, pieno)  # le piante a L si assottigliano: conta la superficie
        dentro = alb.query(g, 'contains'); h = e.get('height') or (e.get('num_floors') or 0) * 3.1
        if len(dentro): h = float(np.percentile(H[dentro], 75)); misurate += 1
        if not h: h = 6.2 if g.area < 260 else 9 if g.area < 900 else 8
        m = g.representative_point() if pieno < .5 else g.centroid; x, z = (m.x / LATO + .5) * 65535, (m.y / LATO + .5) * 65535
        if not (0 < x < 65535 and 0 < z < 65535): continue
        k = e.get('class') or e.get('subtype') or ''
        sacro = k in ('church', 'chapel', 'cathedral', 'religious')
        piano = not sacro and (g.area > 750 or h > 13.5)
        ang = int(round((math.atan2(a[1], a[0]) % math.pi) / math.pi * 256)) % 256
        r = lambda v, u: max(1, min(255, int(round(v / u))))
        righe.append(struct.pack('<HHBBBBB', int(x), int(z), r(l, .5), r(w, .5), ang, r(h, .25), 1 if piano else 0))
        if sacro and g.area > 160:
            q = (m.x + a[0] / l * l * .42 - a[1] / l * w * .5, m.y + a[1] / l * l * .42 + a[0] / l * w * .5)
            righe.append(struct.pack('<HHBBBBB', int((q[0] / LATO + .5) * 65535), int((q[1] / LATO + .5) * 65535), 10, 10, ang, r(max(20, h * 2.1), .25), 2))
open(uscita, 'wb').write(b''.join(righe)); print('case', len(righe), 'misurate', misurate, 'byte', len(righe) * 9, 'campanili', sum(r[8] == 2 for r in righe))
