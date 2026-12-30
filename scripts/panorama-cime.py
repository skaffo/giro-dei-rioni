"""Panorama delle otto cime per la presentazione, visto dal Moregallo (public/landing/cime.webp).

python3 scripts/panorama-cime.py <cartella>  # la stessa di rilievo-10m.py; scrive cime.png
Poi va ridotto a 2800 px e salvato in webp. Se cambia l'inquadratura vanno rifatte le posizioni in src/cime.ts."""
import numpy as np,math,sys,os
from scipy.ndimage import map_coordinates as mc,gaussian_filter as gf
from PIL import Image
from pyproj import Transformer
t=Transformer.from_crs(4326,32632,always_xy=True)
E0,N1=512000,5108000
os.chdir(sys.argv[1])
dem=np.load('dem.npy');dem=np.where(np.isnan(dem),200,dem);rgb=np.load('rgb.npy').astype(np.float32)
lago=(rgb.sum(-1)<900)&(dem<204);lago=gf(lago.astype(np.float32),1.2)
PXG,A0,A1,SU,GIU,SS=22,12,156,16,17,2
e,n=t.transform(9.34006,45.8664);Y=1345.
def ij(E,N): return (N1-N)/10-.5,(E-E0)/10-.5
def H(E,N): 
    j,i=ij(E,N);return mc(dem,[j,i],order=1,mode='nearest')
W=int((A1-A0)*PXG*SS);f=PXG*SS*180/math.pi;top=math.tan(math.radians(SU));bot=math.tan(math.radians(-GIU));Hh=int(f*(top-bot))
conv=math.radians(0.0) 
az=np.radians(A0+(np.arange(W)+.5)/(PXG*SS))
D=[60.]
while D[-1]<42000: D.append(D[-1]+max(6,D[-1]*.0022))
D=np.array(D);print(W,Hh,len(D))
sa,ca=np.sin(az),np.cos(az);dist=np.full((Hh,W),np.nan,np.float32);righe=np.arange(Hh)[:,None]
cur=np.full(W,Hh,float) # riga piu' alta gia' coperta
pt=None;pd=None
for d in D:
    h=H(e+sa*d,n+ca*d)-d*d*.87/12742000
    r=(top-(h-Y)/d)*f
    if pt is not None:
        nuovo=r<cur
        if nuovo.any():
            c=np.where(nuovo)[0];lo=np.floor(np.maximum(r[c],0)).astype(int);hi=np.minimum(np.ceil(cur[c]).astype(int),Hh)
            m=max(0,(hi-lo).max())
            for k in range(m):
                y=lo+k;ok=(y<hi)&(y<Hh)&(y>=0);q=c[ok];yy=y[ok]
                fr=np.clip((pt[q]-yy)/np.maximum(pt[q]-r[q],1e-3),0,1);v=np.isnan(dist[yy,q]);dist[yy[v],q[v]]=(pd+(d-pd)*fr)[v]
            cur=np.minimum(cur,r)
    pt,pd=r,d
