/* SPDX-License-Identifier: MIT */
(function expose(){
"use strict";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tau=2*Math.PI;
const defaults=Object.freeze({mode:"hybrid",model:"6581",wave:"pulse",digi:"sine",register:15,writeRate:8000,offset:.65,volume:.3,pulse:.5,attack:.008,decay:.12,sustain:.65,release:.12,cutoff:6000,seed:420,jitter:0});
const ranges=Object.freeze({register:[0,15,1],writeRate:[1000,16000,100],offset:[0,1,.01],volume:[0,.7,.01],pulse:[.05,.95,.01],attack:[.001,.5,.001],decay:[.01,1,.01],sustain:[0,1,.01],release:[.01,1,.01],cutoff:[80,12000,10],seed:[0,4294967295,1],jitter:[0,.4,.01]});
const choices={mode:["synth","digi","hybrid"],model:["6581","8580"],wave:["pulse","saw","triangle","noise"],digi:["sine","pulse","triangle","noise","sample"]};
function validate(p){
 const r={};for(const [k,list]of Object.entries(choices)){if(!list.includes(p?.[k]))throw Error("Invalid "+k);r[k]=p[k];}
 for(const [k,[lo,hi]]of Object.entries(ranges)){const v=p[k];if(!Number.isFinite(v)||v<lo||v>hi||(["register","writeRate","seed"].includes(k)&&!Number.isInteger(v)))throw Error("Invalid "+k);r[k]=v;}
 return r;
}
function nibble(x){return Math.round(clamp(Number.isFinite(x)?x:0,-1,1)*7.5+7.5);}
function mixer(signal,code,model,offset){
 if(!Number.isInteger(code)||code<0||code>15||!choices.model.includes(model)||!Number.isFinite(signal)||!Number.isFinite(offset)||offset<0||offset>1)throw Error("Invalid DAC input");
 // Deliberately illustrative relative offsets, not measured chip calibration.
 return (signal+offset*(model==="6581"?.65:.025))*code/15;
}
function random(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
function wave(type,phase,pulse,noise){
 if(type==="sine")return Math.sin(tau*phase);
 if(type==="pulse")return phase<pulse?1:-1;
 if(type==="saw")return 2*phase-1;
 if(type==="triangle")return 1-4*Math.abs(phase-.5);
 return noise;
}
function parseWav(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<44||bytes.length>16*1024*1024)throw Error("WAV size exceeds limits");
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),str=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
 if(str(0,4)!=="RIFF"||str(8,4)!=="WAVE"||d.getUint32(4,true)!==bytes.length-8)throw Error("Invalid RIFF WAV");
 let pos=12,fmt=null,data=null;
 while(pos<bytes.length){
  if(pos+8>bytes.length)throw Error("Truncated WAV chunk");const tag=str(pos,4),n=d.getUint32(pos+4,true),start=pos+8,end=start+n;
  if(end+(n&1)>bytes.length)throw Error("Truncated WAV data");
  if(tag==="fmt "){if(fmt||n<16)throw Error("Invalid WAV fmt");fmt={format:d.getUint16(start,true),channels:d.getUint16(start+2,true),rate:d.getUint32(start+4,true),byteRate:d.getUint32(start+8,true),align:d.getUint16(start+12,true),bits:d.getUint16(start+14,true)};}
  if(tag==="data"){if(data)throw Error("Duplicate WAV data");data={start,n};}
  pos=end+(n&1);
 }
 if(!fmt||!data||fmt.format!==1||![1,2].includes(fmt.channels)||fmt.bits!==16||fmt.rate<8000||fmt.rate>96000||fmt.align!==fmt.channels*2||fmt.byteRate!==fmt.rate*fmt.align||data.n%fmt.align)throw Error("Use mono/stereo PCM16 WAV, 8–96 kHz");
 const frames=data.n/fmt.align;if(!frames||frames>fmt.rate*10)throw Error("Sample must be 0–10 seconds");
 const samples=new Float32Array(frames);for(let i=0;i<frames;i++){let sum=0;for(let c=0;c<fmt.channels;c++)sum+=d.getInt16(data.start+i*fmt.align+2*c,true);samples[i]=sum/(32768*fmt.channels);}
 return {rate:fmt.rate,samples};
}
function wav(samples,rate){
 if(!(samples instanceof Float32Array)||!Number.isInteger(rate)||rate<8000||rate>192000||samples.length>rate*30)throw Error("Invalid recording");
 const b=new ArrayBuffer(44+samples.length*4),d=new DataView(b),str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
 str(0,"RIFF");d.setUint32(4,b.byteLength-8,true);str(8,"WAVE");str(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,samples.length*4,true);
 for(let i=0;i<samples.length;i++){const x=clamp(Number.isFinite(samples[i])?samples[i]:0,-1,1),v=Math.round(x*(x<0?32768:32767));d.setInt16(44+i*4,v,true);d.setInt16(46+i*4,v,true);}return b;
}
function engine(rate){
 if(!Number.isInteger(rate)||rate<8000||rate>192000)throw Error("Invalid audio rate");
 let p=validate(defaults),voices=[],counter=0,clock=0,register=p.register,last=0,hp=0,lp=0,rng=random(p.seed),sample=null,digiOwner=null,digiPhase=0,samplePos=0,writeCount=0,manual=false;
 const hpR=Math.exp(-tau*20/rate);
 function configure(next){const n=validate({...p,...next});const reseed=n.seed!==p.seed;if(n.mode!==p.mode||n.digi!==p.digi){panic();}p=n;if(reseed)rng=random(p.seed);if(p.mode==="synth"||!digiOwner)register=p.register;}
 function noteOn(id,note,velocity=1,bend=0){
  if(typeof id!=="string"||!Number.isInteger(note)||note<0||note>127||!Number.isFinite(velocity)||!Number.isFinite(bend))return false;
  if(p.mode!=="synth"&&p.digi==="sample"&&!sample)return false;
  voices=voices.filter(v=>v.id!==id);if(voices.length>=3){const i=voices.findIndex(v=>v.releasing);voices.splice(i<0?0:i,1);}
  const v={id,note,velocity:clamp(velocity,0,1),bend:clamp(bend,-200,200),phase:0,env:0,age:0,releasing:false,releaseStart:0,releaseAge:0,serial:++counter,noise:0};
  manual=false;voices.push(v);if(p.mode!=="synth"){digiOwner=v;digiPhase=samplePos=clock=0;writeCount=0;}return true;
 }
 function noteOff(id){const v=voices.find(v=>v.id===id);if(v&&!v.releasing){v.releasing=true;v.releaseStart=v.env;v.releaseAge=0;}}
 function bendPrefix(prefix,cents){if(Number.isFinite(cents))for(const v of voices)if(v.id.startsWith(prefix))v.bend=clamp(cents,-200,200);}
 function silencePrefix(prefix){voices=voices.filter(v=>!v.id.startsWith(prefix));if(digiOwner&&!voices.includes(digiOwner)){digiOwner=voices.findLast(v=>!v.releasing)||null;digiPhase=samplePos=clock=0;}if(!voices.length)panic();}
 function panic(){voices=[];digiOwner=null;clock=0;register=p.register;last=hp=lp=0;manual=false;writeCount=0;rng=random(p.seed);}
 function setSample(s){if(!s||!(s.samples instanceof Float32Array)||!Number.isInteger(s.rate)||s.rate<8000||s.rate>96000||!s.samples.length||s.samples.length>s.rate*10||!s.samples.every(x=>Number.isFinite(x)&&Math.abs(x)<=1))throw Error("Invalid sample");panic();sample={rate:s.rate,samples:s.samples.slice()};}
 function clearSample(){panic();sample=null;}
 function writeRegister(value){if(!Number.isInteger(value)||value<0||value>15)throw Error("Invalid register");if(!voices.length&&!manual){last=p.offset*(p.model==="6581"?.65:.025)*register/15;hp=lp=0;}p={...p,register:value};register=value;manual=true;}
 const hz=v=>440*Math.pow(2,(v.note-69+v.bend/100)/12);
 function render(out){
  if(!(out instanceof Float32Array)||out.length>16384)throw Error("Invalid render buffer");
  const alpha=1-Math.exp(-tau*Math.min(p.cutoff,rate*.45)/rate);
  for(let i=0;i<out.length;i++){
   let sum=0;
   for(const v of voices){
    if(v.releasing){v.releaseAge+=1/rate;v.env=v.releaseStart*Math.max(0,1-v.releaseAge/p.release);}
    else{v.age+=1/rate;v.env=v.age<p.attack?v.age/p.attack:v.age<p.attack+p.decay?1-(1-p.sustain)*(v.age-p.attack)/p.decay:p.sustain;}
    const phase=v.phase;v.phase=(phase+Math.min(hz(v),rate*.45)/rate)%1;if(v.phase<phase)v.noise=2*rng()-1;
    sum+=wave(p.wave,phase,p.pulse,v.noise)*v.env*v.velocity*.2;
   }
   voices=voices.filter(v=>!v.releasing||v.releaseAge<p.release);
   if(digiOwner&&!voices.includes(digiOwner)){digiOwner=voices.findLast(v=>!v.releasing)||null;digiPhase=samplePos=clock=0;}
   const owner=p.mode!=="synth"?digiOwner:null;
   if(owner){
    if(p.digi==="sample"&&samplePos>=sample.samples.length){register=8;}
    else if(clock<=0){
     let x;
     if(p.digi==="sample"){const at=Math.floor(samplePos);x=sample&&at<sample.samples.length?sample.samples[at]:0;}
     else x=wave(p.digi,digiPhase,p.pulse,2*rng()-1);
     register=nibble(x*owner.env*owner.velocity);writeCount++;
     const interval=Math.max(1,rate/Math.min(rate,p.writeRate)*(1+(2*rng()-1)*p.jitter));
     clock+=interval;
     digiPhase=(digiPhase+hz(owner)*interval/rate)%1;
     if(p.digi==="sample")samplePos+=sample.rate*interval/rate*2**((owner.note-60+owner.bend/100)/12);
    }if(clock>0)clock--;
   }else register=p.register;
   // A shared register really scales every sounding oscillator. Digi-only has no oscillator carrier.
   lp+=alpha*((p.mode==="digi"?0:sum)-lp);
   if(!voices.length&&!manual){last=hp=lp=0;out[i]=0;continue;}
   const raw=mixer(lp,register,p.model,p.offset);
   hp=raw-last+hpR*hp;last=raw;
   out[i]=clamp(hp*p.volume,-.7,.7);
   if(manual&&Math.abs(hp)<1e-8&&!voices.length)manual=false;
  }
  return out;
 }
 function status(){return {voices:voices.length,register,writes:writeCount,hasSample:sample!==null};}
 return Object.freeze({configure,noteOn,noteOff,bendPrefix,silencePrefix,panic,setSample,clearSample,writeRegister,render,status});
}
globalThis.SpectralGlitch=Object.freeze({defaults,ranges,validate,nibble,mixer,parseWav,wav,engine});
})();

