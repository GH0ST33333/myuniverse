import * as THREE from 'three';
import { HEAD, NOISE, LIGHT } from './glsl.js';
import { raw, DEPTH_FRAG } from './lily.js';

// Things that grow: vines and roots along a line, thousands of small blossoms, and the heart they make.
export const V3=THREE.Vector3, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
export const dec=(s,T)=>{ const b=atob(s), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return new T(u.buffer); };
export const rng=(seed)=>()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };

export function tubeInto(out, pts, rad, ring, { flat=1, up=new V3(0,1,0), cap=true, s0=0, s1=1, attr }={}){
  const n=pts.length, base=out.p.length/3, T=new V3(), N=new V3(), B=new V3(), q=new V3();
  for(let j=0;j<n;j++){ const a=pts[Math.max(0,j-1)], b=pts[Math.min(n-1,j+1)]; T.subVectors(b,a).normalize(); B.copy(up).addScaledVector(T,-up.dot(T)); if(B.lengthSq()<1e-4) B.set(1,0,0).addScaledVector(T,-T.x); B.normalize(); N.crossVectors(T,B);
    const s=j/(n-1), r=typeof rad==='function'?rad(s):rad;
    for(let i=0;i<=ring;i++){ const t=i/ring*Math.PI*2, c=Math.cos(t), d=Math.sin(t); q.copy(pts[j]).addScaledVector(B,c*r).addScaledVector(N,d*r*flat); out.p.push(q.x,q.y,q.z); const nx=B.x*c*flat+N.x*d, ny=B.y*c*flat+N.y*d, nz=B.z*c*flat+N.z*d, l=Math.hypot(nx,ny,nz)||1; out.n.push(nx/l,ny/l,nz/l); if(attr) out.a.push(...attr(lerp(s0,s1,s),i/ring)); else out.a.push(s,1); } }
  for(let j=0;j<n-1;j++) for(let i=0;i<ring;i++){ const a=base+j*(ring+1)+i, b=a+1, c=a+ring+1, d=c+1; out.i.push(a,b,c,b,d,c); }
}
export const spline=(P,n,t0=0,t1=1)=>{ const c=new THREE.CatmullRomCurve3(P,false,'centripetal'); const o=[]; for(let i=0;i<n;i++) o.push(c.getPoint(t0+(t1-t0)*i/(n-1))); return o; };
// ---- blossoms ------------------------------------------------------------
const BLOOM_VERT = HEAD + NOISE + /* glsl */`
in vec3 position, nrm; in vec2 info; in vec4 iP, iN, iC; // xyz+open, normal+seed, zone size ao kind
uniform mat4 viewMatrix, projectionMatrix, uHM; uniform float uT, uTime, uBeat, uFold, uWv, uGrow; uniform vec3 uHC;
out vec3 vW, vN; out vec4 vI; out vec3 vA, vB;
vec3 pal(float z,float k,float s,out vec3 tip){
  vec3 a,b;
  if(z<.5){ float w=vn3(iP.xyz*3.1+2.); a=mix(vec3(.30,.006,.035),vec3(.50,.010,.12),s); b=mix(vec3(.80,.030,.075),vec3(1.,.16,.36),clamp(s*.50+smoothstep(.45,.80,w)*.42-.06,0.,1.)); }
  else if(z<1.5){ a=mix(vec3(.62,.060,.12),vec3(.72,.12,.13),s); b=mix(vec3(1.,.36,.37),vec3(1.,.54,.50),s); }
  else if(z<2.5){ a=mix(vec3(.16,.020,.24),vec3(.26,.022,.30),s); b=mix(vec3(.52,.20,.80),vec3(.86,.40,.92),s); }
  else if(z<3.5){ a=mix(vec3(.26,.012,.22),vec3(.36,.02,.22),s); b=mix(vec3(.78,.20,.66),vec3(.96,.32,.66),s); }
  else { a=vec3(.60,.05,.20); b=vec3(1.,.46,.66); }
  if(k>.5&&k<1.5){ a=vec3(.78,.24,.02); b=vec3(1.,.70,.16); }        // little gold stars
  if(k>1.5){ a=vec3(.86,.22,.44); b=vec3(1.,.80,.88); }             // pale ones
  tip=b; return a;
}
void main(){
  float s=iN.w, age=(uT-iP.w)/.62; float g=clamp(age,0.,1.); float g1=g-1.; float gr=g<=0.?0.:1.+2.2*g1*g1*g1+1.2*g1*g1;
  vec3 n=normalize(iN.xyz); vec3 up=abs(n.y)>.9?vec3(1,0,0):vec3(0,1,0); vec3 t=normalize(cross(up,n)), b=cross(n,t);
  float a=s*6.2831+.10*sin(uTime*1.3+s*30.); vec3 x=t*cos(a)+b*sin(a), y=-t*sin(a)+b*cos(a);
  // petals lift out of the bud
  float open=mix(1.25,mix(.14,.56,fract(s*7.7))+uFold,smoothstep(.15,1.,g)); float r=length(position.xy);
  vec2 d=r>1e-4?position.xy/r:vec2(0.); vec3 q=info.y<.5? vec3(d*r*cos(open),position.z*.5+r*sin(open)) : position;
  vec3 ln=info.y<.5? normalize(vec3(-d*sin(open)+nrm.xy*.9, cos(open))) : normalize(nrm);
  float sz=iC.y*gr*uGrow; float wg=exp(-pow((iP.w-uWv)/.24,2.)); sz*=1.+.22*wg;
  vec3 lp=iP.xyz; vec3 out1=lp-uHC; lp+=out1*uBeat*.030+n*uBeat*.010;
  lp+=(x*q.x+y*q.y+n*q.z)*sz;
  vec4 wp=uHM*vec4(lp,1.); vW=wp.xyz; vN=normalize(mat3(uHM)*(x*ln.x+y*ln.y+n*ln.z)*.75+mat3(uHM)*n*.6);
  vec3 tip; vA=pal(iC.x,iC.w,fract(s*13.3),tip); vB=tip;
  vI=vec4(info.x,info.y,iC.z,max(max(0.,1.-max(age-.2,0.)*.55),wg*1.15)*step(0.,age));
  gl_Position=projectionMatrix*viewMatrix*wp; if(gr<=0.) gl_Position=vec4(2,2,2,1);
}`;
const BLOOM_FRAG = HEAD + LIGHT + /* glsl */`
in vec3 vW, vN; in vec4 vI; in vec3 vA, vB; uniform vec3 cameraPosition, uGlowCol; uniform float uGain, uFlash; layout(location=0) out vec4 o;
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  float r=vI.x; vec3 alb=vI.y<.5?mix(vA,vB,smoothstep(.10,.95,r)):mix(vec3(.55,.12,.03),vec3(1.,.62,.22),r);
  float ao=vI.z*mix(.30,1.,smoothstep(0.,.7,r));
  float nl=dot(N,uKeyDir), sh=shadowAt(vW,N);
  vec3 col=alb*uKeyCol*clamp((nl+.35)/1.35,0.,1.)*mix(.22,1.,sh)*ao;
  col+=alb*mix(uAmbDn,uAmbUp,N.y*.5+.5)*ao;
  vec3 pl=uPtPos-vW; float pd=length(pl); pl/=max(pd,1e-3); col+=mix(alb,vec3(1.,.8,.9)*dot(alb,vec3(.5)),.10)*clamp((dot(N,pl)+.45)/1.45,0.,1.)*uPtCol/(1.+pow(pd/uPtR,2.)*5.)*mix(.5,1.,ao);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),2.5); col+=uRimCol*rim*(.3+.7*clamp(dot(N,uRimDir)*.6+.5,0.,1.))*(alb*.8+.12)*mix(.4,1.,ao);
  col+=vB*alb*vI.w*uFlash; col+=uGlowCol*vI.w*vI.w*.30*uFlash;
  o=vec4(col*uGain,1.);
}`;
export function blossomGeo(petals,wid,center=true){ const p=[],n=[],f=[],ix=[]; for(let k=0;k<petals;k++){ const a=k/petals*Math.PI*2,c=Math.cos(a),s=Math.sin(a),b=p.length/3; const put=(x,y,z,nx,r)=>{ p.push(x*c-y*s,x*s+y*c,z); n.push(-nx*s,nx*c,1); f.push(r,0); }; put(.06,0,0,0,0); put(.58,-wid,.10,-.7,.55); put(1,0,.02,0,1); put(.58,wid,.10,.7,.55); put(.60,0,-.04,0,.55); ix.push(b,b+1,b+4,b+1,b+2,b+4,b+2,b+3,b+4,b+3,b,b+4); }
  if(center){ const b=p.length/3; p.push(0,0,.26); n.push(0,0,1); f.push(1,1); for(let i=0;i<5;i++){ const a=i/5*6.2832; p.push(Math.cos(a)*.13,Math.sin(a)*.13,.08); n.push(Math.cos(a),Math.sin(a),.4); f.push(.2,1); } for(let i=0;i<5;i++) ix.push(b,b+1+i,b+1+(i+1)%5); }
  return { p:new Float32Array(p),n:new Float32Array(n),f:new Float32Array(f),i:new Uint16Array(ix) }; }