cielo=np.isnan(dist);d=np.where(cielo,1,dist);EE=e+sa*d;NN=n+ca*d;j,i=ij(EE,NN)
print('raggi ok',cielo.mean())
# luce: sole di pomeriggio, normali e ombre portate sul rilievo
SAZ,SEL=math.radians(238),math.radians(31)
dem2=dem;gy,gx=np.gradient(dem2,10.);nx,ny=-gx,gy;nz=1/np.sqrt(1+gx*gx+gy*gy);nx=nx*nz;ny=ny*nz
s=np.array([math.sin(SAZ)*math.cos(SEL),math.cos(SAZ)*math.cos(SEL),math.sin(SEL)]);lam=np.clip(nx*s[0]+ny*s[1]+nz*s[2],0,1)
omb=np.ones_like(dem);jj,ii=np.mgrid[0:dem.shape[0]:2,0:dem.shape[1]:2].astype(np.float32);mx=np.full(jj.shape,-1e9,np.float32)
for k in list(range(2,40,2))+list(range(40,360,8)): mx=np.maximum(mx,mc(dem,[jj-math.cos(SAZ)*k,ii+math.sin(SAZ)*k],order=1,mode='nearest')-k*10*math.tan(SEL))
o=np.clip((dem[::2,::2]-mx+10)/22,0,1);omb=np.repeat(np.repeat(o,2,0),2,1)[:dem.shape[0],:dem.shape[1]];omb=gf(omb,1)
S=lambda a,o=1: mc(a,[j,i],order=o,mode='nearest')
col=np.stack([S(rgb[...,k],1) for k in range(3)],-1)/10000
L_=S(lam);O=S(omb);nzv=S(nz);h=S(dem);lg=S(lago)
verde=np.clip((col[...,1]-col[...,0])/(col[...,1]+col[...,0]+1e-4)*5,0,1)
# dettaglio piu' fino di 10 m: chiome nel bosco, strati nel calcare
rng=np.random.default_rng(4);T=rng.random((512,512)).astype(np.float32);T=gf(T,1.0,mode='wrap');T=(T-T.mean())/T.std()
N_=lambda x,y,p: mc(T,[np.mod(y/p,512),np.mod(x/p,512)],order=1,mode='wrap')
vis=lambda p: np.clip(1.4-d/(p*f/SS*.55),0,1)
chi=N_(EE,NN,1.7)*vis(5)*.6+N_(EE,NN,3.2)*vis(8)*.5+N_(EE+77,NN,9)*vis(20)*.5
K_=(EE*.8+NN*.6);roc=N_(K_,h*.22,5)*vis(9)*.55+N_(K_+300,h*.3,17)*vis(26)*.55+N_(K_*.12,h+K_*.1,7)*vis(14)*.28+N_(EE,NN+h,2.6)*vis(6)*.35
rip=np.clip((.80-nzv)/.2,0,1)*(1-verde*.6)
ert=np.clip((.70-S(gf(nz,1)))/.22,0,1)*np.clip(1.25-verde*.75,0,1);cal=np.array([.165,.165,.158])*(1+.3*roc)[...,None];col=col*(1-ert[...,None]*.6)+cal*ert[...,None]*.6
col=col*(1+(chi*.3*(1-rip)*np.clip(verde+.15,0,1)+roc*.17*rip)[...,None])
# la foto e' presa col sole alto: si toglie quella luce e si mette la nostra
s2=np.array([math.sin(2.625)*math.cos(1.134),math.cos(2.625)*math.cos(1.134),math.sin(1.134)]);lf=np.clip(nx*s2[0]+ny*s2[1]+nz*s2[2],.55,1);alb=np.minimum(col/(.1+.9*S(gf(lf,1.5)))[...,None],.42)
amb=.5+.5*nzv
lin=np.array([1.04,.88,.80])*alb*(np.array([1.0,.92,.80])*2.5*(L_*O)[...,None]+np.array([.66,.78,1.0])*.5*amb[...,None])
# lago: riflette il cielo
rif=np.array([.15,.27,.36])*(1+.05*N_(EE*.4,NN,6))[...,None];lin=lin*(1-lg[...,None])+rif*lg[...,None]
el=np.degrees(np.arctan(top-(np.arange(Hh)+.5)/f))[:,None]*np.ones((1,W))
# foschia d'aria: piu' densa in basso, azzurra
ext=1-np.exp(-(d/np.array([74000,52000,34000])[:,None,None])*np.exp(-np.clip((h+Y)/2-600,0,None)/2600));ext=np.moveaxis(ext,0,-1)
orizz=np.array([.50,.62,.76]);lin=lin*(1-ext)+orizz*ext*.92
c=np.clip(el/20,0,1)[...,None]**.62;sky=np.array([.60,.72,.83])*(1-c)+np.array([.10,.25,.55])*c
rA=np.random.default_rng(9);q=np.zeros((Hh//4,W//4),np.float32)
for sg,am in ((3,.12),(8,.22),(22,.5),(55,1)): 
    z=gf(rA.standard_normal(q.shape).astype(np.float32),(sg*.45,sg*2));q+=am*z/z.std()
q=np.array(Image.fromarray(q).resize((W,Hh),3));nub=np.clip((q-.2)/2.2,0,1)**1.2*np.clip((el-1.5)/5,0,1)*.8;sky=sky*(1-nub[...,None])+np.array([.95,.96,.98])*nub[...,None]
lin=np.where(cielo[...,None],sky,lin)
g_=lin.mean(-1,keepdims=True);x=np.clip(g_+(lin-g_)*1.0,0,None)*1.0;x=x/(1+np.maximum(x-.55,0)*.75)
img=(np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8);im=Image.fromarray(img).resize((W//SS,Hh//SS),Image.LANCZOS);im.save('cime.png')
print(im.size)
for k,la,lo in [('grignone',45.9534,9.38768),('grignetta',45.9219,9.39072),('campelli',45.95468,9.51703),('duemani',45.89936,9.44968),('sanmartino',45.87467,9.38729),('resegone',45.85841,9.46886),('magnodeno',45.83961,9.44072),('barro',45.83079,9.38021)]:
    a,b=t.transform(lo,la);g=[(float(H(np.array([a+u*10]),np.array([b+w*10]))[0]),a+u*10,b+w*10) for u in range(-14,15) for w in range(-14,15)];z,a,b=max(g);dx,dy=a-e,b-n;dd=math.hypot(dx,dy);z2=z-dd*dd*.87/12742000;tt=(z2-Y)/dd
    pr=max((float(H(np.array([e+dx*u]),np.array([n+dy*u]))[0])-Y)/(dd*u) for u in np.linspace(.02,.97,400))
    print(k,round(z),'x',round((math.degrees(math.atan2(dx,dy))-A0)/(A1-A0)*100,2),'y',round((top-tt)*f/Hh*100,1),'si vede' if tt>pr else 'COPERTA %.2f°'%math.degrees(pr-tt))
