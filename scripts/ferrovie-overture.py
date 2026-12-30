# Legge da Overture Maps (S3, senza chiave) solo i pezzi dei parquet nel riquadro: vedi scripts/ferrovie.py.
import io, re, sys, json, requests, pyarrow.parquet as pq, pyarrow as pa
from concurrent.futures import ThreadPoolExecutor
H = 'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
S = requests.Session()
class F(io.RawIOBase):
    def __init__(s, url): s.url, s.pos = url, 0; s.size = int(S.head(url, timeout=60).headers['Content-Length'])
    def seekable(s): return True
    def readable(s): return True
    def tell(s): return s.pos
    def seek(s, o, w=0): s.pos = o if w == 0 else s.pos + o if w == 1 else s.size + o; return s.pos
    def read(s, n=-1):
        if n < 0: n = s.size - s.pos
        if n == 0: return b''
        r = S.get(s.url, headers={'Range': f'bytes={s.pos}-{s.pos+n-1}'}, timeout=120); s.pos += len(r.content); return r.content
    def readinto(s, b): d = s.read(len(b)); b[:len(d)] = d; return len(d)
X0, X1, Y0, Y1 = map(float, sys.argv[2:6])
def chiavi(p):
    x = S.get(H + f'?list-type=2&prefix=release/2026-12-16.0/{p}', timeout=60).text
    return re.findall(r'<Key>([^<]*)</Key>', x)
def stat(rg, nome):
    for i in range(rg.num_columns):
        c = rg.column(i)
        if c.path_in_schema == nome and c.statistics: return c.statistics.min, c.statistics.max
def guarda(k, filtro, colonne):
    f = pq.ParquetFile(io.BufferedReader(F(H + k), 1 << 20)); md = f.metadata; buoni = []
    for g in range(md.num_row_groups):
        rg = md.row_group(g)
        a, b, c, d = stat(rg, 'bbox.xmin'), stat(rg, 'bbox.xmax'), stat(rg, 'bbox.ymin'), stat(rg, 'bbox.ymax')
        if a and a[0] <= X1 and b[1] >= X0 and c[0] <= Y1 and d[1] >= Y0: buoni.append(g)
    righe = []
    for g in buoni:
        t = f.read_row_group(g, columns=colonne).to_pylist()
        for r in t:
            bb = r['bbox']
            if bb['xmin'] <= X1 and bb['xmax'] >= X0 and bb['ymin'] <= Y1 and bb['ymax'] >= Y0 and filtro(r): righe.append(r)
    return k, len(buoni), righe
tema = sys.argv[1]
if tema == 'rail':
    ks = chiavi('theme=transportation/type=segment/'); col = ['id', 'subtype', 'class', 'names', 'geometry', 'bbox', 'level_rules', 'rail_flags']; flt = lambda r: r['subtype'] == 'rail'
else:
    ks = chiavi('theme=base/type=infrastructure/'); col = ['id', 'subtype', 'class', 'names', 'geometry', 'bbox']; flt = lambda r: r['subtype'] == 'aerialway'
tutti = []
def uno(k):
    try: return guarda(k, flt, col)
    except Exception as e: return k, -1, str(e)
with ThreadPoolExecutor(6) as ex:
    for k, n, r in ex.map(uno, ks):
        if n: print(k.split('/')[-1][:30], n, len(r) if isinstance(r, list) else r, flush=True)
        if isinstance(r, list): tutti += r
from shapely import wkb
for r in tutti:
    g = wkb.loads(r['geometry']); r['tipo'] = g.geom_type; r['geometry'] = list(g.exterior.coords) if g.geom_type == 'Polygon' else list(g.coords) if hasattr(g, 'coords') else []
json.dump(tutti, open(f'{tema}.json', 'w'), default=str)
print('totale', len(tutti))
