// The music button. It stays silent until it's pressed: browsers insist on that, and so would she.
//   song: the address of a sound file, streamed as it plays          (the website: assets/music/song.mp3)
//   pack: the same file as text, { "sound": "<base64>" }, for the canvas, where sound files can't be attached
const SOFT=.9;
export function music({ button, song, pack, top }={}){
  if(!button||!(song||pack)) return { destroy(){} };
  let on=false, want=false, el=null, tick=0, ctx=null, vol=null, src=null, buf=null, load=null;
  const show=wait=>{ button.toggleAttribute('data-on',on); button.toggleAttribute('data-wait',!!wait); button.setAttribute('aria-label',on?'Pause music':'Play music'); };
  // ---- a file, streamed
  const ramp=(to,ms,end)=>{ clearInterval(tick); const a=el.volume, t0=performance.now(); tick=setInterval(()=>{ const k=Math.min(1,(performance.now()-t0)/ms); el.volume=a+(to-a)*k; if(k>=1){ clearInterval(tick); end?.(); } },40); };   // (some phones won't let a page set the volume: there it just starts and stops)
  const file={ async play(){ if(!el){ el=new Audio(song); el.loop=true; el.volume=0; } await el.play(); ramp(SOFT,1600); }, pause(){ if(el) ramp(0,500,()=>el.pause()); }, end(){ clearInterval(tick); el?.pause(); if(el) el.src=''; } };
  // ---- a pack, unpacked once
  const packed={ async play(){
      if(!ctx){ ctx=new (window.AudioContext||window.webkitAudioContext)(); vol=ctx.createGain(); vol.gain.value=0; vol.connect(ctx.destination); try{ navigator.audioSession.type='playback'; }catch{ /* only some phones have it */ } }
      const up=ctx.resume();                                  // straight away, while the press still counts
      load||=fetch(pack).then(r=>{ if(!r.ok) throw Error('no song'); return r.json(); }).then(j=>{ const s=atob(j.sound), b=new Uint8Array(s.length); for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return new Promise((y,n)=>ctx.decodeAudioData(b.buffer,y,n)); });
      try{ buf=await load; }catch(e){ load=null; throw e; } await up; if(!want) return;
      if(!src){ src=ctx.createBufferSource(); src.buffer=buf; src.loop=true; src.connect(vol); src.start(); } const t=ctx.currentTime; vol.gain.cancelScheduledValues(t); vol.gain.setValueAtTime(vol.gain.value,t); vol.gain.linearRampToValueAtTime(SOFT,t+1.6); },
    pause(){ if(!ctx) return; const t=ctx.currentTime; vol.gain.cancelScheduledValues(t); vol.gain.setValueAtTime(vol.gain.value,t); vol.gain.linearRampToValueAtTime(0,t+.5); clearTimeout(tick); tick=setTimeout(()=>{ if(!want) ctx.suspend(); },560); },
    end(){ clearTimeout(tick); try{ src?.stop(); }catch{ /* never started */ } ctx?.close(); } };
  const player=pack?packed:file;
  const start=async()=>{ want=true; show(!buf&&!el); try{ await player.play(); on=want; show(); }catch{ want=on=false; show(); } }, stop=()=>{ want=on=false; player.pause(); show(); };
  const press=()=>want?stop():start(); button.addEventListener('click',press);
  // she puts the phone away: it goes quiet, and picks up again when she's back
  let back=false; const vis=()=>{ if(document.hidden){ back=want; if(want) stop(); } else if(back){ back=false; start(); } }; document.addEventListener('visibilitychange',vis);
  // the words "Play music" are there on the first screen; after that only the small round button stays
  let io=null; if(top&&window.IntersectionObserver){ io=new IntersectionObserver(e=>button.toggleAttribute('data-first',e[e.length-1].isIntersecting)); io.observe(top); }
  show(); return { press, destroy(){ button.removeEventListener('click',press); document.removeEventListener('visibilitychange',vis); io?.disconnect(); player.end(); } };
}