(function app(){
"use strict";
if(typeof document==="undefined")return;
const G=globalThis.SpectralGlitch,$=id=>document.getElementById(id),fields=Object.keys(G.defaults),held=new Map(),keys=new Map(),ports=new Map(),sustain=new Set(),deferred=new Set(),bends=new Map(),bindings=new Map();
const codes=["KeyZ","KeyS","KeyX","KeyD","KeyC","KeyV","KeyG","KeyB","KeyH","KeyN","KeyJ","KeyM","KeyQ","Digit2","KeyW","Digit3","KeyE","KeyR","Digit5","KeyT","Digit6","KeyY","Digit7","KeyU"],names=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"];
let p={...G.defaults},ctx,processor,source,engine,analyser,starting=null,octave=4,midi=null,midiToken=0,learn=null,loadedSample=null,sampleToken=0,patchToken=0,capture=null,take=null,auditionToken=0;
const status=msg=>$("glitch-status").textContent=msg;
function read(){const next={};for(const k of fields){const value=$("g-"+k).value;if(typeof G.defaults[k]==="number"&&value==="")throw Error("Enter "+k);next[k]=typeof G.defaults[k]==="number"?Number(value):value;}return G.validate(next);}
function show(){for(const k of Object.keys(G.ranges))$("g-"+k+"-out").textContent=String(p[k]);}
function change(k){
 try{const next=read();if(next.mode!==p.mode||next.digi!==p.digi)panic();p=next;if(engine){if(k==="register"&&p.mode==="synth")engine.writeRegister(p.register);engine.configure(p);}show();}
 catch(e){status(e.message);}
}
function apply(next){p=G.validate(next);panic();for(const k of fields)$("g-"+k).value=String(p[k]);if(engine)engine.configure(p);show();}
async function start(){
 if(starting)return starting;
 if(ctx&&ctx.state==="running")return;
 starting=(async()=>{
  if(!ctx){
   const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw Error("Web Audio unavailable");
   const c=new C();try{
    const e=G.engine(c.sampleRate);e.configure(p);if(loadedSample)e.setSample(loadedSample);
    const n=c.createScriptProcessor(512,1,2),z=c.createConstantSource(),a=c.createAnalyser();a.fftSize=1024;z.offset.value=0;
    n.onaudioprocess=ev=>{const left=ev.outputBuffer.getChannelData(0),right=ev.outputBuffer.getChannelData(1);e.render(left);right.set(left);
     if(capture){const count=Math.min(left.length,capture.data.length-capture.frames);capture.data.set(left.subarray(0,count),capture.frames);capture.frames+=count;if(capture.frames===capture.data.length)finishCapture();}};
    z.connect(n);n.connect(a).connect(c.destination);z.start();ctx=c;engine=e;processor=n;source=z;analyser=a;
   }catch(err){await c.close();throw err;}
  }
  if(ctx.state!=="running")await ctx.resume();
  if(ctx.state!=="running")throw Error("Audio context did not resume");status("Audio enabled");
 })();
 try{await starting;}finally{starting=null;}
}
function sync(){const active=new Set([...held.values()].map(v=>v.note));for(const [note,button]of keys)button.classList.toggle("active",active.has(note));}
async function press(id,note,velocity=1,bend=0){
 if(document.hidden||held.has(id))return;auditionToken++;const token={note};held.set(id,token);sync();
 try{await start();if(held.get(id)!==token||document.hidden)return;const cents=id.startsWith("m:")?(bends.get(id.slice(0,id.lastIndexOf(":")+1))||0):bend;if(!engine.noteOn(id,note,velocity,cents)){held.delete(id);status("Load a sample or choose another digi source");sync();}}
 catch(e){if(held.get(id)===token)held.delete(id);sync();status(e.message);}
}
function release(id){held.delete(id);engine?.noteOff(id);sync();}
function panic(){auditionToken++;held.clear();sustain.clear();deferred.clear();engine?.panic();sync();}
function keyboard(){
 const el=$("glitch-keys");el.replaceChildren();keys.clear();let white=0;
 for(let i=0;i<24;i++){const note=(octave+1)*12+i,n=names[note%12],black=n.includes("♯"),b=document.createElement("button");b.type="button";b.className="key "+(black?"black":"white");b.textContent=n;const hint=document.createElement("small");hint.textContent=codes[i].replace("Key","").replace("Digit","");b.append(hint);b.setAttribute("aria-label",n+Math.floor(note/12-1));
  if(black)b.style.setProperty("--pos",String(white-.315));else white++;
  b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press("p:"+e.pointerId,note);});
  for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,e=>release("p:"+e.pointerId));
  b.addEventListener("keydown",e=>{if(e.code==="Space"||e.code==="Enter"){e.preventDefault();press("button:"+note,note);}});b.addEventListener("keyup",e=>{if(e.code==="Space"||e.code==="Enter"){e.preventDefault();release("button:"+note);}});
  el.append(b);keys.set(note,b);
 }$("glitch-octave").textContent="C"+octave+"–B"+(octave+1);
}
const prefix=id=>"m:"+encodeURIComponent(id)+":",targets=["register","writeRate","offset","volume","pulse","attack","decay","sustain","release","cutoff","jitter"];
function clear(prefix,immediate){
 for(const id of [...held.keys()])if(id.startsWith(prefix))release(id);
 for(const set of [sustain,deferred])for(const id of [...set])if(id.startsWith(prefix))set.delete(id);
 if(immediate)engine?.silencePrefix(prefix);
}
function midiMessage(port,event){
 if(!midi||ports.get(port.id)!==port)return;const a=event.data;if(!a||a.length!==3||!Array.from(a).every(x=>Number.isInteger(x)&&x>=0&&x<=255)||a[1]>127||a[2]>127)return;
 const k=a[0]&240,ch=prefix(port.id)+(a[0]&15)+":",id=ch+a[1],cc=a[1],value=a[2];
 if(k===224){const v=cc+128*value,cents=200*(v-8192)/(v>=8192?8191:8192);bends.set(ch,cents);if(!document.hidden)engine?.bendPrefix(ch,cents);return;}
 if(document.hidden)return;
 if(k===144&&value){deferred.delete(id);if(held.has(id))release(id);press(id,cc,value/127);}
 else if(k===128||k===144){if(sustain.has(ch)&&held.has(id))deferred.add(id);else release(id);}
 else if(k===176){
  if(cc===64){if(value>=64)sustain.add(ch);else{sustain.delete(ch);for(const id of [...deferred])if(id.startsWith(ch)){deferred.delete(id);release(id);}}return;}
  if(cc===120||cc===123){clear(ch,cc===120);return;}
  const key=ch+cc;if(learn){if(bindings.has(key)||bindings.size<512){bindings.set(key,learn);$("glitch-learn-status").textContent="CC"+cc+" → "+learn;learn=null;}else $("glitch-learn-status").textContent="Mapping limit reached";}
  const target=bindings.get(key)||({1:"offset",7:"volume",74:"cutoff"}[cc]);if(target){const [lo,hi,step]=G.ranges[target];$("g-"+target).value=String(Math.min(hi,Math.max(lo,lo+Math.round((hi-lo)*value/127/step)*step)));change(target);}
 }
}
function reconcile(){
 if(!midi)return;const next=new Map([...midi.inputs.values()].filter(x=>x.state==="connected").map(x=>[x.id,x]));
 for(const [id,port]of ports)if(next.get(id)!==port){port.onmidimessage=null;ports.delete(id);clear(prefix(id),true);for(const k of [...bends.keys()])if(k.startsWith(prefix(id)))bends.delete(k);}
 for(const [id,port]of next)if(!ports.has(id)){ports.set(id,port);port.onmidimessage=e=>midiMessage(port,e);}
 $("glitch-midi-status").textContent=ports.size+" MIDI input(s) connected";
}
function stopMidi(){midiToken++;if(midi)midi.onstatechange=null;for(const [id,port]of ports){port.onmidimessage=null;clear(prefix(id),true);}ports.clear();bends.clear();midi=null;learn=null;$("glitch-midi").textContent="ENABLE MIDI";$("glitch-midi-status").textContent="MIDI disabled";}
async function toggleMidi(){if(midi){stopMidi();return;}if(typeof navigator.requestMIDIAccess!=="function"){status("Web MIDI unavailable");return;}const token=++midiToken;const button=$("glitch-midi");button.disabled=true;
 try{const [access]=await Promise.all([navigator.requestMIDIAccess({sysex:false}),start()]);if(token!==midiToken)return;midi=access;midi.onstatechange=reconcile;button.textContent="DISABLE MIDI";reconcile();}catch(e){if(token===midiToken){stopMidi();status(e.message);}}finally{button.disabled=false;}}
