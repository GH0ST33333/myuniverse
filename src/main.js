import { Core } from './core.js';
import { bakePetals } from './lily.js';
import { bakeFlowers } from './flowers.js';
import { Meadow } from './meadow.js';
import { Garden } from './garden.js';
import { Eternal, Finale, skyUniforms } from './space.js';

export function supported(){ try{ const c=document.createElement('canvas'), g=c.getContext('webgl2'); const ok=!!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); return ok; }catch(e){ return false; } }
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// One canvas follows the reader down the page and draws whichever scenes are in view.
export function mount(o){
  const { root, canvas, lens, hero, garden, eternal, finale, lilies, stage, name, horizon, newyear=null, captions=[], title=null, on={} } = o;
  const mq=matchMedia('(prefers-reduced-motion: reduce)'); let calm=mq.matches;
  const phone=matchMedia('(pointer: coarse)').matches && Math.min(screen.width,screen.height)<600;
  let q=o.quality||(phone?.66:1); if((navigator.deviceMemory||8)<=3) q=Math.min(q,.46);
  const core=new Core(canvas,{ bloomLevels:phone?5:6, samples:4 }); const r=core.renderer, gl=r.getContext();
  try{ const s=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES); if(!s||!s.length) core.samples=0; else core.samples=Math.min(4,s[0]); }catch(e){ core.samples=0; }
  const tex=bakePetals(r,phone?768:1024,phone?768:1024); tex.fl=bakeFlowers(r,phone?256:384,phone?384:512); const sky=skyUniforms(); const sm=phone?1024:2048;
  const H=new Meadow(core,tex,{ quality:q, shadow:sm }), G=new Garden(core,tex,{ quality:q, shadow:sm }), E=new Eternal(core,tex,sky,{ quality:q, shadow:1024 }), F=new Finale(core,sky,{ quality:q });
  core.comp.uniforms.uBloom.value=.18;
  let W=0,RH=0,CH=0,VH=0,SH=0,M=0,PIN=0,S=1,adj=1,dirty=true,raf=0,last=0,alive=true,ready=false,still=false,frames=0,slow=0,fast=0,acc=0,all=false,shiftY=0; const sec={}; const hist=[], BEATS=6;
  const rel=(el,b,s)=>{ const a=el.getBoundingClientRect(); return { x:(a.left-b.left)/s, y:(a.top-b.top)/s, w:a.width/s, h:a.height/s }; };
  // the tallest the window gets, so a phone's address bar sliding away never jolts the scene
  const probe=document.createElement('div'); probe.style.cssText='position:absolute;visibility:hidden;pointer-events:none;top:0;left:0;width:1px;height:100vh;height:100lvh'; root.appendChild(probe);
  function layout(){
    let b=root.getBoundingClientRect(); W=root.offsetWidth; RH=root.offsetHeight; if(!W||!RH) return; S=b.width/W||1; VH=innerHeight/S; dirty=false;
    // seen whole (on the design canvas) the story is laid out as six pictures; in a window it stays put and scrolls through
    const beat0=parseFloat(getComputedStyle(root).getPropertyValue('--beat'))||900; 
    // a window far taller than any screen is someone looking at the whole page at once: show every scene, and make them all fit
    all=VH>2600&&VH>W*2.8; const spare=all?VH-(RH-hero.offsetHeight-(newyear?.offsetHeight||0)):0, each=all?clamp(Math.floor(spare/(BEATS+(newyear?1.32:0))),420,900):0; SH=all?each:Math.max(320,probe.offsetHeight||VH); const beat=all?each:Math.max(640,SH), end=all&&newyear?clamp(Math.floor(spare-each*BEATS),each,900):beat;
    if(Math.abs(beat-beat0)>.5||Math.abs(end-(parseFloat(root.style.getPropertyValue('--last'))||beat))>.5){ root.style.setProperty('--beat',beat+'px'); if(end!==beat) root.style.setProperty('--last',end+'px'); else root.style.removeProperty('--last'); root.toggleAttribute('data-small',beat<620); b=root.getBoundingClientRect(); RH=root.offsetHeight; }
    for(const [k,el] of [['hero',hero],['garden',garden],['eternal',eternal],['finale',finale]]) sec[k]=rel(el,b,S);
    // each scene owns the page down to where the next begins
    sec.hero.y=0; sec.hero.h=Math.round(sec.garden.y); sec.garden.y=sec.hero.h; sec.garden.h=Math.round(sec.eternal.y)-sec.garden.y; sec.eternal.y=sec.garden.y+sec.garden.h; sec.eternal.h=Math.round(sec.finale.y)-sec.eternal.y; sec.finale.y=sec.eternal.y+sec.eternal.h; sec.finale.h=RH-sec.finale.y; if(newyear){ sec.newyear=rel(newyear,b,S); sec.newyear.y=Math.round(sec.newyear.y); sec.newyear.h=Math.round(sec.newyear.h); sec.finale.h=sec.newyear.y-sec.finale.y; } for(const k in sec){ sec[k].x=0; sec[k].w=W; }
    PIN=all?0:Math.max(1,sec.hero.h-SH); H.ny=false; H.resize(W,all?sec.hero.h/BEATS:SH);
    const it=lilies.map(el=>{ const a=rel(el,b,S), c=rel(el.closest('[data-cell]')||el.parentElement,b,S); return { x:a.x+a.w/2, y:a.y+a.h/2-sec.garden.y, s:Math.min(a.w,a.h), cl:c.x, cr:c.x+c.w, ct:c.y-sec.garden.y, cb:c.y+c.h-sec.garden.y }; });
    const x0=it[0].x; let cols=1; while(cols<it.length&&it[cols].x>it[cols-1].x+4) cols++; G.layout(W,sec.garden.h,it,cols,W/1440);
    const st=rel(stage,b,S), nm=rel(name,b,S), hz=rel(horizon,b,S); E.layout(W,sec.eternal.h,{ x:st.x+st.w/2, y:st.y+st.h/2-sec.eternal.y, s:Math.min(st.w,st.h) }); F.layout(W,sec.finale.h,{ x:nm.x, y:nm.y-sec.finale.y, w:nm.w, hz:hz.y-sec.finale.y });
    sky.uSize.value.set(W,sec.finale.y+sec.finale.h-sec.eternal.y); sky.uLily.value.set(st.x+st.w/2,st.y+st.h/2-sec.eternal.y,Math.min(st.w,st.h)*.5); sky.uHz.value.set(W/2,hz.y-sec.eternal.y,Math.max(W*1.9,1500),1);
    // the canvas: held to the window by the browser itself while the story plays, carried along afterwards
    M=all?0:Math.ceil(SH*.09); CH=all?RH:SH+2*M; canvas.style.height=CH+'px'; canvas.style.top=(-M)+'px'; lens.style.top=(-M)+'px'; lens.style.height=(all?RH:sec.hero.h+2*M)+'px'; sizeBuf();
    caps=captions.map(el=>{ const p=rel(el.parentElement,b,S); return { el, y:p.y, h:p.h }; }); if(all||calm||still) for(const c of caps) c.el.style.opacity='1';
  }
  let caps=[];
  let dpr=1; function sizeBuf(){ const max=(phone?1.75e6:3.6e6), base=Math.min((devicePixelRatio||1)*S,2,Math.sqrt(max/(W*CH))); dpr=Math.max(.35,base*adj); core.size(W*dpr,CH*dpr); sky.uPx.value=Math.max(1,1/dpr*.9); }
  function frame(now){
    raf=0; if(!alive) return; if(document.hidden){ last=0; return; } if(!still) raf=requestAnimationFrame(frame);
    const rawDt=last?(now-last)/1000:1/60; last=now; if(all&&!still){ if(++acc%6!==1){ return; } }
    if(dirty) layout(); if(!W) return; const dt=still||calm?0:Math.min(.05,rawDt); H.lag=Math.min(.3,rawDt); draw(all?Math.min(.1,dt*3):dt);
    // stay smooth: trade pixels for pace, and settle into a still picture if the machine cannot animate at all
    if(!still&&!calm&&!all&&frames>8){ hist.push(rawDt); if(hist.length>=28){ const m=hist.sort((a,b)=>a-b)[14]; hist.length=0; if(m>.150&&adj<=.56){ if(++slow>1){ settle(); } } else if(m>.0245&&adj>.5){ adj=Math.max(.5,adj*.82); sizeBuf(); fast=0; if(adj<.7) H.lite(.66); } else if(m<.0135&&adj<1){ if(++fast>6){ adj=Math.min(1,adj*1.12); sizeBuf(); fast=0; } } } } frames++;
  }
  const smooth=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  function draw(dt){
    const b=root.getBoundingClientRect(), top=-b.top/S, vh=innerHeight/S, sTop=clamp(top,0,PIN);
    const y0=all?0:top<=PIN?sTop-M:Math.min(Math.round((top-M)*dpr)/dpr,RH-CH+M); { const r0=canvas.getBoundingClientRect(), nat=(r0.top-b.top)/S-shiftY, want=y0-nat; if(Math.abs(want-shiftY)>.3){ shiftY=Math.abs(want)<.3?0:want; canvas.style.transform=shiftY?`translate3d(0,${shiftY}px,0)`:'none'; } }
    const seen=(s,m=0)=>s.y<top+vh+m&&s.y+s.h>top-m; const parts=[];
    for(const [k,sc] of [['garden',G],['eternal',E],['finale',F]]){ const s=sec[k]; const a=Math.max(y0,s.y), z=Math.min(y0+CH,s.y+s.h); if(z-a<1) continue; const py=Math.round((a-y0)*dpr), pz=Math.round((z-y0)*dpr); parts.push([k,sc,{ x:0,y:py,w:core.W,h:pz-py },{ x:0,y:a-s.y,w:W,h:z-a }]); }
    // lilies open as they come into view, a beat apart
    if(seen(sec.garden)){ let d=0; G.items.forEach((it,i)=>{ if(it.go===null){ const y=sec.garden.y+it.y; if(y<top+vh*.90&&y>top-it.s){ G.wake(i,d); d+=.22; } } }); }
    if(!E.go&&seen(sec.eternal,-vh*.28)) E.go=true; if(!F.go&&F.nm){ const y=sec.finale.y+F.nm.y+F.nm.w*.16; if(y<top+vh*.82&&y>top) F.restart(); }
    core.begin(); sky.uTime.value+=dt; let hf=0;
    if(all){ const h=sec.hero.h/BEATS, t0=H.time; for(let k=0;k<BEATS;k++){ H.pt=k/(BEATS-1); H.time=t0+k*2.3; H.update(0); const py=Math.round(k*h*dpr), pz=Math.round((k+1)*h*dpr); H.draw({ x:0,y:py,w:core.W,h:pz-py },{ x:0,y:0,w:W,h }); } H.time=t0; hf=.5; if(newyear){ H.ny=true; H.resize(W,sec.newyear.h); H.update(0); H.pose(); H.update(0); const y=sec.newyear.y, py=Math.round(y*dpr), pz=Math.round((y+sec.newyear.h)*dpr); H.draw({ x:0,y:py,w:core.W,h:pz-py },{ x:0,y:0,w:W,h:sec.newyear.h }); H.ny=false; H.resize(W,sec.hero.h/BEATS); } }
    else { const a=Math.max(y0,sTop), z=Math.min(y0+CH,sTop+SH); if(z-a>=1&&sTop+SH>top){ if(H.ny){ H.ny=false; H.rest(); H.resize(W,SH); } let p=PIN?sTop/PIN:0; if(calm) p=Math.round(p*(BEATS-1))/(BEATS-1); H.pt=p; H.update(calm||still?0:dt); const py=Math.round((a-y0)*dpr), pz=Math.round((z-y0)*dpr); H.draw({ x:0,y:py,w:core.W,h:pz-py },{ x:0,y:a-sTop,w:W,h:z-a }); hf=clamp((sTop+SH-top)/vh,0,1); }
      if(!calm&&!still&&top<sec.hero.h+vh){ for(const c of caps){ const q=(top+vh*.5-c.y)/c.h, v=smooth(.04,.22,q)*(1-smooth(.80,.97,q)); if(c.v!==v){ c.v=v; c.el.style.opacity=v.toFixed(3); } } if(title){ const v=1-smooth(vh*.10,vh*.52,top); if(title._v!==v){ title._v=v; title.style.opacity=v.toFixed(3); } } } }
    // the last scene: the meadow again, at midnight
    if(newyear&&!all){ const s=sec.newyear, a=Math.max(y0,s.y), z=Math.min(y0+CH,s.y+s.h); if(z-a>=1&&s.y<top+vh&&hf<=0){ H.ny=true; if(H.h!==s.h) H.resize(W,s.h); if(calm||still){ H.update(0); H.pose(); H.update(0); } else { if(seen(s,-vh*.30)) H.begin(); H.update(dt); } const py=Math.round((a-y0)*dpr), pz=Math.round((z-y0)*dpr); H.draw({ x:0,y:py,w:core.W,h:pz-py },{ x:0,y:a-s.y,w:W,h:z-a }); hf=clamp((top+vh-s.y)/vh,0,1); } else if(H.ny){ H.ny=false; H.rest(); H.resize(W,SH); } }
    core.comp.uniforms.uBloom.value=.18+(((H.bloom??.1)-.18)*hf); for(const [k,sc,rect,sub] of parts){ if(calm||still){ sc.update(0); } else sc.update(dt); if(k==='eternal'||k==='finale') sc.draw(rect,sub,k==='finale'?sec.eternal.h:0); else sc.draw(rect,sub); } core.finish(H.time+sky.uTime.value);
  }
  function settle(){ still=true; finishAll(); adj=Math.max(adj,.75); sizeBuf(); poke(); on.still?.(); }
  function finishAll(){ H.time=Math.max(H.time,4.2); dirty=true; G.wakeAll(); E.go=true; E.a=1; F.finish(); for(let i=0;i<3;i++){ if(G.items.length) G.update(.0001); if(F.nm) F.update(.0001); } F.dawn=1; for(const c of caps) c.el.style.opacity='1'; if(title) title.style.opacity='1'; }
  let pk=0; function poke(){ if((still||calm)&&!raf&&alive&&!pk){ pk=setTimeout(()=>{ pk=0; last=0; raf=requestAnimationFrame(n=>{ raf=0; if(dirty) layout(); draw(0); }); },still?120:16); } }
  const start=()=>{ if(!raf&&alive&&!document.hidden) { last=0; raf=requestAnimationFrame(frame); } };
  // pointer: the ribs turn, lilies look, stars step aside
  const P=e=>{ const b=root.getBoundingClientRect(), x=(e.clientX-b.left)/S, y=(e.clientY-b.top)/S; const h=sec.hero,g=sec.garden,t=sec.eternal,f=sec.finale; if(!h) return; if(y<h.h){ H.ptr.x=clamp(x/W*2-1,-1,1); H.ptr.y=clamp(e.clientY/innerHeight*2-1,-1,1); } else if(sec.newyear&&y>sec.newyear.y){ H.ptr.x=clamp(x/W*2-1,-1,1); H.ptr.y=clamp(e.clientY/innerHeight*2-1,-1,1); } G.ptr.x=x; G.ptr.y=y-g.y; G.ptr.on=(y>g.y&&y<g.y+g.h)?1:0; if(y>t.y&&y<t.y+t.h){ E.ptr.x=clamp(x/W*2-1,-1,1); E.ptr.y=clamp((y-t.y)/t.h*2-1,-1,1); } F.ptr.x=x; F.ptr.y=y-f.y; F.ptr.on=y>f.y&&y<f.y+f.h; };
  const D=e=>{ P(e); if(all||!sec.hero||e.target?.closest?.('button,a')) return; const b=root.getBoundingClientRect(), top=-b.top/S, y=(e.clientY-b.top)/S; if(y>sec.hero.h||H.T<6.5) return; const sTop=clamp(top,0,PIN), c=H.spot(H.hc), x=(e.clientX-b.left)/S/W, v=(y-sTop)/SH, a=W/SH; if(Math.hypot((x-c[0])*a,v-c[1])<.20){ H.thump(); poke(); } };
  // a tap anywhere in the midnight sky sends one up to that very spot
  const C=e=>{ const s=sec.newyear; if(!s||all||calm||still||e.target?.closest?.('button,a')) return; const b=root.getBoundingClientRect(), x=(e.clientX-b.left)/S/W, y=((e.clientY-b.top)/S-s.y)/s.h; if(H.ny&&x>=0&&x<=1&&y>=0&&y<=1) H.tap(x,y); };
  const L=()=>{ G.ptr.on=0; F.ptr.on=0; H.ptr.x=H.ptr.y=E.ptr.x=E.ptr.y=0; }; const up=e=>{ if(e.pointerType!=='mouse') L(); };
  const vis=()=>{ if(!document.hidden) still||calm?poke():start(); }; const res=()=>{ dirty=true; if(still||calm) poke(); }; const scr=()=>{ if(still||calm) poke(); };
  const mot=()=>{ calm=mq.matches; if(calm){ finishAll(); cancelAnimationFrame(raf); raf=0; poke(); } else if(!still) start(); };
  addEventListener('pointermove',P,{ passive:true }); addEventListener('pointerdown',D,{ passive:true }); addEventListener('click',C); addEventListener('pointerup',up,{ passive:true }); addEventListener('pointercancel',up,{ passive:true }); document.addEventListener('pointerleave',L); document.addEventListener('visibilitychange',vis); addEventListener('scroll',scr,{ passive:true, capture:true }); mq.addEventListener?.('change',mot);
  const ro=new ResizeObserver(res); ro.observe(root); addEventListener('resize',res); document.fonts?.ready.then(res);
  canvas.addEventListener('webglcontextlost',e=>{ e.preventDefault(); alive=false; cancelAnimationFrame(raf); on.lost?.(); });
  // compile everything before the first beat, so nothing stutters later
  (async()=>{ layout(); if(!W) await new Promise(f=>setTimeout(f,200)); if(!W) layout(); const list=[[H.scene,H.cam],[G.scene,G.cam],[E.scene,E.cam],[F.scene,F.cam]]; for(const [s,c] of list){ if(!alive) return; try{ await Promise.race([r.compileAsync(s,c),new Promise(f=>setTimeout(f,2500))]); }catch(e){} }
    if(!alive) return; if(o.clouds) await sky3(o.clouds); if(!alive) return; const tiny={ x:0,y:0,w:8,h:8 }; core.begin(); if(newyear){ H.ny=true; H.update(0); H.pose(); H.update(0); H.draw(tiny,{ x:0,y:0,w:H.w,h:H.h }); H.ny=false; H.fw.clear(); } for(const p of [.8,.55,0]){ H.pt=p; H.update(0); H.draw(tiny,{ x:0,y:0,w:H.w,h:H.h }); } G.update(0); E.update(0); F.update(0); G.draw(tiny,{ x:0,y:0,w:W,h:Math.min(sec.garden.h,900) }); E.draw(tiny,{ x:0,y:0,w:W,h:sec.eternal.h },0); F.draw(tiny,{ x:0,y:0,w:W,h:sec.finale.h },sec.eternal.h); core.finish(0);
    ready=true; H.time=0; if(o.settled||calm) finishAll(); draw(0); canvas.style.opacity='1'; on.ready?.(); if(calm) poke(); else start(); })();
  // the clouds were rendered beforehand; they arrive as a picture of light and shade
  async function sky3(src){ for(const co of [null,'anonymous']){ try{ const im=new Image(); if(co) im.crossOrigin=co; im.src=src; await Promise.race([im.decode(),new Promise((f,x)=>setTimeout(()=>x(new Error('slow')),12000))]); const t=document.createElement('canvas'); t.width=t.height=1; const g=t.getContext('2d'); g.drawImage(im,0,0,1,1); g.getImageData(0,0,1,1); H.setClouds(im); return; }catch(e){} } }
  return { core,H,G,E,F, heart(){ H.thump(); poke(); }, lily(i){ if(calm||still) return; G.hit(i); }, star(){ if(calm||still) return; E.hit(); }, write(){ if(calm||still) return; F.restart(); }, fireworks(){ if(calm||still){ H.pic=(H.pic||0)+1; poke(); return; } H.volley(); }, /* (held still, it turns to the other picture) */ get still(){ return still; }, drawNow(dt=0){ draw(dt); }, layoutNow(){ layout(); }, freeze(v=true){ if(v){ cancelAnimationFrame(raf); raf=0; alive=false; } else { alive=true; start(); } }, setCalm(v){ calm=v; },
    dispose(){ alive=false; cancelAnimationFrame(raf); clearTimeout(pk); ro.disconnect(); removeEventListener('pointermove',P); removeEventListener('pointerdown',D); removeEventListener('click',C); probe.remove(); removeEventListener('pointerup',up); removeEventListener('pointercancel',up); document.removeEventListener('pointerleave',L); document.removeEventListener('visibilitychange',vis); removeEventListener('scroll',scr,{ capture:true }); removeEventListener('resize',res); mq.removeEventListener?.('change',mot); core.dispose(); } };
}
