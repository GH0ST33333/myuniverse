# The music on the page: a small original waltz for piano, a music box and quiet strings.
#   python3 tools/music/compose.py <folder with the piano recordings> <out.wav>
# The piano is Alexander Holm's Salamander Grand (CC BY 3.0), from the npm packages @audio-samples/piano-velocity3 ... 9.
import sys, subprocess, glob, os, re
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, sosfiltfilt
SR=48000; rng=np.random.default_rng(12)
DO=61                                   # D flat major
DEG={'1':0,'b2':1,'2':2,'b3':3,'3':4,'4':5,'b5':6,'5':7,'b6':8,'6':9,'b7':10,'7':11}
def pitch(s):                           # "3'" = the third, one octave up; "5," = the fifth, one octave down
    o=s.count("'")-s.count(','); return DO+DEG[s.strip("',")]+12*o

# ---- what is played -------------------------------------------------------------------------------
# left hand: six quavers a bar, each chord spelled so that one hand could really hold it
L={ 'I':"1, 5, 3 5 3 5,", 'V7':"7,, 5, 2 5 2 5,", 'vi':"6,, 3, 1 5 1 3,", 'IV':"4,, 1, 6, 3 6, 1,", 'I3':"3,, 1, 5, 1 5, 1,", 'IVb':"4,, 1, 6, 4 1 6,", 'ii':"2, 6, 1 4 1 6,", 'Vs':"5,, 2, 5, 1 5, 2,", 'V':"5,, 2, 7, 2 7, 5,", 'iii':"3,, 7,, 5, 7, 5, 7,,", 'iv':"4,, 1, b6, 2 1 b6,", 'I9':"1, 5, 2 3 5 3" }
V="I V7 vi IV I3 IVb ii Vs".split(); C="vi iii IV I ii I3 IV V".split()
LH=['I','IVb','I','Vs']+V+V[:7]+['V']+C+C[:7]+['V']+V+['IV','iv','I','I9']
# right hand: bar by bar, note:beats. r = rest
RH=["r:3","r:3","r:3","r:2 5:1",
 "3':1.5 2':.5 1':1","2':2 7:1","1':1.5 7:.5 6:1","6:1 5:.5 3:1.5","5:1 1':1 2':1","4':1.5 3':.5 1':1","2':1.5 1':.5 6:1","1':1.5 7:1.5",
 "5:.5 1':.5 3':1.5 2':.5","2':1 5':1.5 4':.5","3':1.5 2':.5 1':1","6:.5 1':.5 3':2","5':1.5 3':.5 1':1","4':1.5 3':.5 1':1","2':1 4':.5 3':.5 2':1","2':1.5 7:1.5",
 "1':.5 3':.5 6':2","5':2 3':1","4':1 3':.5 4':.5 6':1","5':3","4':.5 5':.5 6':1 4':1","5':1.5 3':.5 1':1","6:.5 1':.5 4':1 3':.5 2':.5","2':1.5 5:1.5",
 "1':.5 3':.5 6':1.5 5':.5","7':1 5':2","6':1.5 5':.5 4':1","5':1 1'':2","6':1 4':.5 5':.5 6':1","5':1.5 3':.5 1':1","4':1.5 3':.5 1':1","2':1 7:2",
 "3':1.5 2':.5 1':1","2':2 7:1","1':1.5 7:.5 6:1","6:1 5:.5 3:1.5","5:1 1':1 2':1","4':1.5 3':.5 1':1","2':1.5 1':.5 6:1","1':1.5 7:1.5",
 "6:1.5 1':.5 4':1","2':1.5 1':.5 b6:1","5:3","r:3"]
