// Sculpts an anatomical heart as a smooth distance field, then spreads blossom anchors evenly over it.
import fs from 'fs';
let seed=20270101; const R=()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(...a), add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], nor=a=>{const l=len(a)||1;return a.map(v=>v/l)}, cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const smin=(a,b,k)=>{ const h=Math.max(k-Math.abs(a-b),0)/k; return Math.min(a,b)-h*h*k*.25; };
const cone=(p,a,b,r1,r2)=>{ const pa=sub(p,a),ba=sub(b,a); const h=Math.max(0,Math.min(1,dot(pa,ba)/dot(ba,ba))); return len(sub(pa,ba.map(v=>v*h)))-(r1+(r2-r1)*h); };
const ell=(p,c,r)=>{ const q=sub(p,c); const k0=Math.hypot(q[0]/r[0],q[1]/r[1],q[2]/r[2]), k1=Math.hypot(q[0]/r[0]**2,q[1]/r[1]**2,q[2]/r[2]**2); return k0*(k0-1)/Math.max(k1,1e-6); };
const chain=(p,pts,r)=>{ let d=9; for(let i=0;i<pts.length-1;i++){ const a=pts[i],b=pts[i+1]; d=i?smin(d,cone(p,a,b,r[i],r[i+1]),.05):cone(p,a,b,r[i],r[i+1]); } return d; };
const AO=[[-.03,.32,.02],[-.09,.70,.03],[-.02,.96,-.01],[.17,1.05,-.08],[.34,.92,-.17],[.40,.66,-.26]], AOr=[.18,.165,.155,.150,.142,.13];
const PU=[[.03,.30,.27],[.13,.55,.25],[.29,.72,.13],[.50,.74,.00],[.72,.70,-.08]], PUr=[.165,.150,.138,.112,.090];
const SV=[[-.42,.26,-.04],[-.43,.62,-.05],[-.40,1.02,-.07]], SVr=[.135,.118,.108];
const IV=[[-.36,-.02,-.16],[-.35,-.62,-.20]], IVr=[.11,.085];
const twigs=[ [[[-.03,1.02,-.02],[-.12,1.36,.00]],[.062,.046]], [[[.11,1.12,-.06],[.10,1.44,-.05]],[.060,.044]], [[[.25,1.06,-.12],[.33,1.38,-.12]],[.060,.044]] ];
const veins=[ [[[-.48,.34,-.12],[-.90,.46,-.20]],[.085,.058]], [[[-.50,.16,-.12],[-.88,.12,-.20]],[.075,.050]], [[[.38,.36,-.18],[.82,.40,-.26]],[.080,.055]], [[[.42,.18,-.16],[.82,.10,-.24]],[.070,.050]] ];
export function field(p){
  let b=cone(p,[-.09,.14,0],[.33,-.74,.13],.50,.135);
  b=smin(b,ell(p,[-.17,-.10,.17],[.40,.46,.34]),.18);
  b=smin(b,ell(p,[.20,-.12,.02],[.36,.52,.38]),.16);
  b=smin(b,ell(p,[-.44,.22,-.02],[.27,.32,.27]),.12);
  b=smin(b,ell(p,[.31,.33,-.06],[.24,.22,.24]),.12);
  // the groove between the two chambers
  const g=Math.abs(p[0]*.86+p[1]*.42-.055); b+=.020*Math.exp(-((g/.045)**2))*(p[2]>0?1:0);
  const z=[[b,0],[chain(p,AO,AOr),1],[chain(p,PU,PUr),2],[chain(p,SV,SVr),3],[chain(p,IV,IVr),3],...twigs.map(t=>[chain(p,...t),1]),...veins.map((t,i)=>[chain(p,...t),i%2?3:1])];
  let d=9,zone=0,m=9; for(const [v,n] of z){ d=d>8?v:smin(d,v,.055); if(v<m){m=v;zone=n;} } return [d,zone];
}
const grad=p=>{ const e=.004; return nor([field([p[0]+e,p[1],p[2]])[0]-field([p[0]-e,p[1],p[2]])[0],field([p[0],p[1]+e,p[2]])[0]-field([p[0],p[1]-e,p[2]])[0],field([p[0],p[1],p[2]+e])[0]-field([p[0],p[1],p[2]-e])[0]]); };
const proj=(p,iso=0)=>{ for(let i=0;i<5;i++){ const d=field(p)[0]-iso; if(Math.abs(d)<.0012) break; p=add(p,grad(p),-d); } return p; };
// blue-noise blossoms: throw darts with a shrinking radius so any prefix of the list is evenly spread
const N=9000, pts=[]; const cell=.03, G=new Map(), key=(x,y,z)=>x+','+y+','+z;
const far=(p,r)=>{ const c=p.map(v=>Math.floor(v/cell)), k=Math.ceil(r/cell); for(let x=-k;x<=k;x++)for(let y=-k;y<=k;y++)for(let z=-k;z<=k;z++){ const L=G.get(key(c[0]+x,c[1]+y,c[2]+z)); if(L) for(const q of L){ if(Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<r) return false; } } return true; };
let r=.12, miss=0; const t0=Date.now();
while(pts.length<N && r>.008){
  let p=[-1.05+R()*2.05,-.98+R()*2.5,-.62+R()*1.25]; const d=field(p)[0]; if(Math.abs(d)>.10) continue; p=proj(p); if(Math.abs(field(p)[0])>.004) continue;
  if(!far(p,r)){ if(++miss>420){ r*=.955; miss=0; } continue; }
  miss=0; const c=p.map(v=>Math.floor(v/cell)), k=key(...c); (G.get(k)||G.set(k,[]).get(k)).push(p); pts.push([p,grad(p),field(p)[1]]);
}
console.log('blossoms',pts.length,'r',r.toFixed(4),'ms',Date.now()-t0, 'zones',[0,1,2,3].map(z=>pts.filter(q=>q[2]===z).length));
// where she lands
let land=[.10,-.04,.9]; for(let i=0;i<60;i++){ const d=field(land)[0]; land[2]-=d*.8; } const landN=grad(land); console.log('land',land,landN);
// threads that run out from her across the heart
const roots=[]; const RN=30, RS=56;
for(let i=0;i<RN;i++){ const a0=i/RN*Math.PI*2+R()*.12; const n0=landN; const t1=nor(cross([0,1,0],n0)), t2=cross(n0,t1); let p=land.slice(), dir=nor(add(t1.map(v=>v*Math.cos(a0)),t2,Math.sin(a0))); const line=[]; const w1=R()*6,w2=R()*6, f=.9+R()*.8; const step=(1.5+R()*1.1)/RS;
  for(let j=0;j<RS;j++){ line.push(p.slice()); let n=grad(p); const turn=(Math.sin(j*.17*f+w1)*.11+Math.sin(j*.071+w2)*.10); dir=nor(add(dir,cross(n,dir),turn)); dir=nor(add(dir,n,-dot(dir,n))); // climb the vessels when they are close
    if(p[1]>.15) dir=nor(add(dir,[0,1,0],.10)); p=proj(add(p,dir,step),.010+.012*Math.sin(j*.5+i)); }
  roots.push(line); }
