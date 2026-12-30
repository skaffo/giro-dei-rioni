"""Le carte in rilievo della presentazione: Lecco con lago, fiumi, strade e case vere, e il territorio delle gare lunghe (solo rilievo e lago).
Uso: python3 scripts/mappa.py --cache CARTELLA   (la stessa cache di piste-rioni.py: terrarium/, acqua.json, edifici.json, segmenti.json)
Scrive public/landing/mappa-giro.webp e mappa-territorio.webp. I limiti stanno in scripts/mappe.json: li usa anche tracciati.mjs per disegnarci sopra le tappe.
Dati: © OpenStreetMap contributors e Overture Maps (ODbL); quote Terrain Tiles (Mapzen/AWS)."""
import argparse, json, math, os, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from shapely import wkt, wkb
from shapely.geometry import shape

a = argparse.ArgumentParser(); a.add_argument('--cache', required=True); a.add_argument('--carta', choices=['giro', 'territorio'], required=True); a = a.parse_args(); C = a.cache; CITTA = a.carta == 'giro'
QUI = os.path.dirname(os.path.abspath(__file__)); L = json.load(open(f'{QUI}/mappe.json'))[a.carta]
kx, ky = 111320 * math.cos(math.radians((L['sud'] + L['nord']) / 2)), 110574
LARGO = 1500 if CITTA else 1200; m = (L['est'] - L['ovest']) * kx / LARGO; ALTO = round((L['nord'] - L['sud']) * ky / m)
SS = 2; W, H = LARGO * SS, ALTO * SS
px = lambda lon, lat: ((lon - L['ovest']) * kx / m * SS, (L['nord'] - lat) * ky / m * SS)

def quote(z):
    """La griglia delle quote al livello z, dove c'è (altrimenti nan), campionata sulla carta."""
    n = 2 ** z
    lon = L['ovest'] + (np.arange(LARGO) + .5) * m / kx; lat = L['nord'] - (np.arange(ALTO) + .5) * m / ky
    X = (lon + 180) / 360 * n * 256 - .5; r = np.radians(lat); Y = (1 - np.arcsinh(np.tan(r)) / math.pi) / 2 * n * 256 - .5
    x0, x1, y0, y1 = int(X.min()) // 256, int(X.max() + 1) // 256, int(Y.min()) // 256, int(Y.max() + 1) // 256
    G = np.full(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.nan)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            f = f'{C}/terrarium/{z}_{x}_{y}.png'
            if not os.path.exists(f) and not CITTA: urllib.request.urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f)
            if os.path.exists(f):
                p = np.asarray(Image.open(f).convert('RGB'), float); G[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = p[..., 0] * 256 + p[..., 1] + p[..., 2] / 256 - 32768
    X -= x0 * 256; Y -= y0 * 256; xi, yi = np.floor(X).astype(int), np.floor(Y).astype(int); fx, fy = (X - xi)[None], (Y - yi)[:, None]
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy); g = lambda j, i: G[np.clip(yi + j, 0, G.shape[0] - 1)][:, np.clip(xi + i, 0, G.shape[1] - 1)]
    return (g(0, 0) * (1 - fx) + g(0, 1) * fx) * (1 - fy) + (g(1, 0) * (1 - fx) + g(1, 1) * fx) * fy

def liscia(z, r):
    lo, hi = z.min(), z.max(); k = np.exp(-.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
    for asse in (0, 1): z = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * r, 'edge'), k, 'valid'), asse, z)
    return z

z = quote(12); assert not np.isnan(z).any(), 'mancano quote al livello 12'
z = liscia(z, 4 if CITTA else 1)
def luce(z, az, el):
    gy, gx = np.gradient(z * 1.25, m); s = math.radians(el); d = math.radians(az)
    n = np.sqrt(gx ** 2 + gy ** 2 + 1); return np.clip((-gx * math.sin(d) * math.cos(s) + gy * math.cos(d) * math.cos(s) + math.sin(s)) / n, 0, 1)
# luce da nord-ovest come nelle carte svizzere, più una luce larga che tiene leggibili i versanti in ombra
l = .72 * luce(z, 315, 42) + .28 * luce(liscia(z, 14), 290, 60)
piano = .72 * math.sin(math.radians(42)) + .28 * math.sin(math.radians(60))
t = np.clip(.5 + np.tanh((l - piano) * (1.5 if CITTA else 1.15)) * .5, 0, 1)[..., None]
scuro, medio, chiaro = (np.array(c, float) for c in ((150, 156, 165), (228, 230, 233), (255, 255, 255)))
rgb = np.where(t < .5, scuro + (medio - scuro) * (t * 2) ** .85, medio + (chiaro - medio) * (t * 2 - 1))
im = Image.fromarray(rgb.astype('uint8')).resize((W, H), Image.BICUBIC); d = ImageDraw.Draw(im)

def geo(o):
    g = o.get('geometry') or o.get('geom') or o.get('wkt')
    if isinstance(g, dict): return shape(g)
    if isinstance(g, str):
        try: return wkt.loads(g)
        except Exception: return wkb.loads(bytes.fromhex(g))
    return wkb.loads(bytes(g))
def dentro(g):
    b = g.bounds; return b[2] > L['ovest'] and b[0] < L['est'] and b[3] > L['sud'] and b[1] < L['nord']
def pieno(im, d, g, colore):
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon': continue
        q = [px(*c[:2]) for c in p.exterior.coords]
        if p.interiors:
            M = Image.new('L', im.size, 0); e = ImageDraw.Draw(M); e.polygon(q, fill=255)
            for r in p.interiors: e.polygon([px(*c[:2]) for c in r.coords], fill=0)
            im.paste(colore, (0, 0), M)
        else: d.polygon(q, fill=colore)

ACQUA = (163, 184, 199)
for o in json.load(open(f'{C}/acqua.json')):
    g = geo(o)
    if not dentro(g): continue
    if not CITTA and g.area < 2e-5: continue
    if 'Polygon' in g.geom_type: pieno(im, d, g, ACQUA)
    elif 'Line' in g.geom_type and o.get('class') in ('river', 'stream', 'canal'):
        for p in (g.geoms if hasattr(g, 'geoms') else [g]): d.line([px(*c[:2]) for c in p.coords], fill=ACQUA, width=SS * (3 if o.get('class') == 'river' else 1), joint='curve')
GROSSE = {'motorway': 4, 'trunk': 4, 'primary': 4, 'secondary': 3, 'tertiary': 3, 'residential': 1.5, 'unclassified': 1.5}
S = [(o, geo(o)) for o in json.load(open(f'{C}/segmenti.json')) if CITTA and o.get('subtype') == 'road' and o.get('class') in GROSSE]
for o, g in S:
    if dentro(g):
        for p in (g.geoms if hasattr(g, 'geoms') else [g]): d.line([px(*c[:2]) for c in p.coords], fill=(255, 255, 255), width=round(SS * GROSSE[o['class']]), joint='curve')
n = 0
for o in json.load(open(f'{C}/edifici.json')):
    g = geo(o)
    if CITTA and dentro(g): pieno(im, d, g, (112, 118, 128)); n += 1
im = im.resize((LARGO, ALTO), Image.LANCZOS)
f = f'{QUI}/../public/landing/mappa-{a.carta}.webp'; im.save(f, quality=80, method=6)
print(f'{LARGO}x{ALTO}, {m:.2f} m al pixel, {n} case, {os.path.getsize(f) // 1024} kB')