# a second voice under the tune where it opens up
ALTO={20:"3':3",21:"7:3",22:"1':3",23:"1':1.5 3':1.5",24:"1':3",25:"1':1.5 5:1.5",26:"1:3",27:"7:3",28:"3':3",29:"3':1 7:2",30:"1':3",31:"3':1 5':2",32:"2':1 1':2",33:"1':1.5 5:1.5",34:"1':1.5 6:1.5",35:"5:3"}
BOX={23:"r:1.5 3'':.5 5'':1",27:"r:1.5 2'':.5 5'':1",31:"r:2 5'':.5 3'':.5",36:"3'':1.5 2'':.5 1'':1",37:"2'':2 r:1",38:"1'':1.5 7':.5 6':1",39:"6':1 5':.5 3':1.5",40:"5':1 1'':1 2'':1",41:"4'':1.5 3'':.5 1'':1",42:"2'':1.5 1'':.5 6':1",43:"1'':1.5 7':1.5",46:"r:1 3'':.5 5'':.5 1''':1",47:"r:1 5':1 3'':1"}
PAD={ 'I':"1, 5, 3",'V7':"7,, 5, 2",'vi':"6,, 3 1",'IV':"4,, 1 6,",'I3':"3, 5, 1",'IVb':"4,, 1 6,",'ii':"2, 6, 4",'Vs':"5, 1 2",'V':"5, 7, 2",'iii':"3, 7, 5",'iv':"4,, 1 b6,",'I9':"1, 5, 3" }
# loudness of each section, and how much the strings are in
SECT=[(0,4,.50,0,0),(4,12,.60,.0,.16),(12,20,.66,.30,.55),(20,28,.72,.62,.8),(28,36,.84,.85,1.),(36,44,.56,.6,.28),(44,48,.50,.28,0)]
def level(b):
    for a,z,v,p0,p1 in SECT:
        if a<=b<z: return v,p0+(p1-p0)*(b-a)/(z-a)
    return .5,0
# time: about 69 to the minute, breathing at the ends of phrases
def tempo(b):
    t=69.; 
    if b<4: t=64+b*1.2
    if 28<=b<35: t=72.
    if b in(11,19,27): t*=.93
    if b==35: t*=.84
    if b>=36: t=66.
    if b==43: t*=.90
    if b>=44: t=62-3.5*(b-44)
    return t
start=[0.35]
for b in range(48): start.append(start[-1]+3*60/tempo(b))
def at(b,beat): d=(start[b+1]-start[b])/3; return start[b]+beat*d
def parse(s):
    t=0
    for w in s.split():
        n,d=w.split(':'); d=float(d)
        if n!='r': yield pitch(n),t,d
        t+=d
N=int((start[-1]+7.5)*SR); dry=np.zeros((N,2)); send=np.zeros((N,2))

