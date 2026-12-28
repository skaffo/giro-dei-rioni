#!/usr/bin/env python3
"""Colori veri del territorio dalle foto del satellite Copernicus Sentinel-2 (livello L2A).

Per ogni tappa scrive due trame RGB allineate alle griglie del JSON della tappa:
  public/piste/territorio-<tappa>-lontano.jpg  griglia «lontano» (28 km, montagne e lago)
  public/piste/territorio-<tappa>-vicino.jpg   griglia «terreno» (quella intorno alla strada)
Riga 0 = nord (z0), colonna 0 = ovest (x0): così la trama si posa sulla PlaneGeometry senza girarla.

Le immagini si leggono dai COG pubblici su AWS (sentinel-cogs, Element 84 / AWS Open Data),
solo la finestra che serve, a 10 m. Il catalogo STAC earth-search non è raggiungibile da qui:
la scena è scelta a mano (vedi SCENA) guardando le nuvole nella banda SCL sopra Lecco.

Attribuzione obbligatoria: «Contiene dati Copernicus Sentinel modificati 2025».

Uso:  python3 scripts/territorio-sentinel.py [tappa …]
Serve: pip install rasterio pyproj numpy pillow  (e, dietro il proxy, CURL_CA_BUNDLE=/root/.ccr/ca-bundle.crt)
"""
import json
import math
import os
import sys

import numpy as np
import rasterio
from PIL import Image, ImageFilter
from pyproj import Transformer
from rasterio.windows import from_bounds

QUI = os.path.dirname(os.path.abspath(__file__))
PISTE = os.path.join(QUI, '..', 'public', 'piste')
# 9 giugno 2025, 10:26 UTC: nessuna nuvola sopra Lecco, prati ancora verdi
SCENA = 'sentinel-s2-l2a-cogs/32/T/NR/2025/6/S2B_32TNR_20250609_0_L2A'
# la stessa ripresa (stesso passaggio, 8 secondi dopo) sulla tessera a nord: serve oltre il bordo di NR
# (nord UTM 5 100 000, all'altezza di Premana) per le prove del rally in alta Valsassina
SCENA_NORD = 'sentinel-s2-l2a-cogs/32/T/NS/2025/6/S2B_32TNS_20250609_1_L2A'
NORD_NR = 5100000
BASE = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
SOLE_AZ, SOLE_EL = 150.4, 65.0  # sole al momento della foto (dai metadati della scena)
ANNO = 2025

os.environ.setdefault('CURL_CA_BUNDLE', os.environ.get('SSL_CERT_FILE', '/root/.ccr/ca-bundle.crt'))
utm = Transformer.from_crs(4326, 32632, always_xy=True)


class Proiezione:
    """La stessa di piste-rioni.py: metri locali, x verso est, z verso sud."""

    def __init__(self, lat0, lon0):
        self.lon0, self.lat0 = lon0, lat0
        self.kx = 111320 * math.cos(math.radians(lat0))
        self.ky = 110574

    def ll(self, x, z):
        return self.lon0 + x / self.kx, self.lat0 - z / self.ky


