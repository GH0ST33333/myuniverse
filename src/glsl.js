// Shared GLSL chunks. Everything is lit in linear HDR and tone-mapped once at the end.
export const HEAD = /* glsl */`
precision highp float;
precision highp int;
#define PI 3.14159265
`;

export const NOISE = /* glsl */`
float h11(float p){ p = fract(p*.1031); p *= p+33.33; p *= p+p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float h31(vec3 p){ p = fract(p*.1031); p += dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm2(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn2(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn3(p); p=p*2.03+11.7; a*=.5; } return s; }
`;

// One light rig shared by every surface: a key with a shadow map, a rim, a sky/ground fill and one point light.
export const LIGHT = /* glsl */`
uniform vec3 uKeyDir, uKeyCol, uRimDir, uRimCol, uAmbUp, uAmbDn, uPtPos, uPtCol;
uniform float uPtR;
uniform highp sampler2D uShadow;
uniform mat4 uShadowM;
uniform vec4 uShadowP; // on, texel, bias, softness
float shadowAt(vec3 wp, vec3 n){
  if(uShadowP.x < .5) return 1.;
  vec4 s = uShadowM * vec4(wp + n*uShadowP.z, 1.);
  vec3 c = s.xyz/s.w*.5+.5;
  if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.) return 1.;
  float r = uShadowP.y*uShadowP.w, sum = 0.;
  float a = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2831853;
  mat2 R = mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<8;i++){
    float fi=float(i); float rr=sqrt((fi+.5)/8.)*r; float th=fi*2.39996323;
    vec2 o = R*vec2(cos(th),sin(th))*rr;
    sum += step(c.z-.0006, texture(uShadow, c.xy+o).r);
  }
  return sum/8.;
}
float ggx(float nh, float r){ float a=r*r; a*=a; float d=nh*nh*(a-1.)+1.; return a/(PI*d*d); }
`;

export const DEW = /* glsl */`
// water: xy = slope of the drop, z = inside, w = how far out from its middle
vec4 dew(vec2 p, float sd){
  vec4 r=vec4(0.);
  for(int L=0;L<2;L++){
    float sc=L==0?5.4:13.; vec2 q=p*sc+vec2(sd*37.,sd*19.)+float(L)*11.3, i=floor(q), g=fract(q); float k=h21(i+7.7);
    if(k>(L==0?.66:.58)){ vec2 h=h22(i+.5); float rad=mix(.11,.32,pow(h21(i+3.3),1.6)); vec2 d=(g-(.35+.30*h))*vec2(1.,mix(.82,1.12,h.x)); float l=length(d)/rad; if(l<1.) r=vec4(d/rad,smoothstep(1.,.90,l),l); }
  }
  return r;
}
vec3 dewLit(vec3 col, vec4 w, vec3 N, vec3 T, vec3 B, vec3 V, vec3 L, vec3 key, float sh){
  if(w.z<=0.) return col; vec3 n=normalize(N*(.42+.58*sqrt(max(0.,1.-w.w*w.w)))+(B*w.x+T*w.y)*.92); vec3 H=normalize(L+V); vec2 l2=normalize(vec2(dot(L,B),dot(L,T))+1e-4);
  float ca=clamp(dot(w.xy,-l2)*.5+.5,0.,1.); vec3 c=col*mix(.62,1.75,pow(ca,1.6)); c*=mix(1.,.58,smoothstep(.72,1.,w.w)); c+=key*(ggx(clamp(dot(n,H),0.,1.),.17)*.075+.05*pow(1.-clamp(dot(n,V),0.,1.),2.))*mix(.35,1.,sh); return mix(col,c,w.z); }
`;


// the same rig for vertex shaders: numbers only
export const LIGHT_U = LIGHT.slice(0, LIGHT.indexOf('float shadowAt('));
