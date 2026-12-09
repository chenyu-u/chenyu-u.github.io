# tools/gentex.py · bakes the tileable textures for the home page hall (tex/): python3 tools/gentex.py
import numpy as np, cv2
rng=np.random.default_rng(7)
import os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'tex') + '/'
def noise(n, scales=((4,.5),(16,.3),(64,.15),(256,.05))):
    """tileable fractal noise in [0,1] by summing upsampled random grids"""
    out=np.zeros((n,n),np.float32)
    for s,a in scales:
        g=rng.random((s,s)).astype(np.float32)
        g=np.tile(g,(3,3)); big=cv2.resize(g,(n*3,n*3),interpolation=cv2.INTER_CUBIC)[n:2*n,n:2*n]
        out+=a*big
    out-=out.min(); out/=out.max(); return out
def blur(a,s): return cv2.GaussianBlur(a,(0,0),s,borderType=cv2.BORDER_WRAP) if hasattr(cv2,'BORDER_WRAP') else cv2.GaussianBlur(np.tile(a,(3,3)),(0,0),s)[a.shape[0]:2*a.shape[0],a.shape[1]:2*a.shape[1]]
def wblur(a,s):
    h,w=a.shape[:2]; t=np.tile(a,(3,3) if a.ndim==2 else (3,3,1)); return cv2.GaussianBlur(t,(0,0),s)[h:2*h,w:2*w]
def normal(height, strength):
    h=np.tile(height,(3,3)); gy,gx=np.gradient(h*strength); n0=height.shape[0]
    gx=gx[n0:2*n0,n0:2*n0]; gy=gy[n0:2*n0,n0:2*n0]
    nz=np.ones_like(gx); l=np.sqrt(gx*gx+gy*gy+1); nx=-gx/l; ny=gy/l; nz=nz/l
    return np.dstack([(nx*.5+.5),(ny*.5+.5),(nz*.5+.5)])
def save(name, arr, q=82, size=None):
    a=np.clip(arr,0,1)
    if a.ndim==2: a=np.dstack([a,a,a])
    img=(a[...,::-1]*255+.5).astype(np.uint8)
    for s in ([None] if size is None else size):
        im=img if s is None else cv2.resize(img,(s,s),interpolation=cv2.INTER_AREA)
        fn=OUT+name+('' if s is None else f'-{s}')+'.webp'
        cv2.imwrite(fn, im, [cv2.IMWRITE_WEBP_QUALITY,q]); print(fn)

N=1024
# ── floor: 4x4 grey tiles (0.6 m) with grout, scuffs, dirt ──
T=N//4; yy,xx=np.mgrid[0:N,0:N]
lx=(xx%T); ly=(yy%T); edge=np.minimum(np.minimum(lx,T-1-lx),np.minimum(ly,T-1-ly)).astype(np.float32)
grout=1-np.clip((edge-1.0)/2.5,0,1)            # 1 in the joint
tileid=(yy//T)*4+(xx//T); tv=rng.normal(0,.035,16)[tileid]
n1=noise(N); n2=noise(N,((32,.4),(128,.4),(512,.2)))
alb=.52+tv+(n1-.5)*.10+(n2-.5)*.06
# scuffs: thin dark arcs
sc=np.zeros((N,N),np.float32)
for i in range(70):
    c=(int(rng.integers(0,N)),int(rng.integers(0,N))); ax=(int(rng.integers(20,160)),int(rng.integers(4,40)))
    cv2.ellipse(sc,c,ax,float(rng.uniform(0,180)),float(rng.uniform(0,90)),float(rng.uniform(100,250)),float(rng.uniform(.3,1)),1,cv2.LINE_AA)
sc=wblur(sc,.7)
# yellowish-free grime near grout
alb=alb-sc*.10-grout*.20-wblur(grout,6)*.05
spots=(noise(N,((256,1),))>.93).astype(np.float32); alb-=wblur(spots,1.2)*.05
save('floor-c', alb, 80, [1024,512])
rough=.62+(n2-.5)*.18-sc*.25+grout*.2
ao=1-wblur(grout,3)*.5
save('floor-orm', np.dstack([ao,rough,np.zeros_like(ao)]), 82, [1024,512])
h=-grout*1.0+(n1-.5)*.25+sc*.15
save('floor-n', normal(wblur(h,1),3.0), 88, [1024,512])

# ── acoustic wall: 2 x 2 panels (1.2 m) with seams and fine perforation ──
N=512; yy,xx=np.mgrid[0:N,0:N]; P=N//2
lx=xx%P; ly=yy%P; e=np.minimum(np.minimum(lx,P-1-lx),np.minimum(ly,P-1-ly)).astype(np.float32)
seam=1-np.clip((e-.5)/2,0,1)
perf=((xx%8==4)&(yy%8==4)).astype(np.float32); perf=wblur(perf,.6); perf/=perf.max()
pid=(yy//P)*2+(xx//P); pv=rng.normal(0,.03,4)[pid]
nw=noise(N,((8,.5),(32,.3),(128,.2)))
alb=.5+pv*.6+(nw-.5)*.1-perf*.12-seam*.11
save('wall-c', alb, 80, [512])
save('wall-n', normal(wblur(-seam*1.2-perf*.3,.8),2.5), 85, [512])

# ── painted steel: wear for the nozzle and the test table (tinted by material colour) ──
N=512; n1=noise(N,((8,.4),(32,.3),(128,.2),(512,.1)))
chips=(noise(N,((64,.6),(256,.4)))>.82).astype(np.float32); chips=wblur(chips,.8)
scr=np.zeros((N,N),np.float32)
for i in range(120):
    x0,y0=rng.integers(0,N,2); L=rng.integers(10,90); a=rng.uniform(0,np.pi)
    cv2.line(scr,(int(x0),int(y0)),(int(x0+L*np.cos(a)),int(y0+L*np.sin(a))),float(rng.uniform(.3,1)),1,cv2.LINE_AA)
alb=.92+(n1-.5)*.12-scr*.12+chips*.0
save('paint-c', alb, 80, [512])
rough=.48+(n1-.5)*.2+scr*.18+chips*.25
save('paint-orm', np.dstack([1-chips*.2,rough,chips*.6]), 82, [512])

# ── wood (crate, pallets): long grain ──
r3=np.random.default_rng(3); N=256
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
low=cv2.resize(r3.random((4,4)).astype(np.float32),(N,N),interpolation=cv2.INTER_CUBIC)
fib=cv2.resize(r3.random((N,8)).astype(np.float32),(N,N),interpolation=cv2.INTER_LINEAR)   # streaks along x
v=(np.sin(yy*.32+low*18)*.5+.5)*.6+fib*.4
cv2.imwrite(OUT+'wood-c.webp',(np.clip(np.dstack([.30+v*.06,.48+v*.08,.66+v*.09]),0,1)*255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78])
