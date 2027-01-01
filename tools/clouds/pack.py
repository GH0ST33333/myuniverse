# Stores the clouds as light, shade and distance, so the page can colour them for any hour of the day.
import numpy as np, os
from PIL import Image
W,H=3072,960; a=np.fromfile('work/clouds/c.raw',np.float32).reshape(H,W,4); S,A,D,al=[a[...,i] for i in range(4)]
s=np.clip(S/.92,0,1)**.8; am=np.clip(A,0,1); hz=np.clip((D-8)/9,0,1); m=al>.02
def box(x,r):
    for ax in (0,1):
        p=np.pad(x,[(r+1,r) if i==ax else (0,0) for i in range(2)],mode='edge'); c=np.cumsum(p,axis=ax,dtype=np.float64); n=2*r+1
        x=((c[n:]-c[:-n]) if ax==0 else (c[:,n:]-c[:,:-n]))/n
    return x.astype(np.float32)
def spread(c):
    w=m.astype(np.float32); x=c*w
    for r in (2,4,8,16,32):
        W1=box(w,r); X1=box(x,r); f=(w<.5)&(W1>1e-3); x=np.where(f,X1/np.maximum(W1,1e-3),x); w=np.where(f,1,w)
    return np.where(w>0,x,float(c[m].mean()))
R,G,B=[spread(c.astype(np.float32)) for c in (s,am,hz)]
im=(np.clip(np.stack([R,G,B,al],-1),0,1)*255+.5).astype(np.uint8); I=Image.fromarray(im,'RGBA')
I.save('assets/clouds.webp',quality=84,alpha_quality=80,method=6); print(os.path.getsize('assets/clouds.webp')//1024,'KB')
