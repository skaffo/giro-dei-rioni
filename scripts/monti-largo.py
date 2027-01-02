#!/usr/bin/env python3
"""Il rilievo largo: 80 km attorno al lago, oltre il bordo dei monti fini (src/monti.ts).

  python3 -I scripts/monti-largo.py <cartella cache>

I monti fini (monti*-quote.webp, 34 km) finiscono a Cernusco, a Colico e poco oltre Como: più in là il gioco tirava
l'ultima fila della mappa e all'orizzonte si vedevano righe lunghe. Qui lo stesso dipinto, più rado (78 m), su un
quadrato di 80 km centrato su CENTRO: dalla Brianza e Monza fino al Pian di Spagna e alla Valtellina bassa.

Scrive public/piste/monti-largo-quote.webp (1024², quarti di metro: rosso·256 + verde), -normali.webp e -colori.webp
(stessi canali di scripts/monti-mappe.py).
  quote:   tessere Terrarium (AWS Open Data, Mapzen; fonti SRTM, EU-DEM e altre) a zoom 11; dentro i monti fini le loro
  colori:  Copernicus Sentinel-2 L2A, lo stesso passaggio del 9 giugno 2025 di territorio-sentinel.py, tessere NR, MR, NS, MS
Serve: numpy scipy pillow rasterio pyproj.
"""
import io
import math
import os
import sys
import urllib.request

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.windows import from_bounds
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc

CENTRO, LATO, N = (45.92, 9.40), 80000, 1024
P = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'piste') + '/'
cache = os.path.join(sys.argv[1], 'terrarium'); os.makedirs(cache, exist_ok=True)
os.environ.setdefault('CURL_CA_BUNDLE', '/root/.ccr/ca-bundle.crt')
la0, lo0 = CENTRO
kx, ky = 111320 * math.cos(math.radians(la0)), 110574
a = (np.arange(N) / (N - 1) - .5) * LATO
x, z = np.meshgrid(a, a)
lon, lat = lo0 + x / kx, la0 - z / ky
liscio = lambda v, p, q: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1))