function download(data,type,name){const url=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function finishCapture(){if(!capture)return;take={data:capture.data.subarray(0,capture.frames),rate:capture.rate};capture=null;$("glitch-rec-status").textContent="Take ready · save WAV";}
let recToken=0;
$("glitch-record").addEventListener("click",async()=>{if(capture||take)return;const token=++recToken;try{await start();if(token!==recToken||document.hidden||capture||take)return;capture={data:new Float32Array(ctx.sampleRate*30),frames:0,rate:ctx.sampleRate};$("glitch-rec-status").textContent="Recording";}catch(e){status(e.message);}});
$("glitch-save-wav").addEventListener("click",()=>{recToken++;finishCapture();if(take){if(take.data.length)download(G.wav(take.data,take.rate),"audio/wav","spectral-glitch.wav");take=null;$("glitch-rec-status").textContent="Recorder idle";}});
$("glitch-start").addEventListener("click",()=>start().catch(e=>status(e.message)));
$("glitch-panic").addEventListener("click",panic);
$("glitch-midi").addEventListener("click",toggleMidi);
$("glitch-learn").addEventListener("click",()=>{const t=$("glitch-target").value;learn=learn?null:targets.includes(t)?t:null;$("glitch-learn-status").textContent=learn?"Move a MIDI knob":"Learn cancelled";});
$("glitch-clear-learn").addEventListener("click",()=>{bindings.clear();learn=null;$("glitch-learn-status").textContent="Mappings cleared";});
for(const k of fields)$( "g-"+k).addEventListener("input",()=>change(k));
const presets={classic:{...G.defaults,mode:"synth",offset:0},digi:{...G.defaults,mode:"digi",digi:"triangle",writeRate:4000,offset:1},hybrid:G.defaults,broken:{...G.defaults,mode:"hybrid",wave:"saw",digi:"pulse",writeRate:2500,offset:1,jitter:.25},clean:{...G.defaults,mode:"digi",model:"8580",offset:1},sample:{...G.defaults,mode:"digi",digi:"sample",offset:1}};
$("glitch-preset-load").addEventListener("click",()=>{const k=$("glitch-preset").value;if(Object.hasOwn(presets,k))apply(presets[k]);});
$("glitch-register-test").addEventListener("click",async()=>{panic();const token=auditionToken;try{await start();if(document.hidden||token!==auditionToken)return;const value=p.register===15?0:15;$("g-register").value=String(value);p={...p,register:value};engine.writeRegister(value);show();status("Register step audition · no oscillator");}catch(e){status(e.message);}});
$("glitch-sample").addEventListener("change",async()=>{const el=$("glitch-sample"),file=el.files?.[0],token=++sampleToken;if(!file)return;try{if(file.size>16*1024*1024)throw Error("Sample exceeds 16 MiB");const s=G.parseWav(new Uint8Array(await file.arrayBuffer()));if(token!==sampleToken)return;panic();loadedSample=s;engine?.setSample(s);apply({...p,digi:"sample",mode:"digi"});$("glitch-sample-status").textContent=(s.samples.length/s.rate).toFixed(2)+" s · "+s.rate+" Hz · C4 original pitch";}catch(e){if(token===sampleToken)status(e.message);}finally{if(token===sampleToken)el.value="";}});
$("glitch-clear-sample").addEventListener("click",()=>{sampleToken++;panic();loadedSample=null;engine?.clearSample();$("glitch-sample-status").textContent="No sample loaded";if(p.digi==="sample")apply({...p,digi:"sine"});});
$("glitch-save-patch").addEventListener("click",()=>download(JSON.stringify({schema:"spectral.glitch.v1",settings:p,octave},null,2)+"\n","application/json","spectral-glitch-patch.json"));
$("glitch-load-patch").addEventListener("change",async()=>{const el=$("glitch-load-patch"),file=el.files?.[0],token=++patchToken;if(!file)return;try{if(file.size>65536)throw Error("Patch too large");const x=JSON.parse(await file.text());if(token!==patchToken)return;if(x.schema!=="spectral.glitch.v1"||!Number.isInteger(x.octave)||x.octave<1||x.octave>7)throw Error("Invalid glitch patch");const next=G.validate(x.settings);apply(next);octave=x.octave;keyboard();status("Patch loaded · sample bytes not included");}catch(e){if(token===patchToken)status(e.message);}finally{if(token===patchToken)el.value="";}});
for(const [id,d]of [["glitch-oct-down",-1],["glitch-oct-up",1]])$(id).addEventListener("click",()=>{panic();octave=Math.max(1,Math.min(7,octave+d));keyboard();});
document.addEventListener("keydown",e=>{if(e.code==="Escape"){panic();return;}if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input,select,textarea,[contenteditable]"))return;const i=codes.indexOf(e.code);if(i<0)return;e.preventDefault();press("k:"+e.code,(octave+1)*12+i);});
document.addEventListener("keyup",e=>{if(codes.includes(e.code))release("k:"+e.code);});
window.addEventListener("blur",panic);document.addEventListener("visibilitychange",()=>{if(document.hidden){panic();recToken++;finishCapture();}});
const canvas=$("glitch-scope"),g=canvas.getContext("2d"),buffer=new Uint8Array(1024);
function frame(){
 if(engine){const s=engine.status();$("glitch-voices").textContent=s.voices+" / 3 voices";$("glitch-register").textContent="$D418: "+s.register.toString(16).toUpperCase()+" / 15 · "+s.writes+" writes";if(capture)$("glitch-rec-status").textContent=(capture.frames/capture.rate).toFixed(1)+" / 30 s";}
 if(analyser&&g){analyser.getByteTimeDomainData(buffer);g.clearRect(0,0,canvas.width,canvas.height);g.strokeStyle="#52e9c1";g.beginPath();for(let i=0;i<buffer.length;i++){const x=i*canvas.width/(buffer.length-1),y=buffer[i]*canvas.height/256;i?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}
 requestAnimationFrame(frame);
}
apply(G.defaults);keyboard();requestAnimationFrame(frame);
})();
