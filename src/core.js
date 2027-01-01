import * as THREE from 'three';
import { HEAD, NOISE } from './glsl.js';
import { fsQuad, raw, QUAD_VERT } from './lily.js';

const DOWN = HEAD + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D t; uniform vec2 px; uniform vec4 k; // first, threshold, knee, clamp
vec3 s(vec2 d){ vec3 c=texture(t,vUv+d*px).rgb; return min(c,vec3(k.w)); }
float kw(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))); }
void main(){
  vec3 a=s(vec2(-2,2)),b=s(vec2(0,2)),c=s(vec2(2,2)),d=s(vec2(-2,0)),e=s(vec2(0,0)),f=s(vec2(2,0)),g=s(vec2(-2,-2)),h=s(vec2(0,-2)),i=s(vec2(2,-2));
  vec3 j=s(vec2(-1,1)),l=s(vec2(1,1)),m=s(vec2(-1,-1)),n=s(vec2(1,-1)); vec3 r;
  if(k.x>.5){
    vec3 g0=(j+l+m+n)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;
    float w0=.5*kw(g0),w1=.125*kw(g1),w2=.125*kw(g2),w3=.125*kw(g3),w4=.125*kw(g4);
    r=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
    float br=max(r.r,max(r.g,r.b)); float so=clamp(br-k.y+k.z,0.,2.*k.z); so=so*so/(4.*k.z+1e-4);
    r*=max(so,br-k.y)/max(br,1e-4);
  } else r=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+l+m+n)*.125;
  o=vec4(max(r,0.),1.);
}`;
const UP = HEAD + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float g;
void main(){ vec2 d=px; vec3 c=texture(t,vUv).rgb*4.;
  c+=(texture(t,vUv+vec2(d.x,0)).rgb+texture(t,vUv-vec2(d.x,0)).rgb+texture(t,vUv+vec2(0,d.y)).rgb+texture(t,vUv-vec2(0,d.y)).rgb)*2.;
  c+=texture(t,vUv+d).rgb+texture(t,vUv-d).rgb+texture(t,vUv+vec2(d.x,-d.y)).rgb+texture(t,vUv+vec2(-d.x,d.y)).rgb;
  o=vec4(c/16.*g,1.); }`;
const COMP = HEAD + NOISE + /* glsl */`
in vec2 vUv; layout(location=0) out vec4 o; uniform sampler2D t,b; uniform float uBloom,uExp,uTime,uGrain;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){
  vec3 c=min(texture(t,vUv).rgb,vec3(400.)); vec3 bl=texture(b,vUv).rgb; c=c+bl*uBloom;
  c*=uExp;
  float l=max(c.r,max(c.g,c.b)); vec3 a=aces(c), hue=c/max(l,1e-4)*aces(vec3(l));
  c=mix(a,hue,.38);
  c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  float n=h21(gl_FragCoord.xy+fract(uTime)*61.)-.5, n2=h21(gl_FragCoord.xy*1.7+fract(uTime*1.3)*37.)-.5;
  c+=(n+n2)*uGrain;
  o=vec4(c,1.);
}`;

