import * as THREE from 'three';
import { HEAD, NOISE, LIGHT, DEW } from './glsl.js';

// ---------------------------------------------------------------------------
// Petal shape. One function of (u across, v along, petal index, bloom), so the
// same flower can be a bud, half open, or fully open, and every petal differs.
// ---------------------------------------------------------------------------
const PETAL_FN = /* glsl */`
in vec3 position;            // u, v, petal index
in vec4 iPosS;               // position, scale
in vec4 iQuat;
in vec4 iPar;                // bloom, seed, glow, bud
uniform mat4 viewMatrix, projectionMatrix;
uniform float uTime, uCurl;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }

float halfWidth(float v, float inner){
  float W = mix(.205, .325, inner);
  float a = mix(.82,.80,inner), b = mix(1.02,.96,inner);
  float pk = pow(a/(a+b),a)*pow(b/(a+b),b);
  return W*pow(max(v,0.)+.010,a)*pow(max(1.-v,0.),b)/pk + .018*(1.-smoothstep(0.,.25,v));
}
struct PA { float b, thB, thM, thT, inner, ph, ru, tw; };
float angAt(float s, PA p){
  return p.thB + (p.thM-p.thB)*smoothstep(.02,.56,s) + p.thT*pow(smoothstep(.30,1.05,s),1.35);
}
float ruffle(float u, float v, PA p){
  float e = u*u;
  float env = smoothstep(.12,.45,v)*(1.-smoothstep(.84,1.,v));
  float s = u<0. ? 1.7 : 0.;
  float k = sin(v*15.+p.ph*6.28+s) + .6*sin(v*29.+p.ph*17.+s*2.1) + .35*sin(v*53.+p.ph*31.+s*3.7);
  return p.ru*e*e*env*k*.020 + p.tw*u*sin(v*3.1)*.050 + p.b*.030*sin(v*7.+p.ph*9.)*env*(.3+e);
}
void petal(vec2 uv, float k, float bloom, float seed, out vec3 P, out vec3 N, out vec3 T, out vec3 B, out float inner, out float open){
  PA p;
  p.inner = inner = mod(k,2.);
  float r1=h11(k*7.31+seed*13.7), r2=h11(k*3.17+seed*41.3+2.), r3=h11(k*11.9+seed*5.31+5.), r4=h11(k*1.93+seed*23.1+9.);
  float b = clamp(bloom*1.32 - inner*.16 - r1*.16, 0., 1.); b = b*b*(3.-2.*b);
  open = b; p.b = b; p.ph = r4; p.ru = mix(.12,1.,b)*mix(.7,1.25,r2); p.tw = b*(r3-.5)*1.5;
  float breathe = b*(.035*sin(uTime*.9+seed*19.+k*1.1) + .02*sin(uTime*1.7+k*2.3+seed*7.));
  p.thB = mix(.205, .50, b);
  p.thM = mix(-.015, 1.20 + (r2-.5)*.24 - inner*.12, b) + breathe*.6;
  p.thT = mix(mix(-.256,-.206,inner), .80 + (r3-.5)*.52 - inner*.10 + uCurl*(.8+.5*r4), b) + breathe;
  float phi = k*PI/3. + (r1-.5)*.17*b;
  vec3 er = vec3(cos(phi),sin(phi),0.), ez = vec3(0,0,1); B = vec3(-sin(phi),cos(phi),0.);
  vec2 c = vec2(mix(.030,.018,inner), mix(0.,.016,inner));
  const int S = 12; float dv = uv.y/float(S);
  for(int i=0;i<S;i++){ float th = angAt((float(i)+.5)*dv, p); c += vec2(sin(th),cos(th))*dv; }
  float th = angAt(uv.y,p), dth = (angAt(uv.y+.01,p)-angAt(uv.y-.01,p))*50.;
  T = er*sin(th)+ez*cos(th); N = -er*cos(th)+ez*sin(th);
  float w = halfWidth(uv.y,inner), wv = (halfWidth(uv.y+.004,inner)-halfWidth(uv.y-.004,inner))*125.;
  float x = uv.x*w;
  // cross-section: rolled tight round the axis as a bud, a soft gutter at the throat, edges rolling back at the tip
  float kOpen = mix(mix(1.7,3.6,inner), mix(.55,1.25,inner), smoothstep(0.,.40,uv.y)); kOpen = mix(kOpen, -1.5, smoothstep(.52,1.,uv.y));
  float kap = mix(1./max(c.x*1.08,.05), kOpen, smoothstep(0.,.8,b));
  if(abs(kap)<.02) kap = .02;
  float a = clamp(kap*x,-2.7,2.7);
  float xx = sin(a)/kap, hh = (1.-cos(a))/kap;
  // the crease down the middle
  float cr = -.020*mix(.25,1.,b)*exp(-pow(uv.x/.15,2.))*smoothstep(0.,.12,uv.y)*(1.-smoothstep(.72,.99,uv.y));
  float cr2 = -.030*b*(1.-smoothstep(0.,.75,abs(uv.x)))*smoothstep(.1,.5,uv.y)*(1.-smoothstep(.75,1.,uv.y));
  float h = hh + cr + cr2 + ruffle(uv.x,uv.y,p);
  float e = .012;
  float crU = -.020*mix(.25,1.,b)*smoothstep(0.,.12,uv.y)*(1.-smoothstep(.72,.99,uv.y))*(exp(-pow((uv.x+e)/.15,2.))-exp(-pow((uv.x-e)/.15,2.)));
  float cr2U = -.030*b*smoothstep(.1,.5,uv.y)*(1.-smoothstep(.75,1.,uv.y))*(smoothstep(0.,.75,abs(uv.x-e))-smoothstep(0.,.75,abs(uv.x+e)));
  float hu = (ruffle(uv.x+e,uv.y,p)-ruffle(uv.x-e,uv.y,p)+crU+cr2U)/(2.*e);
  float hv = (ruffle(uv.x,uv.y+e,p)-ruffle(uv.x,uv.y-e,p))/(2.*e);
  h += (inner-.5)*mix(.030,.062,b)*(1.-smoothstep(.45,.95,uv.y)*.7);
  P = er*c.x + ez*c.y + B*xx + N*h;
  vec3 dU = max(w,.008)*(B*cos(a)+N*sin(a)) + N*hu;
  vec3 dV = T*(1.+dth*h) + B*(cos(a)*uv.x*wv) + N*(hv + sin(a)*uv.x*wv);
  vec3 n = normalize(cross(dV,dU));
  B = normalize(dU); T = normalize(dV); N = n;
}
`;