// a dark core under the petals, as a surface net
const h=.074, lo=[-1.06,-1.02,-.66], dim=[28,35,18].map((v,i)=>Math.ceil([2.0,2.6,1.3][i]/h)+1); const id=(x,y,z)=>x+dim[0]*(y+dim[1]*z); const F=new Float32Array(dim[0]*dim[1]*dim[2]); const ISO=-.022;
for(let z=0;z<dim[2];z++)for(let y=0;y<dim[1];y++)for(let x=0;x<dim[0];x++) F[id(x,y,z)]=field([lo[0]+x*h,lo[1]+y*h,lo[2]+z*h])[0]-ISO;
const vid=new Int32Array(F.length).fill(-1), V=[], I=[];
for(let z=0;z<dim[2]-1;z++)for(let y=0;y<dim[1]-1;y++)for(let x=0;x<dim[0]-1;x++){ let c=[0,0,0],n=0; const v=(a,b,c2)=>F[id(x+a,y+b,z+c2)]; for(const [a,b] of [[[0,0,0],[1,0,0]],[[0,1,0],[1,1,0]],[[0,0,1],[1,0,1]],[[0,1,1],[1,1,1]],[[0,0,0],[0,1,0]],[[1,0,0],[1,1,0]],[[0,0,1],[0,1,1]],[[1,0,1],[1,1,1]],[[0,0,0],[0,0,1]],[[1,0,0],[1,0,1]],[[0,1,0],[0,1,1]],[[1,1,0],[1,1,1]]]){ const f0=v(...a),f1=v(...b); if((f0<0)!==(f1<0)){ const t=f0/(f0-f1); for(let i=0;i<3;i++) c[i]+=a[i]+(b[i]-a[i])*t; n++; } }
  if(n){ vid[id(x,y,z)]=V.length; let p=[lo[0]+(x+c[0]/n)*h,lo[1]+(y+c[1]/n)*h,lo[2]+(z+c[2]/n)*h]; V.push(proj(p,ISO)); } }
