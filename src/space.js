import * as THREE from 'three';
import { HEAD, NOISE, LIGHT } from './glsl.js';
import { Lilies, lightUniforms, raw, fsQuad, QUAD_VERT } from './lily.js';
import { Shadow } from './core.js';
import { rng } from './grow.js';
import { quadG, ADD, GLINT_VERT, GLINT_FRAG } from './garden.js';
import * as ND from './name-data.js';
const V3=THREE.Vector3, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };
const dec=(s,T)=>{ const b=atob(s), u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return new T(u.buffer); };

// One sky behind both scenes, painted in page pixels so it never seams.
const SKY = HEAD + NOISE + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; uniform vec4 uSub, uHz; uniform vec2 uSize; uniform vec3 uLily, uFrom; uniform float uTime, uDawn, uPx;
float stars(vec2 p,float s,float th,float r,float sp){ vec2 g=p/s,i=floor(g); float k=h21(i+s); if(k<th) return 0.; vec2 c=.2+.6*h22(i+3.7); float d=length(fract(g)-c)*s; float m=(k-th)/(1.-th); float rr=r*(.55+.75*m*m); float tw=.55+.45*sin(uTime*(.6+2.2*h21(i+9.))+k*77.); return exp(-d*d/(rr*rr))*(.25+1.5*m*m*m)*mix(1.,tw,sp); }
void main(){ vec2 p=uSub.xy+vec2(vUv.x,1.-vUv.y)*uSub.zw; vec2 q=p/1000.; float t=uTime;
  vec2 w=vec2(fbm2(q*1.3+vec2(t*.006,3.)),fbm2(q*1.3+vec2(7.,-t*.005))); float n=fbm2(q*1.7+w*1.7), n2=fbm2(q*3.3-w*1.2+5.), dk=fbm2(q*2.3+w*2.2+11.);
  float nearL=exp(-pow(length((p-uLily.xy)/uLily.z)*.62,2.));
  vec3 c=vec3(.0020,.0019,.0088); float a=smoothstep(.42,.82,n)*(.50+.62*nearL); c+=mix(vec3(.010,.014,.078),vec3(.066,.012,.088),smoothstep(.36,.74,n2+.10*nearL))*a*.95; c+=vec3(.006,.026,.074)*smoothstep(.48,.85,fbm2(q*1.1-w+21.))*.62; c+=vec3(.150,.036,.120)*pow(smoothstep(.50,.90,n*n2*2.1),2.)*(.25+nearL)*.62; c*=mix(1.,.22,smoothstep(.44,.72,dk)*.9);
  float st=stars(p,15.,.86,.60*uPx,.8)*(.30+.55*n)+stars(p+31.,37.,.80,.82*uPx,.8)*.80+stars(p+77.,110.,.66,1.30*uPx,.6)*1.15; vec3 tint=mix(vec3(1.,.80,.92),vec3(.74,.84,1.),h21(floor(p/43.))); c+=tint*st*(.75+.5*n);
  // now and then, a falling star
  float ep=floor(t/7.), ft=fract(t/7.)*7.; vec2 s0=vec2(.12+.76*h11(ep*3.1),.04+.5*h11(ep*7.7))*uSize; vec2 dir=normalize(vec2(h11(ep*1.7)>.5?1.:-1.,.42+.3*h11(ep*5.))); if(ft<1.1){ float hd=ft*760.; vec2 r=p-s0; float al=dot(r,dir); float ac=length(r-dir*al); float tail=smoothstep(hd-300.,hd,al)*step(al,hd); c+=vec3(1.,.86,.96)*tail*exp(-ac*ac/(1.1*uPx*uPx))*1.5*smoothstep(1.1,.75,ft)*smoothstep(0.,.12,ft); }
  // the horizon: the edge of a world, with morning behind it
  if(uHz.w>.5){ vec2 r=p-vec2(uHz.x,uHz.y+uHz.z); float d=length(r)-uHz.z; float ang=(p.x-uHz.x)/uSize.x; float hot=exp(-ang*ang*5.5); float k=mix(.16,1.,uDawn); float sc=uSize.x*.001;
    vec3 sky0=c; { float du=max(d,0.); float g1=exp(-du/(5.*sc+1.)), g2=exp(-du/(46.*sc+8.)), g3=exp(-du/(170.*sc+26.)); vec3 at=vec3(1.45,1.05,1.12)*g1*1.5+vec3(1.05,.23,.48)*g2*.66+vec3(.30,.040,.32)*g3*.40; sky0=c*(1.-.6*g2)+at*k*(.10+.90*hot); } float dn=min(d,0.); vec3 land; { float d=dn; float e=exp(d/(20.*sc+3.)); vec3 gr=vec3(.0040,.0020,.0100)+vec3(.020,.004,.024)*exp(d/(190.*sc+20.))*k*hot; gr+=vec3(.70,.20,.42)*e*.42*k*(.10+.90*hot); land=gr; } c=mix(land,sky0,smoothstep(-.9*uPx,.9*uPx,d)); }
  c=mix(uFrom,c,smoothstep(0.,260./uSize.y,p.y/uSize.y)); o=vec4(c,1.); }`;

const ORB_VERT = HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform float uR; uniform vec3 uC; out vec3 vW, vN; void main(){ vN=normalize(position); vW=uC+vN*uR; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const ORB_FRAG = HEAD + NOISE + /* glsl */`
in vec3 vW, vN; uniform vec3 cameraPosition; uniform float uTime, uBack; layout(location=0) out vec4 o;
void main(){ vec3 V=normalize(cameraPosition-vW), N=normalize(vN); float nv=abs(dot(N,V)), f=1.-nv; float fr=pow(f,7.5)*.80+pow(f,2.6)*.085; float fl=vn3(N*2.1+vec3(0.,uTime*.10,uTime*.06)); vec3 film=.5+.5*cos(6.2831*(vec3(.05,.36,.62)+f*1.25+fl*.55));
  vec3 c=fr*mix(vec3(.86,.62,1.),film,.62)*.86; if(uBack<.5){ vec3 R=reflect(-V,N); vec3 l1=normalize(vec3(-.55,.66,.52)), l2=normalize(vec3(.62,-.42,.50)); vec2 n2=normalize(N.xy+1e-4); float az=dot(n2,normalize(vec2(-.74,.67))); float cres=smoothstep(.40,.50,f)*(1.-smoothstep(.60,.74,f))*smoothstep(.86,.985,az); float az2=dot(n2,normalize(vec2(.80,-.60))); float cres2=smoothstep(.50,.58,f)*(1.-smoothstep(.64,.74,f))*smoothstep(.93,.99,az2); c+=vec3(1.,.95,1.)*(cres*.34+cres2*.13+pow(max(dot(R,l1),0.),10.)*.045); c+=vec3(1.,.45,.82)*pow(max(dot(R,l2),0.),22.)*.20; c+=film*pow(f,1.6)*.030; } else c*=.55;
  c+=vec3(1.,.5,.85)*fr*fr*.9*(.5+.5*smoothstep(-.2,.9,dot(N,normalize(vec3(.5,-.7,.1))))); o=vec4(c,0.); }`;
const RING_VERT = HEAD + NOISE + /* glsl */`
in vec3 position; in vec4 iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime, uSz; uniform mat3 uTilt; out vec2 vQ; out vec3 vC;
void main(){ float r=iD.x, s=iD.w; float a=iD.y+uTime*.16/pow(r,1.5); vec3 p=uTilt*vec3(cos(a)*r,iD.z,sin(a)*r); float band=smoothstep(1.56,1.63,r)*(1.-.72*smoothstep(.02,.0,abs(r-1.80)-.012))*(1.-smoothstep(2.08,2.24,r)); float cl=.45+.9*vn2(vec2(a*2.2,r*9.)); float tw=.5+.5*sin(uTime*(1.+3.*s)+s*88.); vQ=position.xy; vec3 c=mix(vec3(1.,.42,.74),vec3(.70,.60,1.),smoothstep(1.6,2.15,r+.2*(s-.5))); c=mix(c,vec3(1.,.86,.66),step(.86,fract(s*13.))); vC=c*band*cl*(.34+1.0*pow(tw,6.))*.85; vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*uSz*(.55+1.9*pow(fract(s*7.),5.)); gl_Position=projectionMatrix*v; }`;
const DOT_FRAG = HEAD + `in vec2 vQ; in vec3 vC; layout(location=0) out vec4 o; void main(){ float d=dot(vQ,vQ); o=vec4(vC*(exp(-d*7.)+.0)*smoothstep(1.,.4,d),0.); }`;
const ORBP_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; uniform mat3 uTilt; out vec3 vN, vW; out vec2 vQ;
mat3 rot(vec3 a,float t){ a=normalize(a); float c=cos(t),s=sin(t); return mat3(c)+(1.-c)*outerProduct(a,a)+s*mat3(0,a.z,-a.y,-a.z,0,a.x,a.y,-a.x,0); }
void main(){ float s=iD.w,r=iD.x; float a=iD.y+uTime*.16/pow(r,1.5); vec3 c=uTilt*vec3(cos(a)*r,iD.z,sin(a)*r); mat3 R=rot(vec3(sin(s*9.),cos(s*5.),.4),uTime*(.2+.5*s)+s*40.); vec2 q=position.xy; float w=pow(max(0.,1.-abs(q.y)),.62)*(1.+.25*q.y); vec3 l=vec3(q.x*w*.78,q.y,.20*q.x*q.x*w-.24*q.y*q.y)*mix(.040,.082,fract(s*3.)); vec3 p=c+R*l; vW=p; vN=R*normalize(vec3(-.42*q.x,.46*q.y,1.)); vQ=q; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const ORBP_FRAG = HEAD + LIGHT + `in vec3 vN, vW; in vec2 vQ; uniform vec3 cameraPosition; layout(location=0) out vec4 o; void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N; vec3 alb=mix(vec3(.85,.12,.42),vec3(1.,.74,.90),smoothstep(.05,.85,abs(vQ.x)+.12*vQ.y)); float nl=dot(N,uKeyDir); vec3 pl=-normalize(vW); vec3 col=alb*(uKeyCol*(clamp((nl+.4)/1.4,0.,1.)+.5*clamp(-nl,0.,1.))+uAmbUp+vec3(1.1,.35,.85)*(.35+.65*abs(dot(N,pl)))*.55); col+=uRimCol*pow(1.-clamp(dot(N,V),0.,1.),2.)*.4; o=vec4(col,1.); }`;
const GLOW_VERT = HEAD + `in vec3 position; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uP; out vec2 vQ; void main(){ vQ=position.xy; vec4 v=viewMatrix*vec4(uP.xyz,1.); v.xy+=position.xy*uP.w; gl_Position=projectionMatrix*v; }`;
const GLOW_FRAG = HEAD + `in vec2 vQ; uniform vec3 uCol; layout(location=0) out vec4 o; void main(){ float d=length(vQ); o=vec4(uCol*pow(max(0.,1.-d),2.4),0.); }`;
const SWARM_VERT = HEAD + `in vec3 position; in vec4 iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime, uSz; out vec2 vQ; out vec3 vC; void main(){ float s=iD.w, a=uTime*(.10+.12*s)+s*20.; float c=cos(a),n=sin(a); vec3 p=vec3(iD.x*c-iD.z*n, iD.y+.06*sin(uTime*.6+s*30.), iD.x*n+iD.z*c); float tw=pow(.5+.5*sin(uTime*(.8+2.*s)+s*70.),6.); vC=mix(vec3(1.,.55,.86),vec3(1.,.90,.72),step(.7,s))*(.12+1.6*tw); vQ=position.xy; vec4 v=viewMatrix*vec4(p,1.); v.xy+=position.xy*uSz*(.7+s); gl_Position=projectionMatrix*v; }`;

export function skyUniforms(){ return { uSub:{value:new THREE.Vector4()}, uHz:{value:new THREE.Vector4(0,0,1,0)}, uSize:{value:new THREE.Vector2(1,1)}, uLily:{value:new V3(0,0,300)}, uFrom:{value:new V3(.0030,.0020,.0100)}, uTime:{value:0}, uDawn:{value:1}, uPx:{value:1} }; }

// ---- the lily that never fades ------------------------------------------------
export class Eternal {
  constructor(core,tex,sky,{ quality=1, shadow=1024 }={}){
    this.core=core; this.sky=sky; this.scene=new THREE.Scene(); this.cam=new THREE.PerspectiveCamera(28,1,.1,60); const u=this.u=lightUniforms(); u.uAlb.value=tex.alb; u.uNrm.value=tex.nrm; const R=rng(99); this.time=0;
    u.uKeyDir.value.set(-.50,.62,.60).normalize(); u.uKeyCol.value.set(.86,.76,1.08); u.uRimDir.value.set(.6,-.15,-.78).normalize(); u.uRimCol.value.set(.85,.50,1.65); u.uAmbUp.value.set(.11,.10,.24); u.uAmbDn.value.set(.15,.045,.20); u.uGlowCol.value.set(.95,.36,.95); u.uStar.value=1.; u.uPtPos.value.set(-.05,-.2,.35); u.uPtCol.value.set(1.05,.42,.62); u.uPtR.value=.42;
    const b=fsQuad(raw(QUAD_VERT,SKY,sky,{ depthTest:false,depthWrite:false })); b.renderOrder=-100; this.scene.add(b);
    const add=(m,o)=>{ m.frustumCulled=false; m.renderOrder=o; this.scene.add(m); return m; };
    const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)); q.setIndex([0,1,2,0,2,3]);
    this.gl1={ uP:{value:new THREE.Vector4(0,0,-.9,3.1)}, uCol:{value:new V3(.10,.030,.20)} }; add(new THREE.Mesh(q,raw(GLOW_VERT,GLOW_FRAG,this.gl1,{ ...ADD, depthTest:false })),-50);
    this.lily=new Lilies(1,quality>.7?'high':'mid',u); this.scene.add(this.lily.group);
    const sph=new THREE.IcosahedronGeometry(1,quality>.7?14:10); this.ou={ uR:{value:1.27}, uC:{value:new V3()}, uTime:u.uTime }; add(new THREE.Mesh(sph,raw(ORB_VERT,ORB_FRAG,{ ...this.ou, uBack:{value:1} },{ ...ADD, side:THREE.BackSide })),5); add(new THREE.Mesh(sph,raw(ORB_VERT,ORB_FRAG,{ ...this.ou, uBack:{value:0} },{ ...ADD, side:THREE.FrontSide })),30);
    this.tilt={ value:new THREE.Matrix3() }; this.sz={ value:.011 };
    { const n=Math.round(15000*(quality>.7?1:.55)), g=quadG(), d=new Float32Array(n*4); for(let i=0;i<n;i++) d.set([1.55+Math.pow(R(),.85)*.68,R()*6.2832,(R()+R()+R()-1.5)*.030,R()],i*4); g.setAttribute('iD',new THREE.InstancedBufferAttribute(d,4)); g.instanceCount=n; add(new THREE.Mesh(g,raw(RING_VERT,DOT_FRAG,{ uTime:u.uTime, uSz:this.sz, uTilt:this.tilt },ADD)),20); }
    { const n=quality>.7?30:22, pl=new THREE.PlaneGeometry(2,2,4,6), g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',pl.attributes.position); g.setIndex(pl.index); const d=new Float32Array(n*4); for(let i=0;i<n;i++) d.set([1.62+R()*.50,(i+R()*.8)/n*6.2832*2.,(R()-.5)*.09,R()],i*4); g.setAttribute('iD',new THREE.InstancedBufferAttribute(d,4)); g.instanceCount=n; add(new THREE.Mesh(g,raw(ORBP_VERT,ORBP_FRAG,{ ...u, uTilt:this.tilt },{ side:THREE.DoubleSide })),1); }
    { const n=130, g=quadG(), d=new Float32Array(n*4); for(let i=0;i<n;i++){ let x,y,z; do{ x=R()*2-1;y=R()*2-1;z=R()*2-1; }while(x*x+y*y+z*z>1); d.set([x*1.15,y*1.15,z*1.15,R()],i*4); } g.setAttribute('iD',new THREE.InstancedBufferAttribute(d,4)); g.instanceCount=n; add(new THREE.Mesh(g,raw(SWARM_VERT,DOT_FRAG,{ uTime:u.uTime, uSz:{value:.012} },ADD)),21); }
    { const n=7, g=quadG(), d=new Float32Array(n*4), e=new Float32Array(n*4); this.gR=[]; for(let i=0;i<n;i++){ this.gR.push([i/n*6.283+R()*.5,.55+.33*R(),.30+.3*R()]); d.set([0,0,0,.16+.16*R()],i*4); e.set([.45+.5*R(),R()*6.28,1,0],i*4); } g.setAttribute('iD',this.gA=new THREE.InstancedBufferAttribute(d,4)); g.setAttribute('iE',new THREE.InstancedBufferAttribute(e,4)); g.instanceCount=n; add(new THREE.Mesh(g,raw(GLINT_VERT,GLINT_FRAG,{ uTime:u.uTime },{ ...ADD, depthTest:false })),40); }
    this.shadow=new Shadow(shadow); this.ptr={ x:0,y:0,sx:0,sy:0 }; this.a=0; this.go=false; this.hitv=0; this.q1=new THREE.Quaternion(); this.q2=new THREE.Quaternion(); this.e=new THREE.Euler();
  }
  layout(w,h,stage){ this.w=w; this.h=h; this.st=stage; }
  hit(){ this.hitv=1; }
  update(dt){ this.time+=dt; const t=this.time,u=this.u; u.uTime.value=t; if(this.go) this.a=Math.min(1,this.a+dt/3.6); this.hitv*=Math.exp(-dt*1.4); const k=1-Math.exp(-dt*2.6); this.ptr.sx+=(this.ptr.x-this.ptr.sx)*k; this.ptr.sy+=(this.ptr.y-this.ptr.sy)*k; const ea=1-Math.pow(1-this.a,2.4);
    this.e.set(-.42+.05*Math.sin(t*.37)+this.ptr.sy*.30,.26+.10*Math.sin(t*.23)+this.ptr.sx*.40,0); this.q1.setFromEuler(this.e); this.q2.setFromAxisAngle(new V3(0,0,1),.55+t*.055); this.q1.multiply(this.q2); const y=-.10+.035*Math.sin(t*.6); const br=.5+.5*Math.sin(t*.8);
    this.lily.set(0,_p.set(-.05,y-.16,-.18),1.04*(.55+.45*ea),this.q1,.18+.82*ea-.05*this.hitv,.62,.16+.07*br+.8*this.hitv); this.lily.commit(); this.gl1.uCol.value.set(.115,.030,.205).multiplyScalar((.55+.45*ea)*(1+.12*br+.8*this.hitv));
    const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.40+this.ptr.sy*.10,0,-.27+this.ptr.sx*.05,'ZXY')); this.tilt.value.setFromMatrix4(m);
    for(let i=0;i<this.gR.length;i++){ const [a,r,z]=this.gR[i]; _p.set(Math.cos(a)*r,Math.sin(a)*r,z).applyQuaternion(this.q1); this.gA.array[i*4]=_p.x-.05; this.gA.array[i*4+1]=_p.y+y-.16; this.gA.array[i*4+2]=_p.z; } this.gA.needsUpdate=true; }
  draw(rect,sub,oy=0){ const c=this.cam,W=this.w,H=this.h,s=this.st; const ppu=s.s*.345, d=H/(2*ppu*Math.tan(c.fov*Math.PI/360)); c.aspect=W/H; c.position.set(0,0,d); c.lookAt(0,0,0); c.setViewOffset(W,H,sub.x-(s.x-W/2),sub.y-(s.y-H/2),sub.w,sub.h); c.updateProjectionMatrix(); c.updateMatrixWorld(true); this.sz.value=1.55/ppu*Math.max(1,this.sky.uPx.value);
    this.sky.uSub.value.set(sub.x,sub.y+oy,sub.w,sub.h); this.shadow.fit(0,-.1,0,this.u.uKeyDir.value,1.15,1.15,4); this.shadow.render(this.core.renderer,this.scene,[this.lily.petals,this.lily.stamens]); this.shadow.bind(this.u,.012,1.6); this.core.draw(this.scene,c,rect); }
}

// ---- her name -------------------------------------------------------------------
const NAME_VERT = HEAD + NOISE + /* glsl */`
in vec3 position; in vec4 iT, iS; // target xy, time, seed | start xy, size, hue
uniform mat4 projectionMatrix; uniform float uTime, uW, uK, uPOn, uDim, uFadeH; uniform vec4 uN; uniform vec2 uPtr; out vec2 vQ; out vec3 vC;
void main(){ float s=iT.w; vec2 a=iS.xy, b=uN.xy+iT.xy*uN.z; float g=clamp((uW-iT.z)/.075,0.,1.); float e=1.-pow(1.-g,3.); vec2 p=mix(a+vec2(sin(uTime*.13+s*40.),cos(uTime*.11+s*60.))*5.,b,e); vec2 d=b-a; p+=vec2(-d.y,d.x)*.22*sin(3.14159*e)*(s>.5?1.:-1.)*(1.-e*.3); p+=vec2(sin(uTime*.9+s*50.),cos(uTime*.8+s*80.))*.55*uK*e;
  vec2 r=p-uPtr; float l=length(r)+1e-3; p+=r/l*26.*uK*exp(-l*l/(2600.*uK*uK))*uPOn*e*(.4+s);
  float tw=.5+.5*sin(uTime*(.9+2.6*fract(s*9.))+s*99.); float fresh=exp(-max(0.,uW-iT.z)*13.)*step(iT.z,uW); vec3 c=iS.w<.55?vec3(1.,.82,.93):iS.w<.80?vec3(.86,.80,1.):iS.w<.93?vec3(1.,.52,.80):vec3(1.,.86,.60);
  float br=mix(uDim*(.08+.42*pow(tw,3.))*smoothstep(0.,uFadeH,a.y),.60+.85*pow(tw,4.),e)+fresh*2.0; vC=c*br; vQ=position.xy; float z=iS.z*uK*mix(.62,1.,e)*(1.+.8*fresh); gl_Position=projectionMatrix*vec4(p.x+position.x*z,-p.y+position.y*z,0.,1.); }`;
const NAME_FRAG = HEAD + `in vec2 vQ; in vec3 vC; layout(location=0) out vec4 o; void main(){ float d=dot(vQ,vQ); o=vec4(vC*(exp(-d*9.)*1.25+exp(-d*2.6)*.16)*smoothstep(1.,.45,d),0.); }`;
const TRAIL_VERT = HEAD + `in vec3 position; in vec4 iD; uniform mat4 projectionMatrix; out vec2 vQ; out vec3 vC; void main(){ vQ=position.xy; vC=mix(vec3(1.,.35,.72),vec3(1.,.92,.96),iD.w)*iD.w*iD.w*1.5; gl_Position=projectionMatrix*vec4(iD.x+position.x*iD.z,-iD.y+position.y*iD.z,0.,1.); if(iD.w<=.002) gl_Position=vec4(2,2,2,1); }`;
export class Finale {
  constructor(core,sky,{ quality=1 }={}){
    this.core=core; this.sky=sky; this.scene=new THREE.Scene(); this.cam=new THREE.OrthographicCamera(0,1,0,-1,-10,10); this.time=0; this.W=-.05; this.go=false; this.R=rng(5); this.dawn=0; const R=rng(31);
    const b=fsQuad(raw(QUAD_VERT,SKY,sky,{ depthTest:false,depthWrite:false })); b.renderOrder=-100; this.scene.add(b); const add=(m,o)=>{ m.frustumCulled=false; m.renderOrder=o; this.scene.add(m); return m; };
    const st=dec(ND.ST,Uint16Array), n=Math.round(ND.NS*(quality>.7?1:.68)), g=quadG(), T=new Float32Array(n*4); this.S=new Float32Array(n*4); this.seed=[]; for(let i=0;i<n;i++){ T.set([st[i*3]/65535,st[i*3+1]/65535,st[i*3+2]/65535,R()],i*4); const a=R(); this.seed.push([R(),R()]); this.S.set([0,0,(1.70+1.7*a*a+(a>.975?2.4:0)),R()],i*4); } this.T=T; g.setAttribute('iT',new THREE.InstancedBufferAttribute(T,4)); g.setAttribute('iS',this.sA=new THREE.InstancedBufferAttribute(this.S,4)); g.instanceCount=n;
    this.nu={ uTime:{value:0}, uW:{value:-.05}, uK:{value:1}, uN:{value:new THREE.Vector4()}, uPtr:{value:new THREE.Vector2(-1e4,-1e4)}, uPOn:{value:0}, uDim:{value:1}, uFadeH:{value:260} }; add(new THREE.Mesh(g,raw(NAME_VERT,NAME_FRAG,this.nu,{ ...ADD, depthTest:false })),10);
    { const m=150, gt=quadG(); this.tr=new Float32Array(m*4); gt.setAttribute('iD',this.tA=new THREE.InstancedBufferAttribute(this.tr,4)); gt.instanceCount=m; add(new THREE.Mesh(gt,raw(TRAIL_VERT,DOT_FRAG,{},{ ...ADD, depthTest:false })),12); this.tail=[]; for(let i=0;i<m;i++) this.tail.push({ x:0,y:0,vx:0,vy:0,l:0,r:1 }); this.ti=0; }
    { const m=26, gg=quadG(); this.gD=new Float32Array(m*4); this.gE=new Float32Array(m*4); this.gS=[]; for(let i=0;i<m;i++){ const j=Math.floor(R()*n); this.gS.push([T[j*4],T[j*4+1],T[j*4+2],.6+.9*R()]); this.gE.set([.35+.65*R(),R()*6.28,0,0],i*4); } gg.setAttribute('iD',this.gA=new THREE.InstancedBufferAttribute(this.gD,4)); gg.setAttribute('iE',this.gB=new THREE.InstancedBufferAttribute(this.gE,4)); gg.instanceCount=m; add(new THREE.Mesh(gg,raw(GLINT_VERT,GLINT_FRAG,{ uTime:this.nu.uTime },{ ...ADD, depthTest:false })),14); }
    { const gc=quadG(); this.cD=new Float32Array(4); this.cE=new Float32Array([0,0,0,0]); gc.setAttribute('iD',this.cA=new THREE.InstancedBufferAttribute(this.cD,4)); gc.setAttribute('iE',this.cB=new THREE.InstancedBufferAttribute(this.cE,4)); gc.instanceCount=1; add(new THREE.Mesh(gc,raw(GLINT_VERT,GLINT_FRAG,{ uTime:this.nu.uTime },{ ...ADD, depthTest:false })),15); }
    const cm=dec(ND.CM,Uint16Array); this.path=[]; for(let i=0;i<ND.NC;i++) this.path.push([cm[i*4]/65535,cm[i*4+1]/65535,cm[i*4+2]/65535,cm[i*4+3]]);
    this.ptr={ x:-1e4,y:-1e4,on:0 };
  }
  layout(w,h,name){ this.w=w; this.h=h; this.nm=name; const k=this.k=Math.max(.52,name.w/960); this.nu.uK.value=k; this.nu.uN.value.set(name.x,name.y,name.w,0); for(let i=0;i<this.seed.length;i++){ this.S[i*4]=(this.seed[i][0]*1.1-.05)*w; this.S[i*4+1]=this.seed[i][1]*(name.hz||h*.65)*.97; } this.sA.needsUpdate=true; this.gS.forEach((s,i)=>this.gD.set([name.x+s[0]*name.w,-(name.y+s[1]*name.w),0,s[3]*20*k],i*4)); this.gA.needsUpdate=true; }
  restart(){ this.W=-.05; this.dawn=0; this.go=true; }
  finish(){ this.W=1.6; this.dawn=1; this.go=true; }
  at(t){ const P=this.path; let a=0,b=P.length-1; while(b-a>1){ const m=(a+b)>>1; if(P[m][2]<=t) a=m; else b=m; } const f=clamp((t-P[a][2])/Math.max(1e-6,P[b][2]-P[a][2])); return [lerp(P[a][0],P[b][0],f),lerp(P[a][1],P[b][1],f),P[b][3]&&P[b][2]-P[a][2]>.002?0:1]; }
  update(dt){ this.time+=dt; this.nu.uTime.value=this.time; if(this.go) this.W=Math.min(1.6,this.W+dt/7.2); this.nu.uW.value=this.W; this.dawn=lerp(this.dawn,ss(.55,1.12,this.W),1-Math.exp(-dt*3)); this.sky.uDawn.value=this.dawn*(.94+.06*Math.sin(this.time*.7)); const N=this.nm,k=this.k,W=this.W;
    this.nu.uPOn.value+=((this.ptr.on?1:0)-this.nu.uPOn.value)*(1-Math.exp(-dt*6)); this.nu.uPtr.value.set(this.ptr.x,this.ptr.y);
    const w=this.go?clamp(W):-1, on=this.go&&W>-.02&&W<1.03; if(on){ const [x,y,ink]=this.at(w); const cx=N.x+x*N.w, cy=N.y+y*N.w; const f=ss(-.02,.02,W)*(1-ss(1.,1.03,W)); this.cD.set([cx,-cy,0,95*k]); this.cE[3]=f*(.75+.25*ink)*1.15; const m=dt>0?Math.min(6,Math.ceil(dt*190)):0; for(let i=0;i<m;i++){ const p=this.at(clamp(w-dt/7.2*i/m)); const q=this.tail[this.ti=(this.ti+1)%this.tail.length]; q.x=N.x+p[0]*N.w+(this.R()-.5)*5*k; q.y=N.y+p[1]*N.w+(this.R()-.5)*5*k; q.vx=(this.R()-.5)*26*k; q.vy=(this.R()*.9-.15)*30*k; q.l=1; q.r=(1.6+3.2*this.R())*k; } } else this.cE[3]=0; this.cA.needsUpdate=this.cB.needsUpdate=true;
    this.tail.forEach((q,i)=>{ q.l=Math.max(0,q.l-dt*.95); q.x+=q.vx*dt; q.y+=q.vy*dt; this.tr.set([q.x,q.y,q.r*(1.4-.4*q.l),q.l],i*4); }); this.tA.needsUpdate=true; this.gS.forEach((s,i)=>{ this.gE[i*4+2]=.95*ss(s[2],s[2]+.10,W); }); this.gB.needsUpdate=true; }
  draw(rect,sub,oy=0){ const c=this.cam; c.left=sub.x; c.right=sub.x+sub.w; c.top=-sub.y; c.bottom=-(sub.y+sub.h); c.updateProjectionMatrix(); c.updateMatrixWorld(true); this.sky.uSub.value.set(sub.x,sub.y+oy,sub.w,sub.h); this.core.draw(this.scene,c,rect); }
}
const _p=new V3();