const PETAL_VERT = HEAD + NOISE + PETAL_FN + /* glsl */`
out vec3 vW, vN, vT, vB; out vec2 vUv, vPh; out vec4 vP; out float vOpen;
void main(){
  vec3 P,N,T,B; float inner, open;
  petal(position.xy, position.z, iPar.x, iPar.y, P,N,T,B, inner, open);
  vec3 wp = iPosS.xyz + qrot(iQuat, P)*iPosS.w;
  vW = wp; vN = qrot(iQuat,N); vT = qrot(iQuat,T); vB = qrot(iQuat,B);
  vPh = vec2(position.x*halfWidth(position.y,inner), position.y); vUv = position.xy; vP = vec4(inner, iPar.y, iPar.z, iPar.w); vOpen = open;
  gl_Position = projectionMatrix*viewMatrix*vec4(wp,1.);
  if(iPosS.w<=.0001) gl_Position = vec4(2,2,2,1);
}`;

const PETAL_FRAG = HEAD + NOISE + LIGHT + DEW + /* glsl */`
in vec3 vW, vN, vT, vB; in vec2 vUv, vPh; in vec4 vP; in float vOpen; uniform float uDew;
uniform sampler2D uAlb, uNrm;
uniform vec3 cameraPosition, uGlowCol;
uniform float uTime, uStar, uGain, uFogK, uPale; uniform vec3 uFogC, uBudA, uBudB;
layout(location=0) out vec4 o;
void main(){
  float inner = vP.x;
  vec2 tuv = vec2((vUv.x*.5+.5)*.5 + .5*step(.5,inner), vUv.y);
  tuv.x = clamp(tuv.x, .5*step(.5,inner)+.002, .5*step(.5,inner)+.498);
  vec4 A = texture(uAlb, tuv), D = texture(uNrm, tuv);
  bool front = gl_FrontFacing;
  vec3 V = normalize(cameraPosition - vW);
  vec3 N0 = normalize(vN);
  float side = front ? 1. : -1.;
  vec2 nn = (D.xy*2.-1.);
  vec3 N = normalize(N0*side + (normalize(vB)*nn.x + normalize(vT)*nn.y)*(front?1.:.35));
  vec3 alb = A.rgb*A.rgb*(A.rgb*.3+.7);                     // cheap sRGB decode, slightly richer than 2.2
  float shade=h11(vP.y*37.7+3.); alb=mix(alb, mix(alb*vec3(1.,.80,.88), mix(alb,vec3(.98,.80,.88),.20), shade), .75*(1.-uStar));
  if(uPale>0.){ float bd=smoothstep(.10,.50,abs(vUv.x)+.10*(1.-vUv.y)); vec3 wh=mix(vec3(.90,.84,.90),vec3(.99,.97,.99),smoothstep(.5,1.,abs(vUv.x))); alb=mix(alb,mix(alb,wh,.88),bd*uPale*smoothstep(.12,.32,vUv.y)); }
  if(!front){
    // the outside of a petal: paler, with a green keel towards the stem
    float keel = exp(-pow(vUv.x/.22,2.))*(1.-smoothstep(.10,.86,vUv.y));
    vec3 back = mix(vec3(.93,.60,.75), vec3(.94,.80,.86), smoothstep(.2,1.,abs(vUv.x)));
    back = mix(back, vec3(.80,.20,.44), (1.-smoothstep(0.,.65,abs(vUv.x)))*.55*smoothstep(.15,.6,vUv.y));
    back = mix(back, vec3(.42,.56,.20), keel*.75);
    vec3 bud = mix(vec3(.20,.42,.10), mix(uBudA, uBudB, smoothstep(.5,1.,vUv.y)), smoothstep(.06,.62,vUv.y + .12*abs(vUv.x)));
    bud = mix(bud, vec3(.24,.44,.12), exp(-pow(vUv.x/.2,2.))*(1.-smoothstep(.5,1.,vUv.y))*.6);
    back = mix(back, bud, max(vP.w, 1.-smoothstep(0.,.5,vOpen)));
    alb = back*back;
    alb *= .86 + .28*texture(uNrm, tuv).b;
  }
  // what the flower does to its own light: deep throat, inner petals shading the outer ones
  float ao = mix(.34, 1., smoothstep(0.,.40,vUv.y));
  ao *= mix(mix(.62,1.,smoothstep(.0,.9,1.-abs(vUv.x)*(1.-smoothstep(.30,.72,vUv.y)))), 1., inner);
  ao = mix(ao, 1., .35*vP.w);
  vec3 L = uKeyDir;
  float sh = shadowAt(vW, N0*side);
  float nl = dot(N,L), nv = clamp(dot(N,V),.02,1.);
  float wrap = clamp((nl+.28)/1.28,0.,1.); wrap *= wrap*.55+.45;
  float thin = mix(.42,1.,D.b);
  float back = clamp(-dot(N,L)*.85+.10,0.,1.)*thin;
  vec3 deep = alb*sqrt(max(alb,vec3(1e-4)));                // light that has travelled through the petal is more saturated
  vec3 col = alb*uKeyCol*wrap*mix(.24,1.,sh);
  col += deep*uKeyCol*back*.75*mix(.5,1.,sh);
  vec3 amb = mix(uAmbDn,uAmbUp, N.y*.5+.5);
  col += alb*amb*ao;
  // point light
  vec3 pl = uPtPos - vW; float pd = length(pl); pl /= max(pd,1e-3);
  float pa = 1./(1.+pow(pd/max(uPtR,1e-3),2.)*4.);
  col += (alb*clamp((dot(N,pl)+.3)/1.3,0.,1.) + deep*clamp(-dot(N,pl),0.,1.)*.8*thin)*uPtCol*pa;
  // waxy sheen
  vec3 H = normalize(L+V); float rough = mix(.44,.34,D.a);
  float fr = .035 + .965*pow(1.-clamp(dot(H,V),0.,1.),5.);
  float sp = ggx(clamp(dot(N,H),0.,1.),rough)*fr*clamp(nl,0.,1.)*sh;
  col += uKeyCol*sp*.9;
  float rim = pow(1.-nv,3.2);
  col += uRimCol*rim*(.25+.75*clamp(dot(N,uRimDir)*.6+.5,0.,1.))*mix(.35,1.,ao)*(.35+.65*alb);
  col += uRimCol*alb*clamp((dot(N,uRimDir)+.2)/1.2,0.,1.)*.42*ao;
  col *= mix(.55,1.,ao);
  if(uDew>0.&&front){ vec4 w=dew(vPh,vP.y+inner*.37+floor(atan(vN.y,vN.x)*3.)*.11); w.z*=uDew*smoothstep(.20,.34,vUv.y)*smoothstep(1.,.92,abs(vUv.x)); col=dewLit(col,w,N0*side,normalize(vT),normalize(vB),V,L,uKeyCol,sh); }
  // inner light
  float g = vP.z;
  float edge = pow(abs(vUv.x),2.5);
  col += g*uGlowCol*( .10 + .55*rim + .22*edge + .42*exp(-vUv.y*5.) ) + g*deep*.75;
  if(uStar>0.){
    // the lily that never fades: petals cut from starlight, colour drifting through them like a slow aurora
    float flow = fbm2(vec2(vUv.x*2.2+vP.y*7., vUv.y*2.6 - uTime*.07));
    vec3 irid = .5+.5*cos(6.2831*(vec3(.00,.22,.46)+ nv*.75 + vUv.y*.42 + flow*.55));
    vec3 glass = mix(vec3(.62,.30,.92), vec3(1.,.42,.74), smoothstep(.25,.75,flow+.25*vUv.y));
    float thinE = smoothstep(.55,1.,abs(vUv.x));
    vec3 st0 = col*.70 + glass*irid*(.045+.55*rim+.10*thinE) + vec3(.80,.72,1.)*pow(thinE,6.)*.22;
    float ve = smoothstep(.56,.80,texture(uNrm,tuv).b*.55+flow*.62); st0 += uGlowCol*ve*.10;
    vec2 sg = vUv*vec2(30.,66.); float stars=0.; for(int i=0;i<2;i++){ vec2 g=sg*(i==0?1.:1.9)+float(i)*7.3; vec2 si=floor(g); float sr=h21(si+vP.y*91.); vec2 c2=.25+.5*h22(si+1.7); float tw=.35+.65*pow(max(0.,sin(uTime*(.8+sr*2.)+sr*40.)),6.); stars+=step(.86,sr)*exp(-dot(fract(g)-c2,fract(g)-c2)*(i==0?95.:70.))*tw*(i==0?1.5:.8); }
    st0 += vec3(1.,.90,1.)*stars*(.55+.45*smoothstep(0.,.3,vUv.y));
    col = mix(col, st0, uStar);
  }
  col *= uGain;
  col = mix(col, uFogC, uFogK);
  o = vec4(max(col,0.),1.);
}`;

