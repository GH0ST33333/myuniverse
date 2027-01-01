import * as THREE from 'three';
import { HEAD } from './glsl.js';
import { raw } from './lily.js';
import { V3, clamp, rng } from './grow.js';

// Shells for New Year's night. Every spark's place is worked out from the time alone, so nothing has to be remembered between frames.
export const BALL=0, WILLOW=1, RING=2, HEART=3, YEAR=4, PALM=5;
export const COLOURS={ pink:[[1,.20,.52],[1,.72,.84]], gold:[[1,.60,.19],[1,.84,.50]], violet:[[.52,.25,1],[1,.40,.80]], azure:[[.16,.50,1],[.72,.92,1]], rose:[[1,.085,.17],[1,.62,.34]], aqua:[[.10,.72,.95],[.82,1,1]], white:[[1,.90,.74],[1,.80,.90]] };
// how wide each kind opens (metres) and how long it burns (seconds); how it flies is in the shader
const KIND=[[6.5,2.45],[7.6,3.8],[6.0,2.2],[6.1,3.5],[8.4,5.2],[7.2,2.9]];

const VERT=B=>HEAD+/* glsl */`
in vec3 position; in vec4 iA, iT, iS; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uO[${B}], uP[${B}], uC[${B}], uD[${B}], uE[${B}]; uniform vec3 uR, uU; uniform float uTime, uPix; out vec3 vC; out vec3 vQ;
// where this spark is, t seconds after the burst
vec3 fly(int b, float t){
  float k=uP[b].x, R=uP[b].y, s=1., g=.10, dr=2.3; vec3 d=iT.xyz;
  if(k<.5) s=.90+.20*iA.y;
  else if(k<1.5){ s=.48+.54*iA.y; dr=1.30; g=.21; d.y+=.30; }
  else if(k<2.5){ if(iT.w<.64){ float a=iT.w/.64*6.28319, q=uP[b].w*6.28; vec3 f=cross(uR,uU); vec3 x=uR*cos(q)+uU*sin(q), y=(uU*cos(q)-uR*sin(q))*.42+f*.90; d=x*cos(a)+y*sin(a); s=1.05; } else s=.34+.12*iA.y; }
  else if(k<4.5){ vec2 h=k<3.5?iS.xy:iS.zw; d=uR*h.x+uU*h.y; dr=3.2; g=.050; }
  else { float q=floor(iT.w*13.), a=q*2.39996, z=1.-2.*(q+.5)/13.; d=normalize(vec3(cos(a)*sqrt(1.-z*z),z*.75+.34,sin(a)*sqrt(1.-z*z)))+(iA.wyz-.5)*.10; s=.58+.48*iA.y; dr=1.65; g=.17; }
  float e=1.-exp(-dr*t); vec3 p=uO[b].xyz+d*(R*s*e); p.y-=R*g*1.6*(t-e/dr); return p;
}
vec3 climb(int b, float t){ float u=clamp(t/uC[b].w,0.,1.); u=1.-pow(1.-u,1.8); return mix(uE[b].xyz,uO[b].xyz,u)+uR*sin(u*9.+uP[b].w*20.)*.14*(1.-u); }
void main(){
  int b=int(iA.x+.5); float T=uTime-uO[b].w, t=T-uC[b].w, L=uP[b].z, k=uP[b].x, y=position.y; vC=vec3(0.); vQ=position; gl_Position=vec4(2.,2.,2.,1.); if(T<0.||t>L) return;
  vec3 p,q; float a=1., w=1.;
  if(t<0.){ // still climbing: a bright head, and the sparks it sheds
    if(iT.w>.11) return; if(iT.w<.008){ float s=max(0.,T-y*.18); p=climb(b,s); q=climb(b,max(0.,s-.02)); w=1.5; a=1.3; }
    else { float g=iA.y*.60, s=T-g; if(s<0.) return; vec3 o=climb(b,s)+(iA.yzw-.5)*vec3(.7,.2,.7)*g; o.y-=1.1*g*g; p=o-vec3(0.,y*.14,0.); q=p-vec3(0.,.05,0.); a=(1.-iA.y)*.60*(.45+.55*sin(uTime*37.+iA.z*90.)); w=.75; }
    vC=mix(vec3(1.,.70,.38),uC[b].rgb,.22)*2.4*a; }
  else { bool drawn=k>2.5&&k<4.5; float tl=(k<.5?.22:k<1.5?.95:k<2.5?.16:drawn?.05:.66)*min(1.,t*3.2+.08), s=max(0.,t-y*tl); p=fly(b,s); q=s>.02?fly(b,s-.02):p*2.-fly(b,s+.02);
    float u=t/L, f=1.-smoothstep(drawn?.66:.42,1.,u+(iA.z-.5)*(drawn?.10:.30)); a=f*f*(1.+2.4*exp(-t*6.5))*mix(.05,1.,smoothstep(0.,.17,t)); a*=mix(1.,step(.38,fract(sin(floor(uTime*19.)*1.7+iA.w*311.)*43758.5)),uD[b].w*smoothstep(.40,.58,u));
    vec3 c=mix(uC[b].rgb,uD[b].rgb,smoothstep(.34,.66,u+(iA.w-.5)*.30)); if(k>1.5&&k<2.5&&iT.w>=.64) c=uD[b].rgb; c=mix(vec3(1.,.92,.84),c,smoothstep(0.,.15,t)); w=drawn?1.75:1.; vC=c*uE[b].w*a*(drawn?1.45:1.); }
  vec4 v=viewMatrix*vec4(p,1.), v2=viewMatrix*vec4(q,1.); vec2 d=v.xy-v2.xy; float l=length(d); d=l>1e-5?d/l:vec2(0.,1.); float W=max(.055,-v.z*uPix*1.10)*w*(1.-.5*y); v.xy+=vec2(-d.y,d.x)*position.x*W+d*position.z*W*1.4; gl_Position=projectionMatrix*v;
}`;
const FRAG=HEAD+/* glsl */`in vec3 vC; in vec3 vQ; layout(location=0) out vec4 o; void main(){ float x=vQ.x*vQ.x, s=vQ.y; float a=exp(-x*3.6)*pow(max(0.,1.-s),1.6)+1.4*exp(-x*13.)*exp(-s*8.); a*=(1.-vQ.z)*(1.-vQ.z); o=vec4(vC*a,0.); }`;
const GLOW_V=B=>HEAD+/* glsl */`in vec3 position; in float iB; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uO[${B}], uP[${B}], uC[${B}]; uniform float uTime; out vec2 vQ; out vec3 vC; void main(){ int b=int(iB+.5); float t=uTime-uO[b].w-uC[b].w; vQ=position.xy; vC=vec3(0.); gl_Position=vec4(2.,2.,2.,1.); if(t<0.||t>uP[b].z) return; float I=exp(-t*5.2)*1.05+.085*exp(-t*1.25); vC=mix(uC[b].rgb,vec3(1.,.9,.85),exp(-t*9.)*.6)*I; vec4 v=viewMatrix*vec4(uO[b].xyz,1.); v.xy+=position.xy*uP[b].y*(1.25+.35*t); gl_Position=projectionMatrix*v; }`;
const GLOW_F=HEAD+/* glsl */`in vec2 vQ; in vec3 vC; layout(location=0) out vec4 o; void main(){ float d=dot(vQ,vQ); o=vec4(vC*exp(-d*4.2)*smoothstep(1.,.45,d),0.); }`;

