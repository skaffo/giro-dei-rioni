"""Montagne del gioco dal rilievo a 10 m: public/piste/monti*-quote.webp, -normali.webp e -colori.webp.

python3 scripts/monti-10m.py <cartella>      # la stessa di rilievo-10m.py, da lanciare prima
Dove TINITALY non arriva restano le quote che ci sono già (Terrarium, scripts/monti.mjs)."""
import numpy as np,math,sys,rasterio,glob,os
from pyproj import Transformer
from scipy.ndimage import map_coordinates as mc,gaussian_filter as gf
from PIL import Image
P=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','public','piste'))+'/';os.chdir(sys.argv[1]);t=Transformer.from_crs(4326,32632,always_xy=True)
rgb=np.load('rgb.npy').astype(np.float32);R=[rasterio.open(f) for f in glob.glob('dem/w*/*/*.tif')]
rif=np.asarray(Image.open(P+'territorio-centro-lontano.jpg').convert('RGB')).astype(np.float32);print('rif',rif.mean((0,1)),rif.std((0,1)))
for nome,la0,lo0 in (('monti',45.852,9.405),('monti-valsassina',45.99,9.41)):
    N=2048;L=34000;a=(np.arange(N)/(N-1)-.5)*L;x,z=np.meshgrid(a,a);lo=lo0+x/(111320*math.cos(math.radians(la0)));la=la0-z/110574;E,No=t.transform(lo,la)
    H=np.full((N,N),np.nan,np.float32)
    for r in R:
        d=r.read(1).astype(np.float32);d[(d<-50)|(d==r.nodata)]=np.nan;tr=r.transform;i=(E-tr.c)/10-.5;j=(tr.f-No)/10-.5;h=mc(np.nan_to_num(d,nan=-9999),[j,i],order=1,cval=-9999);ok=np.isnan(H)&(h>-50);H[ok]=h[ok]
    v=np.asarray(Image.open(P+nome+'-quote.webp').convert('RGB')).astype(np.float32);v=(v[...,0]*256+v[...,1])/4;q=np.arange(N)/(N-1)*1023;jj,ii=np.meshgrid(q,q,indexing='ij');V=mc(v,[jj,ii],order=1,mode='nearest')
    buchi=np.isnan(H);print(nome,'buchi',round(buchi.mean()*100,1),'% diff mediana',np.nanmedian(np.abs(H-V)));H=np.where(buchi,V,H)
    np.save(nome+'-H.npy',H)
    q=np.arange(1024)/1023*(N-1);jj,ii=np.meshgrid(q,q,indexing='ij');h=np.round(mc(H,[jj,ii],order=1)*4).astype(int)
    Image.fromarray(np.stack([h>>8,h&255,h*0],-1).astype(np.uint8)).save(P+nome+'-quote.webp',lossless=True,quality=100,method=6)
    gz,gx=np.gradient(H,L/(N-1));l=np.sqrt(1+gx*gx+gz*gz);n=np.stack([-gx/l,1/l,-gz/l],-1);Image.fromarray(np.round((n*.5+.5)*255).astype(np.uint8)).save(P+nome+'-normali.webp',quality=84,method=6)
    i=(E-512000)/10-.5;j=(5108000-No)/10-.5;c=np.stack([mc(rgb[...,k],[j,i],order=1,mode='nearest') for k in range(3)],-1)/10000;c=np.clip(c/.25,0,1)**(1/2.2)*255
    c=(c-c.mean((0,1)))/c.std((0,1))*rif.std((0,1))+rif.mean((0,1));Image.fromarray(np.clip(c,0,255).astype(np.uint8)).save(P+nome+'-colori.webp',quality=62,method=6)
    for k,A,B in (('Due Mani',45.89936,9.44968),('Grignone',45.9534,9.38768),('Resegone',45.85841,9.46886)):
        X=int(((B-lo0)*111320*math.cos(math.radians(la0))/L+.5)*2047);Y=int((-(A-la0)*110574/L+.5)*2047);w=H[max(0,Y-15):Y+16,max(0,X-15):X+16];print(k,w.max() if w.size else None)
