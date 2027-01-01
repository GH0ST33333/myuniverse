// The shape of the place: the tree he leans on and the ground he sits on. Plain numbers, shared by the page and by the tool that measures light.
const S=Math.sin, C=Math.cos, P=Math.PI; const cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), ss=(a,b,x)=>{ const t=cl((x-a)/(b-a)); return t*t*(3-2*t); };
const h=(x,y)=>{ let q=S(x*127.1+y*311.7)*43758.5453; return q-Math.floor(q); };
export function vn(x,y){ const i=Math.floor(x),j=Math.floor(y); let f=x-i,g=y-j; f=f*f*(3-2*f); g=g*g*(3-2*g); const a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1); return a+(b-a)*f+(c-a)*g+(a-b-c+d)*f*g; }
export const TREE={ x:.075, z:-.735, r:.405, lx:.085, lz:-.115 };
// roots: angle (0 = towards the viewer), reach, width
const ROOTS=[[-.86,.62,.21],[.98,.78,.22],[1.75,.55,.24],[-1.70,.66,.24],[2.7,.5,.3],[-2.6,.5,.3]];
export function trunkR(a,y){ let r=TREE.r*(1-.035*Math.max(0,y)); r*=1+.045*S(a*2+1.1+y*.5)+.030*S(a*3-.6-y*.8)+.018*S(a*5+y*1.3); const g=Math.max(0,y+.05);
  r+=.10*Math.exp(-g*4.6)*(.55+.45*C(a*1.0+P)); for(const [c,l,w] of ROOTS){ let d=a-c; d=Math.atan2(S(d),C(d)); const w2=w*(1+g*.9); const k=Math.exp(-d*d/(w2*w2)); r+=k*l*(Math.exp(-g*9.5)*.80+Math.exp(-g*3.2)*.20)*ss(1.5,.3,g); } return r; }
export function trunkC(y){ return [TREE.x+TREE.lx*y+.012*S(y*2.3), TREE.z+TREE.lz*y+.010*S(y*1.9+1)]; }
export function trunkP(a,y,add=0){ const [cx,cz]=trunkC(y), r=trunkR(a,y)+add; return [cx+S(a)*r, y, cz+C(a)*r]; }
// ground: level where he sits, then long soft swells, rising into hills
export function ground(x,z){ const d=Math.hypot(x,z-.1); const near=ss(.55,2.4,d), far=ss(5,30,d); let y=(.050*S(x*1.1+.4)*C(z*.9)+.030*S(x*2.3-z*1.7+2)+.016*(vn(x*3.1+9,z*3.1+4)-.5)*2)*near; y+=ss(3.2,13,d)*(.42+.34*S(x*.21+z*.10+.6)+.16*S(x*.47-z*.31))+far*(1.05*S(x*.085+1.9)*C(z*.07+.6)+.55*S(x*.17-z*.13+.7)+.75); const t=Math.hypot(x-TREE.x,z-TREE.z); y+=.055*Math.exp(-t*t*2.2)*ss(.3,.62,t); return y; }