export function blossoms(count,base,uni,data){ const g=new THREE.InstancedBufferGeometry(); g.instanceCount=count; g.setAttribute('position',new THREE.BufferAttribute(base.p,3)); g.setAttribute('nrm',new THREE.BufferAttribute(base.n,3)); g.setAttribute('info',new THREE.BufferAttribute(base.f,2)); g.setIndex(new THREE.BufferAttribute(base.i,1));
  for(const k of ['iP','iN','iC']) g.setAttribute(k,new THREE.InstancedBufferAttribute(data[k],4)); const m=new THREE.Mesh(g,raw(BLOOM_VERT,BLOOM_FRAG,uni,{ side:THREE.DoubleSide })); m.frustumCulled=false; return m; }

// ---- things that grow along a line: roots and vines ------------------------
const VINE_VERT = HEAD + NOISE + /* glsl */`
in vec3 position, normal; in vec4 aV; // s, start, duration, hue
uniform mat4 viewMatrix, projectionMatrix, uHM; uniform float uT, uTime, uBeat, uRad; uniform vec3 uHC; out vec3 vW, vN; out vec4 vI;
void main(){ float g=clamp((uT-aV.y)/aV.z,0.,1.); g=1.-pow(1.-g,1.6); float f=g*1.08; float w=smoothstep(0.,.10,f-aV.x);
  vec3 lp=position+normal*uRad*w*(1.-.55*aV.x); lp+=(lp-uHC)*uBeat*.030; vec4 wp=uHM*vec4(lp,1.); vW=wp.xyz; vN=mat3(uHM)*normal; vI=vec4(aV.x,f-aV.x,aV.w,g);
  gl_Position=projectionMatrix*viewMatrix*wp; if(f<aV.x-.01) gl_Position=vec4(2,2,2,1); }`;
