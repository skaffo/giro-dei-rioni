"""I laghi di Garlate e di Olginate e l'Adda nel rilievo dei monti (public/piste/monti*-quote.webp).

  python3 -I scripts/laghi-monti.py <acqua.json>      # la cache di piste-rioni.py; da lanciare dopo monti-10m.py

Nel rilievo a 10 m il loro specchio d'acqua sta a 200,8 m, più su del lago di Lecco: src/monti.ts lo prendeva per terra e
al posto dell'acqua si vedeva una piana vuota. Qui dentro i contorni veri (Overture Maps, ODbL) la quota scende a quella del lago.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import shape, box

LATO, M, QUOTA = 34000, 1024, 197.0
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'piste')
zona = box(9.385, 45.74, 9.46, 45.852) # niente Annone, che sta davvero più in alto
for nome, la0, lo0 in (('monti', 45.852, 9.405), ('monti-valsassina', 45.99, 9.41)):
    f = f'{P}/{nome}-quote.webp'; v = np.asarray(Image.open(f).convert('RGB')).astype(int); h = (v[..., 0] * 256 + v[..., 1]) / 4
    k = 4; im = Image.new('L', (M * k, M * k)); d = ImageDraw.Draw(im)
    px = lambda c: [((((x - lo0) * 111320 * math.cos(math.radians(la0))) / LATO + .5) * (M - 1) * k + k / 2, ((-(y - la0) * 110574) / LATO + .5) * (M - 1) * k + k / 2) for x, y in c]
    for a in json.load(open(sys.argv[1])):
        g = shape(a['geometry'])
        if g.geom_type not in ('Polygon', 'MultiPolygon') or g.area * 8.6e9 < 30000 or not zona.intersects(g): continue
        for p in getattr(g.buffer(0).intersection(zona), 'geoms', [g.buffer(0).intersection(zona)]):
            if p.geom_type != 'Polygon': continue
            d.polygon(px(p.exterior.coords), fill=255)
            # l'Isola Viscontea è più piccola di due punti della mappa: la disegna src/isola.ts
    dentro = np.asarray(im.resize((M, M), Image.BOX)) > 127
    basso = dentro & (h > QUOTA) & (h < 206); h[basso] = QUOTA; print(nome, 'punti d’acqua', int(dentro.sum()), 'abbassati', int(basso.sum()))
    q = np.round(h * 4).astype(int); Image.fromarray(np.stack([q >> 8, q & 255, q * 0], -1).astype(np.uint8)).save(f, lossless=True, quality=100, method=6)