# ---- quote: Terrarium a zoom 11 (circa 53 m qui)
Z = 11; n = 2 ** Z
X = (lon + 180) / 360 * n * 256 - .5
Y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n * 256 - .5
tx0, tx1, ty0, ty1 = int(X.min()) // 256, int(X.max() + 1) // 256, int(Y.min()) // 256, int(Y.max() + 1) // 256
mosaico = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
ctx = __import__('ssl').create_default_context(cafile=os.environ['CURL_CA_BUNDLE'])
for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        f = f'{cache}/{Z}_{tx}_{ty}.png'
        if not os.path.exists(f):
            with urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx}/{ty}.png', context=ctx) as r:
                open(f, 'wb').write(r.read())
        d = np.asarray(Image.open(f).convert('RGB')).astype(np.float32)
        mosaico[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = d[..., 0] * 256 + d[..., 1] + d[..., 2] / 256 - 32768
H = mc(mosaico, [Y - ty0 * 256, X - tx0 * 256], order=1, mode='nearest').astype(np.float32)
print('terrarium', (tx1 - tx0 + 1) * (ty1 - ty0 + 1), 'tessere, quote', H.min().round(), H.max().round())

# dentro i monti fini le loro quote (dal rilievo a 10 m, coi laghi già sistemati), così sul bordo le due si incontrano
for nome, (c0, c1) in (('monti', (45.852, 9.405)), ('monti-valsassina', (45.99, 9.41))):
    v = np.asarray(Image.open(P + nome + '-quote.webp').convert('RGB')).astype(np.float32); v = (v[..., 0] * 256 + v[..., 1]) / 4
    gx = ((lon - c1) * 111320 * math.cos(math.radians(c0)) / 34000 + .5) * 1023
    gz = ((-(lat - c0) * 110574) / 34000 + .5) * 1023
    dentro = np.minimum.reduce([gx, gz, 1023 - gx, 1023 - gz])
    # dentro le quote fini tali e quali; fuori si sfuma in 1,3 km verso Terrarium, così sul bordo non c'è il gradino
    w = liscio(dentro, -40, 0)
    f = mc(v, [np.clip(gz, 0, 1023), np.clip(gx, 0, 1023)], order=1)
    H = np.where(w > 0, H * (1 - w) + f * w, H).astype(np.float32)
    print(nome, 'dentro', round(float((w > .99).mean()) * 100, 1), '%')

q = np.round(np.clip(H, 0, 16383) * 4).astype(int)
Image.fromarray(np.stack([q >> 8, q & 255, q * 0], -1).astype(np.uint8)).save(P + 'monti-largo-quote.webp', lossless=True, quality=100, method=6)
passo = LATO / (N - 1)
gz_, gx_ = np.gradient(gf(H, .6), passo); l = np.sqrt(1 + gx_ * gx_ + gz_ * gz_)
cielo = np.zeros_like(H); K = 17; Hp = np.pad(H, K, mode='edge')  # sul bordo si ripete l'ultima fila, non si gira dall'altra parte
for w in np.arange(16) / 16 * 2 * math.pi:
    su = np.zeros_like(H)
    for s in (1, 2, 3, 5, 8, 13, 17):
        i, j = round(math.cos(w) * s), round(math.sin(w) * s)
        if i or j: su = np.maximum(su, (Hp[K + j:K + j + N, K + i:K + i + N] - H) / (math.hypot(i, j) * passo))
    cielo += 1 - su / np.sqrt(1 + su * su)
cielo = np.clip(cielo / 16 + np.clip((H - gf(H, 3)) / 60, -.2, .14), 0, 1)

# ---- colori: Sentinel-2 a 80 m, media dei pixel a 10 m
utm = Transformer.from_crs(4326, 32632, always_xy=True)
E, No = utm.transform(lon, lat)
e0, e1, n0, n1 = E.min() - 200, E.max() + 200, No.min() - 200, No.max() + 200
BASE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/32/T/'
SCENE = ['NR/2025/6/S2B_32TNR_20250609_0_L2A', 'MR/2025/6/S2B_32TMR_20250609_0_L2A', 'NS/2025/6/S2B_32TNS_20250609_1_L2A', 'MS/2025/6/S2B_32TMS_20250609_0_L2A']
R = 80
forma = (int(round((n1 - n0) / R)), int(round((e1 - e0) / R)))
bande = []
for b in ('B04', 'B03', 'B02', 'B08'):
    acc = np.full(forma, np.nan, np.float32)
    for s in SCENE:
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4'):
            with rasterio.open(f'/vsicurl/{BASE}{s}/{b}.tif') as d:
                w = from_bounds(e0, n0, e1, n1, d.transform)
                v = d.read(1, window=w, out_shape=forma, boundless=True, fill_value=0, resampling=rasterio.enums.Resampling.average).astype(np.float32)
        acc = np.where(np.isnan(acc) & (v > 0), v, acc)
    print(b, 'scoperto', round(float(np.isnan(acc).mean()) * 100, 2), '%')
    acc = np.where(np.isnan(acc), np.nanmedian(acc), acc)
    bande.append(mc(acc, [(n1 - No) / R - .5, (E - e0) / R - .5], order=1, mode='nearest'))
Rr, G, B, nir = (np.maximum(c, 1) for c in bande)
ndvi = (nir - Rr) / (nir + Rr + 1)
verde = np.clip(liscio(ndvi, .34, .76), 0, 1)
chiaro = np.clip(np.sqrt(np.clip((Rr + G + B) / 3 / 3200, 0, 1)), 0, 1)
prato = liscio(Rr, 430, 780) * liscio(ndvi, .3, .6)
tipo = np.clip(liscio(nir, 3000, 4300) * .5 + prato * .5, 0, 1)
print('verde', verde.mean().round(2), 'chiaro', chiaro.mean().round(2), 'tipo', tipo.mean().round(2), 'cielo', np.percentile(cielo, [5, 50, 95]).round(2))
im = lambda *c: Image.fromarray(np.round(np.clip(np.stack(c, -1), 0, 1) * 255).astype(np.uint8))
im(-gx_ / l * .5 + .5, cielo, -gz_ / l * .5 + .5).save(P + 'monti-largo-normali.webp', quality=82, method=5)
im(verde, chiaro, tipo).save(P + 'monti-largo-colori.webp', quality=74, method=5)
print('scritto', P + 'monti-largo-*.webp')