// Depth-only twins, for the shadow map.
const DEPTH_FRAG = HEAD + /* glsl */`layout(location=0) out vec4 o; void main(){ o = vec4(1.); }`;

// ---------------------------------------------------------------------------
// Stamens and pistil. a = (stem index, part, s, 0); position = local ring offset
// part 0 filament, 1 anther, 2 style, 3 stigma
// ---------------------------------------------------------------------------
const STAMEN_VERT = HEAD + NOISE + /* glsl */`
in vec3 position; in vec4 a; in vec3 nrm;
in vec4 iPosS, iQuat, iPar;
uniform mat4 viewMatrix, projectionMatrix; uniform float uTime;
out vec3 vW, vN; out vec4 vA; out vec2 vL;
vec3 qrot(vec4 q, vec3 v){ return v + 2.*cross(q.xyz, cross(q.xyz, v) + q.w*v); }
void main(){
  float k=a.x, part=a.y, s=a.z, seed=iPar.y;
  float b = clamp(iPar.x*1.25-.2,0.,1.); b=b*b*(3.-2.*b);
  float r1=h11(k*5.17+seed*17.3), r2=h11(k*9.71+seed*3.9+4.), r3=h11(k*2.33+seed*31.+8.);
  bool pist = part>1.5;
  float phi = pist ? (seed*6.28+1.1) : k*PI/3.+.52+(r1-.5)*.34;
  float Len = (pist ? .86 : .66+.09*(r2-.5))*mix(.80,1.,b);
  float sway = .03*sin(uTime*1.1+k*1.7+seed*11.);
  float a0 = pist ? .05 : mix(.03,.14,b), a1 = pist ? mix(.05,.46,b) : mix(.03,.80+(r3-.5)*.22,b)+sway;
  float a2 = pist ? mix(0.,-.42,b) : mix(0.,-.34,b);
  vec3 er=vec3(cos(phi),sin(phi),0.), ez=vec3(0,0,1), eb=vec3(-sin(phi),cos(phi),0.);
  vec2 c = vec2(pist?0.:.028,.02);
  const int S=10; float ds = s/float(S);
  for(int i=0;i<S;i++){ float q=(float(i)+.5)*ds; float th=a0+(a1-a0)*smoothstep(0.,.75,q)+a2*q*q; c += vec2(sin(th),cos(th))*ds*Len; }
  float th=a0+(a1-a0)*smoothstep(0.,.75,s)+a2*s*s;
  vec3 T=er*sin(th)+ez*cos(th), Nn=-er*cos(th)+ez*sin(th);
  vec3 base = er*c.x+ez*c.y;
  vec3 P, n;
  if(part<.5||(part>1.5&&part<2.5)){
    float rad = pist ? mix(.0165,.0135,s) : mix(.0125,.0070,s);
    P = base + (eb*position.x+Nn*position.y)*rad; n = eb*nrm.x+Nn*nrm.y;
  } else if(part<1.5){
    // anther: a grain of gold balanced on the tip, tilted its own way
    float yaw=(r2-.5)*1.5, pit=(r3-.5)*.7;
    vec3 ax = normalize(eb*cos(yaw)+T*sin(yaw)*.7+Nn*pit), ay=normalize(cross(ax,Nn)), az=cross(ax,ay);
    float bend = position.x*position.x*.012;
    P = base + ax*position.x*.098*mix(.55,1.,b) + ay*position.y*.0235 + az*(position.z*.0205 - bend) + Nn*.006;
    n = normalize(ax*nrm.x*.24+ay*nrm.y+az*nrm.z);
  } else if(part>3.5){
    P = vec3(position.xy*mix(.052,.040,.5+.5*position.z), .035+position.z*.095); n = nrm;
  } else {
    float an=atan(position.y,position.x); float lobe=1.+.26*cos(an*3.);
    P = base + (eb*position.x+Nn*position.y)*.040*lobe + T*position.z*.026; n = normalize(eb*nrm.x+Nn*nrm.y+T*nrm.z);
  }
  vec3 wp=iPosS.xyz+qrot(iQuat,P)*iPosS.w;
  vW=wp; vN=qrot(iQuat,n); vA=vec4(part,s,iPar.z,r1); vL=position.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  if(iPosS.w<=.0001||iPar.w>.5) gl_Position=vec4(2,2,2,1);
}`;
const STAMEN_FRAG = HEAD + NOISE + LIGHT + /* glsl */`
in vec3 vW, vN; in vec4 vA; in vec2 vL;
uniform vec3 cameraPosition, uGlowCol, uFogC; uniform float uStar, uGain, uFogK, uTime;
layout(location=0) out vec4 o;
void main(){
  vec3 N=normalize(vN), V=normalize(cameraPosition-vW); if(dot(N,V)<0.) N=-N;
  float part=vA.x, s=vA.y; vec3 alb; float ro=.4;
  if(part<.5) alb=mix(vec3(.62,.80,.30),vec3(.93,.90,.74),smoothstep(0.,.55,s));
  else if(part<1.5){ float gr=vn3(vec3(vL*vec2(26.,9.),vA.w*50.)); alb=mix(vec3(.78,.30,.03),vec3(1.,.66,.10),gr); alb*=mix(.62,1.,smoothstep(.0,.30,abs(vL.y+.05))); ro=.7; }
  else if(part<2.5) alb=mix(vec3(.60,.80,.32),vec3(.86,.90,.62),s);
  else if(part<3.5){ alb=vec3(.97,.56,.72); ro=.25; } else alb=vec3(.56,.76,.26);
  float ao = part>3.5 ? .5 : part<1.5&&part>.5 ? 1. : smoothstep(-.1,.5,s)*.7+.3;
  float sh=shadowAt(vW,N); float nl=dot(N,uKeyDir);
  vec3 col=alb*uKeyCol*clamp((nl+.25)/1.25,0.,1.)*mix(.3,1.,sh);
  col+=alb*mix(uAmbDn,uAmbUp,N.y*.5+.5)*ao;
  vec3 pl=uPtPos-vW; float pd=length(pl); pl/=max(pd,1e-3); col+=alb*clamp((dot(N,pl)+.3)/1.3,0.,1.)*uPtCol/(1.+pow(pd/max(uPtR,1e-3),2.)*4.);
  vec3 H=normalize(uKeyDir+V); col+=uKeyCol*ggx(clamp(dot(N,H),0.,1.),ro)*.05*clamp(nl,0.,1.)*sh*(part>2.5?2.4:1.);
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.); col+=uRimCol*rim*.5*(alb*.6+.4);
  float g=vA.z; col+=g*(part>.5&&part<1.5?vec3(2.2,1.05,.35):uGlowCol*1.0)*(.25+.55*s);
  if(uStar>0.) col=mix(col, col*.5+(part>.5&&part<1.5?vec3(2.6,1.9,1.1):vec3(1.1,.8,1.3))*(.35+.9*s), uStar*.7);
  col*=uGain; col=mix(col,uFogC,uFogK); o=vec4(max(col,0.),1.);
}`;

