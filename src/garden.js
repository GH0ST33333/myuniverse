import * as THREE from 'three';
import { HEAD, NOISE, LIGHT } from './glsl.js';
import { Lilies, lightUniforms, raw, fsQuad, QUAD_VERT, DEPTH_FRAG } from './lily.js';
import { Shadow } from './core.js';
import { rng } from './grow.js';
import { Flower, flowerUniforms } from './flowers.js';
import { ORDER } from './species.js';
// what each month glows with, and the colour of its buds
const LIGHTS=[[.040,.075,.40],[.36,.060,.095],[.36,.020,.23],[.22,.060,.34],[.36,.15,.010],[.15,.035,.42],[.17,.15,.25],[.42,.022,.018],[.36,.055,.19],[.38,.12,.045],[.060,.105,.40],[.30,.055,.22]];
const BUDS=[[[.14,.22,.80],[.42,.60,1.]],[[.88,.38,.42],[.98,.74,.72]],[[.80,.16,.54],[.95,.55,.82]],[[.60,.28,.68],[.88,.66,.95]],[[.92,.50,.03],[1.,.80,.20]],[[.36,.12,.66],[.62,.36,.90]],[[.80,.82,.74],[.98,.98,1.]],[[.74,.05,.03],[.96,.26,.14]],[[.86,.30,.52],[1.,.76,.86]],[[.93,.44,.26],[1.,.74,.58]],[[.24,.34,.86],[.55,.72,1.]],[[.90,.36,.58],[.98,.70,.82]]];
const V3=THREE.Vector3, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{ const t=clamp((x-a)/(b-a)); return t*t*(3-2*t); };

// ---- leaves: one blade shape, bent and folded per instance --------------------
const LEAF_VERT = HEAD + NOISE + /* glsl */`
in vec3 position; in vec4 iPosS, iQuat, iPar; // par: width, bend, twist, seed
uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; out vec3 vW, vN, vB; out vec2 vUv; out float vS;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){ float u=position.x,v=position.y,s=iPar.w; float bend=iPar.y+.05*sin(uTime*.8+s*20.); 
  vec2 c=vec2(0.); const int S=8; float dv=v/float(S); for(int i=0;i<S;i++){ float q=(float(i)+.5)*dv; float a=bend*(.35*q+1.25*q*q)-.18*sin(q*3.14); c+=vec2(cos(a),sin(a))*dv; }
  float a=bend*(.35*v+1.25*v*v)-.18*sin(v*3.14); vec3 T=vec3(cos(a),0.,-sin(a)), N=vec3(sin(a),0.,cos(a)), B=vec3(0,1,0);
  float tw=iPar.z*v; B=B*cos(tw)+N*sin(tw); N=cross(T,B);
  float w=iPar.x*pow(v+.012,.62)*pow(max(1.-v,0.),.80)*2.05; float x=u*w; float fold=.34*(1.-.5*v); vec3 P=vec3(c.x,0.,-c.y)+B*x*cos(fold)+N*(abs(x)*sin(fold)+.010*sin(v*14.+s*9.)*u*u);
  vec3 n=normalize(N*cos(fold)-B*sign(u+1e-4)*sin(fold)*smoothstep(0.,.25,abs(u)));
  vec3 wp=iPosS.xyz+qrot(iQuat,P)*iPosS.w; vW=wp; vN=qrot(iQuat,n); vB=qrot(iQuat,B); vUv=vec2(u,v); vS=s; gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.); if(iPosS.w<.001) gl_Position=vec4(2,2,2,1); }`;
const GREEN = /* glsl */`
vec3 greenLit(vec3 alb,vec3 N,vec3 V,vec3 W,float ao,float thin,float gloss){ float sh=shadowAt(W,N); float nl=dot(N,uKeyDir); vec3 col=alb*uKeyCol*clamp((nl+.2)/1.2,0.,1.)*mix(.24,1.,sh); col+=alb*vec3(1.15,1.25,.35)*uKeyCol*clamp(-nl,0.,1.)*.8*thin*mix(.5,1.,sh); col+=alb*mix(uAmbDn,uAmbUp,N.y*.5+.5)*ao;
  vec3 H=normalize(uKeyDir+V); float fr=.04+.96*pow(1.-clamp(dot(H,V),0.,1.),5.); col+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),.36)*fr*clamp(nl,0.,1.)*sh*gloss; float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); col+=uRimCol*rim*(.3+.7*clamp(dot(N,uRimDir)*.6+.5,0.,1.))*.45*ao; return col; }`;
