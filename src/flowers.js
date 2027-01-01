import * as THREE from 'three';
import { HEAD, NOISE, LIGHT, DEW } from './glsl.js';
import { raw, fsQuad, QUAD_VERT, DEPTH_FRAG } from './lily.js';
import { build, ORDER, MID } from './species.js';

const FL_FN = /* glsl */`
in vec2 position; in vec4 iA,iB,iC,iD,iE,iF,iG; // (phi f seed delay) (len halfwidth r0 z0) (open b m t k) (closed b m t wrap) (vm pb pc wb) (ruffle amp freq, tooth depth n) (fold roll hue bright)
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime; uniform vec4 uFl; // bloom seed glow -
float th(float s, vec3 a){ return a.x+(a.y-a.x)*smoothstep(0.,.55,s)+a.z*pow(smoothstep(.45,1.,s),1.4); }
float wprof(float v){ float tt=clamp((v-iE.x)/(1.-iE.x),0.,1.); float b=mix(iE.w,1.,pow(smoothstep(0.,iE.x,v),.85)); float c=max(0.,1.-pow(tt,iE.y)); return b*(iE.z>=2.? (iE.z-2.)+(3.-iE.z)*sqrt(c) : pow(c,iE.z)); }
float rowV(float t){ return iE.z>.8&&iE.z<2. ? pow(t,.92) : t<.5 ? iE.x*pow(t*2.,.92) : iE.x+(1.-iE.x)*sin((t-.5)*3.14159265); }
float ruf(vec2 q, float b){ float e=smoothstep(.30,1.,max(abs(q.x)*.96,q.y)); float a=atan(q.x*1.3,q.y-.30); return iF.x*b*e*(sin(a*iF.y+iA.z*40.)+.55*sin(a*iF.y*1.9+iA.z*91.)+.30*sin(a*iF.y*3.3+iA.z*17.)*q.y)+iF.x*.35*b*sin(q.y*6.+iA.z*30.)*q.x; }
void shape(out vec3 P, out vec3 N, out vec3 T, out vec3 B, out vec2 ph, out float op){
  float u=position.x, v=rowV(position.y); float b=clamp(uFl.x*(1.+iA.w)-iA.w,0.,1.); b=b*b*(3.-2.*b); op=b;
  vec3 a=mix(iD.xyz,iC.xyz,b); float br=b*(.030*sin(uTime*.9+uFl.y*19.+iA.x*2.)+.016*sin(uTime*1.7+iA.z*30.)); a.y+=br*.5; a.z+=br;
  float len=iB.x*mix(.80,1.,b); vec2 c=vec2(mix(min(iB.z,.03+.06*iA.y+iB.z*step(.2,iB.z)),iB.z,b), mix(0.,iB.w,b));
  // toothed tips shorten the petal between the lobes
  float x01=u*.5+.5; float tr=iF.z>0.?abs(fract(x01*iF.w)-.5)*2.:0.; float cut=iF.z*(iF.z>.2?tr:tr*tr*(3.-2.*tr))*(.80+.40*sin(floor(min(x01*iF.w,iF.w-.01))*2.7+iA.z*50.))+(iF.z>.2?.16:.06)*step(.001,iF.z)*step(2.,iE.z)*u*u; float s=v*(1.-cut*smoothstep(.25,1.,v));
  const int S=9; float dv=s/float(S); for(int i=0;i<S;i++){ float t=th((float(i)+.5)*dv,a); c+=vec2(sin(t),cos(t))*dv*len; }
  float t0=th(s,a), dt=(th(s+.012,a)-th(s-.012,a))/.024;
  float phi=iA.x; vec3 er=vec3(cos(phi),sin(phi),0.), ez=vec3(0,0,1), eb=vec3(-sin(phi),cos(phi),0.);
  T=er*sin(t0)+ez*cos(t0); vec3 N0=-er*cos(t0)+ez*sin(t0); float ro=iG.y*b; B=eb*cos(ro)+N0*sin(ro); N0=N0*cos(ro)-eb*sin(ro);
  float w=iB.y*wprof(v)*mix(.86,1.,b), wv=iB.y*(wprof(min(v+.01,.995))-wprof(clamp(v-.01,0.,.975)))/.02; wv=clamp(wv,-2.2,2.2);
  float kap=mix(iD.w/max(c.x*1.05,.035), iC.w, smoothstep(0.,.85,b)); kap=abs(kap)<.02?.02:kap; float an=clamp(kap*u*w,-2.9,2.9); float xx=sin(an)/kap, hh=(1.-cos(an))/kap;
  float fo=-iG.x*mix(.4,1.,b)*(1.-smoothstep(0.,.62,abs(u)))*smoothstep(.02,.3,v)*(1.-smoothstep(.80,1.,v)); vec2 q=vec2(u,v); float e=.02;
  float h=hh+fo+ruf(q,b)+(1.-iA.y)*.004; float hu=(ruf(q+vec2(e,0.),b)-ruf(q-vec2(e,0.),b))/(2.*e)-iG.x*sign(u)*-1.4*smoothstep(.0,.2,abs(u))*(1.-smoothstep(.45,.70,abs(u))); float hv=(ruf(q+vec2(0.,e),b)-ruf(q-vec2(0.,e),b))/(2.*e);
  P=er*c.x+ez*c.y+B*xx+N0*h; vec3 dU=max(w,.01)*(B*cos(an)+N0*sin(an))+N0*hu; vec3 dV=T*(len+dt*h)+B*(cos(an)*u*wv)+N0*(hv+sin(an)*u*wv);
  N=normalize(cross(dV,dU)); B=normalize(dU); T=normalize(dV); ph=vec2(xx,s*len);
}`;
const FL_VERT = HEAD + NOISE + FL_FN + /* glsl */`
out vec3 vW,vN,vT,vB; out vec2 vUv,vPh; out vec4 vF; out vec2 vO;
void main(){ vec3 P,N,T,B; vec2 ph; float op; shape(P,N,T,B,ph,op); vec4 w=modelMatrix*vec4(P,1.); mat3 m=mat3(modelMatrix); vW=w.xyz; vN=m*N; vT=m*T; vB=m*B; vUv=vec2(position.x,rowV(position.y)); vPh=ph; vF=vec4(iA.y,iA.z,iG.z,iG.w); vO=vec2(op,iA.w); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FL_FRAG = HEAD + NOISE + LIGHT + DEW + /* glsl */`
in vec3 vW,vN,vT,vB; in vec2 vUv,vPh; in vec4 vF; in vec2 vO; uniform mediump sampler2DArray uFA, uFN; uniform float uSp, uGain, uDew, uTime, uGl; uniform vec4 uFl, uAO; uniform vec3 cameraPosition, uGlowCol, uTinA, uTinB, uBackC; layout(location=0) out vec4 o;
void main(){
  vec3 tc=vec3(vUv.x*.496+.5,vUv.y,uSp); vec4 A=texture(uFA,tc), D=texture(uFN,tc); bool fr=gl_FrontFacing; float sd=fr?1.:-1.; vec3 V=normalize(cameraPosition-vW), Nv=normalize(vN), Tn=normalize(vT), Bn=normalize(vB); vec2 nn=D.xy*2.-1.; vec3 N=normalize(Nv*sd+(Bn*nn.x+Tn*nn.y)*(fr?1.:.5));
  vec3 alb=A.rgb*A.rgb*(A.rgb*.3+.7); float hu=vF.z; vec3 tint=hu<0.?mix(vec3(1.),uTinA,-hu*(1.-.0*vUv.y)):mix(vec3(1.),uTinB,hu); alb*=tint; alb*=vF.w*mix(.93,1.07,h11(vF.y*91.));
  if(!fr) alb=mix(alb,uBackC*(.75+.35*D.z),.34); alb=clamp(alb,0.,1.);
  float ao=mix(uAO.x,1.,smoothstep(uAO.y,uAO.z,vUv.y)); ao*=mix(uAO.w,1.,smoothstep(0.,.5,vF.x)); ao=mix(ao,1.,.0);
  vec3 L=uKeyDir; float sh=shadowAt(vW,Nv*sd), nl=dot(N,L), nv=clamp(dot(N,V),.02,1.); float wr=clamp((nl+.26)/1.26,0.,1.); wr*=wr*.55+.45; float thin=mix(.35,1.,D.z), bk=clamp(-nl*.85+.10,0.,1.)*thin; vec3 deep=alb*sqrt(max(alb,vec3(1e-4)));
  vec3 col=alb*uKeyCol*wr*mix(.20,1.,sh)+deep*uKeyCol*bk*.75*mix(.45,1.,sh); col+=(alb*.55+deep*.45)*mix(uAmbDn,uAmbUp,N.y*.5+.5)*ao*1.05;
  vec3 pl=uPtPos-vW; float pd=length(pl); pl/=max(pd,1e-3); col+=(alb*clamp((dot(N,pl)+.3)/1.3,0.,1.))*uPtCol/(1.+pow(pd/max(uPtR,1e-3),2.)*4.);
  vec3 H=normalize(L+V); float ro=mix(.50,.36,D.w), fe=.035+.965*pow(1.-clamp(dot(H,V),0.,1.),5.); col+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),ro)*fe*clamp(nl,0.,1.)*sh*.85*uGl;
  float rim=pow(1.-nv,3.); col+=uRimCol*rim*(.25+.75*clamp(dot(N,uRimDir)*.6+.5,0.,1.))*mix(.25,1.,ao)*(.10+1.05*alb)*.9; col+=uRimCol*alb*clamp((dot(N,uRimDir)+.2)/1.2,0.,1.)*.36*ao; col*=mix(.50,1.,ao);
  float edge=smoothstep(.72,1.,max(abs(vUv.x),vUv.y)); col+=alb*uKeyCol*edge*.16*thin*sh;
  if(uDew>0.&&fr&&vUv.y>.22){ vec4 w=dew(vPh*(1.+0.*uTime),vF.y); w.z*=uDew*smoothstep(.22,.34,vUv.y)*smoothstep(1.,.93,abs(vUv.x)); col=dewLit(col,w,Nv*sd,Tn,Bn,V,L,uKeyCol,sh); }
  col+=uFl.z*(alb*.55+uGlowCol*(.05+.35*rim+.10*edge)); o=vec4(max(col*uGain,0.),1.);
}`;
// ---- petals are painted once, one layer of a texture array for each flower ----------------------
const FB = HEAD + NOISE + /* glsl */`in vec2 vUv; layout(location=0) out vec4 o; uniform float uSp;
float fanX(vec2 q){ int s=int(uSp+.5); float as=s==0?.52:s==1?.70:s==2?.37:s==7?.68:s==8?.44:s==9?.52:0.; if(as<=0.) return q.x; float tt=clamp((q.y-.67)/.33,0.,1.); float w=as*mix(.34,1.,pow(smoothstep(0.,.67,q.y),.85))*sqrt(max(0.,1.-pow(tt,s==2?6.:2.7))); return atan(q.x*w,q.y+.16)*(1.02/atan(as,.83)); }
float vein(vec2 q,float f){ float x=fanX(q)*(1.+.05*sin(q.y*4.+uSp)); return vn2(vec2(x*f+uSp*7.,q.y*2.1))*.6+vn2(vec2(x*f*2.1+9.+uSp*3.,q.y*3.6))*.4; }
float line(vec2 q,float n){ return .5+.5*cos(fanX(q)*n*3.14159); }`;
const FB_ALB = FB + /* glsl */`
void main(){ vec2 q=vec2(vUv.x*2.-1.,vUv.y); float u=q.x,v=q.y,au=abs(u); float ve=vein(q,22.), vf=vein(q,48.), bl=fbm2(q*vec2(2.6,4.)+uSp*5.), st=fbm2(vec2(fanX(q)*13.+uSp*9.,v*2.2)); float ed=max(au,smoothstep(.55,1.,v)); vec3 c; int s=int(uSp+.5);
  if(s==0){ c=mix(vec3(.055,.10,.52),vec3(.12,.27,.88),smoothstep(.02,.45,v+(st-.5)*.3)); c=mix(c,vec3(.30,.52,1.),smoothstep(.42,1.05,ed*.72+v*.22+(st-.5)*.55)); c=mix(c,vec3(.62,.76,1.),(1.-smoothstep(.10,.42,v+au*.12+(st-.5)*.12))*.72); c*=mix(.80,1.12,ve); c=mix(c,vec3(.10,.10,.62),smoothstep(.58,.8,vf)*.30); c=mix(c,vec3(.52,.80,1.),smoothstep(.93,1.,ed)*.5); }
  else if(s==1){ c=mix(vec3(.80,.24,.28),vec3(.92,.47,.49),smoothstep(.10,.68,v+(bl-.5)*.3)); c=mix(c,vec3(.98,.70,.69),smoothstep(.55,1.03,ed+(st-.5)*.25)*.80); c*=mix(.93,1.05,ve); c=mix(c,vec3(1.,.86,.74),smoothstep(.955,1.,ed)*.45); }
  else if(s==2){ c=mix(vec3(.66,.07,.36),vec3(.86,.27,.63),smoothstep(.02,.36,v)); c=mix(c,vec3(.94,.50,.79),smoothstep(.35,1.05,v+(st-.5)*.5)*.70); float l=line(q,9.); c*=mix(.80,1.09,l*.6+ve*.4); c=mix(c,vec3(.72,.13,.48),smoothstep(.60,.82,vf)*.38); }
  else if(s==3){ c=mix(vec3(.50,.16,.56),vec3(.76,.44,.84),smoothstep(.08,.62,v)); c=mix(c,vec3(.91,.70,.96),smoothstep(.40,1.02,ed*.65+v*.35+(st-.5)*.25)); c*=mix(.88,1.06,line(q,5.)*.5+ve*.5); c=mix(c,vec3(.60,.20,.66),exp(-pow(u/.10,2.))*.45*(1.-smoothstep(.6,1.,v))); c=mix(c,vec3(1.,.88,.90),smoothstep(.965,1.,ed)*.55); }
  else if(s==4){ c=mix(vec3(.80,.34,.01),vec3(.985,.63,.03),smoothstep(.03,.40,v+(st-.5)*.2)); c=mix(c,vec3(1.,.78,.12),smoothstep(.45,1.,v+(bl-.5)*.3)*.75); float l=line(q,5.); c*=mix(.84,1.05,l*.65+ve*.35); c=mix(c,vec3(.82,.38,.01),smoothstep(.62,.84,vf)*.35); c=mix(c,vec3(1.,.90,.38),smoothstep(.955,1.,ed)*.5); }
  else if(s==5){ c=mix(vec3(.60,.28,.76),vec3(.36,.13,.74),smoothstep(.02,.34,v)); c=mix(c,vec3(.50,.27,.88),smoothstep(.45,1.02,ed*.7+v*.25+(st-.5)*.45)); c*=mix(.80,1.10,ve); c=mix(c,vec3(.26,.06,.56),smoothstep(.60,.80,vf)*.40); c=mix(c,vec3(.86,.60,.86),smoothstep(.95,1.,ed)*.60); }
  else if(s==6){ c=mix(vec3(.90,.92,.84),vec3(.955,.955,.985),smoothstep(.0,.20,v)); float l=line(q,5.); c*=mix(.86,1.015,l*.6+ve*.4); c=mix(c,vec3(.80,.84,.94),smoothstep(.58,.82,vf)*.32); }
  else if(s==7){ c=mix(vec3(.62,.018,.012),vec3(.86,.085,.030),smoothstep(.12,.70,v+(st-.5)*.35)); c=mix(c,vec3(.975,.25,.12),smoothstep(.55,1.05,ed+(st-.5)*.45)*.70); c*=mix(.80,1.08,ve); c=mix(c,vec3(.52,.008,.015),smoothstep(.56,.80,vf)*.30); c=mix(c,vec3(.050,.004,.028),(1.-smoothstep(.12,.235,v+(st-.5)*.12-au*.03))*.95); }
  else if(s==8){ c=mix(vec3(.78,.13,.38),vec3(.94,.46,.67),smoothstep(.10,.80,v+(bl-.5)*.3)); c=mix(c,vec3(1.,.80,.89),smoothstep(.55,1.03,ed+(st-.5)*.40)*.88); c*=mix(.88,1.05,ve); c=mix(c,vec3(.90,.42,.62),smoothstep(.60,.82,vf)*.25); }
  else if(s==9){ c=mix(vec3(.86,.27,.13),vec3(.955,.47,.29),smoothstep(.2,.80,v+(bl-.5)*.2)); c=mix(c,vec3(1.,.70,.54),smoothstep(.72,1.02,ed+(st-.5)*.25)*.85); c*=mix(.93,1.04,ve); }
  else { c=mix(vec3(.24,.20,.76),vec3(.27,.43,.93),smoothstep(.05,.45,v)); c=mix(c,vec3(.50,.70,1.),smoothstep(.45,1.05,v+(st-.5)*.35)*.75); c*=mix(.84,1.08,line(q,7.)*.45+ve*.55); c=mix(c,vec3(.72,.86,1.),smoothstep(.95,1.,ed)*.35); }
  o=vec4(clamp(c,0.,1.),1.); }`;
const FB_NRM = FB + /* glsl */`
float H(vec2 q){ int s=int(uSp+.5); float l=0.; if(s==2) l=line(q,9.)*.55; else if(s==4||s==6) l=line(q,5.)*.60; else if(s==3) l=line(q,5.)*.30; else if(s==10) l=line(q,7.)*.40; float x=fanX(q); if(s==7) return vn2(vec2(x*13.,q.y*3.2))*.62+vn2(vec2(x*31.+4.,q.y*6.5+2.*vn2(q*5.)))*.42+vein(q,60.)*.16; float cr=s==8?.36:s==0?.45:s==1?.20:s==9?.18:.42; return l+vein(q,22.)*.42+vein(q,48.)*.16+cr*(vn2(vec2(x*7.+uSp,q.y*4.))*.34+vn2(vec2(x*18.,q.y*8.)+uSp*3.)*.18); }
void main(){ vec2 q=vec2(vUv.x*2.-1.,vUv.y), e=vec2(.010,.005); float hx=(H(q+vec2(e.x,0.))-H(q-vec2(e.x,0.)))/(2.*e.x), hy=(H(q+vec2(0.,e.y))-H(q-vec2(0.,e.y)))/(2.*e.y); float am=int(uSp+.5)==7?.052:int(uSp+.5)==8||int(uSp+.5)==1||int(uSp+.5)==9?.030:.046; vec2 n=-vec2(hx*1.5,hy)*am; float ve=vein(q,22.); float thin=mix(.34,1.,smoothstep(.05,.8,max(abs(q.x),q.y)))*(.80+.30*ve); o=vec4(clamp(n*.5+.5,0.,1.),clamp(thin,0.,1.),clamp(.35+.35*ve,0.,1.)); }`;
export function bakeFlowers(renderer,w=384,h=512){ const cam=new THREE.Camera(), sc=new THREE.Scene(), out={}, n=ORDER.length; for(const [k,f] of [['a',FB_ALB],['n',FB_NRM]]){ const rt=new THREE.WebGLArrayRenderTarget(w,h,n,{ depthBuffer:false, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter, magFilter:THREE.LinearFilter, anisotropy:Math.min(4,renderer.capabilities.getMaxAnisotropy()) }); const u={ uSp:{value:0} }, m=fsQuad(raw(QUAD_VERT,f,u,{ depthTest:false,depthWrite:false })); sc.add(m); for(let i=0;i<n;i++){ u.uSp.value=i; renderer.setRenderTarget(rt,i); renderer.render(sc,cam); } renderer.setRenderTarget(null); sc.remove(m); m.material.dispose(); out[k]=rt.texture; } return out; }

// ---- the middles: florets, stamens, buttons and pods --------------------------------------------
const CE_VERT = HEAD + NOISE + /* glsl */`
in vec3 position; in vec4 iP,iQ,iR; // (pos len) (dir rad) (type hue seed -)
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform float uTime; uniform vec4 uFl; out vec3 vW,vN; out vec4 vI;
void main(){ float ty=iR.x, s=position.z, b=smoothstep(.15,.9,uFl.x); vec3 d=normalize(mix(vec3(iQ.xy*.12,1.),iQ.xyz,ty<.5?1.:b)); float sw=ty<.5?0.:.05*sin(uTime*1.3+iR.z*40.); d=normalize(d+vec3(sw,sw*.7,0.)); vec3 up=abs(d.z)>.95?vec3(1,0,0):vec3(0,0,1); vec3 x=normalize(cross(up,d)), y=cross(d,x);
  float len=iP.w*mix(.55,1.,b), r; if(ty<.5) r=mix(.95,1.,smoothstep(0.,.5,s))*sqrt(max(0.,1.-pow(max(0.,(s-.45)/.55),2.))); else if(ty<1.5) r=mix(.26,.20,s)*(1.-step(.74,s))+step(.74,s)*sqrt(max(0.,1.-pow((s-.87)/.135,2.)))*1.02; else if(ty<2.5) r=mix(.62,.92,smoothstep(0.,.75,s))*sqrt(max(0.,1.-pow(max(0.,(s-.72)/.28),2.))); else r=mix(.34,.52,smoothstep(0.,.7,s))*(1.-step(.90,s)*.0)*sqrt(max(0.,1.-pow(max(0.,(s-.84)/.16),2.)))+.0;
  float cu=ty>1.5?.22*s*s:0.; vec3 P=iP.xyz*vec3(vec2(mix(.8,1.,b)),1.)+d*len*s+(normalize(vec3(iQ.xy+1e-4,0.))*cu*len*(ty>2.5?.9:-.5)); vec3 n=x*position.x+y*position.y; float bulge=ty<.5?smoothstep(.4,1.,s):smoothstep(.84,1.,s); vec3 N=normalize(n*(1.-bulge*.7)+d*bulge); P+=n*r*iQ.w;
  vec4 w=modelMatrix*vec4(P,1.); vW=w.xyz; vN=mat3(modelMatrix)*N; vI=vec4(ty,iR.y,s,iR.z); gl_Position=projectionMatrix*viewMatrix*w; }`;
const CE_FRAG = HEAD + NOISE + LIGHT + /* glsl */`
in vec3 vW,vN; in vec4 vI; uniform vec3 cameraPosition,uGlowCol,uM0,uM1,uM2; uniform float uGain; uniform vec4 uFl; layout(location=0) out vec4 o;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N; float ty=vI.x,s=vI.z; vec3 a; if(ty<.5) a=mix(mix(uM0,uM1,vI.y),mix(uM1,uM2,vI.y),smoothstep(.1,1.,s)); else if(ty<1.5) a=s<.74?mix(uM0,uM1,s):mix(uM1,uM2,smoothstep(.35,1.,vI.y)); else if(ty<2.5) a=mix(uM0,mix(uM1,uM2,vI.y),smoothstep(0.,.75,s)); else a=mix(uM0,uM1,smoothstep(.0,.7,s)),a=mix(a,uM2,step(.5,vI.y)*smoothstep(.84,.90,s)); a*=mix(.82,1.15,fract(vI.w*7.));
  float ao=mix(.30,1.,smoothstep(0.,ty<.5?.8:.6,s)); float sh=shadowAt(vW,N), nl=dot(N,uKeyDir); vec3 c=a*uKeyCol*clamp((nl+.22)/1.22,0.,1.)*mix(.24,1.,sh)*mix(.6,1.,ao)+a*mix(uAmbDn,uAmbUp,N.y*.5+.5)*ao; vec3 pl=uPtPos-vW; float pd=length(pl); pl/=max(pd,1e-3); c+=a*clamp(dot(N,pl),0.,1.)*uPtCol/(1.+pow(pd/max(uPtR,1e-3),2.)*4.);
  vec3 H=normalize(uKeyDir+V); c+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),.40)*.055*clamp(nl,0.,1.)*sh; float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); c+=uRimCol*rim*.40*(a*.7+.10)*ao; c+=uFl.z*(a*.9+uGlowCol*.10); o=vec4(max(c*uGain,0.),1.); }`;
const DO_VERT = HEAD + `in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uDo, uFl; out vec3 vW,vN,vL; void main(){ vec3 p=position*vec3(uDo.x,uDo.x,uDo.y); p.z+=uDo.z; vec4 w=modelMatrix*vec4(p,1.); vW=w.xyz; vL=position; vN=mat3(modelMatrix)*normalize(position/vec3(uDo.x,uDo.x,uDo.y)); gl_Position=projectionMatrix*viewMatrix*w; }`;
const DO_FRAG = HEAD + NOISE + LIGHT + /* glsl */`
in vec3 vW,vN,vL; uniform vec3 cameraPosition,uM0,uM1,uM2; uniform vec4 uDo, uFl; uniform float uGain; layout(location=0) out vec4 o;
void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); float ty=uDo.w; float r=length(vL.xy), an=atan(vL.y,vL.x); vec3 a=uM0; vec3 b=vec3(0.); float gl=.4;
  if(ty<1.5){ vec2 g=vec2(acos(clamp(vL.z,-1.,1.))*13.,an*17.*max(sin(acos(clamp(vL.z,-1.,1.))),.12)); float d=vn3(vL*34.); a=mix(vec3(.010,.012,.055),vec3(.040,.045,.17),d); b=(vec3(vn3(vL*34.+.3),vn3(vL*34.+vec3(0,.3,0)),vn3(vL*34.+vec3(0,0,.3)))-d)*-1.3; }
  else if(ty<2.5) a=mix(vec3(.010,.006,.004),uM0,smoothstep(.1,.9,r)); else if(ty<3.5) a=uM0*.8;
  else if(ty<4.5){ float k=abs(fract(an/6.28319*11.)-.5)*2.; a=mix(vec3(.030,.030,.020),vec3(.22,.25,.13),smoothstep(.10,.62,k)); a=mix(a,vec3(.030,.018,.022),(1.-smoothstep(.10,.24,k))*smoothstep(.10,.3,r)); a*=mix(.55,1.,smoothstep(1.,.5,r)); gl=.5; } else if(ty<5.5) a=mix(vec3(.10,.17,.02),vec3(.02,.04,.01),smoothstep(.2,.9,r)); else a=uM0;
  N=normalize(N+b); float sh=shadowAt(vW,N), nl=dot(N,uKeyDir); vec3 c=a*uKeyCol*clamp((nl+.15)/1.15,0.,1.)*mix(.25,1.,sh)+a*mix(uAmbDn,uAmbUp,N.y*.5+.5)*.8; vec3 H=normalize(uKeyDir+V); c+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),gl)*.05*clamp(nl,0.,1.)*sh; c+=uRimCol*pow(1.-clamp(dot(N,V),0.,1.),3.)*.18; c+=uFl.z*a; o=vec4(max(c*uGain,0.),1.); }`;

const TIN={ // tint of the innermost and outermost petals, and the colour of their backs
  anemone:[[1,1,1],[.88,.92,1.],[.22,.40,.92]], rose:[[.98,.66,.70],[1.03,1.04,1.00],[.93,.55,.55]], cosmos:[[1,1,1],[1,1,1],[.90,.46,.72]], dahlia:[[1.35,.92,.34],[1.02,1.02,1.03],[.72,.40,.80]], sunflower:[[1,1,1],[1,1,1],[.92,.58,.08]], lotus:[[1.28,.86,1.02],[.88,.86,.94],[.42,.20,.60]], daisy:[[1,1,1],[1,1,1],[.86,.88,.90]], poppy:[[1,1,1],[1,1,1],[.80,.12,.06]], peony:[[1.0,.84,.90],[1.,1.02,1.02],[.95,.66,.78]], ranunculus:[[.60,1.55,.26],[1.02,1.02,1.12],[.96,.58,.42]], cornflower:[[1,1,1],[1,1,1],[.34,.50,.92]] };
const GRID={ wide:[14,16], fine:[20,14], slim:[6,12], mid:[10,12], teeth:[20,12], soft:[20,17] }, KIND={ anemone:'wide',rose:'wide',cosmos:'fine',dahlia:'slim',sunflower:'slim',lotus:'slim',daisy:'slim',poppy:'wide',peony:'soft',ranunculus:'mid',cornflower:'teeth' };
let cache={};
function grid(k,lo){ const key=k+lo; if(cache[key]) return cache[key]; let [nu,nv]=GRID[k]; if(lo&&k!=='fine'&&k!=='teeth'&&k!=='soft'){ nu=Math.max(4,Math.round(nu*.7)); nv=Math.max(6,Math.round(nv*.7)); } const p=[],ix=[]; for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++) p.push(i/nu*2-1,j/nv); for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){ const a=j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1; ix.push(a,c,b,b,c,d); } return cache[key]={ p:new THREE.BufferAttribute(new Float32Array(p),2), i:new THREE.BufferAttribute(new Uint16Array(ix),1) }; }
function stalk(){ if(cache.st) return cache.st; const R=6,Z=[0,.3,.6,.735,.76,.82,.90,.965,1],p=[],ix=[]; for(const z of Z) for(let i=0;i<=R;i++){ const a=i/R*6.28319; p.push(Math.cos(a),Math.sin(a),z); } for(let j=0;j<Z.length-1;j++)for(let i=0;i<R;i++){ const a=j*(R+1)+i,b=a+1,c=a+R+1,d=c+1; ix.push(a,b,c,b,d,c); } return cache.st={ p:new THREE.BufferAttribute(new Float32Array(p),3), i:new THREE.BufferAttribute(new Uint16Array(ix),1) }; }
function domeG(){ if(cache.do) return cache.do; const g=new THREE.SphereGeometry(1,28,12,0,6.28319,0,1.72); g.rotateX(Math.PI/2); return cache.do={ p:g.attributes.position, i:g.index }; }
export function flowerUniforms(u,tex){ return { ...u, uFA:{value:tex.a}, uFN:{value:tex.n}, uSp:{value:0}, uFl:{value:new THREE.Vector4(1,0,0,0)}, uAO:{value:new THREE.Vector4()}, uDew:{value:1}, uGl:{value:1}, uTinA:{value:new THREE.Vector3()}, uTinB:{value:new THREE.Vector3()}, uBackC:{value:new THREE.Vector3()}, uM0:{value:new THREE.Vector3()}, uM1:{value:new THREE.Vector3()}, uM2:{value:new THREE.Vector3()}, uDo:{value:new THREE.Vector4()} }; }
let mats=new WeakMap();
function materials(fu){ let m=mats.get(fu); if(!m){ const D={ side:THREE.DoubleSide }; m={ p:raw(FL_VERT,FL_FRAG,fu,D), pd:raw(FL_VERT,DEPTH_FRAG,fu,D), c:raw(CE_VERT,CE_FRAG,fu,D), cd:raw(CE_VERT,DEPTH_FRAG,fu,D), d:raw(DO_VERT,DO_FRAG,fu), dd:raw(DO_VERT,DEPTH_FRAG,fu,D) }; mats.set(fu,m); } return m; }
// One flower. Set .pos/.quat/.scale, .bloom, .glow; the meshes carry their own numbers to the shared materials when they draw.
export class Flower {
  constructor(name,fu,R,{ lo=false }={}){
    this.name=name; const sp=build(name,R), id=ORDER.indexOf(name), M=materials(fu); this.fl=new THREE.Vector4(1,R(),0,0); this.group=new THREE.Group(); this.meshes=[]; const T=TIN[name], C=MID[name], dm=sp.dome;
    const before=()=>{ fu.uSp.value=id; fu.uFl.value.copy(this.fl); fu.uAO.value.set(...sp.ao); fu.uGl.value=sp.gloss; fu.uTinA.value.set(...T[0]); fu.uTinB.value.set(...T[1]); fu.uBackC.value.set(T[2][0]**2,T[2][1]**2,T[2][2]**2); fu.uM0.value.set(...C[0]); fu.uM1.value.set(...C[1]); fu.uM2.value.set(...C[2]); if(dm) fu.uDo.value.set(dm.r,dm.h,dm.z,dm.type); };
    const mesh=(g,m,d)=>{ g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),1.2); const x=new THREE.Mesh(g,m); x.frustumCulled=false; x.userData.depth=d; x.onBeforeRender=(r,s,c,ge,mt)=>{ before(); mt.uniformsNeedUpdate=true; }; this.group.add(x); this.meshes.push(x); return x; };
    { const G=grid(KIND[name],lo), g=new THREE.InstancedBufferGeometry(), n=sp.petals.length; g.setAttribute('position',G.p); g.setIndex(G.i); g.instanceCount=n; const A={ iA:[],iB:[],iC:[],iD:[],iE:[],iF:[],iG:[] }; for(const q of sp.petals){ A.iA.push(q.phi,q.f,R(),q.delay); A.iB.push(q.len,q.hw,q.r0,q.z0); A.iC.push(q.b,q.m,q.t,q.k); A.iD.push(q.cb,q.cm,q.ct,q.wrap); A.iE.push(q.vm,q.pb,q.pc,q.wb); A.iF.push(q.ra,q.rf,q.td,q.tn); A.iG.push(q.fold,q.roll,q.hue,q.br); } for(const k in A) g.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(A[k]),4)); this.petals=mesh(g,M.p,M.pd); }
    if(sp.centre.length){ const G=stalk(), g=new THREE.InstancedBufferGeometry(), n=sp.centre.length; g.setAttribute('position',G.p); g.setIndex(G.i); g.instanceCount=n; const P=[],Q=[],E=[]; for(const s of sp.centre){ P.push(s.x,s.y,s.z,s.len); Q.push(Math.sin(s.tilt)*Math.cos(s.phi),Math.sin(s.tilt)*Math.sin(s.phi),Math.cos(s.tilt),s.rad); E.push(s.type,s.hue,R(),0); } g.setAttribute('iP',new THREE.InstancedBufferAttribute(new Float32Array(P),4)); g.setAttribute('iQ',new THREE.InstancedBufferAttribute(new Float32Array(Q),4)); g.setAttribute('iR',new THREE.InstancedBufferAttribute(new Float32Array(E),4)); mesh(g,M.c,M.cd); }
    if(dm){ const G=domeG(), g=new THREE.BufferGeometry(); g.setAttribute('position',G.p); g.setIndex(G.i); mesh(g,M.d,M.dd); }
  }
  put(x,y,z,s,q){ this.group.position.set(x,y,z); this.group.scale.setScalar(Math.max(1e-4,s)); this.group.quaternion.copy(q); }
  set bloom(v){ this.fl.x=v; } set glow(v){ this.fl.z=v; } set visible(v){ this.group.visible=v; }
  dispose(){ for(const m of this.meshes) m.geometry.dispose(); }
}