// ---------------------------------------------------------------------------
// Petal texture, painted once on the GPU. Left half: narrow outer petals. Right half: broad inner ones.
// ---------------------------------------------------------------------------
const BAKE_COMMON = HEAD + NOISE + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o;
float hw(float v,float inner){ float W=mix(.205,.325,inner),a=mix(.82,.80,inner),b=mix(1.02,.96,inner); float pk=pow(a/(a+b),a)*pow(b/(a+b),b); return W*pow(v+.010,a)*pow(max(1.-v,0.),b)/pk+.018*(1.-smoothstep(0.,.25,v)); }
// freckles: x = mask, y = height
vec2 spots(vec2 uv, float inner){
  float w=hw(uv.y,inner); vec2 p=vec2(uv.x*w,uv.y); vec2 m=vec2(0.);
  for(int L=0;L<2;L++){
    float sc=L==0?19.:31.; vec2 q=p*sc*vec2(1.,.80)+float(L)*13.7+inner*5.3; vec2 i=floor(q);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 c=i+vec2(x,y); vec2 r=h22(c+3.1); float r3=h21(c+17.7);
      vec2 cp=(c+.5+(r-.5)*.8); vec2 pp=(cp-float(L)*13.7-inner*5.3)/sc/vec2(1.,.80);
      float wv=hw(pp.y,inner); float uu=pp.x/max(wv,.01);
      float dens=smoothstep(.10,.20,pp.y)*(1.-smoothstep(.44,.74,pp.y+abs(uu)*.10))*(1.-smoothstep(.56,.86,abs(uu)))*smoothstep(.02,.16,abs(uu));
      dens*=L==0?.80:.50;
      if(r3<dens){ vec2 d=(q-cp)*vec2(1.,1.12); float rad=mix(.15,.31,h21(c+5.5))*mix(1.,.72,smoothstep(.3,.7,pp.y)); float ds=length(d)+ (vn2(q*4.)-.5)*.06;
        m=max(m,vec2(1.-smoothstep(rad*.70,rad*1.08,ds),1.-smoothstep(0.,rad*1.35,ds))); }
    }
  }
  return m;
}
float veins(vec2 uv){ float x=uv.x*(1.+.10*sin(uv.y*3.)); float a=vn2(vec2(x*26.,uv.y*2.2)); float b=vn2(vec2(x*52.+9.,uv.y*3.4)); return a*.62+b*.38; }
`;
const BAKE_ALB = BAKE_COMMON + /* glsl */`
void main(){
  float inner=step(.5,vUv.x); vec2 uv=vec2(fract(vUv.x*2.)*2.-1.,vUv.y); if(vUv.x>=.9999) uv.x=1.;
  float u=uv.x,v=uv.y,au=abs(u);
  float vv=veins(uv); float bl=fbm2(vec2(u*3.+inner*9.,v*5.)); float str=fbm2(vec2(u*15.+3.,v*2.4+inner*4.));
  vec3 white=vec3(1.,.955,.972), blush=vec3(.985,.735,.850), pink=vec3(.935,.430,.655), mag=vec3(.835,.165,.455), crim=vec3(.640,.055,.300);
  // colour pools down the middle of the petal and thins to white at the margin, in streaks that follow the veins
  float along=smoothstep(.05,.24,v)*(1.-smoothstep(.70,.985,v));
  float wd=mix(.86,.74,inner)*(1.-.18*v);
  float d=au/wd + (str-.5)*.34 + (bl-.5)*.22;
  float body=(1.-smoothstep(.34,1.02,d))*mix(.25,1.,along);
  vec3 c=mix(white,blush,(1.-smoothstep(.62,1.14,d))*mix(.45,1.,along));
  c=mix(c,pink,body*.92);
  float mid=(1.-smoothstep(.06,.62,d))*along*(1.-smoothstep(.55,.92,v)*.6);
  c=mix(c,mag,mid*.86);
  float crs=exp(-pow(u/.085,2.))*smoothstep(.12,.30,v)*(1.-smoothstep(.74,.97,v));
  c=mix(c,crim,crs*.72);
  c=mix(c,c*mix(vec3(1.),vec3(.93,.80,.87),1.),smoothstep(.45,.72,vv)*.55*along);
  c=mix(c,white,smoothstep(.70,.90,vv)*.18);
  // tip: a last breath of green-white
  c=mix(c,vec3(.96,.93,.84),smoothstep(.945,1.,v)*.55);
  // throat: lime into cream, with the green nectar line
  float th=1.-smoothstep(.055,.215,v+(str-.5)*.05+au*.03);
  c=mix(c,vec3(.965,.950,.800),th*.88);
  c=mix(c,vec3(.700,.830,.380),(1.-smoothstep(.0,.135,v+au*.045))*.92);
  float nec=exp(-pow(u/.07,2.))*(1.-smoothstep(.16,.30,v)); c=mix(c,vec3(.430,.640,.170),nec*.78);
  vec2 s=spots(uv,inner);
  vec3 sc=mix(vec3(.500,.030,.200),vec3(.330,.012,.110),smoothstep(.2,1.,s.y));
  c=mix(c,sc,s.x*.94);
  c=mix(c,mix(c,mag,.5),(s.y-s.x*s.y)*.30);
  o=vec4(c,s.x);
}`;
const BAKE_NRM = BAKE_COMMON + /* glsl */`
float H(vec2 uv,float inner){ vec2 s=spots(uv,inner); float e=smoothstep(.70,1.,abs(uv.x));
  return s.y*.34 + veins(uv)*.42 + fbm2(vec2(uv.x*7.,uv.y*18.))*.34*(.35+e) + vn2(vec2(uv.x*60.,uv.y*110.))*.06; }
