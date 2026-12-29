"""Quote rilevate dalla Regione Lombardia (Database Geo-Topografico, CC-BY 4.0): la mezzeria delle strade e il terreno.

Serve alle strade di montagna: il modello del terreno (Terrarium) ha maglie da una trentina di metri e in un tornante confonde
il ramo di sopra con quello di sotto. Qui le quote vengono dalle linee della viabilità (EL_STR), dai punti quotati (PT_QUO),
dalle linee di rottura (BRK_LN) e dalle curve di livello (Isoipse.zip scompattato in <comune>/isoipse).
Usato da piste-rioni.py con --dbgt, per le prove con «quote_rilevate» in rally.json.
"""
import glob, math, os, sqlite3, struct

import numpy as np
import shapely
from pyproj import Transformer

from topografia import geometria

PASSO_CURVE = 8.0  # un punto ogni tanti metri lungo le curve di livello


def linee_shp(f):
    """Le linee con la quota di uno shapefile PolylineZ (x, y, z), senza librerie apposta."""
    b = open(f, 'rb').read(); p = 100
    while p + 12 < len(b):
        n = struct.unpack('>i', b[p + 4:p + 8])[0] * 2; r = b[p + 8:p + 8 + n]; p += 8 + n
        if struct.unpack('<i', r[:4])[0] != 13:
            continue
        parti, punti = struct.unpack('<2i', r[36:44]); i = np.frombuffer(r, '<i4', parti, 44); o = 44 + 4 * parti
        xy = np.frombuffer(r, '<f8', punti * 2, o).reshape(-1, 2); z = np.frombuffer(r, '<f8', punti, o + 16 * punti + 16)
        for a, c in zip(i, [*i[1:], punti]):
            yield np.c_[xy[a:c], z[a:c]]


class Quote:
    def __init__(self, cartella, riquadro):
        """riquadro: lon min, lat min, lon max, lat max"""
        self.tr = Transformer.from_crs(4326, 7791, always_xy=True)
        x0, y0 = self.tr.transform(riquadro[0], riquadro[1]); x1, y1 = self.tr.transform(riquadro[2], riquadro[3])
        dentro = lambda P: P[(P[:, 0] > x0 - 400) & (P[:, 0] < x1 + 400) & (P[:, 1] > y0 - 400) & (P[:, 1] < y1 + 400) & (P[:, 2] > 100)]
        strade, punti = [], []
        for f in sorted(glob.glob(os.path.join(cartella, '*', 'dbgt.gpkg'))):
            c = sqlite3.connect(f'file:{f}?mode=ro', uri=True)
            leggi = lambda t: (geometria(s) for s, in c.execute(f'select Shape from {t}') if s)
            for g in leggi('EL_STR'):
                for l in getattr(g, 'geoms', [g]):
                    P = shapely.get_coordinates(l, include_z=True)
                    if len(dentro(P)) > 1: strade.append(P)
            for t in ('PT_QUO', 'BRK_LN'):
                for g in leggi(t):
                    punti.append(dentro(shapely.get_coordinates(g, include_z=True)))
            for h in glob.glob(os.path.join(os.path.dirname(f), 'isoipse', '*.shp')):
                for P in linee_shp(h):
                    Q = dentro(P)
                    if not len(Q): continue
                    s = np.r_[0, np.cumsum(np.hypot(*np.diff(Q[:, :2], axis=0).T))] // PASSO_CURVE
                    punti.append(Q[np.r_[True, np.diff(s) > 0]])
        self.strade = [np.c_[a[:-1], a[1:]] for a in strade]
        self.tratti = np.concatenate(self.strade) if strade else np.zeros((0, 6))
        self.punti = np.concatenate([*punti, *(p for p in strade)]) if punti else np.zeros((0, 3))
        print(f'  rilievo della Regione: {len(strade)} strade, {len(self.punti)} punti quotati')

    def strada(self, lon, lat, entro=7.0):
        """Quota della mezzeria rilevata più vicina a ogni punto; nan se è a più di `entro` metri."""
        X = np.stack(self.tr.transform(lon, lat), 1); A, B = self.tratti[:, :3], self.tratti[:, 3:]; out = np.full(len(X), np.nan)
        ab = B[:, :2] - A[:, :2]; l2 = np.maximum((ab ** 2).sum(1), 1e-9)
        for i, x in enumerate(X):
            t = np.clip(((x - A[:, :2]) * ab).sum(1) / l2, 0, 1); d = np.hypot(*(A[:, :2] + t[:, None] * ab - x).T); k = d.argmin()
            if d[k] <= entro: out[i] = A[k, 2] + t[k] * (B[k, 2] - A[k, 2])
        return out

    def terreno(self, modello):
        """Una funzione quota(lon, lat): il rilievo dove c'è, sfumato nel modello (Terrarium) entro 150 m da dove finisce."""
        from scipy.interpolate import LinearNDInterpolator
        from scipy.spatial import cKDTree
        P = self.punti; _, u = np.unique(np.round(P[:, :2], 0), axis=0, return_index=True); P = P[u]
        giu = Transformer.from_crs(7791, 4326, always_xy=True); lo, la = giu.transform(P[:, 0], P[:, 1])
        scarto = P[:, 2] - np.array([modello.quota(a, b) for a, b in zip(lo, la)])
        sano = np.abs(scarto) < 90; f = LinearNDInterpolator(P[sano, :2], scarto[sano], fill_value=0.0); vicini = cKDTree(P[sano, :2])

        class Terreno:
            def quota(_, lon, lat): return float(_.quote([lon], [lat])[0])
            def quote(_, lon, lat):
                X = np.stack(self.tr.transform(lon, lat), 1); d = vicini.query(X)[0]
                return np.array([modello.quota(a, b) for a, b in zip(lon, lat)]) + f(X) * np.clip((230 - d) / 150, 0, 1)
        return Terreno()