const VINE_FRAG = HEAD + LIGHT + /* glsl */`
in vec3 vW, vN; in vec4 vI; uniform vec3 cameraPosition, uGlowCol; uniform float uGain, uHot, uTime; layout(location=0) out vec4 o;
void main(){ if(vI.y<0.) discard; vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  vec3 alb = vI.z<.5?vec3(.10,.34,.09) : vI.z<1.5?vec3(.80,.035,.17) : vI.z<2.5?vec3(.40,.10,.85) : vec3(1.,.40,.60);
  float nl=dot(N,uKeyDir), sh=shadowAt(vW,N); vec3 col=alb*uKeyCol*clamp((nl+.25)/1.25,0.,1.)*mix(.3,1.,sh)+alb*mix(uAmbDn,uAmbUp,N.y*.5+.5);
  vec3 pl=uPtPos-vW; float pd=length(pl); pl/=max(pd,1e-3); col+=alb*clamp((dot(N,pl)+.4)/1.4,0.,1.)*uPtCol/(1.+pow(pd/uPtR,2.)*4.);
  vec3 H=normalize(uKeyDir+V); col+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),.34)*.05*sh*clamp(nl,0.,1.);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),2.5); col+=uRimCol*rim*.6*(alb+.15);
  float head=exp(-vI.y*14.)*(1.-smoothstep(.96,1.,vI.w)); col+=(alb*2.2+uGlowCol)*head*uHot; col+=alb*uHot*.20*(.6+.4*sin(vI.x*30.-uTime*5.));
  o=vec4(col*uGain,1.); }`;
export function vineMesh(o,uni){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(o.p),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(o.n),3)); g.setAttribute('aV',new THREE.BufferAttribute(new Float32Array(o.a),4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(o.i),1)); const m=new THREE.Mesh(g,raw(VINE_VERT,VINE_FRAG,uni)); m.frustumCulled=false; m.userData.depth=raw(VINE_VERT,DEPTH_FRAG,uni); return m; }

export const CORE_FRAG = HEAD + LIGHT + /* glsl */`
in vec3 vW, vN; in vec4 vI; uniform vec3 cameraPosition; uniform float uGain; layout(location=0) out vec4 o;
void main(){ if(vI.x>.5) discard; vec3 N=normalize(vN); float nl=clamp(dot(N,uKeyDir),0.,1.); vec3 a=vec3(.12,.004,.022); vec3 pl=uPtPos-vW; float pd=length(pl); pl/=pd; o=vec4((a*uKeyCol*nl*.5+a*uAmbUp+a*uPtCol*clamp(dot(N,pl)*.5+.5,0.,1.)/(1.+pow(pd/uPtR,2.)*5.))*uGain,1.); }`;
export const CORE_VERT = HEAD + /* glsl */`
in vec3 position, normal; uniform mat4 viewMatrix, projectionMatrix, uHM; uniform float uT, uBeat; uniform vec3 uHC, uLand; out vec3 vW, vN; out vec4 vI;
void main(){ float d=distance(position,uLand); float op=OPEN0+d*OPENK+.62; vI=vec4(uT<op?1.:0.,0,0,0); vec3 lp=position+(position-uHC)*uBeat*.030; vec4 wp=uHM*vec4(lp,1.); vW=wp.xyz; vN=mat3(uHM)*normal; gl_Position=projectionMatrix*viewMatrix*wp; }`;

export const OPEN0=6.35, OPENK=1.18;