void main(){
  float inner=step(.5,vUv.x); vec2 uv=vec2(fract(vUv.x*2.)*2.-1.,vUv.y);
  vec2 e=vec2(1./220.,1./500.);
  float w=max(hw(uv.y,inner),.03);
  float hx=(H(uv+vec2(e.x,0.),inner)-H(uv-vec2(e.x,0.),inner))/(2.*e.x*w);
  float hy=(H(uv+vec2(0.,e.y),inner)-H(uv-vec2(0.,e.y),inner))/(2.*e.y);
  vec2 n=-vec2(hx,hy)*.0125;
  vec2 s=spots(uv,inner);
  float thin=mix(.30,1.,smoothstep(.05,.75,abs(uv.x)))*mix(.6,1.,smoothstep(.1,.5,uv.y))*(1.-.45*s.x)*(.80+.30*veins(uv));
  o=vec4(clamp(n*.5+.5,0.,1.),clamp(thin,0.,1.),clamp(.35+.18*s.y+.2*veins(uv),0.,1.));
}`;
const QUAD_VERT = HEAD + `in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

let quadGeo;
export function fsQuad(mat){ quadGeo ||= new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)); const m=new THREE.Mesh(quadGeo,mat); m.frustumCulled=false; return m; }
export const raw = (vertexShader, fragmentShader, uniforms, extra={}) => new THREE.RawShaderMaterial({ glslVersion:THREE.GLSL3, vertexShader, fragmentShader, uniforms, ...extra });
export { QUAD_VERT, DEPTH_FRAG };