// points spread evenly along a line that may lift off the page
function trace(lines,n){ const seg=[]; let L=0; for(const l of lines) for(let i=0;i<l.length-1;i++){ const d=Math.hypot(l[i+1][0]-l[i][0],l[i+1][1]-l[i][1]); seg.push([l[i],l[i+1],L,d]); L+=d; } const o=[]; let j=0; for(let i=0;i<n;i++){ const s=(i+.5)/n*L; while(j<seg.length-1&&s>seg[j][2]+seg[j][3]) j++; const [a,b,q,d]=seg[j], f=clamp((s-q)/Math.max(d,1e-6)); o.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]); } return o; }
const arc=(x,y,rx,ry,a,b,n=26)=>Array.from({ length:n+1 },(_,i)=>{ const t=(a+(b-a)*i/n)*Math.PI/180; return [x+Math.cos(t)*rx,y+Math.sin(t)*ry]; });
function year(n){ const two=x=>[...arc(x+.46,1.03,.40,.43,168,-32),[x+.05,0],[x+.90,0]], nought=x=>arc(x+.48,.73,.42,.73,90,450,44); const L=[two(0),nought(1.12),two(2.24),[[3.38,1.46],[4.22,1.46],[3.66,0]]]; return trace(L,n).map(([x,y])=>[(x-2.11)/2.11,(y-.73)/2.11]); }
function heart(n){ const H=(k)=>Array.from({ length:121 },(_,i)=>{ const t=i/120*Math.PI*2; return [16*Math.sin(t)**3/17*k,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)+2.4)/17*k]; }); const a=Math.round(n*.74); return [...trace([H(1)],a),...trace([H(.60)],n-a)]; }