def leggi_bande(e0, n0, e1, n1, risoluzione):
    """Riflettanza B04, B03, B02, B08 (0…1) nella finestra UTM, alla risoluzione chiesta (metri)."""
    bande = []
    trasf = None
    forma = (max(2, int(round((n1 - n0) / risoluzione))), max(2, int(round((e1 - e0) / risoluzione))))
    trasf = (e0, n1, (e1 - e0) / forma[1], (n1 - n0) / forma[0])
    # oltre il bordo nord della tessera si prende la stessa ripresa dalla tessera di sopra (dove la prima non ha dati)
    scene = [SCENA] + ([SCENA_NORD] if n1 > NORD_NR - 1000 else [])
    def finestra(scena, b, e0, n0, e1, n1, forma):
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY='4'):
            with rasterio.open(f'/vsicurl/{BASE}{scena}/{b}.tif') as d:
                w = from_bounds(e0, n0, e1, n1, d.transform)
                return d.read(1, window=w, out_shape=forma, boundless=True, fill_value=0,
                              resampling=rasterio.enums.Resampling.average).astype(np.float32)

    for b in ('B04', 'B03', 'B02', 'B08'):
        a = finestra(SCENA, b, e0, n0, e1, n1, forma)
        if len(scene) > 1:
            q = finestra(SCENA_NORD, b, e0, n0, e1, n1, forma)
            # sulla tessera nord c'è un velo di foschia (più luce, soprattutto nel blu): si toglie la differenza
            # mediana misurata pixel per pixel nella striscia dove le due tessere si sovrappongono (3 km sotto il bordo)
            fs = (int(3000 / 20), max(2, int((e1 - e0) / 20)))
            m1 = finestra(SCENA, b, e0, NORD_NR - 3000, e1, NORD_NR - 20, fs)
            m2 = finestra(SCENA_NORD, b, e0, NORD_NR - 3000, e1, NORD_NR - 20, fs)
            ok = (m1 > 0) & (m2 > 0)
            velo = float(np.median(m2[ok] - m1[ok])) if ok.sum() > 100 else 0.0
            a = np.where(a > 0, a, np.where(q > 0, np.maximum(1, q - velo), 0))
        # i COG di Element 84 hanno già l'offset di -0,1 applicato (earthsearch:boa_offset_applied)
        bande.append(np.where(a > 0, a * 1e-4, np.nan))
    return np.stack(bande, -1), trasf


def campiona(img, trasf, E, N):
    """Interpolazione bilineare di img (righe = nord→sud) nei punti UTM E, N."""
    e0, n1, de, dn = trasf
    c = (E - e0) / de - 0.5
    r = (n1 - N) / dn - 0.5
    c0 = np.clip(np.floor(c).astype(int), 0, img.shape[1] - 2)
    r0 = np.clip(np.floor(r).astype(int), 0, img.shape[0] - 2)
    fc = np.clip(c - c0, 0, 1)[..., None]
    fr = np.clip(r - r0, 0, 1)[..., None]
    a = img[r0, c0] * (1 - fc) + img[r0, c0 + 1] * fc
    b = img[r0 + 1, c0] * (1 - fc) + img[r0 + 1, c0 + 1] * fc
    return a * (1 - fr) + b * fr


def ombreggiatura(h, cella, az, el):
    """Coseno dell'incidenza del sole sul rilievo (griglia h, righe da nord a sud)."""
    gz, gx = np.gradient(h, cella)  # gz: verso sud, gx: verso est
    nx, ny, nz = -gx, np.ones_like(h), -gz
    l = np.sqrt(nx * nx + ny * ny + nz * nz)
    a, e = math.radians(az), math.radians(el)
    sx, sy, sz = math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)  # z verso sud
    return np.clip((nx * sx + ny * sy + nz * sz) / l, 0.05, 1)


def colore(rifl, luce=None, città=False):
    """Dalla riflettanza al colore della trama, pensata come albedo in un motore PBR (lineare → sRGB).

    città=True (trama vicina): dove non c'è vegetazione (NDVI basso) la foto a 10 m è un impasto di tetti,
    strade e cortili che a terra sembra fango: lì si schiarisce verso il grigio chiaro dei selciati,
    perché le case e le strade vere il gioco le disegna sopra."""
    v = np.nan_to_num(rifl[..., :3], nan=0.06)
    nir = np.nan_to_num(rifl[..., 3], nan=0.3)
    ndvi = (nir - v[..., 0]) / np.maximum(nir + v[..., 0], 1e-3)
    if luce is not None:
        # toglie un po' dell'ombreggiatura della foto (sole da sud-est alle 10): in gioco il sole è a ovest.
        # Poco, perché il rilievo a 140 m è più grossolano della foto a 10 m.
        rel = np.clip(luce / math.sin(math.radians(SOLE_EL)), 0.6, 1.1)
        v = v / (0.8 + 0.2 * rel)[..., None]
    # bilanciamento del bianco: la foschia residua fa i verdi un po' azzurri
    v = np.clip(v * np.array([1.1, 1.0, 0.8]), 0, 1)
    # le foglie riflettono poco nel visibile (5–8 %): si alza l'esposizione con una spalla morbida
    lin = v * 3.3
    lin = lin / (1 + lin * 0.6)
    if città:
        selciato = np.array([0.30, 0.285, 0.25])  # pietra e cemento chiari (lineare)
        k = np.clip((0.34 - ndvi) / 0.2, 0, 1)[..., None]
        lin = lin * (1 - 0.55 * k) + selciato * 0.55 * k
    # saturazione naturale, appena più viva (l'atmosfera residua spegne un po' i verdi)
    y = (lin * np.array([0.2126, 0.7152, 0.0722])).sum(-1, keepdims=True)
    lin = np.clip(y + (lin - y) * 1.3, 0, 1)
    srgb = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
    return (np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)