# ---- the piano ------------------------------------------------------------------------------------
NOTE={'C':0,'C#':1,'D':2,'D#':3,'E':4,'F':5,'F#':6,'G':7,'G#':8,'A':9,'A#':10,'B':11}
src=sys.argv[1]; bank={}
def sample(m,v):
    roots=[r for r in range(21,109,3)]; r=min(roots,key=lambda x:abs(x-m)); k=(r,v)
    if k not in bank:
        nm=[n for n,i in NOTE.items() if i==r%12][0]+str(r//12-1); f=f"{src}/x_{v}/package/audio/{nm}v{v}.ogg"
        raw=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout; a=np.frombuffer(raw,np.float32).reshape(-1,2).astype(float)
        e=np.abs(a).max(1); i=int(np.argmax(e>e.max()*.04)); a=a[max(0,i-int(.004*SR)):]; a[:96]*=np.linspace(0,1,96)[:,None]; bank[k]=a
    a=bank[k]; q=2**((m-r)/12)
    if abs(q-1)>1e-6:
        x=np.arange(0,len(a)-2,q); i=x.astype(int); f=(x-i)[:,None]; a=a[i]*(1-f)+a[i+1]*f
    return a
# every layer was recorded at its own loudness; even them out so that only "vel" decides
REF={}
def ref(v):
    if v not in REF: REF[v]=np.mean([np.sqrt(np.mean(sample(m,v)[:SR]**2)) for m in(48,54,60,66,72,78)])
    return REF[v]
def piano(m,t,hold,vel,wet=.5):
    v=int(np.clip(round(2.4+vel*7.2),3,9)); a=sample(m,v)/ref(v); n=int(min(len(a),(hold+.9)*SR)); a=a[:n].copy(); r=int(.55*SR); k=int(hold*SR)
    if k<n: a[k:]*=np.exp(-np.arange(n-k)/(r/3.2))[:,None]                # the damper coming down, softly
    f=min(n,int(.06*SR)); a[-f:]*=np.linspace(1,0,f)[:,None]
    g=vel**1.35*.085; i=int((t+rng.normal(0,.0045))*SR); i=max(0,i); e=min(N,i+n); dry[i:e]+=a[:e-i]*g; send[i:e]+=a[:e-i]*g*wet
for b in range(48):
    v,_=level(b); z=at(b,3)
    for j,w in enumerate(L[LH[b]].split()):
        sw=[1.0,.70,.78,.84,.70,.62][j]; m=pitch(w)
        piano(m,at(b,j*.5)+(.004*j if j else 0),z-at(b,j*.5)+.10,v*.62*sw*(1+rng.normal(0,.045)))       # pedal held to the end of the bar
    if b==47: 
        for j,w in enumerate("1,, 1, 5, 3 5 1'".split()): piano(pitch(w),at(47,0)+.085*j+2.0,5.4,.235-.008*j,.7)
    n=list(parse(RH[b]))
    for j,(m,t,d) in enumerate(n):
        s=v*(1.0 if t==0 else .90)*(1+.05*(m-DO-12)/12)*(1+rng.normal(0,.03)); piano(m,at(b,t)+.012,(at(b,min(3,t+d))-at(b,t))+.22,s,.62)
        if 28<=b<35 and d>=1: piano(m-12,at(b,t)+.004,(at(b,min(3,t+d))-at(b,t))+.2,s*.55,.5)        # octaves at the height of it
    for m,t,d in parse(ALTO.get(b,'r:3')): piano(m,at(b,t)+.02,(at(b,min(3,t+d))-at(b,t))+.15,v*.56,.5)

# ---- the music box --------------------------------------------------------------------------------
def box(m,t,vel):
    f=440*2**((m-69)/12); n=int(3.2*SR); x=np.arange(n)/SR; a=np.zeros((n,2))
    for q,g,tau,ph in((1,1.,.95,0),(2.001,.10,.50,.4),(3.01,.13,.30,1.),(5.43,.055,.10,.2),(8.93,.02,.045,.7)):
        if f*q<15000:
            e=np.exp(-x/(tau*(880/f)**.35)); a[:,0]+=g*e*np.sin(2*np.pi*f*q*x+ph); a[:,1]+=g*e*np.sin(2*np.pi*f*q*1.0006*x+ph+.5)
    a[:int(.002*SR)]*=np.linspace(0,1,int(.002*SR))[:,None]; a[-2000:]*=np.linspace(1,0,2000)[:,None]; i=int((t+.006+rng.normal(0,.004))*SR); e=min(N,i+n); g=vel*.030; dry[i:e]+=a[:e-i]*g*[.8,1.05]; send[i:e]+=a[:e-i]*g*1.5
for b,s in BOX.items():
    for m,t,d in parse(s): box(m,at(b,t),.9 if 36<=b<44 else .7)

# ---- quiet strings --------------------------------------------------------------------------------
pad=np.zeros((N,2))
for b in range(48):
    v0=level(b)[1]; v1=level(b+1)[1] if b<47 else 0
    if v0<=.001 and v1<=.001: continue
    t0=at(b,0)-.25; n=int((start[b+1]-start[b]+1.5)*SR); x=np.arange(n)/SR; env=np.minimum(1,x/.85)**1.5*np.clip((n/SR-x)/1.25,0,1)**1.4*(v0+(v1-v0)*np.clip(x/3,0,1))
    for k,w in enumerate(PAD[LH[b]].split()):
        f=440*2**((pitch(w)-69)/12)
        for s in range(6):                                                   # six players, none of them quite together
            ce=rng.normal(0,4.5); ph=rng.uniform(0,6.28); vr=rng.uniform(4.6,5.6); dp=rng.uniform(1.5,3.5); p=2*np.pi*f*2**(ce/1200)*x+(f*dp/1200*np.log(2)/vr)*np.sin(2*np.pi*vr*x+ph)+ph; y=np.zeros(n)
            for h in range(1,13):
                fh=f*h
                if fh<7000: y+=np.sin(h*p)/h**1.15/(1+(fh/950)**2.2)
            pn=(s-2.5)/2.5*.75; i=max(0,int(t0*SR)); e=min(N,i+n); g=env[:e-i]*.0068*(1.15 if k==0 else 1); pad[i:e,0]+=y[:e-i]*g*np.sqrt((1-pn)/2+.15); pad[i:e,1]+=y[:e-i]*g*np.sqrt((1+pn)/2+.15)

# ---- the room, and the finish ----------------------------------------------------------------------
n=int(3.6*SR); x=np.arange(n)/SR; ir=np.zeros((n,2))
for lo,hi,rt in((120,500,2.9),(500,2000,2.5),(2000,5200,1.7),(5200,11000,.9)):
    s=butter(2,[lo,hi],'band',fs=SR,output='sos'); ir+=sosfilt(s,rng.normal(0,1,(n,2)),axis=0)*np.exp(-6.91*x/rt)[:,None]*(1. if lo<2000 else .6)
ir*=np.clip(x/.03,0,1)[:,None]; d=int(.024*SR); ir=np.vstack([np.zeros((d,2)),ir])[:n]; ir/=np.sqrt((ir**2).sum(0))
send+=pad*.9; wet=np.stack([fftconvolve(send[:,c],ir[:,c])[:N] for c in(0,1)],1)
warm=lambda a:sosfilt(butter(1,5200,'low',fs=SR,output='sos'),a,axis=0)*.72+a*.28          # felt between hammer and string
mix=warm(dry)+pad+wet*.62; mix=sosfiltfilt(butter(2,32,'high',fs=SR,output='sos'),mix,axis=0)
mid=mix.mean(1); side=(mix[:,0]-mix[:,1])/2; side-=mid*np.dot(mid,side)/np.dot(mid,mid); mix=np.stack([mid+side*.62,mid-side*.62],1)       # recorded very wide and leaning right: bring it in, and centre it
# one slow hand on the volume, so the quiet pages can still be heard on a phone
q=int(.05*SR); e=np.sqrt(np.convolve((mix**2).mean(1),np.ones(q)/q,'same')[::480]+1e-9); k=np.exp(-.01/.6); z=0; o=[]
for v in e: z=max(v,z*k) if v>z else z*k+v*(1-k); o.append(z)
o=np.array(o); g=np.clip(o/np.median(o),.12,8)**-.34; from scipy.ndimage import gaussian_filter1d
g=np.interp(np.arange(N),np.arange(len(g))*480,gaussian_filter1d(g,28)); mix*=g[:,None]
m=np.sqrt(np.mean(mix**2)); mix*=.108/m; mix=np.tanh(mix*1.1)/1.1; z=int(4.2*SR); mix[-z:]*=(np.cos(np.linspace(0,np.pi,z))*.5+.5)[:,None]
import wave
w=wave.open(sys.argv[2],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix+rng.uniform(-.5,.5,mix.shape)/32768,-1,1)*32767).astype('<i2').tobytes()); w.close()
# a few sums to keep the writing honest: does every strong beat belong to its chord?
names=['Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B','C']; bad=[]
for b in range(48):
    ch={pitch(w)%12 for w in(L[LH[b]]+' '+PAD[LH[b]]).split()}
    for s in(RH[b],ALTO.get(b,'r:3'),BOX.get(b,'r:3')):
        for m,t,d in parse(s):
            if (t%1==0 and d>=1) and m%12 not in ch: bad.append((b+1,t,names[(m-DO)%12],LH[b]))
    for (m,t,d) in parse(RH[b]):
        for (m2,t2,d2) in parse(ALTO.get(b,'r:3')):
            if t<t2+d2 and t2<t+d and abs(m-m2) in(1,2,13) and d>.5: bad.append((b+1,t,'close',m-m2))
print('length %.1f s, peak %.2f, notes outside their chord on a strong beat: %s'%(N/SR,np.abs(mix).max(),bad))