const LEAF_FRAG = HEAD + NOISE + LIGHT + GREEN + /* glsl */`
in vec3 vW, vN, vB; in vec2 vUv; in float vS; uniform vec3 cameraPosition; uniform float uGain; layout(location=0) out vec4 o;
void main(){ vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; float ve=sin(vUv.x*34.)*.5+.5; N=normalize(N+normalize(vB)*(ve-.5)*.10);
  vec3 a=mix(vec3(.022,.095,.030),vec3(.078,.265,.062),smoothstep(-.2,1.,vUv.y+.25*vn2(vec2(vUv.x*3.,vUv.y*6.)+vS*9.))); a=mix(a,vec3(.26,.50,.16),exp(-pow(vUv.x/.055,2.))*.75); a*=.88+.16*ve; a=mix(a,vec3(.22,.40,.10),smoothstep(.86,1.,abs(vUv.x))*.5);
  float ao=mix(.45,1.,smoothstep(0.,.3,vUv.y)); vec3 c=greenLit(a,N,V,vW,ao,1.,1.); o=vec4(c*uGain,1.); }`;
const STEM_VERT = HEAD + `in vec3 position, normal; in float aS; uniform mat4 viewMatrix, projectionMatrix; out vec3 vW, vN; out float vS; void main(){ vW=position; vN=normal; vS=aS; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
const STEM_FRAG = HEAD + NOISE + LIGHT + GREEN + /* glsl */`
in vec3 vW, vN; in float vS; uniform vec3 cameraPosition; uniform float uGain; layout(location=0) out vec4 o;
void main(){ vec3 V=normalize(cameraPosition-vW), N=normalize(vN); if(dot(N,V)<0.) N=-N; float n=vn2(vec2(vW.x*.12,vW.y*.02)); vec3 a=mix(vec3(.050,.170,.045),vec3(.120,.330,.090),n); a=mix(a,vec3(.26,.14,.12),smoothstep(.72,.9,vn2(vec2(vW.x*.5,vW.y*.35)))*.35); o=vec4(greenLit(a,N,V,vW,1.,.3,1.)*uGain*smoothstep(.004,.075,vS),1.); }`;

// ---- light in the air ----------------------------------------------------------
const BOKEH_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iD, iE; // xyz r | hue alpha speed seed
uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; out vec2 vQ; out vec2 vI; void main(){ float s=iE.w; vec3 p=iD.xyz; p.x+=sin(uTime*.11*iE.z+s*30.)*26.; p.y+=cos(uTime*.09*iE.z+s*50.)*22.; vQ=position.xy; vI=vec2(iE.x,iE.y*(.72+.28*sin(uTime*.5*iE.z+s*17.))); gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(position.xy*iD.w,0.),1.); }`;
const BOKEH_FRAG = HEAD + /* glsl */`
in vec2 vQ; in vec2 vI; layout(location=0) out vec4 o; void main(){ float d=length(vQ); float a=(1.-smoothstep(.86,.98,d))*(.62+.38*smoothstep(.45,.93,d)); vec3 c=mix(vec3(.30,.07,.52),vec3(.72,.09,.44),vI.x); o=vec4(c*a*vI.y,0.); }`;
const MOTE_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime,uPx; uniform vec4 uBox; out vec2 vQ; out float vA; out float vH;
void main(){ float s=iD.w; vec3 p=vec3(uBox.x+iD.x*uBox.z, uBox.y-mod(iD.y-uTime*(.0016+.003*s),1.)*uBox.w, iD.z); p.x+=sin(uTime*.3+s*60.)*14.; float tw=pow(.5+.5*sin(uTime*(.7+1.8*s)+s*90.),5.); vA=.10+1.*tw; vH=s; vQ=position.xy; gl_Position=projectionMatrix*viewMatrix*vec4(p+vec3(position.xy*uPx*(1.6+5.*s*s*s),0.),1.); }`;
const MOTE_FRAG = HEAD + /* glsl */`
in vec2 vQ; in float vA,vH; layout(location=0) out vec4 o; void main(){ float d=length(vQ); float a=exp(-d*d*6.)*smoothstep(1.,.5,d); vec3 c=mix(vec3(1.,.55,.86),vec3(.86,.74,1.),fract(vH*7.)); o=vec4(c*a*vA*.75,0.); }`;
// four-pointed glints, like the ones on the petals in the picture
export const GLINT_VERT = HEAD + /* glsl */`
in vec3 position; in vec4 iD, iE; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime; out vec2 vQ; out float vA; void main(){ float ph=uTime*iE.x+iE.y; float k=pow(max(0.,sin(ph)),18.)*iE.z+iE.w; vA=k; vQ=position.xy; float r=iD.w*(.55+.45*k); vec4 v=viewMatrix*vec4(iD.xyz,1.); v.xy+=position.xy*r; gl_Position=projectionMatrix*v; if(k<.004) gl_Position=vec4(2,2,2,1); }`;
export const GLINT_FRAG = HEAD + /* glsl */`
in vec2 vQ; in float vA; layout(location=0) out vec4 o; void main(){ vec2 q=abs(vQ); float d=length(vQ); float f=smoothstep(1.,0.,d); float cr=exp(-q.y*42.)*exp(-q.x*3.4)+exp(-q.x*42.)*exp(-q.y*3.4); float dg=(exp(-abs(q.x-q.y)*48.)*exp(-d*8.))*.35; float core=exp(-d*d*150.)*2.2+exp(-d*d*20.)*.24; vec3 c=vec3(1.,.90,.97)*(cr*1.15+dg+core); o=vec4(c*f*vA*2.1,0.); }`;
const HALO_FRAG = HEAD + /* glsl */`
in vec2 vQ; in float vA; in vec3 vH; layout(location=0) out vec4 o; void main(){ float d=length(vQ); float a=pow(max(0.,1.-d),2.1); o=vec4(mix(vec3(.225,.016,.165),vH,.66)*a*vA,0.); }`;
const HALO_VERT = HEAD + `in vec3 position; in vec4 iD, iE; uniform mat4 viewMatrix, projectionMatrix; out vec2 vQ; out float vA; out vec3 vH; void main(){ vQ=position.xy; vA=iE.x; vH=iE.yzw; gl_Position=projectionMatrix*viewMatrix*vec4(iD.xyz+vec3(position.xy*iD.w,0.),1.); }`;
const BACK_FRAG = HEAD + NOISE + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; uniform vec4 uSub; uniform vec2 uSize; uniform float uTime; uniform vec3 uFrom, uTo;
void main(){ vec2 p=(uSub.xy+vec2(vUv.x,1.-vUv.y)*uSub.zw)*uSize; float y=p.y/uSize.y; vec2 q=p/900.; float m=fbm2(q*1.15+vec2(0.,uTime*.010)); float m2=fbm2(q*2.4-vec2(uTime*.014,0.)+m*1.6);
  vec3 dk=vec3(.0085,.0030,.0190), md=vec3(.044,.0085,.066); vec3 c=mix(dk,md,smoothstep(.28,.80,m*.55+m2*.62)); float side=abs(p.x/uSize.x-.5)*2.; c*=mix(1.12,.50,smoothstep(.35,1.05,side));
  float top=smoothstep(0.,420./uSize.y,y), bot=smoothstep(1.,1.-460./uSize.y,y); c=mix(uFrom,c,top); c=mix(uTo,c,bot); o=vec4(c,1.); }`;