export function bakePetals(renderer, w=1024, h=1024){
  const cam=new THREE.Camera(), out={}, sc=new THREE.Scene();
  const aniso=Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for(const [name,frag] of [['alb',BAKE_ALB],['nrm',BAKE_NRM]]){
    const rt=new THREE.WebGLRenderTarget(w,h,{ depthBuffer:false, generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter, magFilter:THREE.LinearFilter, anisotropy:aniso });
    const m=fsQuad(raw(QUAD_VERT,frag,{},{depthTest:false,depthWrite:false})); sc.add(m);
    renderer.setRenderTarget(rt); renderer.render(sc,cam); renderer.setRenderTarget(null);
    sc.remove(m); m.material.dispose(); out[name]=rt.texture;
  }
  return out;
}

function petalGeo(nu,nv){
  const pos=[], idx=[]; let base=0;
  for(let k=0;k<6;k++){
    for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){
      const s=i/nu*2-1; // slightly denser towards the crease and margins
      const v=Math.pow(j/nv,.92);
      pos.push(Math.sign(s)*Math.pow(Math.abs(s),1.12),v,k);
    }
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=base+j*(nu+1)+i,b=a+1,c=a+nu+1,d=c+1; idx.push(a,c,b,b,c,d); }
    base+=(nu+1)*(nv+1);
  }
  return { position:new Float32Array(pos), index:base>65535?new Uint32Array(idx):new Uint16Array(idx) };
}
function stamenGeo(ring,seg,aR,aS){
  const pos=[],a=[],n=[],idx=[]; let base=0;
  const tube=(k,part,rg,sg)=>{ for(let j=0;j<=sg;j++)for(let i=0;i<=rg;i++){ const t=i/rg*Math.PI*2; pos.push(Math.cos(t),Math.sin(t),0); n.push(Math.cos(t),Math.sin(t),0); a.push(k,part,j/sg,0);} 
    for(let j=0;j<sg;j++)for(let i=0;i<rg;i++){ const p=base+j*(rg+1)+i,q=p+1,r=p+rg+1,s=r+1; idx.push(p,q,r,q,s,r);} base+=(rg+1)*(sg+1); };
  const ball=(k,part,rg,sg,axisX)=>{ for(let j=0;j<=sg;j++)for(let i=0;i<=rg;i++){ const p=j/sg*Math.PI,t=i/rg*Math.PI*2; const c=-Math.cos(p),s=Math.sin(p);
      const v=axisX?[c,s*Math.cos(t),s*Math.sin(t)]:[s*Math.cos(t),s*Math.sin(t),c]; pos.push(...v); n.push(...v); a.push(k,part,1,0);} 
    for(let j=0;j<sg;j++)for(let i=0;i<rg;i++){ const p=base+j*(rg+1)+i,q=p+1,r=p+rg+1,s=r+1; idx.push(p,q,r,q,s,r);} base+=(rg+1)*(sg+1); };
  for(let k=0;k<6;k++){ tube(k,0,ring,seg); ball(k,1,aR,aS,true); }
  tube(6,2,ring,seg); ball(6,3,aR+2,aS,false); ball(6,4,aR,aS,false);
  return { position:new Float32Array(pos), a:new Float32Array(a), nrm:new Float32Array(n), index:new Uint16Array(idx) };
}

