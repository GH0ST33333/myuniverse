// How each flower is put together: where every petal sits, how it bends when open and when closed, and what grows in the middle.
// Angles are from the flower's axis: 0 points at you, PI/2 lies flat, more than that curls away.
const GA=2.39996323, mix=(a,b,t)=>a+(b-a)*t, cl=x=>Math.max(0,Math.min(1,x)), ss=(a,b,x)=>{ const t=cl((x-a)/(b-a)); return t*t*(3-2*t); };
const midR=(p,at=.62,n=24)=>{ let r=p.r0; for(let i=0;i<n;i++){ const s=(i+.5)/n*at; r+=Math.sin(p.b+(p.m-p.b)*ss(0,.55,s)+p.t*Math.pow(ss(.45,1,s),1.4))*p.len*at/n; } return Math.max(.03,r); };
// petal defaults: closed = a bud
const P=(o)=>({ phi:0,f:1,delay:0, len:.8,hw:.3,r0:.04,z0:0, b:1,m:1.4,t:0,k:1, cb:.17,cm:-.02,ct:-.24,wrap:1, vm:.6,pb:2,pc:.5,wb:.35, ra:0,rf:5,td:0,tn:3, fold:0,roll:0,hue:0,br:1, ...o });
export const ORDER=['anemone','rose','cosmos','dahlia','sunflower','lotus','daisy','poppy','peony','ranunculus','cornflower'];
export function build(name,R){
  const p=[], c=[]; let dome=null, ao=[.45,0,.45,1]; const j=(a)=>(R()-.5)*2*a, ring=(n,off,fn)=>{ for(let i=0;i<n;i++) p.push(P({ phi:off+i/n*6.28319+j(.035), ...fn(i) })); };
  const st=(o)=>c.push({ x:0,y:0,z:0, tilt:0,phi:0, len:.1,rad:.012, type:0,hue:R(), ...o }); // centre pieces
  const spiral=(n,rad,z,fn)=>{ for(let i=0;i<n;i++){ const q=Math.sqrt((i+.5)/n), a=i*GA; st({ x:Math.cos(a)*q*rad,y:Math.sin(a)*q*rad,z:z(q),phi:a,tilt:q*.35, ...fn(q,i) }); } };
  switch(name){
    case 'anemone': ao=[.42,.02,.42,1];
      ring(4,.30,()=>({ f:1,len:.98+j(.03),hw:.50,r0:.05,b:1.02,m:1.48+j(.05),t:-.06+j(.14),k:.55,vm:.64,pb:2.3,pc:.52,wb:.26,ra:.040,rf:4,td:.05,tn:2,roll:.05 }));
      ring(4,1.09,()=>({ f:.4,len:.86+j(.04),hw:.43,r0:.05,z0:.02,b:.92,m:1.36+j(.06),t:.02+j(.14),k:.62,vm:.62,pb:2.3,pc:.52,wb:.26,ra:.038,rf:4,td:.05,tn:2,roll:-.05 }));
      dome={ r:.150,h:.125,z:.055,type:1 };
      for(let i=0;i<96;i++){ const a=i*GA, q=R(); st({ x:Math.cos(a)*.115,y:Math.sin(a)*.115,z:.055,phi:a+j(.2),tilt:mix(.70,1.36,q),len:mix(.13,.29,q)+j(.02),rad:.0235,type:1,hue:R()<.20?1:R()*.35 }); } break;
    case 'rose': { ao=[.22,.22,.92,.80]; const n=33; for(let i=0;i<n;i++){ const f=i/(n-1), g=Math.pow(f,1.20); const q=P({ phi:i*GA+j(.14),f,delay:(1-f)*.35,len:mix(.50,.93,Math.pow(f,.85))+j(.03)*f,hw:mix(.15,.66,Math.pow(f,.60)),r0:mix(.004,.050,f),z0:mix(.16,0,f),b:mix(.05,.58,g),m:mix(.11,1.20,g)+j(.07)*f,t:mix(-.20,.80,Math.pow(f,1.6))+j(.16)*f,vm:.66,pb:2.7,pc:.50,wb:.50,ra:mix(.002,.050,Math.pow(f,1.5)),rf:2.5+R()*2,hue:mix(-1,1,f),roll:j(.07) }); q.k=mix(.98/midR(q,.70),.30,ss(.42,1,f)); p.push(q); } } break;
    case 'cosmos': ao=[.45,.0,.38,1];
      ring(8,.2,(i)=>({ f:i%2,len:.94+j(.03),hw:.345,r0:.055,z0:(i%2)*.016,br:i%2?1.05:.93,b:1.30,m:1.49+j(.05),t:.03+j(.12),k:.55,cb:.14,vm:.72,pb:2.6,pc:2.50,wb:.20,ra:.020,rf:4,td:.075,tn:4,roll:.15 }));
      dome={ r:.130,h:.060,z:.030,type:3 }; spiral(74,.150,q=>.075-.03*q*q,(q)=>({ tilt:q*.75,len:mix(.050,.085,R())*(q>.6?1.25:1),rad:.0165,type:q>.62&&R()<.6?1:0,hue:R()*.7+(q>.6?.3:0) })); break;
    case 'dahlia': { ao=[.36,.20,.76,1]; const n=82; for(let i=0;i<n;i++){ const f=i/(n-1); p.push(P({ phi:i*GA+j(.05),f,delay:(1-f)*.30,len:mix(.14,.70,Math.pow(f,.72)),hw:mix(.050,.205,Math.pow(f,.62)),r0:mix(.015,.33,Math.pow(f,.95)),z0:.20*Math.pow(1-f,1.15),b:mix(.18,1.34,Math.pow(f,.62)),m:mix(.05,1.66,Math.pow(f,.60)),t:mix(-.45,.16,ss(0,.30,f))+j(.05),k:mix(9,2.3,Math.pow(f,.5)),cm:-.05,vm:.50,pb:1.8,pc:.86,wb:.52,fold:mix(.010,.022,f),hue:f<.16?-1:mix(-.4,1,f),br:mix(.90,1.05,f) })); } } break;
    case 'sunflower': ao=[.42,.0,.38,1];
      ring(17,0,()=>({ f:1,len:.585+j(.035),hw:.120,r0:.385,z0:-.02,b:1.44,m:1.60+j(.07),t:-.10+j(.14),k:2.0,cb:.35,cm:-.25,ct:-.5,wrap:.4,vm:.44,pb:1.55,pc:.98,wb:.55,fold:.010,roll:j(.16),br:.88 }));
      ring(17,.185,()=>({ f:.5,len:.545+j(.04),hw:.118,r0:.385,z0:.0,b:1.32,m:1.48+j(.07),t:-.02+j(.16),k:2.2,cb:.35,cm:-.25,ct:-.5,wrap:.4,vm:.44,pb:1.55,pc:.98,wb:.55,fold:.010,roll:j(.16),br:1.0 }));
      ring(12,.07,()=>({ f:0,len:.455+j(.04),hw:.108,r0:.385,z0:.02,b:1.12,m:1.32+j(.08),t:.10+j(.16),k:2.4,cb:.35,cm:-.25,ct:-.5,wrap:.4,vm:.46,pb:1.55,pc:.98,wb:.55,fold:.010,roll:j(.16),br:1.08 }));
      dome={ r:.430,h:.050,z:.010,type:2 }; spiral(470,.420,q=>.055-.035*q*q+(q>.66?.012:0),(q)=>({ tilt:q*.5+j(.12),len:q>.66?mix(.045,.080,R()):mix(.020,.030,1-q),rad:q>.66?.0165:.0135,type:q>.68&&R()<.55?1:0,hue:q>.62?mix(.45,1,R()):q*.28 })); break;
    case 'lotus': ao=[.34,.06,.58,1];
      ring(9,.0,()=>({ f:1,len:.96+j(.03),hw:.205,r0:.05,z0:-.03,b:1.34,m:1.56+j(.05),t:-.10+j(.10),k:1.9,vm:.47,pb:1.7,pc:.88,wb:.42,fold:.014,hue:.9,br:.86 }));
      ring(9,.35,()=>({ f:.7,len:.90+j(.03),hw:.198,r0:.05,z0:.0,b:1.05,m:1.34+j(.05),t:-.05+j(.10),k:2.1,vm:.47,pb:1.7,pc:.88,wb:.42,fold:.014,hue:.4,br:.98 }));
      ring(8,.12,()=>({ f:.4,len:.79+j(.03),hw:.180,r0:.05,z0:.02,b:.78,m:1.07+j(.05),t:.02+j(.10),k:2.4,vm:.48,pb:1.7,pc:.88,wb:.42,fold:.014,hue:0,br:1.04 }));
      ring(6,.60,()=>({ f:.1,len:.55+j(.03),hw:.140,r0:.06,z0:.04,b:.62,m:.90+j(.06),t:.10+j(.12),k:3.0,vm:.50,pb:1.8,pc:.80,wb:.45,fold:.012,hue:-.6,br:1.06 }));
      dome={ r:.090,h:.050,z:.030,type:3 }; for(let i=0;i<78;i++){ const q=Math.sqrt((i+.5)/78), a=i*GA; st({ x:Math.cos(a)*q*.10,y:Math.sin(a)*q*.10,z:.05,phi:a+j(.15),tilt:mix(.05,.86,q)+j(.08),len:mix(.20,.40,q)+j(.03),rad:.0190,type:2,hue:mix(.1,1,q)*(.6+.4*R()) }); } break;
    case 'daisy': ao=[.50,.0,.30,1];
      ring(16,0,()=>({ f:1,len:.700+j(.03),hw:.108,r0:.255,z0:-.012,b:1.47,m:1.60+j(.05),t:-.02+j(.10),k:1.9,cb:.35,cm:-.22,ct:-.5,wrap:.4,vm:.62,pb:3.1,pc:.50,wb:.50,td:.022,tn:2,roll:j(.12),br:.92 }));
      ring(16,.196,()=>({ f:0,len:.675+j(.03),hw:.108,r0:.255,z0:.012,b:1.34,m:1.48+j(.05),t:.02+j(.10),k:2.1,cb:.35,cm:-.22,ct:-.5,wrap:.4,vm:.62,pb:3.1,pc:.50,wb:.50,td:.022,tn:2,roll:j(.12) }));
      dome={ r:.285,h:.120,z:.000,type:3 }; spiral(330,.280,q=>.118*Math.sqrt(Math.max(0,1-q*q*.86))+.004,(q)=>({ tilt:q*1.05,len:mix(.018,.030,R())*(q>.8?1.3:1),rad:.0150,type:0,hue:mix(.15,.95,q)*(.75+.25*R()) })); break;
    case 'poppy': ao=[.34,.0,.55,1];
      ring(5,.1,()=>({ f:1,len:1.00+j(.03),hw:.640,r0:.04,b:1.06,m:1.46+j(.05),t:-.08+j(.12),k:.45,vm:.66,pb:2.9,pc:.48,wb:.30,ra:.052,rf:6+R()*3,td:.020,tn:6,roll:.06,br:.90 }));
      ring(4,.75,()=>({ f:.3,len:.80+j(.04),hw:.560,r0:.04,z0:.02,b:.70,m:1.05+j(.06),t:.22+j(.12),k:.95,vm:.66,pb:2.9,pc:.48,wb:.30,ra:.052,rf:6+R()*3,td:.020,tn:6,roll:-.05,br:1.04 }));
      dome={ r:.118,h:.150,z:.030,type:4 }; for(let i=0;i<150;i++){ const a=i*GA,q=R(); st({ x:Math.cos(a)*.085,y:Math.sin(a)*.085,z:.04,phi:a+j(.2),tilt:mix(.45,1.25,q)+j(.08),len:mix(.18,.33,R()),rad:.0180,type:1,hue:R()<.26?1:R()*.25 }); } break;
    case 'peony': { ao=[.26,.16,.84,1]; const pe=(o)=>({ vm:.66+j(.04),pb:2.8,pc:.48,wb:.30,ra:.062+j(.018),rf:3.2+R()*2.6,td:.050+j(.025),tn:R()<.5?3:4,roll:j(.22),...o });
      ring(9,.0,()=>pe({ f:1,len:1.00+j(.06),hw:.430,r0:.05,b:1.05,m:1.44+j(.10),t:.06+j(.22),k:.75,hue:1,br:.92 }));
      ring(9,.35,()=>pe({ f:.8,len:.90+j(.07),hw:.370,r0:.05,z0:.01,b:.86,m:1.22+j(.13),t:-.02+j(.24),k:1.3,delay:.08,hue:.6,br:.98 }));
      ring(9,.1,()=>pe({ f:.6,len:.82+j(.07),hw:.330,r0:.05,z0:.02,b:.78,m:1.02+j(.13),t:-.10+j(.24),k:1.9,delay:.15,hue:.2,br:1.02 }));
      ring(9,.5,()=>pe({ f:.4,len:.72+j(.07),hw:.290,r0:.05,z0:.02,b:.70,m:.84+j(.12),t:-.26+j(.26),k:2.4,delay:.20,hue:-.2,br:1.04 }));
      ring(8,.2,()=>pe({ f:.2,len:.60+j(.07),hw:.240,r0:.06,z0:.03,b:.66,m:.72+j(.12),t:-.44+j(.28),k:2.9,delay:.25,hue:-.7,br:1.06 }));
      dome={ r:.080,h:.060,z:.030,type:3 }; for(let i=0;i<105;i++){ const q=Math.sqrt((i+.5)/105), a=i*GA; st({ x:Math.cos(a)*q*.09,y:Math.sin(a)*q*.09,z:.05,phi:a+j(.3),tilt:mix(.05,.80,q)+j(.14),len:mix(.20,.33,R()),rad:.0165,type:2,hue:R() }); } } break;
    case 'ranunculus': { ao=[.22,.42,.97,.90]; const n=92; for(let i=0;i<n;i++){ const f=i/(n-1), g=Math.pow(f,.80); const q=P({ phi:i*GA+j(.10),f,delay:(1-f)*.35,len:mix(.10,1.05,g)+j(.02)*f,hw:mix(.060,.520,Math.pow(f,.70)),r0:.012,z0:.22*Math.pow(1-f,1.2),b:mix(1.05,1.44,f),m:mix(.60,1.42,Math.pow(f,.85))+j(.03),t:mix(-1.05,-.22,Math.pow(f,.9))+j(.06),vm:.72,pb:3.0,pc:.48,wb:.42,ra:mix(.0,.014,f),rf:2+R()*2,hue:f<.42?-(1-f/.42):(f-.42)/.58,roll:j(.05),br:1+j(.05) }); q.k=mix(.98/midR(q,.75),.60/midR(q,.75),f); p.push(q); } dome={ r:.050,h:.055,z:.215,type:5 }; } break;
    case 'cornflower': ao=[.45,.0,.45,1];
      ring(13,.0,()=>({ f:1,len:.86+j(.04),hw:.300,r0:.10,b:1.22,m:1.50+j(.07),t:.02+j(.12),k:1.7,cb:.12,vm:.80,pb:3.0,pc:2.92,wb:.13,td:.44,tn:5,roll:j(.14),br:.92 }));
      ring(10,.25,()=>({ f:.3,len:.70+j(.05),hw:.255,r0:.10,z0:.03,b:.94,m:1.24+j(.08),t:.06+j(.14),k:2.0,cb:.12,vm:.80,pb:3.0,pc:2.92,wb:.13,td:.46,tn:5,roll:j(.14),br:1.05 }));
      dome={ r:.060,h:.050,z:.020,type:6 }; for(let i=0;i<62;i++){ const q=Math.sqrt((i+.5)/62), a=i*GA; st({ x:Math.cos(a)*q*.075,y:Math.sin(a)*q*.075,z:.03,phi:a+j(.25),tilt:mix(.04,1.18,q)+j(.10),len:mix(.24,.43,R()),rad:.0150,type:3,hue:R()<.40?1:R()*.5 }); } break;
  }
  const gloss={ poppy:.16,rose:.50,peony:.42,ranunculus:.50,anemone:.75,cosmos:.70,dahlia:.80,daisy:.60,sunflower:.80,lotus:1.1,cornflower:.80 }[name]??1; return { petals:p, centre:c, dome, ao, gloss };
}
// colours for the middles: base, tip, accent (linear-ish)
export const MID={ anemone:[[.010,.012,.050],[.018,.022,.090],[.85,.42,.10]], rose:[[.4,.1,.1],[.5,.2,.1],[1,.6,.2]], cosmos:[[.55,.20,.01],[.95,.52,.02],[1.,.70,.08]], dahlia:[[.5,.2,.1],[.9,.5,.2],[1,.7,.3]], sunflower:[[.012,.005,.003],[.034,.012,.004],[.66,.22,.012]], lotus:[[.78,.20,.004],[1.,.40,.008],[1.,.62,.06]], daisy:[[.50,.16,.003],[.92,.40,.006],[1.,.58,.03]], poppy:[[.012,.005,.014],[.030,.010,.032],[.78,.48,.06]], peony:[[.70,.22,.006],[1.,.42,.012],[1.,.64,.09]], ranunculus:[[.03,.06,.01],[.08,.14,.02],[.4,.5,.1]], cornflower:[[.045,.012,.24],[.10,.018,.42],[.95,.66,.50]] };