const quadG=()=>{ const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)); g.setIndex([0,1,2,0,2,3]); return g; };
const ADD={ transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, blendEquation:THREE.AddEquation };
export { quadG, ADD };
const FALLV = /* glsl */`in vec3 position; in vec4 iD; uniform mat4 viewMatrix, projectionMatrix; uniform float uTime, uPet; uniform vec4 uBox; out vec3 vN, vW; out vec2 vQ; out float vK;
mat3 rot(vec3 a,float t){ a=normalize(a); float c=cos(t),s=sin(t); return mat3(c)+(1.-c)*outerProduct(a,a)+s*mat3(0,a.z,-a.y,-a.z,0,a.x,a.y,-a.x,0); }
void main(){ float s=iD.w; vK=fract(s*17.3); vec3 c=vec3(uBox.x+iD.x*uBox.z, uBox.y-mod(iD.y+uTime*(.010+.010*fract(s*7.)),1.)*uBox.w, iD.z); c.x+=60.*sin(uTime*.45+s*20.); mat3 R=rot(vec3(sin(s*9.),cos(s*5.),.4),uTime*(.4+.7*s)+s*40.); vec2 q=position.xy; float w=pow(max(0.,1.-abs(q.y)),.62)*(1.+.25*q.y); vec3 l=vec3(q.x*w*.78,q.y,.20*q.x*q.x*w-.24*q.y*q.y)*uPet*mix(.6,1.25,fract(s*3.)); vec3 n=normalize(vec3(-.42*q.x,.46*q.y,1.)); vec3 p=c+R*l; vW=p; vN=R*n; vQ=q; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`;
const FALLF = /* glsl */`in vec3 vN, vW; in vec2 vQ; in float vK; uniform vec3 cameraPosition; uniform float uGain; layout(location=0) out vec4 o; void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N; vec3 a0=vec3(.80,.10,.34), a1=vec3(1.,.72,.84); if(vK>.85){ a0=vec3(.10,.20,.80); a1=vec3(.46,.66,1.); } else if(vK>.70){ a0=vec3(.92,.45,.04); a1=vec3(1.,.80,.28); } else if(vK>.55){ a0=vec3(.66,.03,.03); a1=vec3(.98,.26,.14); } else if(vK>.42){ a0=vec3(.36,.12,.66); a1=vec3(.76,.52,.95); } else if(vK>.32){ a0=vec3(.80,.80,.86); a1=vec3(1.); } vec3 alb=mix(a0,a1,smoothstep(.05,.85,abs(vQ.x)+.12*vQ.y)); alb*=alb*.35+.65; float nl=dot(N,uKeyDir); vec3 col=alb*(uKeyCol*(clamp((nl+.4)/1.4,0.,1.)+.4*clamp(-nl,0.,1.))+mix(uAmbDn,uAmbUp,N.y*.5+.5)); col+=uRimCol*pow(1.-clamp(dot(N,V),0.,1.),2.)*.5; o=vec4(col*uGain,1.); }`;