export class Core {
  constructor(canvas, { bloomLevels=6, samples=4 }={}){
    const r=this.renderer=new THREE.WebGLRenderer({ canvas, antialias:false, alpha:false, depth:false, stencil:false, powerPreference:'high-performance', preserveDrawingBuffer:true, failIfMajorPerformanceCaveat:false });
    r.autoClear=false; r.outputColorSpace=THREE.LinearSRGBColorSpace; r.toneMapping=THREE.NoToneMapping; r.info.autoReset=true; r.sortObjects=true;
    const gl=r.getContext(); const hf=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('OES_texture_half_float_linear'); gl.getExtension('OES_texture_float_linear');
    this.type=hf?THREE.HalfFloatType:THREE.UnsignedByteType; this.samples=samples; this.levels=bloomLevels;
    this.cam=new THREE.Camera(); this.qs=new THREE.Scene();
    this.down=raw(QUAD_VERT,DOWN,{t:{value:null},px:{value:new THREE.Vector2()},k:{value:new THREE.Vector4()}},{depthTest:false,depthWrite:false});
    this.up=raw(QUAD_VERT,UP,{t:{value:null},px:{value:new THREE.Vector2()},g:{value:1}},{depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation});
    this.comp=raw(QUAD_VERT,COMP,{t:{value:null},b:{value:null},uBloom:{value:.5},uExp:{value:1},uTime:{value:0},uGrain:{value:.010}},{depthTest:false,depthWrite:false});
    this.quad=fsQuad(this.comp); this.qs.add(this.quad);
    this.threshold=.9; this.knee=.5; this.W=this.H=0;
  }
  size(w,h){ // drawing-buffer pixels
    w=Math.max(2,Math.round(w)); h=Math.max(2,Math.round(h)); if(w===this.W&&h===this.H) return; this.W=w; this.H=h;
    this.renderer.setPixelRatio(1); this.renderer.setSize(w,h,false);
    this.rt?.dispose(); this.mips?.forEach(m=>m.dispose());
    this.rt=new THREE.WebGLRenderTarget(w,h,{ type:this.type, samples:this.samples, depthBuffer:true, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, generateMipmaps:false });
    this.mips=[]; let a=w,b=h; for(let i=0;i<this.levels;i++){ a=Math.max(2,a>>1); b=Math.max(2,b>>1); this.mips.push(new THREE.WebGLRenderTarget(a,b,{ type:this.type, depthBuffer:false, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter, generateMipmaps:false })); }
  }
  begin(color=0x000000){ const r=this.renderer; this.rt.scissorTest=false; this.rt.viewport.set(0,0,this.W,this.H); r.setRenderTarget(this.rt); r.setClearColor(color,1); r.clear(true,true,false); }
  // rect: x,y,w,h in drawing-buffer pixels from the top-left
  draw(scene,camera,rect){ const y=this.H-rect.y-rect.h; this.rt.viewport.set(rect.x,y,rect.w,rect.h); this.rt.scissor.set(rect.x,y,rect.w,rect.h); this.rt.scissorTest=true; this.renderer.setRenderTarget(this.rt); this.renderer.render(scene,camera); this.rt.scissorTest=false; }
  pass(mat,target){ this.quad.material=mat; this.renderer.setRenderTarget(target); this.renderer.render(this.qs,this.cam); }
  finish(time){
    const m=this.mips; let src=this.rt, sw=this.W, sh=this.H;
    for(let i=0;i<m.length;i++){ this.down.uniforms.t.value=src.texture; this.down.uniforms.px.value.set(1/sw,1/sh); this.down.uniforms.k.value.set(i===0?1:0,this.threshold,this.knee,24); this.pass(this.down,m[i]); src=m[i]; sw=m[i].width; sh=m[i].height; }
    for(let i=m.length-1;i>0;i--){ this.up.uniforms.t.value=m[i].texture; this.up.uniforms.px.value.set(1/m[i].width,1/m[i].height); this.up.uniforms.g.value=i>=m.length-2?.85:1.; this.pass(this.up,m[i-1]); }
    const u=this.comp.uniforms; u.t.value=this.rt.texture; u.b.value=m[0].texture; u.uTime.value=time%10; this.pass(this.comp,null);
  }
  dispose(){ this.rt?.dispose(); this.mips?.forEach(m=>m.dispose()); this.renderer.dispose(); }
}

export class Shadow {
  constructor(size){ this.size=size; const d=new THREE.DepthTexture(size,size,THREE.UnsignedIntType); d.minFilter=d.magFilter=THREE.NearestFilter;
    this.rt=new THREE.WebGLRenderTarget(size,size,{ depthTexture:d, minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter, generateMipmaps:false }); this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,2); this.M=new THREE.Matrix4(); }
  fit(cx,cy,cz,dir,hw,hh,depth){ const c=this.cam; c.left=-hw;c.right=hw;c.top=hh;c.bottom=-hh;c.near=0;c.far=depth*2; c.position.set(cx+dir.x*depth,cy+dir.y*depth,cz+dir.z*depth); c.up.set(0,1,0); if(Math.abs(dir.y)>.95) c.up.set(0,0,1); c.lookAt(cx,cy,cz); c.updateProjectionMatrix(); c.updateMatrixWorld(true); this.M.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse); }
  render(renderer,scene,list){ // list: meshes that cast
    const hidden=[],sw=[]; scene.traverse(o=>{ if(o.isMesh||o.isPoints||o.isLine){ if(o.userData.depth&&o.visible&&list.includes(o)){ sw.push([o,o.material]); o.material=o.userData.depth; } else if(o.visible){ hidden.push(o); o.visible=false; } } });
    renderer.setRenderTarget(this.rt); renderer.setClearColor(0xffffff,1); renderer.clear(true,true,false); renderer.render(scene,this.cam);
    for(const [o,m] of sw) o.material=m; for(const o of hidden) o.visible=true; renderer.setRenderTarget(null); }
  bind(u,bias,soft){ u.uShadow.value=this.rt.depthTexture; u.uShadowM.value.copy(this.M); u.uShadowP.value.set(1,1/this.size,bias,soft); }
}