const quad=(a,b,c,d,f)=>{ if(a<0||b<0||c<0||d<0) return; f?I.push(a,b,c,b,d,c):I.push(a,c,b,b,c,d); };
for(let z=1;z<dim[2]-1;z++)for(let y=1;y<dim[1]-1;y++)for(let x=1;x<dim[0]-1;x++){ const s=F[id(x,y,z)]<0; if(s!==(F[id(x+1,y,z)]<0)) quad(vid[id(x,y-1,z-1)],vid[id(x,y,z-1)],vid[id(x,y-1,z)],vid[id(x,y,z)],s); if(s!==(F[id(x,y+1,z)]<0)) quad(vid[id(x-1,y,z-1)],vid[id(x,y,z-1)],vid[id(x-1,y,z)],vid[id(x,y,z)],!s); if(s!==(F[id(x,y,z+1)]<0)) quad(vid[id(x-1,y-1,z)],vid[id(x,y-1,z)],vid[id(x-1,y,z)],vid[id(x,y,z)],s); }
console.log('core',V.length,'verts',I.length/3,'tris');
const Q=20000, b64=a=>Buffer.from(a.buffer).toString('base64');
const ao=(p,n)=>{ let o=0,w=1; for(const h of [.05,.11,.20,.32]){ const d=field(add(p,n,h))[0]; o+=Math.max(0,h-d)/h*w; w*=.72; } return Math.max(0,Math.min(1,1-o*.62)); };
const AOb=new Uint8Array(N); pts.forEach(([p,n],i)=>AOb[i]=Math.round(ao(p,n)*255)); console.log('ao mean',AOb.reduce((a,b)=>a+b,0)/N/255);
const P=new Int16Array(N*3), Nn=new Int8Array(N*3), Z=new Uint8Array(N); pts.forEach(([p,n,z],i)=>{ for(let k=0;k<3;k++){P[i*3+k]=Math.round(p[k]*Q);Nn[i*3+k]=Math.round(n[k]*127);} Z[i]=z; });
const CV=new Int16Array(V.length*3); V.forEach((p,i)=>p.forEach((v,k)=>CV[i*3+k]=Math.round(v*Q))); const RT=new Int16Array(RN*RS*3); roots.forEach((L,i)=>L.forEach((p,j)=>p.forEach((v,k)=>RT[(i*RS+j)*3+k]=Math.round(v*Q))));
fs.writeFileSync('src/heart-data.js',`// Generated by tools/heart/heart.mjs\nexport const Q=${Q},N=${pts.length},RN=${RN},RS=${RS},LAND=${JSON.stringify(land.map(v=>+v.toFixed(4)))},LANDN=${JSON.stringify(landN.map(v=>+v.toFixed(4)))};\nexport const P="${b64(P)}",NN="${b64(Nn)}",Z="${b64(Z)}",CV="${b64(CV)}",CI="${b64(new Uint16Array(I))}",RT="${b64(RT)}",AOB="${b64(AOb)}";\n`);
console.log('bytes',fs.statSync('src/heart-data.js').size);