export class Fireworks {
  constructor(scene,{ quality=1 }={}){
    const hi=quality>.8, md=quality>.5, B=this.B=hi?10:md?8:6, N=hi?360:md?250:160, S=hi?7:5, R=rng(2027); this.scene=scene;
    const p=[], ix=[]; for(let j=-1;j<=S;j++){ const y=Math.max(0,j/S), c=j<0?1:0; p.push(-1,y,c,1,y,c); } for(let j=0;j<=S;j++){ const a=j*2; ix.push(a,a+1,a+2,a+1,a+3,a+2); }
    const M=B*N, A=new Float32Array(M*4), T=new Float32Array(M*4), Q=new Float32Array(M*4), h=heart(N), yr=year(N); for(let b=0;b<B;b++) for(let i=0;i<N;i++){ const o=(b*N+i)*4, z=1-2*(i+.5)/N, r=Math.sqrt(1-z*z), a=i*2.39996+b; const v=new V3(Math.cos(a)*r+(R()-.5)*.10,z+(R()-.5)*.10,Math.sin(a)*r+(R()-.5)*.10).normalize(); A.set([b,R(),R(),R()],o); T.set([v.x,v.y,v.z,(i*.61803)%1],o); Q.set([h[i][0]+(R()-.5)*.02,h[i][1]+(R()-.5)*.02,yr[i][0]+(R()-.5)*.010,yr[i][1]+(R()-.5)*.010],o); }
    const g=new THREE.InstancedBufferGeometry(); g.boundingSphere=new THREE.Sphere(new V3(),999); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3)); g.setIndex(ix); g.setAttribute('iA',new THREE.InstancedBufferAttribute(A,4)); g.setAttribute('iT',new THREE.InstancedBufferAttribute(T,4)); g.setAttribute('iS',new THREE.InstancedBufferAttribute(Q,4)); g.instanceCount=M;
    const v4=()=>({ value:Array.from({ length:B },()=>new THREE.Vector4(0,0,0,-99)) }), add={ transparent:true, depthWrite:false, blending:THREE.CustomBlending, blendSrc:THREE.OneFactor, blendDst:THREE.OneFactor, side:THREE.DoubleSide }; const u=this.u={ uO:v4(), uP:v4(), uC:v4(), uD:v4(), uE:v4(), uR:{ value:new V3(1,0,0) }, uU:{ value:new V3(0,1,0) }, uTime:{ value:0 }, uPix:{ value:.001 } };
    this.sparks=new THREE.Mesh(g,raw(VERT(B),FRAG,u,add)); const q=new THREE.InstancedBufferGeometry(); q.boundingSphere=new THREE.Sphere(new V3(),999); q.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3)); q.setIndex([0,1,2,0,2,3]); q.setAttribute('iB',new THREE.InstancedBufferAttribute(Float32Array.from({ length:B },(_,i)=>i),1)); q.instanceCount=B; this.glow=new THREE.Mesh(q,raw(GLOW_V(B),GLOW_F,u,add));
    for(const m of [this.glow,this.sparks]){ m.frustumCulled=false; m.renderOrder=18; m.visible=false; scene.add(m); } this.n=0; this.flash=new V3(); this.R=rng(77);
  }
  set visible(v){ this.sparks.visible=this.glow.visible=v; }
  // one shell: where it bursts, where it leaves the ground, what it is
  light(time,at,from,{ kind=BALL, colour='pink', size=1, rise=1.1, crackle=0, bright=2.6 }={}){ const u=this.u, i=this.n=(this.n+1)%this.B, [a,b]=COLOURS[colour], [r,l]=KIND[kind]; u.uO.value[i].set(at.x,at.y,at.z,time); u.uP.value[i].set(kind,r*size,l,this.R()); u.uC.value[i].set(...a,rise); u.uD.value[i].set(...b,crackle); u.uE.value[i].set(from.x,from.y,from.z,bright); }
  clear(){ for(const o of this.u.uO.value) o.w=-99; }
  // how much coloured light the sky is throwing on everything below. It swells and fades gently, never a strobe
  update(time,cam,pix){ const u=this.u; u.uTime.value=time; u.uPix.value=pix; u.uR.value.setFromMatrixColumn(cam.matrixWorld,0); u.uU.value.setFromMatrixColumn(cam.matrixWorld,1); const f=this.flash.set(0,0,0); for(let i=0;i<this.B;i++){ const c=u.uC.value[i], t=time-u.uO.value[i].w-c.w; if(t<0||t>4) continue; const k=clamp(t/.14), I=k*k*(3-2*k)*Math.exp(-t*1.75)*(u.uP.value[i].y/6.5); f.x+=c.x*I; f.y+=c.y*I*.52; f.z+=c.z*I; } const m=Math.max(f.x,f.y,f.z); if(m>1.15) f.multiplyScalar(1.15/m); }
}
