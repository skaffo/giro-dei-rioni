"""Toglie dal terreno di una tappa i coni che non esistono: punti quotati della Regione presi su tetti e campanili, che
nell'interpolazione diventano collinette a punta in mezzo ai paesi. Si lavora solo in piana (sotto `QUOTA_MAX`), si toccano solo le
punte più strette di una sessantina di metri, e mai la fascia della strada.

python3 scripts/togli-coni.py garlate-1 garlate-2 …      (dopo piste-rioni.py --dbgt; servono numpy, scipy e shapely)
"""
import json, os, sys
import numpy as np
import shapely
from scipy import ndimage as N

QUOTA_MAX, SPORGE, LARGO, STRADA = 250, 3.0, 66, 16
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'piste')
for t in sys.argv[1:]:
    f = os.path.join(R, t + '.json'); d = json.load(open(f)); T = d['terreno']; c = T['cella']
    a = np.array(T['h'], float).reshape(T['nz'], T['nx']); r = int(LARGO / 2 / c)
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; disco = np.hypot(xx, yy) <= r + 0.1
    base = N.grey_opening(a, footprint=disco); liscia = N.gaussian_filter(base, 1.5)
    x, z = np.meshgrid(T['x0'] + np.arange(T['nx']) * c, T['z0'] + np.arange(T['nz']) * c)
    via = shapely.LineString([(p[0], p[2]) for p in d['percorso']]); lontano = shapely.distance(via, shapely.points(x, z)) - STRADA
    # la piana: dove la base, larga un centinaio di metri, è quasi in piano
    piatto = N.maximum_filter(base, footprint=disco) - N.minimum_filter(base, footprint=disco) < 16
    punta = N.binary_dilation((a - base > SPORGE) & (base < QUOTA_MAX) & piatto, iterations=1)
    peso = N.gaussian_filter(punta.astype(float), 0.7) * np.clip(lontano / 12, 0, 1); peso[punta & (lontano > 12)] = 1
    b = np.where(base < QUOTA_MAX, a + (np.minimum(a, liscia) - a) * peso, a)
    print(t, 'celle toccate', int((a - b > 0.5).sum()), 'su', a.size, 'abbassate al più di', round((a - b).max(), 1), 'm; sotto la strada', round(float((a - b)[lontano < 0].max(initial=0)), 2))
    T['h'] = [round(v, 1) for v in b.ravel().tolist()]
    json.dump(d, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