export class Garden {
  constructor(core,tex,{ quality=1, shadow=2048 }={}){
    this.core=core; this.q=quality; this.scene=new THREE.Scene(); this.cam=new THREE.PerspectiveCamera(); this.cam.matrixAutoUpdate=false; const u=this.u=lightUniforms(); u.uAlb.value=tex.alb; u.uNrm.value=tex.nrm;
    u.uKeyDir.value.set(-.46,.60,.655).normalize(); u.uKeyCol.value.set(1.46,1.24,1.26); u.uRimDir.value.set(.55,.35,-.75).normalize(); u.uRimCol.value.set(1.05,.24,.78); u.uAmbUp.value.set(.30,.21,.32); u.uAmbDn.value.set(.21,.055,.17); u.uGlowCol.value.set(1.,.32,.70);
    this.bu={ uSub:{value:new THREE.Vector4(0,0,1,1)}, uSize:{value:new THREE.Vector2(1,1)}, uTime:u.uTime, uFrom:{value:new V3(.0052,.0014,.0082)}, uTo:{value:new V3(.0030,.0020,.0100)} };
    const back=fsQuad(raw(QUAD_VERT,BACK_FRAG,this.bu,{ depthTest:false,depthWrite:false })); back.renderOrder=-100; this.scene.add(back);
    this.fu=flowerUniforms(u,tex.fl); this.shadow=new Shadow(shadow); this.items=[]; this.time=0; this.ptr={ x:-1e4,y:-1e4,on:0 }; this.qa=new THREE.Quaternion(); this.qb=new THREE.Quaternion(); this.e=new THREE.Euler();
  }
  // items: [{x,y,s,cl,ct,cb}] lily centre, stage size, cell left/top/bottom, in section pixels (y down); cols: how many vines
  layout(w,h,items,cols,k=1){
    this.w=w; this.h=h; const old=this.items; this.items=items.map((it,i)=>({ ...it, a:old[i]?.a??0, hit:old[i]?.hit??0, go:old[i]?.go??null })); this.cols=cols; this.k=k;
    for(const m of this.dyn||[]){ this.scene.remove(m); m.geometry.dispose(); m.material.dispose?.(); } this.dyn=[]; const u=this.u, add=(m,o=0)=>{ m.frustumCulled=false; m.renderOrder=o; this.scene.add(m); this.dyn.push(m); return m; };
    const R=rng(20), leaves=[], buds=[], tubes=[]; const rows=Math.ceil(items.length/cols);
    for(let c=0;c<cols;c++){ const col=[]; for(let r=0;r<rows;r++){ const it=this.items[r*cols+c]; if(it) col.push(it); } if(!col.length) continue; const P=[]; const last=col[col.length-1], first=col[0];
      const dir=c%2?-1:1; // the vine weaves behind each lily, then runs beside its words
      const E=it=>dir>0?it.cl:it.cr; P.push([E(last)+last.s*.055*dir, last.cb+last.s*.46, -last.s*.20]); for(let r=col.length-1;r>=0;r--){ const it=col[r]; const j1=(R()-.5)*.03, j2=(R()-.5)*.05, yb=it.cb-it.s*.03, yt=it.y+it.s*.54; if(yb-yt>it.s*.30){ P.push([E(it)+it.s*(.040+j2)*dir, yb, -it.s*.17],[E(it)+it.s*(.030+j1)*dir, lerp(yb,yt,.5), -it.s*.17]); } else P.push([E(it)+it.s*(.045+j1)*dir, it.y+it.s*.80, -it.s*.16]); P.push([E(it)+it.s*(.080+j2)*dir, yt, -it.s*.20],[it.x+it.s*.02*dir, it.y+it.s*.06, -it.s*.13]); if(r>0) P.push([it.x-it.s*(.14+j2)*dir, it.y-it.s*.40, -it.s*.22]); }
      const top=first; const bx=top.x+top.s*.05*dir, by=top.y-top.s*.62; P.push([top.x-top.s*.02*dir, top.y-top.s*.40, -top.s*.20],[bx,by,-top.s*.14]);
      const crv=new THREE.CatmullRomCurve3(P.map(p=>new V3(p[0],-p[1],p[2])),false,'centripetal'); tubes.push([crv,Math.round(P.length*13),t=>top.s*.0175*(1.15-.55*t)]);
      // two buds at the crown, as in the picture
      const s0=top.s; const bA=[bx+s0*.015*dir,by-s0*.10,-s0*.10]; tubes.push([new THREE.CatmullRomCurve3([new V3(bx,-by,-s0*.14),new V3(bx+s0*.012*dir,-(by-s0*.05),-s0*.12),new V3(bA[0],-bA[1],bA[2])]),8,()=>s0*.0095]); buds.push({ p:new V3(bA[0],-bA[1],bA[2]), d:new V3(.10*dir,1,.10), s:s0*.305, k:c*.31+.2, f:this.items.indexOf(top) });
      const sb=[bx-s0*.005,by+s0*.10]; const bB=[sb[0]-dir*s0*.17,sb[1]-s0*.045,-s0*.10]; tubes.push([new THREE.CatmullRomCurve3([new V3(sb[0],-sb[1],-s0*.16),new V3(sb[0]-dir*s0*.09,-(sb[1]+s0*.018),-s0*.12),new V3(bB[0],-bB[1],bB[2])]),10,()=>s0*.0090]); buds.push({ p:new V3(bB[0],-bB[1],bB[2]), d:new V3(-.72*dir,.72,.12), s:s0*.225, k:c*.47+.6, f:this.items.indexOf(top) });
      col.forEach((it,r)=>{ const i=this.items.indexOf(it), s=it.s; const L=(x,y,z,ang,len,wid,bend,tw,yaw=0)=>leaves.push({ it:i, p:new V3(it.x+x*s,-(it.y+y*s),z*s), ang, yaw, len:len*s, wid, bend, tw, k:R() });
        const sgn=(r+c)%2?1:-1; L(.02,.10,-.17,sgn>0?.42:Math.PI-.42,.66+.10*R(),.125,.55,.35*sgn,.12); L(-.02,.02,-.19,sgn>0?Math.PI-.05:.05,.60+.10*R(),.120,.75,-.3*sgn,.10); if(r===0) L(-.01,-.30,-.20,sgn>0?.50:Math.PI-.50,.44,.110,.62,.3,.10); else L(-.12*dir,-.34,-.22,dir>0?.35:Math.PI-.35,.38,.105,.6,.25,.08);
        leaves.push({ it:i, p:new V3(E(it)+s*.062*dir,-(it.y+s*.62),-s*.17), ang:dir>0?Math.PI*1.13:-Math.PI*.13, yaw:.1, len:s*.24, wid:.13, bend:.7, tw:.3, k:R() }); }); }
    // stems
    { const p=[],n=[],a=[],ix=[]; const T=new V3(),B=new V3(),N=new V3(),Q=new V3(); for(const [crv,seg,rad] of tubes){ const base=p.length/3, ring=8; for(let j=0;j<=seg;j++){ const t=j/seg; crv.getPoint(t,Q); crv.getTangent(t,T); B.set(0,0,1).addScaledVector(T,-T.z).normalize(); N.crossVectors(T,B); const r=rad(t); for(let i=0;i<=ring;i++){ const g=i/ring*6.28319,c=Math.cos(g),s=Math.sin(g); const nx=B.x*c+N.x*s,ny=B.y*c+N.y*s,nz=B.z*c+N.z*s; p.push(Q.x+nx*r,Q.y+ny*r,Q.z+nz*r); n.push(nx,ny,nz); a.push(t); } } for(let j=0;j<seg;j++)for(let i=0;i<ring;i++){ const q=base+j*(ring+1)+i; ix.push(q,q+1,q+ring+1,q+1,q+ring+2,q+ring+1); } }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(n),3)); g.setAttribute('aS',new THREE.BufferAttribute(new Float32Array(a),1)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix),1)); this.stem=add(new THREE.Mesh(g,raw(STEM_VERT,STEM_FRAG,u,{ side:THREE.DoubleSide }))); this.stem.userData.depth=raw(STEM_VERT,DEPTH_FRAG,u,{ side:THREE.DoubleSide }); }
    // leaves
    { const g=new THREE.InstancedBufferGeometry(), nu=8,nv=18,p=[],ix=[]; for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++) p.push(i/nu*2-1,j/nv,0); for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){ const a=j*(nu+1)+i; ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1); } g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3)); g.setIndex(ix); const m=leaves.length; this.leaves=leaves; const mk=()=>new THREE.InstancedBufferAttribute(new Float32Array(m*4),4); this.lp=mk(); this.lq=mk(); this.lr=mk(); g.instanceCount=m; g.setAttribute('iPosS',this.lp); g.setAttribute('iQuat',this.lq); g.setAttribute('iPar',this.lr);
      leaves.forEach((l,i)=>{ this.e.set(0,0,l.ang,'ZYX'); this.qa.setFromEuler(this.e); this.qb.setFromAxisAngle(new V3(0,1,0),-l.yaw-.10); this.qa.multiply(this.qb); if(Math.cos(l.ang)<0){ this.qb.setFromAxisAngle(new V3(1,0,0),Math.PI); this.qa.multiply(this.qb); } this.lq.array.set([this.qa.x,this.qa.y,this.qa.z,this.qa.w],i*4); this.lp.array.set([l.p.x,l.p.y,l.p.z,l.len],i*4); this.lr.array.set([l.wid,Math.cos(l.ang)<0?-l.bend:l.bend,l.tw,l.k],i*4); });
      this.leaf=add(new THREE.Mesh(g,raw(LEAF_VERT,LEAF_FRAG,u,{ side:THREE.DoubleSide }))); this.leaf.userData.depth=raw(LEAF_VERT,DEPTH_FRAG,u,{ side:THREE.DoubleSide }); }
    // buds, in the colour of the flower they will become
    this.buds=[]; for(const k of new Set(buds.map(b=>b.f))){ const L=buds.filter(b=>b.f===k), C=BUDS[k%12]; const B=new Lilies(L.length,'low',{ ...u, uBudA:{value:new V3(...C[0])}, uBudB:{value:new V3(...C[1])} }); L.forEach((b,i)=>{ this.qa.setFromUnitVectors(new V3(0,0,1),b.d.clone().normalize()); B.set(i,b.p,b.s,this.qa,0,b.k,.03,1); }); B.commit(); add(B.petals); this.buds.push(B.petals); }
    // the twelve: eleven kinds, and December's lily
    if(!this.kinds){ const lo=this.q<=.7; this.kinds=ORDER.map((n,i)=>{ const f=new Flower(n,this.fu,rng(100+i*7),{ lo }); this.scene.add(f.group); return f; }); this.lil=new Lilies(1,lo?'mid':'high',{ ...u, uPale:{value:.78}, uCurl:{value:.55}, uDew:{value:1} }); this.scene.add(this.lil.petals,this.lil.stamens); for(const m of [this.lil.petals,this.lil.stamens]) m.frustumCulled=false; }
    // halos, bokeh, motes, glints, loose petals
    const inst=(g,name,arr,n)=>{ g.setAttribute(name,new THREE.InstancedBufferAttribute(arr,4)); g.instanceCount=n; };
    { const g=quadG(), n=items.length, d=new Float32Array(n*4), e=new Float32Array(n*4); this.items.forEach((it,i)=>{ d.set([it.x,-it.y,-it.s*.9,it.s*1.35],i*4); e.set([0,...LIGHTS[i%12]],i*4); }); inst(g,'iD',d,n); inst(g,'iE',e,n); this.haloE=g.attributes.iE; add(new THREE.Mesh(g,raw(HALO_VERT,HALO_FRAG,{},ADD)),-50); }
    { const n=Math.round(clamp(w*h/27000,26,84)), g=quadG(), d=new Float32Array(n*4), e=new Float32Array(n*4); for(let i=0;i<n;i++){ const front=i%9===0; const r=(front?60:18+Math.pow(R(),1.8)*78)*(.6+.4*Math.min(1,w/900)); d.set([R()*w*1.2-w*.1,-(300+R()*(h-300)),front?180:-240-R()*520,r],i*4); e.set([R(),(front?.035:.05+.10*R()),.5+R(),R()],i*4); } inst(g,'iD',d,n); inst(g,'iE',e,n); add(new THREE.Mesh(g,raw(BOKEH_VERT,BOKEH_FRAG,{ uTime:u.uTime },ADD)),-40); }
    { const n=Math.round(clamp(w*h/9000,90,300)), g=quadG(), d=new Float32Array(n*4); for(let i=0;i<n;i++) d.set([R(),R(),-420+R()*560,R()],i*4); inst(g,'iD',d,n); add(new THREE.Mesh(g,raw(MOTE_VERT,MOTE_FRAG,{ uTime:u.uTime, uPx:{value:1}, uBox:{value:new THREE.Vector4(-w*.05,0,w*1.1,h)} },ADD)),30); }
    { this.gPer=4; const n=items.length*this.gPer, g=quadG(); this.gD=new Float32Array(n*4); const e=new Float32Array(n*4); this.gR=[]; for(let i=0;i<n;i++){ this.gR.push([R()*6.28,.46+.42*R(),.10+.45*R(),.10+.13*R()]); e.set([.35+.5*R(),R()*6.28,.85,0],i*4); } inst(g,'iD',this.gD,n); inst(g,'iE',e,n); this.gA=g.attributes.iD; this.gE=g.attributes.iE; this.gE0=e.slice(); add(new THREE.Mesh(g,raw(GLINT_VERT,GLINT_FRAG,{ uTime:u.uTime },{ ...ADD, depthTest:false })),40); }
    { const n=Math.round(clamp(h/130,8,18)), pl=new THREE.PlaneGeometry(2,2,4,6), g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',pl.attributes.position); g.setIndex(pl.index); const d=new Float32Array(n*4); for(let i=0;i<n;i++) d.set([R(),R(),-220+R()*360,R()],i*4); inst(g,'iD',d,n); add(new THREE.Mesh(g,raw(HEAD+FALLV,HEAD+LIGHT+FALLF,{ ...u, uPet:{value:15*(.6+.4*Math.min(1,w/900))}, uBox:{value:new THREE.Vector4(-w*.05,60,w*1.1,h+120)} },{ side:THREE.DoubleSide }))); }
    this.casters=[this.stem,this.leaf,this.lil.petals,this.lil.stamens,...this.buds,...this.kinds.flatMap(f=>f.meshes)];
  }
  wake(i,delay=0){ const it=this.items[i]; if(it&&it.go===null) it.go=this.time+delay; }
  wakeAll(){ for(const it of this.items){ it.go=-10; it.a=1; } }
  hit(i){ const it=this.items[i]; if(it){ it.hit=1; if(it.go===null) it.go=this.time; } }
  update(dt){
    this.time+=dt; const t=this.time; this.u.uTime.value=t; const n=this.items.length;
    for(let i=0;i<n;i++){ const it=this.items[i]; if(it.go!==null&&t>it.go) it.a=Math.min(1,it.a+dt/3.0); it.hit*=Math.exp(-dt*1.5); const a=it.a, ea=1-Math.pow(1-a,2.6); const px=this.ptr.x-it.x, py=this.ptr.y-it.y, d=Math.hypot(px,py), near=this.ptr.on*Math.exp(-Math.pow(d/(it.s*1.6),2)); it.nr=(it.nr||0)+(near-(it.nr||0))*(1-Math.exp(-dt*5)); it.lx=(it.lx||0)+((d>1?px/Math.max(d,it.s*.6):0)*this.ptr.on*Math.exp(-d/(it.s*4))-(it.lx||0))*(1-Math.exp(-dt*3)); it.ly=(it.ly||0)+((d>1?py/Math.max(d,it.s*.6):0)*this.ptr.on*Math.exp(-d/(it.s*4))-(it.ly||0))*(1-Math.exp(-dt*3));
      const k=i*.618%1, k2=i*.377%1; const baseX=lerp(-.34,.10,k), baseY=lerp(-.36,.36,k2); this.e.set(baseX+.045*Math.sin(t*.5+i*2.1)+it.ly*.42, baseY+.05*Math.sin(t*.42+i*1.7)+it.lx*.46, i*1.93+.5+.04*Math.sin(t*.35+i)+(1-ea)*-.7,'XYZ'); this.qa.setFromEuler(this.e);
      const pulse=it.hit*Math.sin(Math.min(1,(1-it.hit)*5)*Math.PI); const bloom=.10+.90*ea-.30*pulse; const s=it.s*.520*(.50+.50*ea)*(1+.05*it.nr+.06*pulse); const gl=.02+.07*it.nr+.55*it.hit+.22*(1-ea)*ea; if(i<this.kinds.length){ const f=this.kinds[i]; f.put(it.x,-it.y,it.s*.02,s*.93,this.qa); f.bloom=bloom; f.glow=gl; } else this.lil.set(0,_p.set(it.x,-it.y,it.s*.02),s*1.05,this.qa,bloom,.37,gl);
      this.haloE.array[i*4]=.34+.62*ea+.35*it.nr+1.0*it.hit;
      for(let g=0;g<this.gPer;g++){ const j=i*this.gPer+g,[an,rr,zz,sz]=this.gR[j]; _p.set(Math.cos(an)*rr,Math.sin(an)*rr,zz).applyQuaternion(this.qa).multiplyScalar(s); this.gD.set([it.x+_p.x,-it.y+_p.y,_p.z+it.s*.1,it.s*sz*(1+it.hit*.9)],j*4); this.gE.array[j*4+2]=.85*ss(.6,1,a)+it.nr*.5; this.gE.array[j*4+3]=it.hit*(.35+.65*Math.abs(Math.sin(j*3.1+t*9))); } }
    this.lil.commit(); this.haloE.needsUpdate=this.gA.needsUpdate=this.gE.needsUpdate=true;
    this.leaves.forEach((l,i)=>{ const it=this.items[l.it]; this.lp.array[i*4+3]=l.len*(.35+.65*ss(0,.7,it.a)); }); this.lp.needsUpdate=true;
  }
  draw(rect,sub){ // one world unit is one page pixel on the z=0 plane; the eye travels with the window, so depth slides as you scroll
    const c=this.cam, D=Math.max(1150,this.w*1.25), ex=sub.x+sub.w/2, ey=-(sub.y+sub.h/2), n=60, f=D+1600; const k=n/D; const ex2=this.w/2; c.projectionMatrix.makePerspective((sub.x-ex2)*k,(sub.x+sub.w-ex2)*k,(-sub.y-ey)*k,(-(sub.y+sub.h)-ey)*k,n,f,c.coordinateSystem); c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.position.set(ex2,ey,D); c.matrixWorld.makeTranslation(ex2,ey,D); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.matrix.copy(c.matrixWorld); c.matrixWorldAutoUpdate=false;
    const on=(it)=>it.y+it.s>sub.y&&it.y-it.s<sub.y+sub.h; this.kinds.forEach((f,i)=>{ const it=this.items[i]; f.visible=!!it&&on(it); }); { const it=this.items[11]; this.lil.petals.visible=this.lil.stamens.visible=!!it&&on(it); }
    this.bu.uSub.value.set(sub.x/this.w,sub.y/this.h,sub.w/this.w,sub.h/this.h); this.bu.uSize.value.set(this.w,this.h);
    const m=70*this.k; this.shadow.fit(this.w/2,ey,0,this.u.uKeyDir.value,this.w*.5+m,sub.h*.5+m,900); this.shadow.render(this.core.renderer,this.scene,this.casters); this.shadow.bind(this.u,1.6,this.q>.7?2.6:1.8); this.core.draw(this.scene,c,rect); }
}
const _p=new V3();
