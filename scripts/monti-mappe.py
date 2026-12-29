"""Le due mappe dei versanti (src/monti.ts), dal rilievo a 10 m e dalle foto Sentinel-2 a 10 m.

  python3 -I scripts/monti-mappe.py <cartella dati> <zona: monti | monti-valsassina>

Nella cartella dati: dem/w*/*/*.tif (TINITALY, INGV, CC BY 4.0), rgb.npy e nir.npy (Sentinel-2 L2A, bande B04 B03 B02 e B08,
ritagliate su E 512000–562000, N 5060000–5108000, UTM 32N, un punto ogni 10 m).
Scrive public/piste/<zona>-normali.webp e -colori.webp a 2048 punti, e le stesse con «-fini» a 4096 per la qualità alta.
  normali: rosso e blu = pendenza verso est e verso sud; verde = quanto cielo vede il punto (i canaloni sono più scuri)
  colori:  rosso = quanto è verde (NDVI); verde = quanto è chiaro; blu = conifere 0, latifoglie 0,5, prati 1
Serve: numpy scipy pillow rasterio pyproj.
"""
import glob, math, os, sys
import numpy as np, rasterio
from PIL import Image
from pyproj import Transformer
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc

D, zona = sys.argv[1], sys.argv[2]
la0, lo0 = {'monti': (45.852, 9.405), 'monti-valsassina': (45.99, 9.41)}[zona]
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/piste/')
L, N = 34000, 4096
a = (np.arange(N) / (N - 1) - .5) * L
x, z = np.meshgrid(a, a)
E, No = Transformer.from_crs(4326, 32632, always_xy=True).transform(lo0 + x / (111320 * math.cos(math.radians(la0))), la0 - z / 110574)
liscio = lambda v, p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1))

H = np.full((N, N), np.nan, np.float32)
for f in sorted(glob.glob(D + '/dem/w*/*/*.tif')):
    with rasterio.open(f) as r:
        d, t = r.read(1).astype(np.float32), r.transform
        d[(d < -50) | (d == r.nodata)] = -9999
        h = mc(d, [(t.f - No) / 10 - .5, (E - t.c) / 10 - .5], order=1, cval=-9999)
        ok = np.isnan(H) & (h > -50); H[ok] = h[ok]
# fuori dal rilievo a 10 m (la Svizzera) restano le quote già scritte
v = np.asarray(Image.open(P + zona + '-quote.webp').convert('RGB')).astype(np.float32)
v = (v[..., 0] * 256 + v[..., 1]) / 4
k = np.arange(N) / (N - 1) * (v.shape[0] - 1); J, I = np.meshgrid(k, k, indexing='ij')
H = np.where(np.isnan(H), mc(v, [J, I], order=1, mode='nearest'), H)
gz, gx = np.gradient(H, L / (N - 1)); l = np.sqrt(1 + gx * gx + gz * gz)

# quanto cielo si vede: 16 direzioni, fino a 1,3 km, sul rilievo dimezzato
h = H[::2, ::2]; m = h.shape[0]; passo = L / (m - 1); cielo = np.zeros_like(h)
for w in np.arange(16) / 16 * 2 * math.pi:
    su = np.zeros_like(h)
    for q in (1, 2, 4, 7, 12, 20, 34, 55, 80):
        i, j = round(math.cos(w) * q), round(math.sin(w) * q)
        if i or j: su = np.maximum(su, (np.roll(h, (-j, -i), (0, 1)) - h) / (math.hypot(i, j) * passo))
    cielo += 1 - su / np.sqrt(1 + su * su)
cielo = mc(cielo / 16, [np.minimum(np.arange(N) / 2, m - 1)[:, None].repeat(N, 1), np.minimum(np.arange(N) / 2, m - 1)[None].repeat(N, 0)], order=1)
# e le pieghe piccole: più scuro nel solco, più chiaro sulla costola
cielo = np.clip(cielo + np.clip((H - gf(H, 4)) / 34, -.22, .16), 0, 1)

i, j = (E - 512000) / 10 - .5, (5108000 - No) / 10 - .5
banda = lambda b: mc(b.astype(np.float32), [j, i], order=3, mode='nearest')
rgb, nir = np.load(D + '/rgb.npy'), banda(np.load(D + '/nir.npy'))
R, G, B = (np.maximum(banda(rgb[..., c]), 1) for c in range(3))
ndvi = (nir - R) / (nir + R + 1)
nitido = lambda c, s, f: c + (c - gf(c, s)) * f
verde = np.clip(nitido(liscio(ndvi, .34, .76), 2.5, .8), 0, 1)
chiaro = np.clip(nitido(np.sqrt(np.clip((R + G + B) / 3 / 3200, 0, 1)), 2.5, .9), 0, 1)
prato = liscio(R, 430, 780) * liscio(ndvi, .3, .6)
latifoglie = liscio(gf(nir, 1), 3000, 4300)
tipo = np.clip(latifoglie * .5 + prato * .5, 0, 1)
print(zona, 'verde', verde.mean().round(2), 'chiaro', chiaro.mean().round(2), 'tipo', tipo.mean().round(2), 'cielo', np.percentile(cielo, [5, 50, 95]).round(2))

b = lambda *c: Image.fromarray(np.round(np.clip(np.stack(c, -1), 0, 1) * 255).astype(np.uint8))
for nome, im, q in (('normali', b(-gx / l * .5 + .5, cielo, -gz / l * .5 + .5), 82), ('colori', b(verde, chiaro, tipo), 74)):
    im.save(f'{P}{zona}-{nome}-fini.webp', quality=q, method=4)
    im.resize((2048, 2048), Image.BOX).save(f'{P}{zona}-{nome}.webp', quality=q, method=5)
