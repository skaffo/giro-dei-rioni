"""Rilievo a 10 m e colori dal satellite intorno a Lecco, base di monti-10m.py e panorama-cime.py.

python3 scripts/rilievo-10m.py <cartella>
Nella cartella serve dem/ con le tessere TINITALY 1.1 w50550, w50555 e w51050 scompattate
(https://tinitaly.pi.ingv.it, INGV, CC BY 4.0). Scrive dem.npy, rgb.npy e sat.png.
Servono numpy, rasterio, pyproj, pillow e la rete (Sentinel-2 da AWS)."""
import rasterio,numpy as np,glob,os,sys
os.chdir(sys.argv[1])
from rasterio.warp import reproject,Resampling
from rasterio.transform import from_origin
from PIL import Image
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
E0,E1,N0,N1=512000,562000,5060000,5108000;W=(E1-E0)//10;Hh=(N1-N0)//10;T=from_origin(E0,N1,10,10)
dem=np.full((Hh,W),np.nan,np.float32)
for f in glob.glob('dem/w*/**/*.tif',recursive=True):
    with rasterio.open(f) as r:
        a=np.full((Hh,W),np.nan,np.float32);reproject(rasterio.band(r,1),a,dst_transform=T,dst_crs='EPSG:32632',src_nodata=r.nodata,dst_nodata=np.nan,resampling=Resampling.bilinear);dem=np.where(np.isnan(dem)&(a>-50),a,dem);print(f,r.crs,r.res,r.bounds)
print('vuoti',np.isnan(dem).mean());np.save('dem.npy',dem)
t=Transformer.from_crs(4326,32632,always_xy=True)
for n,la,lo in [('Grignone',45.9534,9.38768),('Grignetta',45.9219,9.39072),('Campelli',45.95468,9.51703),('San Martino',45.87467,9.38729),('Resegone',45.85841,9.46886),('Magnodeno',45.83961,9.44072),('Barro',45.83079,9.38021),('Due Mani',45.89936,9.44968),('Moregallo',45.8664,9.34006)]:
    e,nn=t.transform(lo,la);j=int((N1-nn)/10);i=int((e-E0)/10);print(n,round(float(np.nanmax(dem[j-12:j+13,i-12:i+13]))),flush=True)
B='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/'
def banda(x):
    s,b=x;a=np.zeros((Hh,W),np.float32)
    with rasterio.open(f'{B}{s}/{b}.tif') as r: reproject(rasterio.band(r,1),a,dst_transform=T,dst_crs='EPSG:32632',resampling=Resampling.bilinear)
    return a
NR='sentinel-s2-l2a-cogs/32/T/NR/2025/6/S2B_32TNR_20250609_0_L2A';NS='sentinel-s2-l2a-cogs/32/T/NS/2025/6/S2B_32TNS_20250609_1_L2A'
with ThreadPoolExecutor(6) as ex: R=list(ex.map(banda,[(s,b) for s in (NR,NS) for b in ('B04','B03','B02')]))
rgb=np.stack([np.where(R[k]>0,R[k],R[k+3]) for k in range(3)],-1);np.save('rgb.npy',rgb.astype(np.uint16));print(rgb.shape,np.percentile(rgb,[1,50,99],axis=(0,1)))
Image.fromarray((np.clip(rgb/2500,0,1)**(1/2.2)*255).astype(np.uint8)).resize((1250,1200)).save('sat.png')
