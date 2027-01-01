// The music button. It stays silent until it's pressed: browsers insist on that, and so would she.
//   song: the address of a sound file, streamed as it plays          (the website: assets/music/song.mp3)
//   pack: the same file as text, { "sound": "<base64>" }, for the canvas, where sound files can't be attached
//   link: a YouTube or Spotify link. Those only play in their own small player, which has to stay in sight (the website: song.js)
const SOFT=.9;
// a link, turned into the address of the player that can play it; null if it's neither
export function playerFor(link){
  const s=String(link||'').trim(), code=s.match(/^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]{22})$/); let u; if(!s) return null;
  const spotify=(kind,id)=>({ kind:'spotify', src:`https://open.spotify.com/embed/${kind}/${id}` }); if(code) return spotify(code[1],code[2]);
  try{ u=new URL(/^https?:/i.test(s)?s:'https://'+s); }catch{ return null; }
  const host=u.hostname.replace(/^(www|m|music)\./,''), path=u.pathname.split('/').filter(x=>x&&!/^intl-/.test(x)), get=k=>u.searchParams.get(k)||'';
  if(host==='open.spotify.com'){ if(path[0]==='embed') path.shift(); return /^(track|album|playlist|episode|show|artist)$/.test(path[0])&&/^[A-Za-z0-9]{22}$/.test(path[1]||'')?spotify(path[0],path[1]):null; }
  if(!['youtube.com','youtu.be','youtube-nocookie.com'].includes(host)) return null;
  const id=host==='youtu.be'?path[0]:/^(shorts|embed|live|v)$/.test(path[0])?path[1]:get('v'), list=get('list'), q=new URLSearchParams({ autoplay:1, loop:1, playsinline:1, rel:0 });
  const t=(get('t')||get('start')).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/), from=t?(+t[1]||0)*3600+(+t[2]||0)*60+(+t[3]||0):0; if(from) q.set('start',from);
  if(/^[\w-]{11}$/.test(id||'')){ q.set('playlist',id); return { kind:'youtube', src:`https://www.youtube.com/embed/${id}?${q}` }; }        // one video only repeats as a list of itself
  if(/^[\w-]{12,}$/.test(list)){ q.set('list',list); return { kind:'youtube', src:`https://www.youtube.com/embed/videoseries?${q}` }; }
  return null;
}
export function music({ button, song, pack, link, top, page }={}){
  const other=playerFor(link); if(link&&!other) console.warn('song.js: that is not a full YouTube or Spotify link, so the sound file plays instead:',link);
  if(!button||!(song||pack||other)) return { destroy(){} };
  let on=false, want=false, el=null, tick=0, ctx=null, vol=null, src=null, buf=null, load=null;
  const show=wait=>{ button.toggleAttribute('data-on',on); button.toggleAttribute('data-wait',!!wait); button.setAttribute('aria-label',on?(other?'Close the player':'Pause music'):'Play music'); };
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
  // ---- someone else's player, in a small card
  let card=null; const theirs={ async play(){ if(card) return; card=document.createElement('div'); card.className='tune-card '+other.kind;
      if(other.kind==='youtube'&&location.protocol==='file:'){ const p=document.createElement('p'); p.textContent='YouTube only plays once this page is online. Opened straight from a folder, it can’t.'; card.append(p); }
      else { const f=document.createElement('iframe'); f.title=other.kind==='youtube'?'YouTube player':'Spotify player'; f.allow='autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture'; f.referrerPolicy='strict-origin-when-cross-origin'; f.src=other.src; card.append(f); }
      button.after(card); page?.setAttribute('data-player',other.kind); },
    pause(){ card?.remove(); card=null; page?.removeAttribute('data-player'); }, end(){ this.pause(); } };
  const player=other?theirs:pack?packed:file;
  const start=async()=>{ want=true; show(!other&&!buf&&!el); try{ await player.play(); on=want; show(); }catch{ want=on=false; show(); } }, stop=()=>{ want=on=false; player.pause(); show(); };
  const press=()=>want?stop():start(); button.addEventListener('click',press);
  // she puts the phone away: it goes quiet, and picks up again when she's back
  let back=false; const vis=()=>{ if(other) return; if(document.hidden){ back=want; if(want) stop(); } else if(back){ back=false; start(); } }; document.addEventListener('visibilitychange',vis);
  // the words "Play music" are there on the first screen; after that only the small round button stays
  let io=null; if(top&&window.IntersectionObserver){ io=new IntersectionObserver(e=>button.toggleAttribute('data-first',e[e.length-1].isIntersecting)); io.observe(top); }
  show(); return { press, destroy(){ button.removeEventListener('click',press); document.removeEventListener('visibilitychange',vis); io?.disconnect(); player.end(); } };
}