export const LOD = { high:[[18,44],[7,14,8,8]], mid:[[12,26],[5,9,6,6]], low:[[6,11],[3,4,4,3]], tiny:[[4,8],[3,3,3,2]] };

// A set of lilies drawn with two instanced calls. Write into .posS / .quat / .par, then call .commit().
export class Lilies {
  constructor(count, lod, uniforms, { depth=true }={}){
    this.count=count;
    const mk=(n)=>{ const at=new THREE.InstancedBufferAttribute(new Float32Array(count*n),n); at.setUsage(THREE.DynamicDrawUsage); return at; };
    this.aPosS=mk(4); this.aQuat=mk(4); this.aPar=mk(4);
    this.posS=this.aPosS.array; this.quat=this.aQuat.array; this.par=this.aPar.array;
    for(let i=0;i<count;i++) this.quat[i*4+3]=1;
    const inst=(g,attrs)=>{ const b=new THREE.InstancedBufferGeometry(); b.instanceCount=count; for(const k of attrs) b.setAttribute(k,new THREE.BufferAttribute(g[k],g[k].length/(g.position.length/3))); b.setIndex(new THREE.BufferAttribute(g.index,1));
      b.setAttribute('iPosS',this.aPosS); b.setAttribute('iQuat',this.aQuat); b.setAttribute('iPar',this.aPar); return b; };
    const [pg,sg]=LOD[lod];
    this.petals=new THREE.Mesh(inst(petalGeo(...pg),['position']), raw(PETAL_VERT,PETAL_FRAG,uniforms,{side:THREE.DoubleSide}));
    this.stamens=new THREE.Mesh(inst(stamenGeo(...sg),['position','a','nrm']), raw(STAMEN_VERT,STAMEN_FRAG,uniforms,{side:THREE.DoubleSide}));
    this.group=new THREE.Group(); this.group.add(this.petals,this.stamens);
    for(const m of [this.petals,this.stamens]) m.frustumCulled=false;
    if(depth){ this.petals.userData.depth=raw(PETAL_VERT,DEPTH_FRAG,uniforms,{side:THREE.DoubleSide}); this.stamens.userData.depth=raw(STAMEN_VERT,DEPTH_FRAG,uniforms,{side:THREE.DoubleSide}); }
  }
  set(i,p,s,q,bloom,seed,glow=0,bud=0){ this.posS.set([p.x,p.y,p.z,s],i*4); this.quat.set([q.x,q.y,q.z,q.w],i*4); this.par.set([bloom,seed,glow,bud],i*4); }
  commit(){ this.aPosS.needsUpdate=this.aQuat.needsUpdate=this.aPar.needsUpdate=true; }
}

export function lightUniforms(){
  const v=(x,y,z)=>({value:new THREE.Vector3(x,y,z)});
  return { uTime:{value:0}, uKeyDir:v(0,0,1), uKeyCol:v(1,1,1), uRimDir:v(0,1,-1), uRimCol:v(0,0,0), uAmbUp:v(.2,.2,.2), uAmbDn:v(.1,.1,.1), uPtPos:v(0,0,0), uPtCol:v(0,0,0), uPtR:{value:1},
    uShadow:{value:null}, uShadowM:{value:new THREE.Matrix4()}, uShadowP:{value:new THREE.Vector4(0,1/2048,.004,2.2)}, uFogC:v(0,0,0), uFogK:{value:0}, uGain:{value:1}, uStar:{value:0}, uPale:{value:0}, uCurl:{value:0}, uDew:{value:0}, uBudA:v(.90,.36,.58), uBudB:v(.98,.70,.82), uGlowCol:v(1,.4,.75), uAlb:{value:null}, uNrm:{value:null} };
}
