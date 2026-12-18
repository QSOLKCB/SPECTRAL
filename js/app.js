/* SPDX-License-Identifier: MIT */
globalThis.SpectralMIDI = Object.freeze({decode: function decodeMidi(data){
  if(!data||data.length!==3||!Array.from(data).every(x=>Number.isInteger(x)&&x>=0&&x<=255)||data[1]>127||data[2]>127)return null;
  const kind=data[0]&240,channel=data[0]&15,a=data[1],b=data[2];
  if(kind===144&&b>0)return{type:"on",channel,note:a,velocity:b/127};
  if(kind===128||kind===144)return{type:"off",channel,note:a};
  if(kind===176)return{type:"cc",channel,controller:a,value:b};
  if(kind===224){const raw=a+128*b;return{type:"bend",channel,cents:200*(raw-8192)/(raw>=8192?8191:8192)};}
  return null;
}});
globalThis.SpectralMIDILearn = (function learner(targets){
  const allowed=new Set(targets),bindings=new Map();let armed=null;
  const key=(port,channel,cc)=>JSON.stringify([port,channel,cc]);
  function arm(target){if(!allowed.has(target))throw Error("Invalid MIDI target");armed=target;}
  function cancel(){armed=null;}
  function clear(){bindings.clear();cancel();}
  function valid(port,channel,cc,target){return typeof port==="string"&&port.length>0&&port.length<=512&&Number.isInteger(channel)&&channel>=0&&channel<=15&&Number.isInteger(cc)&&cc>=0&&cc<=127&&![64,120,123].includes(cc)&&allowed.has(target);}
  function remove(port,channel,cc){return bindings.delete(key(port,channel,cc));}
  function restore(profile){if(!profile||profile.schema!=="spectral.midi.v1"||!Array.isArray(profile.bindings)||profile.bindings.length>512)throw Error("Invalid MIDI profile");const next=new Map();for(const b of profile.bindings){if(!b||!valid(b.port,b.channel,b.cc,b.target))throw Error("Invalid MIDI binding");const id=key(b.port,b.channel,b.cc);if(next.has(id))throw Error("Duplicate MIDI binding");next.set(id,{port:b.port,channel:b.channel,cc:b.cc,target:b.target});}clear();for(const [id,b]of next)bindings.set(id,b);}
  function snapshot(){return{schema:"spectral.midi.v1",bindings:[...bindings.values()].map(v=>({...v}))};}
  function route(port,channel,cc){
    if(typeof port!=="string"||!Number.isInteger(channel)||channel<0||channel>15||!Number.isInteger(cc)||cc<0||cc>127||[64,120,123].includes(cc))return null;
    const id=key(port,channel,cc);
    if(armed!==null){const target=armed;if(!valid(port,channel,cc,target)||(!bindings.has(id)&&bindings.size>=512))return null;armed=null;bindings.set(id,{port,channel,cc,target});return {target,learned:true};}
    const entry=bindings.get(id);
    return entry?{target:entry.target,learned:false}:null;
  }
  return Object.freeze({arm,cancel,clear,route,remove,restore,snapshot,armed:()=>armed,entries:()=>[...bindings.values()].map(v=>({...v}))});
});
globalThis.SpectralPickup = (function pickup(){
  const states=new Map();
  function invalidate(target,except){for(const [key,state]of states)if(state.target===target&&key!==except)states.delete(key);}
  function accept(key,v,current,target=key){
    const prior=states.get(key),last=prior?.target===target?prior:null;
    const acquired=Boolean(last?.acquired||Math.abs(v-current)<=1||(last&&(last.value-current)*(v-current)<=0));
    states.set(key,{target,value:v,acquired});
    return acquired;
  }
  return Object.freeze({reset:()=>states.clear(),invalidate,accept});
});
globalThis.SpectralGenerative = (function generative(Q,T,E){
 "use strict";
 const scales=Object.freeze({minor:Object.freeze([0,2,3,5,7,8,10]),phrygian:Object.freeze([0,1,3,5,7,8,10]),pentatonic:Object.freeze([0,3,5,7,10]),chromatic:Object.freeze([0,1,2,3,4,5,6,7,8,9,10,11])});
 const defaults=Object.freeze({enabled:false,seed:420,scale:"minor",density:.8,divA:3,divB:4,divC:2,rateA:.31,rateB:.23,rateC:.37,percussion:true});
 function validate(c){
   if(!c||typeof c.enabled!=="boolean"||typeof c.percussion!=="boolean"||!Number.isInteger(c.seed)||c.seed<0||c.seed>4294967295||!Object.hasOwn(scales,c.scale)||!Number.isFinite(c.density)||c.density<0||c.density>1)throw Error("Invalid generative configuration");
   for(const lane of ["A","B","C"])if(!Number.isInteger(c["div"+lane])||c["div"+lane]<1||c["div"+lane]>8||!Number.isFinite(c["rate"+lane])||Math.abs(c["rate"+lane])>2)throw Error("Invalid generative lane "+lane);
   return Object.fromEntries(Object.keys(defaults).map(k=>[k,c[k]]));
 }
 function sample(p,u){let sum=0;for(let i=0;i<p.length;i++){sum+=p[i];if(u<sum)return i;}return p.findLastIndex(x=>x>0);}
 function create(seed){
   if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error("Invalid generative seed");
   const random=["A","B","C"].map((_,i)=>Q.random((seed^Math.imul(i+1,0x9e3779b9))>>>0));
   let a=Q.gate(Q.reset(),"H"),b=T.gate(T.basis(),"F"),c=E.basis();const steps=[0,0,0];
   function step(lane,dt,root,velocity,config){
     const cfg=validate(config),i=["A","B","C"].indexOf(lane);
     if(cfg.seed!==seed||i<0||!Number.isFinite(dt)||dt<=0||dt>1.5||!Number.isInteger(root)||root<0||root>127||!Number.isFinite(velocity)||velocity<0||velocity>1)throw Error("Invalid generative step");
     const k=steps[i]++,rng=random[i];let outcome,probability,note=null,drum=null,p;
     if(lane==="A"){
       a=Q.evolve(a,[0,cfg.rateA,0],dt);const zero=Q.probability(a);p=[zero,1-zero];outcome=sample(p,rng());probability=p[outcome];note=root+(outcome?-5:-12);
     }else if(lane==="B"){
       b=T.evolve(b,k%2?1:5,cfg.rateB,dt);p=T.probabilities(b);outcome=sample(p,rng());probability=p[outcome];
       const scale=scales[cfg.scale],degree=(Math.floor(k/4)+outcome*2)%scale.length;note=root+scale[degree]+(Math.floor(k/16)%2)*12;
     }else{
       c=E.evolve(c,"XX",cfg.rateC,dt);c=E.evolve(c,"IY",cfg.rateC*.6180339887498949,dt);
       const m=E.measure(c,"AB","Z",rng());c=m.state;outcome=m.outcome;probability=m.probability;drum=["kick","hat","snare","tom"][outcome];
     }
     const active=rng()<cfg.density&&(lane!=="C"||cfg.percussion);
     if(note!==null){while(note<0)note+=12;while(note>127)note-=12;}
     return {lane,step:k,outcome,probability,note,drum,active,velocity:velocity*(lane==="A"?.8:lane==="B"?.65:.7)};
   }
   function snapshot(){return {steps:steps.slice(),qubit:a.slice(),qutrit:b.slice(),pair:c.slice()};}
   return Object.freeze({step,snapshot,stepCount(lane){const i=["A","B","C"].indexOf(lane);if(i<0)throw Error("Invalid lane");return steps[i];}});
 }
 function due(next,now,interval){
   if(!Number.isFinite(now)||!Number.isFinite(interval)||interval<=0||next!==null&&!Number.isFinite(next))throw Error("Invalid grid");
   if(next!==null&&now<next)return null;
   const skipped=next===null?0:Math.floor((now-next)/interval);
   return {next:next===null?now+interval:next+(skipped+1)*interval,skipped};
 }
 return Object.freeze({scales,defaults,validate,create,due});
})(globalThis.SpectralQuantum,globalThis.SpectralQutrit,globalThis.SpectralPair);
globalThis.SpectralComposer = (function composer(Q,G){
 "use strict";
 const PPQN=840,rate=22050,lanes=["A","B","C"],waves=["sine","triangle","sawtooth","square"],drums=["kick","hat","snare","tom"],drumNotes={kick:36,hat:42,snare:38,tom:45};
 const defaults=Object.freeze({root:62,bars:8,progression:"cycle",variation:.25,accent:.4,mix:Object.freeze({A:Object.freeze({wave:"triangle",attack:.01,decay:.12,sustain:.65,release:.08,volume:.7,pan:-.2,mute:false,solo:false}),B:Object.freeze({wave:"sine",attack:.025,decay:.2,sustain:.7,release:.2,volume:.65,pan:.25,mute:false,solo:false}),C:Object.freeze({wave:"sine",attack:.003,decay:.12,sustain:0,release:.03,volume:.65,pan:0,mute:false,solo:false})})});
 const num=(x,lo,hi)=>typeof x==="number"&&Number.isFinite(x)&&x>=lo&&x<=hi;
 function validateSettings(c){
  if(!c||!Number.isInteger(c.root)||c.root<0||c.root>127||![4,8,16].includes(c.bars)||!["cycle","pedal","descent"].includes(c.progression)||!num(c.variation,0,1)||!num(c.accent,0,1))throw Error("Invalid composer settings");
  const mix={};for(const l of lanes){const m=c.mix?.[l];if(!m||!waves.includes(m.wave)||!num(m.attack,.001,.5)||!num(m.decay,.005,1)||!num(m.sustain,0,1)||!num(m.release,.005,.5)||!num(m.volume,0,1)||!num(m.pan,-1,1)||typeof m.mute!=="boolean"||typeof m.solo!=="boolean")throw Error("Invalid composer mixer "+l);
   mix[l]={wave:m.wave,attack:m.attack,decay:m.decay,sustain:m.sustain,release:m.release,volume:m.volume,pan:m.pan,mute:m.mute,solo:m.solo};}
  return {root:c.root,bars:c.bars,progression:c.progression,variation:c.variation,accent:c.accent,mix};
 }
 function config(c){if(!c||!Number.isInteger(c.bpm)||c.bpm<40||c.bpm>240||!num(c.gate,.1,.9))throw Error("Invalid composer tempo/gate");return {settings:validateSettings(c.settings),generator:{...G.validate(c.generator),enabled:true},bpm:c.bpm,gate:c.gate};}
 function audible(mix,l){return !mix[l].mute&&(!lanes.some(k=>mix[k].solo)||mix[l].solo);}
 function build(raw){
  const c=config(raw),s=c.settings,g=c.generator,scale=G.scales[g.scale],engine=G.create(g.seed),random=Q.random((g.seed^0xa513f0e3)>>>0),events=[],arrangement=[],motif=[];
  const sections=["intro","verse","chorus","breakdown"],progressions={cycle:[0,5,2,6],pedal:[0,0,3,0],descent:[0,6,5,4]};
  const tickEnd=s.bars*4*PPQN;
  const degreeNote=(degree,oct=0)=>{let n=s.root+scale[((degree%scale.length)+scale.length)%scale.length]+12*Math.floor(degree/scale.length)+12*oct;while(n<0)n+=12;while(n>127)n-=12;return n;};
  for(let bar=0;bar<s.bars;bar++){
   const section=sections[Math.floor(4*bar/s.bars)],degree=progressions[s.progression][bar%4]%scale.length;
   arrangement.push({bar:bar+1,section,degree:degree+1,root:degreeNote(degree)});
   for(const l of lanes){
    const div=g["div"+l],interval=PPQN/div,nsteps=4*div;
    for(let j=0;j<nsteps;j++){
     const tick=bar*4*PPQN+j*interval,ev=engine.step(l,60/c.bpm/div,degreeNote(degree),1,g);
     const accent=random()<s.accent&&(j%div===0||j%2===0),vary=random()<s.variation;
     let melodicOffset=ev.outcome*2+(Math.floor(j/4)%scale.length);
     if(l==="B"){if(bar===0)motif[j]=melodicOffset;else if(section==="chorus")melodicOffset=motif[j]+(vary?1:0);}
     const sectionRest=section==="intro"&&l==="C"&&j%2!==0||section==="breakdown"&&l==="B"&&j%2!==0;
     if(!ev.active||sectionRest)continue;
     const duration=Math.max(1,Math.round(interval*c.gate)),velocity=Math.min(127,Math.max(1,Math.round(127*ev.velocity*(accent?1.2:.82)*(section==="intro"?.8:1))));
     if(l==="C")events.push({tick,duration,lane:l,drum:ev.drum,note:drumNotes[ev.drum],velocity,outcome:ev.outcome,accent});
     else{
      const pitches=l==="A"?[degreeNote(degree+(ev.outcome?4:0),-1)]:section==="chorus"&&j%div===0?[degreeNote(degree+melodicOffset),degreeNote(degree),degreeNote(degree+2),degreeNote(degree+4)]:[degreeNote(degree+melodicOffset)];
      for(const note of new Set(pitches))events.push({tick,duration,lane:l,note,velocity,outcome:ev.outcome,accent});
     }
    }
   }
  }
  events.sort((a,b)=>a.tick-b.tick||lanes.indexOf(a.lane)-lanes.indexOf(b.lane)||a.note-b.note);
  return {schema:"spectral.composition.v1",config:c,ppqn:PPQN,ticks:tickEnd,arrangement,motif,events};
 }
 function replay(plan){
  if(!plan||plan.schema!=="spectral.composition.v1")throw Error("Invalid composition");
  const p=build(plan.config);
  function equal(a,b){
   if(a===b)return true;if(a===null||b===null||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
   const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  }
  if(!equal(p,plan))throw Error("Composition differs from seeded replay");
  return p;
 }
 function vlq(n){if(!Number.isInteger(n)||n<0||n>0xfffffff)throw Error("Invalid MIDI delta");const b=[n&127];while((n>>>=7))b.unshift((n&127)|128);return b;}
 function midi(plan){
  const p=replay(plan),out=[],ascii=s=>[...s].map(x=>x.charCodeAt(0)),be=(n,bytes)=>Array.from({length:bytes},(_,i)=>(n>>>((bytes-i-1)*8))&255);
  const chunk=(name,data)=>{out.push(...ascii(name),...be(data.length,4));for(const v of data)out.push(v);};
  chunk("MThd",[0,1,0,4,...be(PPQN,2)]);
  const tempo=Math.round(60000000/p.config.bpm);
  chunk("MTrk",[0,255,81,3,...be(tempo,3),0,255,88,4,4,2,24,8,...vlq(p.ticks),255,47,0]);
  const programs={sine:80,triangle:81,sawtooth:81,square:80};
  for(const [i,l]of lanes.entries()){
   const ch=i===2?9:i,m=p.config.settings.mix[l],data=[0,0xff,3,1,l.charCodeAt(0)],queue=[];
   if(l!=="C")data.push(0,0xc0|ch,programs[m.wave]);
   data.push(0,0xb0|ch,7,Math.round(m.volume*127),0,0xb0|ch,10,Math.round((m.pan+1)*63.5));
   if(audible(p.config.settings.mix,l))for(const e of p.events)if(e.lane===l){queue.push({t:e.tick,order:1,bytes:[0x90|ch,e.note,e.velocity]},{t:e.tick+e.duration,order:0,bytes:[0x80|ch,e.note,0]});}
   queue.sort((a,b)=>a.t-b.t||a.order-b.order);let prev=0;for(const e of queue){data.push(...vlq(e.t-prev),...e.bytes);prev=e.t;}data.push(...vlq(p.ticks-prev),255,47,0);chunk("MTrk",data);
  }
  return new Uint8Array(out);
 }
 function render(plan,lane="mix"){
  const p=replay(plan);if(!["mix",...lanes].includes(lane))throw Error("Invalid stem");
  const mix=p.config.settings.mix,secondsPerTick=60/p.config.bpm/PPQN,frames=Math.ceil((p.ticks*secondsPerTick+.5)*rate);
  if(frames>rate*97)throw Error("Composition frame cap");
  const left=new Float32Array(frames),right=new Float32Array(frames);
  const tau=2*Math.PI,amp=.16;
  for(const e of p.events){
   if((lane!=="mix"&&e.lane!==lane)||!audible(mix,e.lane))continue;
   const m=mix[e.lane],start=Math.round(e.tick*secondsPerTick*rate),gate=e.duration*secondsPerTick,drum=e.lane==="C",length=drum?Math.min(.5,m.attack+m.decay+m.release):gate+m.release;
   const n=Math.min(frames-start,Math.ceil(length*rate)),vel=e.velocity/127*m.volume*amp,lg=Math.sqrt((1-m.pan)/2),rg=Math.sqrt((1+m.pan)/2);
   const f=440*2**((e.note-69)/12),partial=m.wave==="sine"?[1]:m.wave==="triangle"?[1,0,-1/9,0,1/25]:m.wave==="square"?[1,0,1/3,0,1/5]:[1,.5,1/3,.25,.2];
   const attack=t=>Math.min(1,t/m.attack),env=t=>t<m.attack?attack(t):t<m.attack+m.decay?1-(1-m.sustain)*(t-m.attack)/m.decay:m.sustain;
   const endLevel=env(gate);let noise=(p.config.generator.seed^Math.imul(e.tick+1,0x45d9f3b)^e.note)>>>0,phase=0;
   for(let j=0;j<n;j++){
    const t=j/rate;let v=0;
    if(drum){noise=(Math.imul(noise,1664525)+1013904223)>>>0;const nz=noise/2147483648-1,hi=e.drum==="kick"?130:230,lo=e.drum==="kick"?42:85;phase+=tau*(lo+(hi-lo)*Math.exp(-t*30))/rate;
     v=(e.drum==="hat"?nz:e.drum==="snare"?.8*nz+.2*Math.sin(phase):Math.sin(phase))*attack(t)*Math.exp(-t/Math.max(.005,m.decay*.35))*Math.max(0,1-t/length);
    }else{
     for(let h=0;h<partial.length;h++)if(partial[h]&&f*(h+1)<rate*.47)v+=partial[h]*Math.sin(tau*f*(h+1)*t);
     v*=.5*(t<gate?env(t):endLevel*Math.max(0,1-(t-gate)/m.release));
    }
    left[start+j]+=v*vel*lg;right[start+j]+=v*vel*rg;
   }
  }
  return {left,right,rate,frames};
 }
 function wav(plan,lane){
  const {left,right,rate,frames}=render(plan,lane);
  // Composition stems can exceed the live recorder's 30-second cap.
  const b=new ArrayBuffer(44+frames*4),d=new DataView(b),str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
  str(0,"RIFF");d.setUint32(4,36+frames*4,true);str(8,"WAVE");str(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,frames*4,true);
  const pcm=x=>Math.round(Math.max(-1,Math.min(1,x))*(x<0?32768:32767));
  for(let i=0;i<frames;i++){d.setInt16(44+4*i,pcm(left[i]),true);d.setInt16(46+4*i,pcm(right[i]),true);}return b;
 }
 return Object.freeze({defaults,validateSettings,build,replay,midi,render,wav,audible,ppqn:PPQN,rate});
})(globalThis.SpectralQuantum,globalThis.SpectralGenerative);
globalThis.SpectralWorkstation = (function workstation(C){
 "use strict";
 const names=Object.freeze(["spectral-composition.json","spectral-composition.mid","spectral-stem-A.wav","spectral-stem-B.wav","spectral-stem-C.wav","spectral-mix.wav"]),cap=40*1024*1024,sessionCap=4*1024*1024;
 const table=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
 function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
 function ascii(s){const bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);if(c>127)throw Error("Non-ASCII production record");bytes[i]=c;}return bytes;}
 // Stored ZIP: no compression dependency, no timestamps from the clock, no paths.
 function zip(files){
   if(!Array.isArray(files)||files.length!==names.length)throw Error("Invalid production archive");
   let size=22;const entries=files.map((entry,i)=>{
     if(!entry||entry.name!==names[i]||!(entry.bytes instanceof Uint8Array)||!entry.bytes.length)throw Error("Invalid production entry");
     const name=ascii(entry.name);size+=30+46+2*name.length+entry.bytes.length;
     if(size>cap)throw Error("Production archive exceeds 40 MiB");
     return {...entry,nameBytes:name,crc:crc32(entry.bytes)};
   });
   const out=new Uint8Array(size),d=new DataView(out.buffer);let p=0;
   const u16=(i,v)=>d.setUint16(i,v,true),u32=(i,v)=>d.setUint32(i,v,true);
   for(const e of entries){const n=e.nameBytes.length,s=e.bytes.length;e.offset=p;
     u32(p,0x04034b50);u16(p+4,20);u16(p+12,33);u32(p+14,e.crc);u32(p+18,s);u32(p+22,s);u16(p+26,n);
     out.set(e.nameBytes,p+30);out.set(e.bytes,p+30+n);p+=30+n+s;}
   const start=p;
   for(const e of entries){const n=e.nameBytes.length,s=e.bytes.length;
     u32(p,0x02014b50);u16(p+4,20);u16(p+6,20);u16(p+14,33);u32(p+16,e.crc);u32(p+20,s);u32(p+24,s);u16(p+28,n);u32(p+42,e.offset);
     out.set(e.nameBytes,p+46);p+=46+n;}
   u32(p,0x06054b50);u16(p+8,entries.length);u16(p+10,entries.length);u32(p+12,p-start);u32(p+16,start);
   return out;
 }
 function production(plan){
   const p=C.replay(plan),bytes=[ascii(JSON.stringify(p,null,2)+"\n"),C.midi(p),...["A","B","C","mix"].map(l=>new Uint8Array(C.wav(p,l)))];
   return zip(names.map((name,i)=>({name,bytes:bytes[i]})));
 }
 return Object.freeze({names,sessionCap,crc32,zip,production});
})(globalThis.SpectralComposer);
(function app(){
"use strict";
if(typeof document==="undefined")return;
// A blank dependency must not install a partial UI. pages.js can retry startup.
if(!globalThis.SpectralPair || !globalThis.SpectralAudio)return;
const Q=globalThis.SpectralQuantum,T=globalThis.SpectralQutrit,E=globalThis.SpectralPair,A=globalThis.SpectralAudio,I=globalThis.SpectralIndustrial,G=globalThis.SpectralGenerative,C=globalThis.SpectralComposer,W=globalThis.SpectralWorkstation,$=id=>document.getElementById(id),held=new Map(),buttons=new Map(),status=$("status");
let s=Q.reset(),q=T.basis(),pair=E.basis(),dimension=2,rng=Q.random(420),oct=4,ok=false,lastMotion=null,midi=null;
let lfoPhase=0,lfoClock=null,arpClock=null,arpIndex=0,arpVoice=null,arpOff=0,recordPending=null,finishedWav=null;
let composition=null,previewToken=null,previewActive=false;
let gen=null,genSkipped=0,genEvents=0;const genLanes=["A","B","C"].map(name=>({name,next:null,voice:null,off:0}));
const notes=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"],codes=["KeyZ","KeyS","KeyX","KeyD","KeyC","KeyV","KeyG","KeyB","KeyH","KeyN","KeyJ","KeyM","KeyQ","Digit2","KeyW","Digit3","KeyE","KeyR","Digit5","KeyT","Digit6","KeyY","Digit7","KeyU"],hints="Z S X D C V G B H N J M Q 2 W 3 E R 5 T 6 Y 7 U".split(" ");
const controls=["attack","decay","sustain","release","cutoff","resonance","volume","detune","fmRatio","fmIndex","drive","depth","detuneC","detuneD","noise","ring","chorus","delayMix","delayTime","feedback","reverb","crush","lfoRate"],rates=["rateX","rateY","rateZ","qRate","pairRate"],fmt=v=>(Math.abs(v)<.0005?0:v).toFixed(3);
const modIds=[0,1,2].map(i=>["modSource"+i,"modTarget"+i,"modAmount"+i]);
function routes(){return modIds.map(([s,t,a])=>({source:I.sources.includes($(s).value)?$(s).value:"off",target:I.targets.includes($(t).value)?$(t).value:"cutoff",amount:Number($(a).value)}));}
function settings(){const p={};for(const id of controls){const el=$(id);p[id]=Number(el.value);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}
  const state={...p,...(dimension===4?E.modulation(pair):dimension===3?T.modulation(q):Q.bloch(s)),dimension,wave:$("wave").value,waveB:$("waveB").value,waveC:$("waveC").value,waveD:$("waveD").value,quantum:$("quantum-mode").checked,oscMode:$("oscMode").value==="additive"?"additive":"classic",filterType:["lowpass","highpass","bandpass","notch"].includes($("filterType").value)?$("filterType").value:"lowpass"};
  const r=routes();for(let i=0;i<3;i++)$("modAmount"+i+"-out").textContent=String(r[i].amount);
  A.configure({...state,...I.matrix(state,r,Math.sin(lfoPhase))});
}
function sphere(){const c=$("bloch"),g=c.getContext("2d"),x=c.width/2,y=c.height/2,r=Math.min(c.width,c.height)*.36;g.clearRect(0,0,c.width,c.height);const proj=(a,b,z)=>[x+r*(.866*a-.5*b),y-r*(.25*a+.433*b+.866*z)];function line(a,b,color,width=1){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();}g.strokeStyle="#526673";g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke();for(let j=0;j<3;j++){g.beginPath();for(let i=0;i<=80;i++){const a=i*Math.PI/40,u=Math.cos(a),v=Math.sin(a),p=proj(...(j===0?[u,v,0]:j===1?[u,0,v]:[0,u,v]));i?g.lineTo(...p):g.moveTo(...p);}g.strokeStyle="#334752";g.stroke();}for(const [a,b,z,label] of [[1,0,0,"X"],[0,1,0,"Y"],[0,0,1,"Z"]]){const p=proj(a,b,z);line(proj(-a,-b,-z),p,"#667a85");g.fillStyle="#a5b9c3";g.font="12px monospace";g.fillText(label,p[0]+5,p[1]-5);}const b=Q.bloch(s),p=proj(b.x,b.y,b.z);line([x,y],p,"#52e9c1",3);g.fillStyle="#52e9c1";g.beginPath();g.arc(...p,5,0,2*Math.PI);g.fill();}
function update(){if(dimension===4){updatePair();settings();return;}if(dimension===3){updateQutrit();settings();return;}const b=Q.bloch(s),p=Q.probability(s);$("amplitudes").textContent="α "+fmt(s[0])+" + ("+fmt(s[1])+")i · β "+fmt(s[2])+" + ("+fmt(s[3])+")i";$("coordinates").textContent="X "+fmt(b.x)+" · Y "+fmt(b.y)+" · Z "+fmt(b.z);$("p0").textContent="P(0) "+(p*100).toFixed(1)+"%";$("p1").textContent="P(1) "+((1-p)*100).toFixed(1)+"%";$("probability").value=p;sphere();settings();}
function updateQutrit(){
  const p=T.probabilities(q),e=T.expectations(q);
  $("q-amplitudes").textContent=["α","β","γ"].map((name,i)=>name+" "+fmt(q[2*i])+" + ("+fmt(q[2*i+1])+")i").join(" · ");
  $("q-expectations").textContent=e.map((v,i)=>"λ"+(i+1)+" "+fmt(v)).join(" · ");
  for(let i=0;i<3;i++){$("q-p"+i).textContent="P("+i+") "+(100*p[i]).toFixed(1)+"%";$("q-meter"+i).value=p[i];}
  const c=$("simplex"),g=c.getContext("2d"),w=c.width,h=c.height,points=[[w/2,30],[w/2-h*.4,h-30],[w/2+h*.4,h-30]];
  g.clearRect(0,0,w,h);g.strokeStyle="#667a85";g.lineWidth=1;g.beginPath();points.forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.stroke();
  for(let i=0;i<3;i++){g.fillStyle="#a5b9c3";g.font="13px monospace";g.fillText("|"+i+"⟩",points[i][0]+8,points[i][1]+(i===0?-8:15));}
  const x=points.reduce((a,v,i)=>a+v[0]*p[i],0),y=points.reduce((a,v,i)=>a+v[1]*p[i],0);
  g.fillStyle="#52e9c1";g.beginPath();g.arc(x,y,6,0,2*Math.PI);g.fill();
}
function updatePair(){const p=E.probabilities(pair),m=E.modulation(pair);$("pair-amplitudes").textContent=p.map((_,i)=>"|"+i.toString(2).padStart(2,"0")+"⟩ "+fmt(pair[2*i])+" + ("+fmt(pair[2*i+1])+")i").join(" · ");
  for(let i=0;i<4;i++){$("pair-p"+i).textContent="P("+i.toString(2).padStart(2,"0")+") "+(p[i]*100).toFixed(1)+"%";$("pair-meter"+i).value=p[i];}
  $("pair-correlations").textContent="⟨XX⟩ "+fmt(m.x)+" · ⟨YY⟩ "+fmt(m.y)+" · ⟨ZZ⟩ "+fmt(m.z);
  for(const side of ["A","B"]){const r=E.reduced(pair,side);$("pair-"+side.toLowerCase()).textContent=side+" marginal Bloch: "+[r.x,r.y,r.z].map(fmt).join(", ");}
  $("pair-entropy").textContent="Entropy "+fmt(m.entanglement)+" bits";$("pair-entropy-meter").value=m.entanglement;}
function modeChange(value){
  panic();dimension=[2,3,4].includes(value)?value:2;$("dimension").value=String(dimension);$("motion").checked=false;lastMotion=null;
  for(const id of ["qubit-view","qubit-rotation","qubit-motion"])$(id).hidden=dimension!==2;
  for(const id of ["qutrit-view","q-rotation","q-motion"])$(id).hidden=dimension!==3;
  $("q-oscillator").hidden=dimension<3;for(const id of ["pair-view","pair-rotation","pair-motion","pair-oscillator"])$(id).hidden=dimension!==4;
  $("mapping").textContent=dimension===4?"Joint probabilities blend A/B/C/D. XX shifts cutoff; YY pans and detunes B; ZZ detunes C; entropy detunes D.":dimension===3?"Basis probabilities blend A/B/C. λ1 controls cutoff, λ2 controls stereo pan and B detune, λ5 controls C detune.":"Z blends oscillators A and B; X shifts cutoff by up to ±1 octave; Y modulates detune and stereo pan.";
  $("measurement").textContent=dimension===4?"Two-qubit mode · independent joint state":dimension===3?"Qutrit mode · independent state":"Qubit mode · independent state";
  update();
}
function sync(){const active=new Set([...held.values()].map(v=>v.note));for(const [n,b]of buttons)b.classList.toggle("active",active.has(n));$("voices").textContent=A.count()+" / 12 voices";}
async function press(id,n,velocity=1){if(!ok||document.hidden||held.has(id))return;stopPreview();const token={note:n,velocity};held.set(id,token);sync();try{await A.start();if(held.get(id)!==token)return;token.ready=true;if($("gen").checked||$("arp").checked){status.textContent=$("gen").checked?"Generative engine active":"Arpeggiator active";return;}if(!A.noteOn(id,n,velocity,id.startsWith("m:")?(bends.get(id.slice(0,id.lastIndexOf(":")+1))||0):0))held.delete(id);status.textContent="Audio active";sync();}catch(e){if(held.get(id)===token)held.delete(id);status.textContent=e.message;sync();}}
function release(id){held.delete(id);for(const lane of genLanes)if(lane.voice?.source===id)stopGenVoice(lane);if($("gen").checked&&!held.size)resetGen();if(arpVoice?.source===id)stopArpVoice();else A.noteOff(id);sync();}
const sustainChannels=new Set(),deferredNotes=new Set(),ports=new Map(),bends=new Map();
function panic(){stopPreview();resetGen();stopArpVoice();arpClock=null;arpIndex=0;held.clear();sustainChannels.clear();deferredNotes.clear();A.panic();sync();}
function updateRateReadouts(){for(const id of rates){const el=$(id);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}}
function motionSettings(){lastMotion=null;updateRateReadouts();}
function tickMotion(now){
  if(!$("motion").checked||document.hidden){lastMotion=null;return;}
  if(lastMotion===null){lastMotion=now;return;}
  const elapsed=(now-lastMotion)/1000;
  if(elapsed<1/30)return;
  lastMotion=now;
  if(dimension===4)pair=E.evolve(pair,$("pair-generator").value,Number($("pairRate").value),Math.min(.1,elapsed));
  else if(dimension===3)q=T.evolve(q,Number($("generator").value),Number($("qRate").value),Math.min(.1,elapsed));
  else s=Q.evolve(s,rates.slice(0,3).map(id=>Number($(id).value)),Math.min(.1,elapsed));
  update();
}
const midiTargets=["depth","cutoff","resonance","volume","detune","detuneC","fmIndex","fmRatio","drive","rateX","rateY","rateZ","qRate","pairRate","detuneD","noise","ring","chorus","delayMix","delayTime","feedback","reverb","crush","lfoRate"];
const learning=globalThis.SpectralMIDILearn(midiTargets);
const takeover=globalThis.SpectralPickup();
const factoryCC={73:"depth",72:"cutoff",91:"resonance",1:"volume",93:"detuneC",71:"fmIndex",5:"fmRatio",84:"drive"};
function showLearning(){const list=$("learn-list");list.replaceChildren();for(const b of learning.entries()){const li=document.createElement("li");li.textContent=(ports.get(b.port)?.name||"MIDI input")+" · ch "+(b.channel+1)+" · CC"+b.cc+" → "+b.target;const remove=document.createElement("button");remove.type="button";remove.textContent="Remove";remove.addEventListener("click",()=>{learning.remove(b.port,b.channel,b.cc);takeover.reset();showLearning();});li.append(remove);list.append(li);}}
function setCC(id,v,key){
  const el=$(id),min=Number(el.min),max=Number(el.max),before=Number(el.value);
  if($("soft-takeover").checked&&!takeover.accept(key,v,127*(before-min)/(max-min),id))return;
  el.value=String(min+(max-min)*v/127);
  // Compare the actual range value after browser step rounding. Only another source loses pickup.
  if(Number(el.value)!==before)takeover.invalidate(id,key);
  if(rates.includes(id))updateRateReadouts();else settings();
}
const prefixFor=id=>"m:"+encodeURIComponent(id)+":";
function clearMidi(prefix,immediate=false){
  for(const id of [...held.keys()])if(id.startsWith(prefix))release(id);
  for(const id of [...deferredNotes])if(id.startsWith(prefix))deferredNotes.delete(id);
  for(const id of [...sustainChannels])if(id.startsWith(prefix))sustainChannels.delete(id);
  if(immediate)A.silencePrefix(prefix);
  sync();
}
function midiMessage(port,event){
  if(!midi||ports.get(port.id)!==port)return;
  const m=globalThis.SpectralMIDI.decode(event.data);if(!m)return;
  const channel=prefixFor(port.id)+m.channel+":";
  // Keep physical wheel position current even while playback and other CCs are suppressed.
  if(m.type==="bend"){bends.set(channel,m.cents);if(!document.hidden)A.bendPrefix(channel,m.cents);return;}
  if(document.hidden)return;
  if(m.type==="on"){
    const id=channel+m.note;
    deferredNotes.delete(id);
    if(held.has(id))release(id);
    press(id,m.note,m.velocity);
  }else if(m.type==="off"){
    const id=channel+m.note;
    if(sustainChannels.has(channel)&&held.has(id))deferredNotes.add(id);else release(id);
  }else if(m.type==="cc"){
    const cc=m.controller,v=m.value;
    if(cc===64){
      if(v>=64)sustainChannels.add(channel);
      else{sustainChannels.delete(channel);for(const id of [...deferredNotes])if(id.startsWith(channel)){deferredNotes.delete(id);release(id);}}
    }else if(cc===120||cc===123){clearMidi(channel,cc===120);}
    else {
      const binding=learning.route(port.id,m.channel,cc);
      if(binding){if(binding.learned)takeover.reset();setCC(binding.target,v,channel+cc+":"+binding.target);if(binding.learned){$("learn-status").textContent="Learned CC"+cc+" → "+binding.target;showLearning();}}
      else if(cc===1||cc===7||cc===74)setCC(cc===1?"depth":cc===7?"volume":"cutoff",v,channel+cc);
    }
  }
}
function reconcileMidi(){
  if(!midi)return;
  const connected=new Map([...midi.inputs.values()].filter(p=>p.state==="connected").map(p=>[p.id,p]));
  for(const [id,port]of ports)if(connected.get(id)!==port){port.onmidimessage=null;ports.delete(id);clearMidi(prefixFor(id),true);for(const key of [...bends.keys()])if(key.startsWith(prefixFor(id)))bends.delete(key);takeover.reset();}
  for(const [id,port]of connected)if(!ports.has(id)){ports.set(id,port);port.onmidimessage=e=>midiMessage(port,e);}
  const select=$("factory-port"),previous=select.value;select.replaceChildren();for(const port of ports.values()){const opt=document.createElement("option");opt.value=port.id;opt.textContent=port.name||port.id;select.append(opt);}if(ports.has(previous))select.value=previous;else if(!ports.size){const opt=document.createElement("option");opt.value="";opt.textContent="No connected input";select.append(opt);}
  $("midi-status").textContent=ports.size?ports.size+" MIDI input(s) connected":"MIDI enabled · no connected inputs";
}
function stopMidi(){
  if(midi)midi.onstatechange=null;
  for(const [id,port]of ports){port.onmidimessage=null;clearMidi(prefixFor(id),true);}
  ports.clear();bends.clear();const select=$("factory-port");select.replaceChildren();const opt=document.createElement("option");opt.value="";opt.textContent="No connected input";select.append(opt);midi=null;learning.cancel();takeover.reset();$("learn-status").textContent="MIDI disabled · session mappings retained";$("midi-enable").textContent="ENABLE MIDI";$("midi-status").textContent="MIDI disabled";
}
async function toggleMidi(){
  if(midi){stopMidi();return;}
  if(typeof navigator.requestMIDIAccess!=="function"){$("midi-status").textContent="Web MIDI unavailable in this browser/context";return;}
  const button=$("midi-enable");button.disabled=true;
  try{
    const [access]=await Promise.all([navigator.requestMIDIAccess({sysex:false}),A.start()]);
    midi=access;midi.onstatechange=reconcileMidi;button.textContent="DISABLE MIDI";reconcileMidi();status.textContent="Audio active";
  }catch(e){stopMidi();$("midi-status").textContent="MIDI unavailable: "+(e.message||String(e));}
  finally{button.disabled=false;}
}
const basePatch={...I.defaults,generative:G.defaults,composer:C.defaults,wave:"sawtooth",waveB:"sine",attack:.02,decay:.2,sustain:.65,release:.25,cutoff:1800,resonance:2,volume:.35,detune:0,fmRatio:2,fmIndex:0,drive:0,depth:1,rateX:0,rateY:.25,rateZ:0,motion:false,gate:null,dimension:2,waveC:"triangle",detuneC:0,qRate:.25,generator:1,pairRate:.25,pairGenerator:"XX",waveD:"sine",detuneD:0,bell:null,arp:false,arpPattern:"up",arpOctaves:"1",arpBpm:120,arpGate:.6};
const patches={
  first:{},
  bass:{wave:"square",waveB:"triangle",attack:.005,decay:.1,sustain:.8,release:.12,cutoff:740,resonance:4,drive:.22,rateY:.18,motion:true},
  lead:{wave:"sawtooth",waveB:"square",cutoff:3300,resonance:3,detune:7,fmRatio:2,fmIndex:.35,drive:.1,rateX:.31,rateY:.17,rateZ:.23,motion:true,gate:"H"},
  acid:{wave:"sawtooth",waveB:"square",attack:.005,decay:.13,sustain:.35,release:.12,cutoff:950,resonance:9,drive:.3,rateX:.8,rateY:.21,motion:true,gate:"H"},
  dirac:{wave:"square",waveB:"sawtooth",cutoff:2400,resonance:3,detune:-12,fmRatio:2.5,fmIndex:1.25,drive:.7,rateX:.15,rateY:.4,rateZ:.13,motion:true},
  drone:{wave:"triangle",waveB:"sine",attack:.8,decay:1.4,sustain:.85,release:2.5,cutoff:1300,detune:12,fmRatio:1.5,fmIndex:.15,rateX:.045,rateY:.035,rateZ:.08,motion:true,gate:"H"},
  triad:{dimension:3,wave:"sawtooth",waveB:"square",waveC:"triangle",cutoff:950,resonance:8,drive:.3,detuneC:12,generator:7,qRate:.6,motion:true,gate:"F"},
  prism:{dimension:3,wave:"sine",waveB:"triangle",waveC:"sawtooth",attack:.4,release:1.8,detune:7,detuneC:-9,generator:8,qRate:.15,motion:true,gate:"F"},
  ternary:{dimension:3,wave:"square",waveB:"sawtooth",waveC:"triangle",detuneC:-1200,cutoff:2300,drive:.6,fmIndex:.8,generator:5,qRate:.42,motion:true,gate:"F"},
  bell:{dimension:4,bell:"Phi+",wave:"triangle",waveB:"sine",waveC:"square",waveD:"sawtooth",detuneD:12,attack:.45,release:1.8,pairGenerator:"IY",pairRate:.12,motion:true},
  spooky:{dimension:4,wave:"square",waveB:"triangle",waveC:"sawtooth",waveD:"sine",detuneD:-1200,drive:.35,fmIndex:.5,pairGenerator:"XX",pairRate:.28,motion:true},
  singlet:{dimension:4,bell:"Psi-",wave:"sawtooth",waveB:"square",waveC:"triangle",waveD:"sine",drive:.55,fmIndex:.8,pairGenerator:"ZX",pairRate:.21,motion:true},
  forge:{dimension:4,wave:"square",waveD:"sawtooth",oscMode:"additive",noise:.15,ring:.4,drive:.55,crush:.25,filterType:"bandpass",cutoff:1400,resonance:4,pairRate:.32,motion:true},
  rust:{dimension:3,wave:"triangle",waveB:"sine",waveC:"sawtooth",chorus:.6,delayMix:.35,reverb:.6,attack:.3,release:1.8,generator:5,qRate:.1,motion:true,gate:"F"},
  clock:{dimension:2,wave:"sawtooth",cutoff:1300,drive:.3,ring:.2,arp:true,arpBpm:140,arpOctaves:"2",arpPattern:"bounce",rateY:.3,motion:true},
  singularity:{dimension:4,wave:"sawtooth",waveB:"square",waveC:"triangle",waveD:"sine",bell:"Phi+",pairGenerator:"IY",pairRate:.17,motion:true,cutoff:1700,drive:.35,ring:.15,delayMix:.2,arpBpm:140,generative:{...G.defaults,enabled:true,scale:"phrygian",divA:3,divB:4,divC:2,density:.9}},
  lattice:{dimension:3,wave:"triangle",waveB:"sine",waveC:"sawtooth",gate:"F",generator:5,qRate:.19,motion:true,attack:.04,release:.4,chorus:.35,reverb:.3,arpBpm:112,generative:{...G.defaults,enabled:true,scale:"pentatonic",divA:2,divB:3,divC:4,density:.8}},
  entropy:{dimension:2,wave:"square",waveB:"sawtooth",motion:true,rateY:.27,drive:.45,crush:.15,arpBpm:160,generative:{...G.defaults,enabled:true,scale:"minor",divA:3,divB:5,divC:4,density:.75}}
};
function applyPatch(){
  const name=$("preset").value;
  if(!Object.hasOwn(patches,name))return;
  const p={...basePatch,...patches[name]};modeChange(p.dimension);
  for(const id of [...controls,...rates,"wave","waveB","waveC","waveD","generator"])$(id).value=String(p[id]);$("pair-generator").value=p.pairGenerator;takeover.reset();for(const id of ["oscMode","filterType","arpPattern","arpOctaves","arpBpm","arpGate"])$(id).value=String(p[id]);$("arp").checked=p.arp;writeGen(p.generative);writeComposer(p.composer);invalidateComposition();for(const [source,target,amount]of modIds){$(source).value="off";$(target).value="cutoff";$(amount).value="0";}updateArpReadouts();lfoPhase=0;lfoClock=null;
  $("quantum-mode").checked=true;$("motion").checked=p.motion;
  if(dimension===4){pair=p.bell?E.bell(p.bell):E.basis();}else if(dimension===3){q=T.basis();if(p.gate)q=T.gate(q,p.gate);}else{s=Q.reset();if(p.gate)s=Q.gate(s,p.gate);}
  motionSettings();update();$("measurement").textContent="Factory patch loaded · state reset";
}
function stopArpVoice(){if(arpVoice){A.noteOff(arpVoice.id);arpVoice=null;}}
function updateArpReadouts(){for(const id of ["arpBpm","arpGate"]){const el=$(id);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}}
function tickIndustrial(now){
  if(document.hidden)return;
  if(previewActive&&!A.compositionPlaying()){previewActive=false;$("composer-status").textContent="Preview ended · plan retained";}
  if(lfoClock===null)lfoClock=now;
  const dt=(now-lfoClock)/1000;
  if(dt>=1/30){lfoClock=now;lfoPhase=(lfoPhase+2*Math.PI*Number($("lfoRate").value)*Math.min(.1,dt))%(2*Math.PI);if(routes().some(r=>r.source==="lfo"&&r.amount!==0))settings();}
  if($("gen").checked)tickGenerative(now);
  else if($("arp").checked){
    const notes=[...held].filter(([,v])=>v.ready).map(([id,v])=>({id,note:v.note,velocity:v.velocity}));
    if(arpVoice&&now>=arpOff)stopArpVoice();
    if(!notes.length){stopArpVoice();arpClock=null;arpIndex=0;}
    else if(arpClock===null||now>=arpClock){
      stopArpVoice();const step=30000/Math.max(40,Math.min(240,Number($("arpBpm").value)));
      const seq=I.arpNotes(notes,$("arpPattern").value,Number($("arpOctaves").value));
      if(seq.length){const n=seq[arpIndex++%seq.length],id=n.id;const bend=id.startsWith("m:")?(bends.get(id.slice(0,id.lastIndexOf(":")+1))||0):0;
        if(A.noteOn(id,n.note,n.velocity,bend))arpVoice={id,source:n.id};}
      arpClock=arpClock===null?now+step:arpClock+(Math.floor((now-arpClock)/step)+1)*step;arpOff=now+step*Math.max(.1,Math.min(.9,Number($("arpGate").value)));sync();
    }
  }
  if(typeof A.recordStatus==="function"){const rec=A.recordStatus();if(rec){$("record-status").textContent="Recording "+rec.seconds.toFixed(1)+" / 30 s";if(!rec.active)finishRecording();}}
}
function readGen(){
  if($("genSeed").value==="")throw Error("Enter a generator seed");
  const c={enabled:$("gen").checked,percussion:$("genPercussion").checked,seed:Number($("genSeed").value),scale:$("genScale").value,density:Number($("genDensity").value)};
  for(const lane of genLanes){c["div"+lane.name]=Number($("genDiv"+lane.name).value);c["rate"+lane.name]=Number($("genRate"+lane.name).value);}
  return G.validate(c);
}
function writeGen(config){
  const c=G.validate(config);$("gen").checked=c.enabled;$("genPercussion").checked=c.percussion;
  for(const key of ["seed","scale","density","divA","divB","divC","rateA","rateB","rateC"])$("gen"+key[0].toUpperCase()+key.slice(1)).value=String(c[key]);
  updateGenReadouts();
}
function updateGenReadouts(){for(const id of ["genDensity","genRateA","genRateB","genRateC"]){const el=$(id);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}}
function stopGenVoice(lane){if(lane.voice){A.noteOff(lane.voice.id);lane.voice=null;}}
function resetGen(){for(const lane of genLanes){stopGenVoice(lane);lane.next=null;lane.off=0;$("gen-lane-"+lane.name).textContent="Idle";}gen=null;genSkipped=0;genEvents=0;$("gen-status").textContent="Hold a note · generative clock idle";}
function changeGen(){resetGen();updateGenReadouts();invalidateComposition();}
function tickGenerative(now){
  const roots=[...held].filter(([,v])=>v.ready).sort((a,b)=>a[1].note-b[1].note);
  if(!roots.length){if(gen)resetGen();return;}
  let cfg;try{cfg=readGen();}catch(e){resetGen();$("gen-status").textContent=e.message;return;}
  if(!gen)gen=G.create(cfg.seed);
  const beat=60000/Math.max(40,Math.min(240,Number($("arpBpm").value)));
  for(const lane of genLanes){
    if(lane.voice&&now>=lane.off)stopGenVoice(lane);
    const interval=beat/cfg["div"+lane.name],d=G.due(lane.next,now,interval);if(!d)continue;
    lane.next=d.next;genSkipped+=d.skipped;stopGenVoice(lane);
    const index=gen.stepCount(lane.name),entry=roots[index%roots.length],source=entry[0],root=entry[1];
    const event=gen.step(lane.name,interval/1000,root.note,root.velocity,cfg);genEvents++;
    $("gen-lane-"+lane.name).textContent=lane.name+" · step "+(event.step+1)+" · outcome "+event.outcome+" · p "+event.probability.toFixed(3)+" · "+(event.active?(event.drum||"MIDI "+event.note):"rest");
    if(!event.active)continue;
    const id=source+":gen:"+lane.name,bend=source.startsWith("m:")?(bends.get(source.slice(0,source.lastIndexOf(":")+1))||0):0;
    let admitted=false;
    if(lane.name==="C")admitted=A.hit(id,event.drum,event.velocity);
    else if(A.noteOn(id,event.note,event.velocity,bend)){admitted=true;lane.voice={id,source};lane.off=now+interval*Math.max(.1,Math.min(.9,Number($("arpGate").value)));}
    if(!admitted)$("gen-lane-"+lane.name).textContent+=" · voice refused";
  }
  $("gen-status").textContent="Logical steps "+genEvents+" · missed grid ticks "+genSkipped;sync();
}
const composerLanes=["A","B","C"],composerFields=["wave","attack","decay","sustain","release","volume","pan","mute","solo"];
const compId=(l,k)=>"comp"+l+k[0].toUpperCase()+k.slice(1);
function readComposer(){
  if($("compRoot").value==="")throw Error("Enter a root MIDI note");
  const mix={};
  for(const l of composerLanes){mix[l]={};for(const k of composerFields){const el=$(compId(l,k));mix[l][k]=k==="wave"?el.value:k==="mute"||k==="solo"?el.checked:Number(el.value);}}
  return C.validateSettings({root:Number($("compRoot").value),bars:Number($("compBars").value),progression:$("compProgression").value,variation:Number($("compVariation").value),accent:Number($("compAccent").value),mix});
}
function writeComposer(c){
  c=C.validateSettings(c);
  for(const k of ["root","bars","progression","variation","accent"])$("comp"+k[0].toUpperCase()+k.slice(1)).value=String(c[k]);
  for(const l of composerLanes)for(const k of composerFields){const el=$(compId(l,k));if(k==="mute"||k==="solo")el.checked=c.mix[l][k];else el.value=String(c.mix[l][k]);}
  composerReadouts();
}
function composerReadouts(){
  for(const id of ["compVariation","compAccent",...composerLanes.flatMap(l=>["attack","decay","sustain","release","volume","pan"].map(k=>compId(l,k)))])$(id+"-out").textContent=$(id).value;
}
function stopPreview(){
  const wasActive=previewActive||previewToken!==null;previewToken=null;
  if(previewActive&&typeof A.stopComposition==="function")A.stopComposition();
  previewActive=false;if(wasActive)$("composer-status").textContent="Preview stopped · plan retained";
}
function invalidateComposition(){stopPreview();composition=null;renderArrangement(null);$("composer-plan").textContent="No frozen plan";$("composer-status").textContent="Settings changed · build a new plan";}
function installComposition(plan){
  composition=plan;renderArrangement(plan);
  $("composer-plan").textContent=plan.arrangement.map(b=>b.bar+" "+b.section+" · degree "+b.degree+" · root "+b.root).join(" | ");
  $("composer-status").textContent=plan.events.length+" events · "+plan.config.settings.bars+" bars · "+plan.config.bpm+" BPM · plan frozen";
}
function renderArrangement(plan){
  const el=$("arrangement-strip");el.replaceChildren();if(!plan)return;
  for(const b of plan.arrangement){const cell=document.createElement("span");cell.className="bar "+b.section;cell.textContent=b.bar+" · "+b.section+" · "+notes[b.root%12]+(Math.floor(b.root/12)-1);el.append(cell);}
}
function buildComposition(){
  stopPreview();
  installComposition(C.build({settings:readComposer(),generator:readGen(),bpm:Number($("arpBpm").value),gate:Number($("arpGate").value)}));
}
function requireComposition(){if(!composition)throw Error("Build or load a composition first");return composition;}
function composerAction(fn){try{fn();}catch(e){$("composer-status").textContent=e.message;}}
$("composer-build").addEventListener("click",()=>composerAction(buildComposition));
$("composer-save").addEventListener("click",()=>composerAction(()=>downloadLocal(JSON.stringify(requireComposition(),null,2)+"\n","application/json","spectral-composition.json")));
$("composer-midi").addEventListener("click",()=>composerAction(()=>downloadLocal(C.midi(requireComposition()),"audio/midi","spectral-composition.mid")));
$("production-zip").addEventListener("click",()=>composerAction(()=>{const bytes=W.production(requireComposition());downloadLocal(bytes,"application/zip","spectral-production.zip");$("composer-status").textContent="Production ZIP exported · six aligned artifacts";}));
for(const l of ["A","B","C","mix"])$("composer-wav-"+l).addEventListener("click",()=>composerAction(()=>{const p=requireComposition();const wav=C.wav(p,l);downloadLocal(wav,"audio/wav","spectral-"+(l==="mix"?"mix":"stem-"+l)+".wav");$("composer-status").textContent="Exported "+l+" · stereo PCM16, 22050 Hz";}));
$("composer-load").addEventListener("change",async()=>{
  const input=$("composer-load"),file=input.files?.[0];if(!file)return;
  try{if(file.size>2097152)throw Error("Composition exceeds 2 MiB");const p=C.replay(JSON.parse(await file.text()));
    panic();writeComposer(p.config.settings);writeGen({...p.config.generator,enabled:$("gen").checked});$("arpBpm").value=String(p.config.bpm);$("arpGate").value=String(p.config.gate);updateArpReadouts();installComposition(p);
  }catch(e){$("composer-status").textContent=e.message;}finally{input.value="";}
});
$("composer-preview").addEventListener("click",async()=>{
  let token;
  try{const p=requireComposition();panic();token={};previewToken=token;await A.start();if(previewToken!==token||document.hidden)return;
    const pcm=C.render(p);if(previewToken!==token)return;
    A.playComposition(pcm);previewActive=true;$("composer-status").textContent="Previewing frozen plan · mixer settings captured";
  }catch(e){if(!token||previewToken===token)$("composer-status").textContent=e.message;}
  finally{if(previewToken===token)previewToken=null;}
});
$("composer-stop").addEventListener("click",()=>{stopPreview();$("composer-status").textContent="Preview stopped · plan retained";});
for(const id of ["compRoot","compBars","compProgression","compVariation","compAccent",...composerLanes.flatMap(l=>composerFields.map(k=>compId(l,k)))])$(id).addEventListener("input",()=>{composerReadouts();invalidateComposition();});
function downloadLocal(data,type,name){const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function finishRecording(){recordPending=null;if(typeof A.recordStop!=="function")return;const wav=A.recordStop();if(wav){if(wav.byteLength>44){finishedWav=wav;$("record-status").textContent="Take ready · STOP / SAVE WAV to export";}else $("record-status").textContent="No PCM captured";}}
function drawSpectrum(a){if(!a||typeof a.getByteFrequencyData!=="function")return;const c=$("spectrum"),g=c.getContext("2d");if(!drawSpectrum.data||drawSpectrum.data.length!==a.frequencyBinCount)drawSpectrum.data=new Uint8Array(a.frequencyBinCount);a.getByteFrequencyData(drawSpectrum.data);g.clearRect(0,0,c.width,c.height);g.fillStyle="#52e9c1";const bins=96;for(let i=0;i<bins;i++){const lo=Math.floor(i*drawSpectrum.data.length/bins),hi=Math.floor((i+1)*drawSpectrum.data.length/bins);let peak=0;for(let k=lo;k<hi;k++)peak=Math.max(peak,drawSpectrum.data[k]);const h=c.height*peak/255;g.fillRect(i*c.width/bins,c.height-h,c.width/bins-1,h);}}
const patchNumbers=[...controls,...rates,"arpBpm","arpGate","angle","seed",...modIds.map(r=>r[2])];
const patchChoices=["wave","waveB","waveC","waveD","oscMode","filterType","generator","pair-generator","arpPattern","arpOctaves","basis","q-basis","pair-basis","pair-measure-side","bell-state","pair-side",...modIds.flatMap(r=>r.slice(0,2))];
const patchFlags=["quantum-mode","motion","arp"];
function patchSnapshot(){return {schema:"spectral.patch.v1",dimension,states:{qubit:s.slice(),qutrit:q.slice(),pair:pair.slice()},numbers:Object.fromEntries(patchNumbers.map(id=>[id,Number($(id).value)])),choices:Object.fromEntries(patchChoices.map(id=>[id,$(id).value])),flags:Object.fromEntries(patchFlags.map(id=>[id,$(id).checked])),generative:readGen(),composer:readComposer()};}
function validatePatch(p){
  if(!p||p.schema!=="spectral.patch.v1"||![2,3,4].includes(p.dimension))throw Error("Invalid patch");
  for(const id of patchNumbers){const el=$(id),v=p.numbers?.[id];if(typeof v!=="number"||!Number.isFinite(v)||v<Number(el.min)||v>Number(el.max)||((id==="seed"||id==="angle"||id==="arpBpm")&&!Number.isInteger(v)))throw Error("Invalid patch number: "+id);}
  for(const id of patchChoices){const el=$(id),v=p.choices?.[id];if(typeof v!=="string"||![...el.options].some(o=>o.value===v))throw Error("Invalid patch choice: "+id);}
  for(const id of patchFlags)if(typeof p.flags?.[id]!=="boolean")throw Error("Invalid patch flag");
  C.validateSettings(Object.hasOwn(p,"composer")?p.composer:C.defaults);
  const g=G.validate(Object.hasOwn(p,"generative")?p.generative:G.defaults);if(g.enabled&&p.flags.arp)throw Error("Choose arpeggiator or generative mode");
  for(const [key,len]of [["qubit",4],["qutrit",6],["pair",8]]){const v=p.states?.[key];if(!Array.isArray(v)||v.length!==len||!v.every(Number.isFinite)||Math.abs(Math.hypot(...v)-1)>1e-9)throw Error("Invalid patch state: "+key);}
  }
function restorePatch(p){validatePatch(p);modeChange(p.dimension);for(const id of patchNumbers)$(id).value=String(p.numbers[id]);for(const id of patchChoices)$(id).value=p.choices[id];for(const id of patchFlags)$(id).checked=p.flags[id];writeGen(Object.hasOwn(p,"generative")?p.generative:G.defaults);writeComposer(Object.hasOwn(p,"composer")?p.composer:C.defaults);invalidateComposition();
  s=p.states.qubit.slice();q=p.states.qutrit.slice();pair=p.states.pair.slice();rng=Q.random(p.numbers.seed);takeover.reset();lfoPhase=0;lfoClock=null;motionSettings();updateArpReadouts();update();
}
$("patch-save").addEventListener("click",()=>{try{const p=patchSnapshot();validatePatch(p);downloadLocal(JSON.stringify(p,null,2)+"\n","application/json","spectral-patch.json");$("patch-status").textContent="Patch exported";}catch(e){$("patch-status").textContent=e.message;}});
$("patch-load").addEventListener("change",async()=>{const input=$("patch-load"),file=input.files?.[0];if(!file)return;try{if(file.size>65536)throw Error("Patch exceeds 64 KiB");restorePatch(JSON.parse(await file.text()));$("patch-status").textContent="Patch loaded · seed restarted";}catch(e){$("patch-status").textContent=e.message;}finally{input.value="";}});
// Session import validates every member before any audio or UI mutation.
function validateSession(x){
  if(!x||x.schema!=="spectral.session.v1"||!Number.isInteger(x.octave)||x.octave<1||x.octave>7||typeof x.softTakeover!=="boolean"||!Object.hasOwn(x,"composition")||!Object.hasOwn(x,"midi"))throw Error("Invalid workstation session");
  validatePatch(x.patch);
  const l=globalThis.SpectralMIDILearn(midiTargets);if(x.midi!==null)l.restore(x.midi);
  const plan=x.composition===null?null:C.replay(x.composition);
  if(plan){
    const pc=plan.config,p=x.patch,g={...G.validate(Object.hasOwn(p,"generative")?p.generative:G.defaults),enabled:true},c=C.validateSettings(Object.hasOwn(p,"composer")?p.composer:C.defaults);
    if(JSON.stringify(pc.settings)!==JSON.stringify(c)||JSON.stringify(pc.generator)!==JSON.stringify(g)||pc.bpm!==p.numbers.arpBpm||pc.gate!==p.numbers.arpGate)throw Error("Session plan does not match patch controls");
  }
  return {patch:x.patch,octave:x.octave,softTakeover:x.softTakeover,midi:x.midi===null?null:l.snapshot(),composition:plan};
}
function sessionSnapshot(){return {schema:"spectral.session.v1",patch:patchSnapshot(),octave:oct,softTakeover:$("soft-takeover").checked,midi:$("session-midi").checked?learning.snapshot():null,composition};}
function restoreSession(x){
  const v=validateSession(x);finishRecording();restorePatch(v.patch);oct=v.octave;keyboard();
  if(v.midi!==null)learning.restore(v.midi);else learning.cancel();
  $("soft-takeover").checked=v.softTakeover;$("session-midi").checked=v.midi!==null;takeover.reset();showLearning();
  $("learn-status").textContent=v.midi===null?"Existing MIDI mappings retained":"Session mappings restored · connect original port IDs";
  if(v.composition)installComposition(v.composition);
}
$("session-save").addEventListener("click",()=>{try{const x=sessionSnapshot();validateSession(x);const json=JSON.stringify(x,null,2)+"\n";if(new Blob([json]).size>W.sessionCap)throw Error("Session exceeds 4 MiB");downloadLocal(json,"application/json","spectral-session.json");$("session-status").textContent="Session saved · local file";}catch(e){$("session-status").textContent=e.message;}});
let sessionImport=0;
$("session-load").addEventListener("change",async()=>{
  const el=$("session-load"),file=el.files?.[0],token=++sessionImport;if(!file)return;
  try{if(file.size>W.sessionCap)throw Error("Session exceeds 4 MiB");const raw=await file.text();if(token!==sessionImport)return;restoreSession(JSON.parse(raw));$("session-status").textContent="Session restored · clocks and seeds restarted";}
  catch(e){if(token===sessionImport)$("session-status").textContent=e.message;}finally{if(token===sessionImport)el.value="";}
});
$("workstation-panic").addEventListener("click",panic);
function dragSphere(){
  const c=$("bloch");let drag=null;
  c.addEventListener("pointerdown",e=>{if(e.button!==0||drag)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId);});
  c.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const scale=2*Math.PI/Math.max(1,c.clientWidth,c.clientHeight),dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;s=Q.rotate(Q.rotate(s,"Y",dx*scale),"X",dy*scale);lastMotion=null;update();});
  for(const ev of ["pointerup","pointercancel","lostpointercapture"])c.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
}
function keyboard(){const el=$("keyboard");el.replaceChildren();buttons.clear();let w=0;for(let i=0;i<24;i++){const n=(oct+1)*12+i,b=document.createElement("button"),black=notes[n%12].includes("♯");b.type="button";b.className="key "+(black?"black":"white");if(black)b.style.setProperty("--pos",String(w-.315));else w++;const name=notes[n%12]+(Math.floor(n/12)-1);b.setAttribute("aria-label",name);const label=document.createElement("span"),hint=document.createElement("small");label.textContent=name;hint.textContent=hints[i];b.append(label,hint);b.addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);press("p"+e.pointerId,n);});for(const ev of["pointerup","pointercancel","lostpointercapture"])b.addEventListener(ev,e=>release("p"+e.pointerId));b.addEventListener("click",e=>{if(e.detail===0){const id="a"+n;if(held.has(id))return;press(id,n);const token=held.get(id);setTimeout(()=>{if(held.get(id)===token)release(id);},300);}});el.append(b);buttons.set(n,b);}$("octave-value").textContent="C"+oct+"–B"+(oct+1);}
function draw(now){tickIndustrial(now);tickMotion(now);const c=$("scope"),g=c.getContext("2d"),w=c.width,h=c.height;g.clearRect(0,0,w,h);g.strokeStyle="#263b46";g.lineWidth=1;g.beginPath();for(let i=0;i<=8;i++){g.moveTo(i*w/8,0);g.lineTo(i*w/8,h);}for(let i=0;i<=4;i++){g.moveTo(0,i*h/4);g.lineTo(w,i*h/4);}g.stroke();g.strokeStyle="#52e9c1";g.lineWidth=2;g.beginPath();const a=A.analyser();if(a){if(!draw.data||draw.data.length!==a.fftSize)draw.data=new Uint8Array(a.fftSize);a.getByteTimeDomainData(draw.data);for(let i=0;i<draw.data.length;i++){const x=i*w/(draw.data.length-1),y=h*draw.data[i]/256;i?g.lineTo(x,y):g.moveTo(x,y);}}else{g.moveTo(0,h/2);g.lineTo(w,h/2);}g.stroke();drawSpectrum(a);requestAnimationFrame(draw);}
try{$("tests").textContent="Mathematics: "+(Q.selfTest()+T.selfTest()+E.selfTest())+" checks PASS";ok=true;}catch(e){status.textContent=e.message;$("tests").textContent="Mathematics: FAIL";return;}
$("start").addEventListener("click",async()=>{try{await A.start();status.textContent="Audio active";}catch(e){status.textContent=e.message;}});$("panic").addEventListener("click",panic);
for(const id of controls)$(id).addEventListener("input",()=>{takeover.invalidate(id);settings();});
for(const id of ["wave","waveB","waveC","waveD","quantum-mode","oscMode","filterType",...modIds.flat()])$(id).addEventListener("input",settings);
for(const id of rates)$(id).addEventListener("input",()=>{takeover.invalidate(id);updateRateReadouts();});
for(const id of ["motion","generator","pair-generator"])$(id).addEventListener("input",motionSettings);
$("arp").addEventListener("change",()=>{if($("arp").checked)$("gen").checked=false;panic();});
$("gen").addEventListener("change",()=>{if($("gen").checked)$("arp").checked=false;panic();});
for(const id of ["genSeed","genScale","genDensity","genPercussion","genDivA","genDivB","genDivC","genRateA","genRateB","genRateC"])$(id).addEventListener("input",changeGen);
$("gen-restart").addEventListener("click",changeGen);
for(const id of ["arpBpm","arpGate","arpPattern","arpOctaves"])$(id).addEventListener("input",()=>{stopArpVoice();arpClock=null;arpIndex=0;resetGen();updateArpReadouts();invalidateComposition();});
$("record-start").addEventListener("click",async()=>{if(recordPending||finishedWav||A.recordStatus())return;const token={};recordPending=token;try{await A.start();if(recordPending!==token)return;if(document.hidden)throw Error("Recording requires visible tab");A.recordStart(30);$("record-status").textContent="Recording";}catch(e){if(recordPending===token)$("record-status").textContent=e.message;}finally{if(recordPending===token)recordPending=null;}});
$("record-stop").addEventListener("click",()=>{finishRecording();if(finishedWav){downloadLocal(finishedWav,"audio/wav","spectral-performance.wav");finishedWav=null;$("record-status").textContent="Live WAV exported · not deterministic";}});
$("apply-preset").addEventListener("click",applyPatch);$("midi-enable").addEventListener("click",toggleMidi);dragSphere();
$("dimension").addEventListener("change",()=>modeChange(Number($("dimension").value)));
$("learn").addEventListener("click",()=>{if(!midi){$("learn-status").textContent="Enable MIDI first";return;}if(learning.armed()){learning.cancel();$("learn-status").textContent="Learning cancelled";return;}learning.arm($("learn-target").value);$("learn-status").textContent="Move a MIDI knob · click Learn again to cancel";});
$("learn-clear").addEventListener("click",()=>{learning.clear();takeover.reset();showLearning();$("learn-status").textContent="Mappings cleared";});
$("soft-takeover").addEventListener("change",()=>takeover.reset());
$("profile-save").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(learning.snapshot(),null,2)+"\n"],{type:"application/json"});if(blob.size>2097152){$("learn-status").textContent="Profile exceeds 2 MiB";return;}const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="spectral-midi.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
$("profile-load").addEventListener("change",async()=>{const input=$("profile-load"),file=input.files?.[0];if(!file)return;try{if(file.size>2097152)throw Error("Profile exceeds 2 MiB");learning.restore(JSON.parse(await file.text()));takeover.reset();showLearning();$("learn-status").textContent="MIDI profile loaded";}catch(e){$("learn-status").textContent=e.message;}finally{input.value="";}});
$("factory-midi").addEventListener("click",()=>{const port=ports.get($("factory-port").value);if(!port){$("learn-status").textContent="Select a connected MIDI input";return;}const bindings=learning.entries().filter(b=>!(b.port===port.id&&b.channel===0&&Object.hasOwn(factoryCC,b.cc)));for(const [cc,target]of Object.entries(factoryCC))bindings.push({port:port.id,channel:0,cc:Number(cc),target});try{learning.restore({schema:"spectral.midi.v1",bindings});takeover.reset();showLearning();$("learn-status").textContent="MK-425C profile assigned to selected input, channel 1";}catch(e){$("learn-status").textContent=e.message;}});
function pairChanged(message){lastMotion=null;update();$("measurement").textContent=message;}
$("bell-prepare").addEventListener("click",()=>{pair=E.bell($("bell-state").value);pairChanged("Bell state prepared");});
$("pair-reset").addEventListener("click",()=>{pair=E.basis();pairChanged("Pair reset |00⟩");});
for(const b of document.querySelectorAll("[data-pair-gate]"))b.addEventListener("click",()=>{pair=E.gate(pair,b.dataset.pairGate);pairChanged(b.dataset.pairGate);});
for(const b of document.querySelectorAll("[data-pair-local]"))b.addEventListener("click",()=>{pair=E.local(pair,b.dataset.pairLocal,$("pair-side").value);pairChanged("Local "+b.dataset.pairLocal);});
for(const [id,sign]of [["pair-minus",-1],["pair-plus",1]])$(id).addEventListener("click",()=>{if(!$("angle").reportValidity())return;pair=E.rotate(pair,$("pair-generator").value,sign*Number($("angle").value)*Math.PI/180);pairChanged("Pair rotation "+$("pair-generator").value);});
$("pair-measure").addEventListener("click",()=>{if(!$("seed").reportValidity()||$("seed").value==="")return;const side=$("pair-measure-side").value,m=E.measure(pair,side,$("pair-basis").value,rng());pair=m.state;pairChanged(side+" outcome "+(side==="AB"?m.outcome.toString(2).padStart(2,"0"):m.outcome)+" · probability "+(100*m.probability).toFixed(1)+"%");});
for(const b of document.querySelectorAll("[data-qgate]"))b.addEventListener("click",()=>{q=T.gate(q,b.dataset.qgate);lastMotion=null;update();$("measurement").textContent="Qutrit gate "+b.dataset.qgate;});
$("q-reset").addEventListener("click",()=>{q=T.basis();lastMotion=null;update();$("measurement").textContent="Qutrit reset |0⟩";});
for(const [id,sign] of [["q-minus",-1],["q-plus",1]])$(id).addEventListener("click",()=>{if(!$("angle").reportValidity())return;q=T.rotate(q,Number($("generator").value),sign*Number($("angle").value)*Math.PI/180);lastMotion=null;update();$("measurement").textContent="Qutrit generator λ"+$("generator").value;});
$("q-measure").addEventListener("click",()=>{if(!$("seed").reportValidity()||$("seed").value==="")return;const b=$("q-basis").value,m=T.measure(q,b,rng());q=m.state;lastMotion=null;update();$("measurement").textContent=b+" outcome "+m.outcome+" · probability "+(m.probability*100).toFixed(1)+"%";});
for(const b of document.querySelectorAll("[data-gate]"))b.addEventListener("click",()=>{s=Q.gate(s,b.dataset.gate);$("measurement").textContent="Gate "+b.dataset.gate;update();});
$("reset").addEventListener("click",()=>{s=Q.reset();$("measurement").textContent="Reset |0⟩";update();});
for(const b of document.querySelectorAll("[data-rotate]"))b.addEventListener("click",()=>{if(!$("angle").reportValidity())return;const angle=Number($("angle").value);s=Q.rotate(s,b.dataset.rotate,Number(b.dataset.sign)*angle*Math.PI/180);$("measurement").textContent="R"+b.dataset.rotate+" applied";update();});
function reseed(){if(!$("seed").reportValidity()||$("seed").value==="")return false;try{rng=Q.random(Number($("seed").value));$("measurement").textContent="Measurement stream reset";return true;}catch(e){$("measurement").textContent=e.message;return false;}}
$("seed").addEventListener("change",reseed);$("reseed").addEventListener("click",reseed);$("measure").addEventListener("click",()=>{if(!$("seed").reportValidity()||$("seed").value==="")return;const axis=$("basis").value,m=Q.measure(s,axis,rng());s=m.state;$("measurement").textContent=axis+" outcome "+(axis==="Z"?m.outcome:m.outcome?"−":"+")+" · probability "+(m.probability*100).toFixed(1)+"%";update();});
$("octave-down").addEventListener("click",()=>{panic();oct=Math.max(1,oct-1);keyboard();});$("octave-up").addEventListener("click",()=>{panic();oct=Math.min(7,oct+1);keyboard();});
document.addEventListener("keydown",e=>{if(e.code==="Escape"){panic();return;}if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input:not([type=range]):not([type=checkbox]),select,textarea,[contenteditable]"))return;const i=codes.indexOf(e.code);if(i<0)return;e.preventDefault();press("k"+e.code,(oct+1)*12+i);});document.addEventListener("keyup",e=>{if(codes.includes(e.code))release("k"+e.code);});window.addEventListener("blur",panic);document.addEventListener("visibilitychange",()=>{lastMotion=null;if(document.hidden){panic();lfoClock=null;finishRecording();}});keyboard();writeComposer(C.defaults);updateGenReadouts();updateArpReadouts();motionSettings();update();requestAnimationFrame(draw);
})();