def trama_griglia(pr, x0, z0, larg, alt, px_x, px_z, risoluzione, h=None, cella=None, città=False):
    """Immagine px_z × px_x della zona [x0, x0+larg] × [z0, z0+alt] in metri locali."""
    xs = x0 + (np.arange(px_x) + 0.5) / px_x * larg
    zs = z0 + (np.arange(px_z) + 0.5) / px_z * alt
    X, Z = np.meshgrid(xs, zs)
    lon, lat = pr.ll(X, Z)
    E, N = utm.transform(lon, lat)
    marg = 200
    img, trasf = leggi_bande(E.min() - marg, N.min() - marg, E.max() + marg, N.max() + marg, risoluzione)
    rifl = campiona(img, trasf, E, N)
    luce = None
    if h is not None:
        lu = ombreggiatura(h, cella, SOLE_AZ, SOLE_EL)
        # dalla griglia dei nodi ai pixel
        gi = np.clip((zs - z0) / cella, 0, h.shape[0] - 1.001)
        gj = np.clip((xs - x0) / cella, 0, h.shape[1] - 1.001)
        I, J = np.meshgrid(gi, gj, indexing='ij')
        i0, j0 = I.astype(int), J.astype(int)
        fi, fj = I - i0, J - j0
        luce = (lu[i0, j0] * (1 - fi) * (1 - fj) + lu[i0 + 1, j0] * fi * (1 - fj)
                + lu[i0, j0 + 1] * (1 - fi) * fj + lu[i0 + 1, j0 + 1] * fi * fj)
    return colore(rifl, luce, città)


def fai(tappa):
    d = json.load(open(os.path.join(PISTE, f'{tappa}.json')))
    lat0, lon0 = d['origine']
    pr = Proiezione(lat0, lon0)

    L = d['lontano']
    n, cl = L['n'], L['cella']
    lato = (n - 1) * cl
    hl = np.array(L['h'], dtype=np.float32).reshape(n, n)
    rgb = trama_griglia(pr, L['x0'], L['z0'], lato, lato, 1024, 1024, 25, hl, cl)
    Image.fromarray(rgb).save(os.path.join(PISTE, f'territorio-{tappa}-lontano.jpg'), quality=84, optimize=True)

    T = d['terreno']
    w, a = (T['nx'] - 1) * T['cella'], (T['nz'] - 1) * T['cella']
    # 2,5 m per pixel (la foto è a 10 m: si ingrandisce con un'interpolazione morbida, i dettagli li mette il gioco)
    px_x, px_z = min(2048, int(w / 2.5)), min(2048, int(a / 2.5))
    ht = np.array(T['h'], dtype=np.float32).reshape(T['nz'], T['nx'])
    rgb = trama_griglia(pr, T['x0'], T['z0'], w, a, px_x, px_z, 10, ht, T['cella'], città=True)
    im = Image.fromarray(rgb).filter(ImageFilter.UnsharpMask(radius=2, percent=40, threshold=2))
    im.save(os.path.join(PISTE, f'territorio-{tappa}-vicino.jpg'), quality=82, optimize=True)
    print(f'{tappa}: lontano 1024², vicino {px_x}×{px_z}')


if __name__ == '__main__':
    tappe = sys.argv[1:] or [t['id'] for t in json.load(open(os.path.join(PISTE, 'indice.json')))]
    for t in tappe:
        fai(t)
