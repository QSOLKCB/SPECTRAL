/* SPDX-License-Identifier: MIT */
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import "../js/quantum.js";
import "../js/app.js";
import "../js/audio.js";
const Q=globalThis.SpectralQuantum,M=globalThis.SpectralMIDI,A=globalThis.SpectralAudio;
test("all quantum known answers",()=>expect(Q.selfTest()).toBe(32));
test("MIDI channels, velocity, note-off and controllers",()=>{
  for(let ch=0;ch<16;ch++){
    expect(M.decode([144+ch,60,127])).toEqual({type:"on",channel:ch,note:60,velocity:1});
    expect(M.decode([144+ch,60,0])).toEqual({type:"off",channel:ch,note:60});
    expect(M.decode([128+ch,60,1])).toEqual({type:"off",channel:ch,note:60});
  }
  expect(M.decode(new Uint8Array([176,64,127]))).toEqual({type:"cc",channel:0,controller:64,value:127});
  for(const data of [[],[144,60],[144,128,1],[144,60,-1],[240,1,2],[144,60,NaN]])expect(M.decode(data)).toBeNull();
});
function mockAudio(){
  const oscillators=[];
  const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}});
  const node=()=>({connect(n){(this.connections??=[]).push(n);return n;},disconnect(){this.disconnected=true;},gain:param(),frequency:param(),Q:param(),pan:param(),detune:param(),threshold:param(),ratio:param()});
  class Context{
    constructor(){this.currentTime=0;this.sampleRate=48000;this.state="running";this.destination=node();}
    createGain(){return node();}createBiquadFilter(){return node();}createStereoPanner(){return node();}
    createAnalyser(){return node();}createDynamicsCompressor(){return node();}createWaveShaper(){return node();}
    createOscillator(){const n=node();n.start=()=>{n.started=true;};n.stop=()=>{n.stopped=true;};oscillators.push(n);return n;}
  }
  return {Context,oscillators};
}
test("voice and FM lifecycle, tails, channel silence and panic",async()=>{
  const {Context,oscillators}=mockAudio();
  const previous=globalThis.AudioContext;globalThis.AudioContext=Context;
  try{
    await A.start();
    A.configure({wave:"square",waveB:"triangle",fmRatio:2,fmIndex:1,drive:.7,depth:.5});
    for(let i=0;i<12;i++)expect(A.noteOn("m:port:0:"+i,60+i)).toBe(true);
    expect(A.count()).toBe(12);expect(oscillators.length).toBe(36);
    expect(A.noteOn("overflow",60)).toBe(false);
    A.noteOff("m:port:0:0");expect(A.count()).toBe(11);
    expect(A.noteOn("knew",64)).toBe(true);
    expect(oscillators.slice(0,3).every(x=>x.stopped&&x.disconnected)).toBe(true);
    A.silencePrefix("m:port:0:");expect(A.count()).toBe(1);
    A.panic();expect(A.count()).toBe(0);
    expect(oscillators.every(x=>x.stopped&&x.disconnected)).toBe(true);
    A.configure({dimension:3,populations:[0,0,1],waveC:"triangle",depth:1,c:0});
    const before=oscillators.length;
    expect(A.noteOn("q3",60)).toBe(true);expect(oscillators.length-before).toBe(4);
    expect(oscillators.at(-1).type).toBe("triangle");expect(oscillators.at(-1).started).toBe(true);
    const gainWeights=()=>[before,before+1,before+3].map(i=>oscillators[i].connections[0].gain.value);
    expect(gainWeights()).toEqual([0,0,1]);
    A.configure({populations:[.25,.25,.5],depth:.5});expect(gainWeights()).toEqual([.625,.125,.25]);
    A.configure({quantum:false});expect(gainWeights()).toEqual([1,0,0]);
    A.configure({quantum:true,depth:1,populations:[0,1,0]});expect(gainWeights()).toEqual([0,1,0]);
    A.noteOff("q3");expect(oscillators.slice(before).every(x=>x.stopped)).toBe(true);
    A.configure({dimension:2});expect(oscillators.slice(before).every(x=>x.disconnected)).toBe(true);
    expect(A.count()).toBe(0);
    A.configure({dimension:4,populations:[0,0,0,1],depth:1,waveD:"sine",detuneD:0,entanglement:1,quantum:true});
    const start=oscillators.length;
    expect(A.noteOn("m:p:0:60",60,1,100)).toBe(true);expect(oscillators.length-start).toBe(5);
    const w=()=>[0,1,3,4].map(i=>oscillators[start+i].connections[0].gain.value);
    expect(w()).toEqual([0,0,0,1]);expect(oscillators[start+4].detune.value).toBe(150);
    expect(oscillators[start].detune.value).toBe(100);
    A.bendPrefix("m:p:1:",-200);expect(oscillators[start].detune.value).toBe(100);
    A.bendPrefix("m:p:0:",-200);expect(oscillators[start].detune.value).toBe(-200);
    A.configure({quantum:false});expect(w()).toEqual([1,0,0,0]);
    A.noteOff("m:p:0:60");A.bendPrefix("m:p:0:",40);expect(oscillators[start].detune.value).toBe(40);expect(oscillators.slice(start).every(x=>x.stopped)).toBe(true);
    A.configure({dimension:2});expect(oscillators.slice(start).every(x=>x.disconnected)).toBe(true);
  }finally{A.panic();globalThis.AudioContext=previous;}
});

const T=globalThis.SpectralQutrit,L=globalThis.SpectralMIDILearn;
test("all qutrit known answers",()=>expect(T.selfTest()).toBe(65));
test("MIDI learn isolates ports and channels and protects reserved CCs",()=>{
  const l=L(["depth","qRate"]);
  l.arm("qRate");expect(l.route("evolution",0,64)).toBeNull();expect(l.armed()).toBe("qRate");
  expect(l.route("evolution",0,21)).toEqual({target:"qRate",learned:true});
  expect(l.route("evolution",0,21)).toEqual({target:"qRate",learned:false});
  expect(l.route("evolution",1,21)).toBeNull();expect(l.route("other",0,21)).toBeNull();
  l.arm("depth");expect(l.route("evolution",0,120)).toBeNull();expect(l.route("evolution",0,123)).toBeNull();
  expect(l.route("evolution",0,21)).toEqual({target:"depth",learned:true});
  expect(l.entries().length).toBe(1);l.clear();expect(l.route("evolution",0,21)).toBeNull();
});

test("qutrit population-moving factory generators",()=>{
  const s=T.gate(T.basis(),"F"),p=T.probabilities(s);
  for(const k of [5,7]){
    const moved=T.probabilities(T.evolve(s,k,.5,.25));
    expect(moved.some((v,i)=>Math.abs(v-p[i])>.05)).toBe(true);
  }
});


/* Exercise the real application event handlers with a deterministic DOM/MIDI/RAF fixture. */
function motionFixture(source){
  const nodes=new Map(), frames=[], configured=[], played=[], bent=[], released=[], downloads=[], hits=[], silenced=[], previews=[];let panics=0,previewPlaying=false,previewStops=0;
  const drawing=new Proxy({}, {get:()=>()=>{}});
  function element(){
    const listeners=new Map();
    return {value:"0",min:"-2",max:"2",dataset:{unit:"turn/s"},checked:false,width:480,height:320,
      classList:{toggle(){}},style:{setProperty(){}},setAttribute(){},append(){},replaceChildren(){},click(){},
      getContext:()=>drawing,reportValidity:()=>true,
      addEventListener(name,fn){(listeners.get(name)||listeners.set(name,[]).get(name)).push(fn);},
      async emit(name,event={}){for(const fn of listeners.get(name)||[])await fn(event);}
    };
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  get("genSeed").value="420";get("genScale").value="minor";get("genDensity").value="0.8";get("genPercussion").checked=true;for(const [l,d,r]of [["A",3,.31],["B",4,.23],["C",2,.37]]){get("genDiv"+l).value=String(d);get("genRate"+l).value=String(r);}
  get("generator").value="1";get("pair-generator").value="XX";get("pair-side").value="A";get("pair-basis").value="Z";get("pair-measure-side").value="AB";get("bell-state").value="Phi+";get("quantum-mode").checked=true;
  const hadamard=element();hadamard.dataset.gate="H";
  const document=Object.assign(element(),{hidden:false,getElementById:get,createElement:element,querySelectorAll:selector=>selector==="[data-gate]"?[hadamard]:[]});
  const port={id:"fixture",name:"MK-425C fixture",state:"connected"};
  const globals={SpectralQuantum:Q,SpectralQutrit:T,SpectralPair:globalThis.SpectralPair,SpectralIndustrial:globalThis.SpectralIndustrial,SpectralAudio:{
    configure(p){configured.push(p);},start:async()=>{},panic(){panics++;},noteOn(...args){played.push(args);return true;},noteOff(id){released.push(id);},hit(...args){hits.push(args);return true;},silencePrefix(prefix){silenced.push(prefix);},bendPrefix(...args){bent.push(args);},playComposition(pcm){previews.push(pcm);previewPlaying=true;},stopComposition(){previewPlaying=false;previewStops++;},compositionPlaying:()=>previewPlaying,count:()=>0,analyser:()=>null
  }};
  const navigator={requestMIDIAccess:async()=>({inputs:new Map([[port.id,port]])})};
  new Function("globalThis","document","window","navigator","requestAnimationFrame","Blob","URL","setTimeout",source)(
    globals,document,{addEventListener(){}},navigator,fn=>frames.push(fn),class{constructor(parts,opts={}){this.parts=parts;this.type=opts.type;this.size=parts.reduce((n,p)=>n+(typeof p==="string"?p.length:p.byteLength),0);}},{createObjectURL(blob){downloads.push(blob);return "blob:fixture";},revokeObjectURL(){}},()=>0);
  return {get,document,port,configured,played,bent,released,downloads,hits,silenced,previews,previewStops:()=>previewStops,hadamard,panics:()=>panics,frame(now){const fn=frames.shift();if(!fn)throw Error("No scheduled frame");fn(now);}};
}
async function rateBurst(source,target,{midi=true}={}){
  const h=motionFixture(source);
  if(target==="qRate"){h.get("dimension").value="3";await h.get("dimension").emit("change");}
  if(target==="rateZ")await h.hadamard.emit("click");
  if(midi){
    await h.get("midi-enable").emit("click");
    h.get("learn-target").value=target;await h.get("learn").emit("click");
  }
  h.get("motion").checked=true;await h.get("motion").emit("input");h.frame(0);
  for(let i=1;i<=50;i++){
    if(midi)h.port.onmidimessage({data:new Uint8Array([176,21,80])});
    else{h.get(target).value=String(-2+4*80/127);await h.get(target).emit("input");}
    h.frame(i*20);
  }
  const rate=Number(h.get(target).value),actual=h.configured.at(-1);
  const expected=target==="qRate"?T.modulation(T.evolve(T.basis(),1,rate,1)):Q.bloch(Q.evolve(target==="rateZ"?Q.gate(Q.reset(),"H"):Q.reset(),["rateX","rateY","rateZ"].map(id=>id===target?rate:0),1));
  const error=Math.max(...["x","y","z"].map(k=>Math.abs(actual[k]-expected[k])),
    ...(target==="qRate"?actual.populations.map((v,i)=>Math.abs(v-expected.populations[i])):[]));
  return {error,actual,expected,readout:h.get(target+"-out").textContent,rate,h};
}

const appSource=readFileSync(new URL("../js/app.js",import.meta.url),"utf8");
test("50 Hz learned MIDI rate CCs preserve qubit and qutrit evolution",async()=>{
  for(const target of ["rateX","rateY","rateZ","qRate"]){
    const result=await rateBurst(appSource,target);
    expect(result.error<1e-10).toBe(true);
    expect(result.readout).toBe(result.rate+" turn/s");
  }
});
test("rapid on-screen rate changes preserve evolution; pause resets clock",async()=>{
  const {error,h}=await rateBurst(appSource,"qRate",{midi:false});
  expect(error<1e-10).toBe(true);
  const before=h.configured.at(-1);
  h.get("motion").checked=false;await h.get("motion").emit("input");h.frame(1020);h.frame(5020);
  h.get("motion").checked=true;await h.get("motion").emit("input");h.frame(5040);
  expect(h.configured.at(-1)).toEqual(before);
  h.frame(5080);
  expect(h.configured.at(-1).populations.some((v,i)=>Math.abs(v-before.populations[i])>1e-5)).toBe(true);
});

const E=globalThis.SpectralPair;
test("two-qubit mathematical known answers",()=>expect(E.selfTest()).toBe(93));
test("pair mode evolves under 50 Hz learned rate CCs and collapses",async()=>{
  const h=motionFixture(appSource);h.get("dimension").value="4";await h.get("dimension").emit("change");
  await h.get("midi-enable").emit("click");h.get("learn-target").value="pairRate";await h.get("learn").emit("click");
  h.get("motion").checked=true;await h.get("motion").emit("input");h.frame(0);
  let maxEntropy=0;
  for(let i=1;i<=50;i++){h.port.onmidimessage({data:new Uint8Array([176,21,80])});h.frame(i*20);maxEntropy=Math.max(maxEntropy,h.configured.at(-1).entanglement);}
  const expected=E.modulation(E.evolve(E.basis(),"XX",Number(h.get("pairRate").value),1)),actual=h.configured.at(-1);
  expect(actual.populations.every((v,i)=>Math.abs(v-expected.populations[i])<1e-10)).toBe(true);
  expect(Math.abs(actual.entanglement-expected.entanglement)<1e-10).toBe(true);
  expect(maxEntropy>.99).toBe(true);
  await h.get("bell-prepare").emit("click");expect(Math.abs(h.configured.at(-1).entanglement-1)<1e-10).toBe(true);
  h.get("pair-measure-side").value="A";await h.get("pair-measure").emit("click");expect(h.configured.at(-1).entanglement<1e-10).toBe(true);
});

test("pitch bend decoder endpoints and channel",()=>{
  expect(M.decode([224,0,0])).toEqual({type:"bend",channel:0,cents:-200});
  expect(M.decode([225,0,64])).toEqual({type:"bend",channel:1,cents:0});
  expect(M.decode([239,127,127])).toEqual({type:"bend",channel:15,cents:200});
});
test("portable MIDI profiles validate atomically and remove individual bindings",()=>{
  const l=L(["depth","qRate"]);l.arm("depth");l.route("p",0,73);const saved=l.snapshot();
  l.clear();l.restore(JSON.parse(JSON.stringify(saved)));expect(l.snapshot()).toEqual(saved);
  for(const bad of [{schema:"bad",bindings:[]},{schema:saved.schema,bindings:[...saved.bindings,...saved.bindings]},{schema:saved.schema,bindings:[{port:"p",channel:0,cc:64,target:"depth"}]},{schema:saved.schema,bindings:[{port:"p",channel:0,cc:2,target:"bad"}]}]){
    let refused=false;try{l.restore(bad);}catch{refused=true;}expect(refused).toBe(true);expect(l.snapshot()).toEqual(saved);
  }
  expect(l.remove("p",0,73)).toBe(true);expect(l.entries()).toEqual([]);
});
test("soft takeover waits for crossing and isolates controllers",()=>{
  const p=globalThis.SpectralPickup();
  expect(p.accept("a",0,64)).toBe(false);expect(p.accept("a",40,64)).toBe(false);
  expect(p.accept("b",100,64)).toBe(false);expect(p.accept("a",70,64)).toBe(true);
  expect(p.accept("a",80,70)).toBe(true);p.reset();expect(p.accept("a",80,64)).toBe(false);
});
test("MK-425C factory assignments route through actual MIDI handlers",async()=>{
  const h=motionFixture(appSource);await h.get("midi-enable").emit("click");
  h.get("factory-port").value=h.port.id;await h.get("factory-midi").emit("click");
  for(const [cc,target] of [[73,"depth"],[72,"cutoff"],[91,"resonance"],[1,"volume"],[93,"detuneC"],[71,"fmIndex"],[5,"fmRatio"],[84,"drive"]]){
    h.port.onmidimessage({data:new Uint8Array([176,cc,127])});expect(h.get(target).value).toBe(h.get(target).max);
    h.port.onmidimessage({data:new Uint8Array([176,cc,0])});expect(h.get(target).value).toBe(h.get(target).min);
  }
});

test("physical pitch bend event routes by channel, including later notes",async()=>{
  const h=motionFixture(appSource);await h.get("midi-enable").emit("click");
  h.port.onmidimessage({data:new Uint8Array([225,127,127])});
  expect(h.bent.at(-1)).toEqual(["m:fixture:1:",200]);
  h.port.onmidimessage({data:new Uint8Array([145,60,127])});
  h.port.onmidimessage({data:new Uint8Array([144,61,127])});
  await Promise.resolve();await Promise.resolve();
  expect(h.played).toEqual([["m:fixture:1:60",60,1,200],["m:fixture:0:61",61,1,0]]);
});


/* Model the HTML range step sanitizer for the FM ratio control. */
function steppedFM(h){
  const el=h.get("fmRatio");el.min="0.5";el.max="8";el.step="0.5";let value=2;
  Object.defineProperty(el,"value",{get:()=>String(value),set(v){value=Math.min(8,Math.max(.5,.5+Math.round((Number(v)-.5)/.5)*.5));}});
  return el;
}
async function pickupRepro(source){
  const h=motionFixture(source),el=steppedFM(h);
  await h.get("midi-enable").emit("click");h.get("factory-port").value=h.port.id;await h.get("factory-midi").emit("click");
  h.get("soft-takeover").checked=true;await h.get("soft-takeover").emit("change");
  const send=(cc,v)=>h.port.onmidimessage({data:new Uint8Array([176,cc,v])});
  const values=[];
  for(const v of [24,25,26,27,32,64,127]){send(5,v);values.push(Number(el.value));}
  return {h,el,send,values};
}
async function hiddenBendRepro(source){
  const h=motionFixture(source);await h.get("midi-enable").emit("click");
  const send=data=>h.port.onmidimessage({data:new Uint8Array(data)});
  send([224,127,127]);send([225,0,0]);
  h.document.hidden=true;await h.document.emit("visibilitychange");
  const bendsBefore=h.bent.length;send([224,0,64]);send([144,62,127]);send([176,7,127]);
  await Promise.resolve();await Promise.resolve();
  const hiddenPlayed=h.played.length,hiddenBendCalls=h.bent.length-bendsBefore,hiddenVolume=h.get("volume").value;
  h.document.hidden=false;await h.document.emit("visibilitychange");
  send([144,60,127]);send([145,61,127]);await Promise.resolve();await Promise.resolve();
  return {h,hiddenPlayed,hiddenBendCalls,hiddenVolume};
}

test("MK-425C FM ratio stays acquired through range step rounding",async()=>{
  const {h,el,send,values}=await pickupRepro(appSource);
  expect(values).toEqual([2,2,2,2,2.5,4.5,8]);
  el.value="2";await el.emit("input");
  send(5,127);expect(el.value).toBe("2");send(5,25);send(5,127);expect(el.value).toBe("8");
  h.get("learn-target").value="fmRatio";await h.get("learn").emit("click");send(6,127);
  send(6,0);expect(el.value).toBe("0.5");
  send(5,127);expect(el.value).toBe("0.5");
  send(5,0);send(5,127);expect(el.value).toBe("8");
  h.get("preset").value="first";await h.get("apply-preset").emit("click");
  send(5,127);expect(el.value).toBe("2");
});
test("hidden-tab pitch bend cache stays current without playing notes or applying CCs",async()=>{
  const {h,hiddenPlayed,hiddenBendCalls,hiddenVolume}=await hiddenBendRepro(appSource);
  expect(h.panics()).toBe(1);expect(hiddenPlayed).toBe(0);expect(hiddenBendCalls).toBe(0);expect(hiddenVolume).toBe("0");
  expect(h.played).toEqual([["m:fixture:0:60",60,1,0],["m:fixture:1:61",61,1,-200]]);
});

const audioSource=readFileSync(new URL("../js/audio.js",import.meta.url),"utf8"),htmlSource=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const I=globalThis.SpectralIndustrial;
test("industrial matrix sums routes without mutating base or leaking quantum bypass",()=>{
  const p={cutoff:1000,drive:.2,fmIndex:1,dimension:4,quantum:true,x:.5,y:-.5,z:1,entanglement:1};
  const r=[{source:"x",target:"cutoff",amount:1},{source:"entropy",target:"drive",amount:.5},{source:"lfo",target:"pan",amount:.8}];
  expect(I.matrix(p,r,-.5)).toEqual({cutoff:2000,panOffset:-.4,drive:.7,fmIndex:1});
  expect(I.matrix({...p,quantum:false},r,-.5)).toEqual({cutoff:1000,panOffset:-.4,drive:.2,fmIndex:1});
  expect(p.cutoff).toBe(1000);
  expect(I.matrix(p,[{source:"z",target:"fmIndex",amount:1}],0).fmIndex).toBe(3);
});
test("arpeggio order, octaves and bounce are bounded",()=>{
  const n=[{id:"a",note:72},{id:"b",note:60},{id:"c",note:67}];
  expect(I.arpNotes(n,"up",2).map(x=>x.note)).toEqual([60,67,72,72,79,84]);
  expect(I.arpNotes(n,"down",1).map(x=>x.note)).toEqual([72,67,60]);
  expect(I.arpNotes(n,"bounce",1).map(x=>x.note)).toEqual([60,67,72,67]);
  expect(I.arpNotes(n,"order",1).map(x=>x.note)).toEqual([72,60,67]);
  expect(I.arpNotes([{note:120}],"up",2).map(x=>x.note)).toEqual([120]);
});
test("live PCM16 WAV header, channels, clipping and nonfinite samples",()=>{
  const w=new DataView(I.wav([-2,.5,NaN],[1,-.5,Infinity],48000));
  expect(w.byteLength).toBe(56);expect(w.getUint32(4,true)).toBe(48);expect(w.getUint16(22,true)).toBe(2);
  expect(w.getUint32(24,true)).toBe(48000);expect(w.getUint16(34,true)).toBe(16);expect(w.getUint32(40,true)).toBe(12);
  expect(Array.from({length:6},(_,i)=>w.getInt16(44+i*2,true))).toEqual([-32768,32767,16384,-16384,0,0]);
  let refused=false;try{I.wav([0],[0],48000,2);}catch{refused=true;}expect(refused).toBe(true);
});
test("actual arpeggiator handlers sequence held notes and do not catch up after stall",async()=>{
  const h=motionFixture(appSource);await h.get("midi-enable").emit("click");
  h.get("arp").checked=true;await h.get("arp").emit("change");h.get("arpBpm").value="120";h.get("arpGate").value=".5";h.get("arpPattern").value="up";h.get("arpOctaves").value="1";
  const send=data=>h.port.onmidimessage({data:new Uint8Array(data)});
  send([144,67,127]);send([144,60,127]);await Promise.resolve();await Promise.resolve();expect(h.played.length).toBe(0);
  h.frame(0);h.frame(125);h.frame(250);h.frame(3000);
  expect(h.played.map(x=>x[1])).toEqual([60,67,60]);
  expect(h.released.includes("m:fixture:0:60")).toBe(true);
  send([128,60,0]);send([128,67,0]);h.frame(4000);expect(h.played.length).toBe(3);
  h.get("arp").checked=false;await h.get("arp").emit("change");send([144,64,127]);await Promise.resolve();await Promise.resolve();expect(h.played.at(-1)[1]).toBe(64);
});
test("industrial rack, four oscillator voice, noise and bounded PCM tap",async()=>{
  const all=[],sources=[],processors=[],connections=[];
  const param=()=>({value:0,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;}});
  const node=kind=>{const n={kind,gain:param(),frequency:param(),Q:param(),pan:param(),detune:param(),threshold:param(),ratio:param(),delayTime:param(),connect(x){connections.push([this,x]);return x;},disconnect(x){this.disconnected=true;if(x)this.detached=x;},start(){this.started=true;},stop(){this.stopped=true;},setPeriodicWave(w){this.periodic=w;this.type="custom";}};all.push(n);return n;};
  class Context{
    constructor(){this.currentTime=0;this.sampleRate=8000;this.state="running";this.destination=node("destination");}
    createGain(){return node("gain");}createBiquadFilter(){return node("filter");}createStereoPanner(){return node("pan");}createAnalyser(){return node("analyser");}
    createDynamicsCompressor(){return node("compressor");}createWaveShaper(){return node("shaper");}createDelay(){return node("delay");}createConvolver(){return node("convolver");}
    createOscillator(){const n=node("osc");sources.push(n);return n;}createBufferSource(){const n=node("noise");sources.push(n);return n;}
    createBuffer(ch,len){const a=Array.from({length:ch},()=>new Float32Array(len));return {getChannelData:i=>a[i]};}
    createPeriodicWave(r,i){return {r,i};}createScriptProcessor(){const n=node("processor");processors.push(n);return n;}
  }
  const g={AudioContext:Context};new Function("globalThis",audioSource)(g);const a=g.SpectralAudio;await a.start();
  a.configure({dimension:4,populations:[1,0,0,0],oscMode:"additive",filterType:"notch",noise:.5,ring:.5,chorus:.5,delayMix:.5,feedback:.8,reverb:.5,crush:.5});
  expect(a.noteOn("pair",60)).toBe(true);expect(sources.length).toBe(7);expect(sources[1].type).toBe("custom");
  expect(all.find(n=>n.kind==="filter").type).toBe("notch");expect(all.filter(n=>n.kind==="delay").length).toBe(2);
  expect(sources.find(n=>n.kind==="noise").loop).toBe(true);a.panic();expect(sources.slice(1).every(n=>n.stopped&&n.disconnected)).toBe(true);
  expect(sources[0].stopped===undefined).toBe(true);
  const drumStart=sources.length;
  for(const kind of ["kick","hat","snare","tom"])expect(a.hit("m:drums:0:62:gen:C",kind,.8)).toBe(true);
  expect(a.count()).toBe(4);expect(sources.slice(drumStart).map(n=>n.kind)).toEqual(["osc","noise","noise","osc"]);
  sources[drumStart].onended();expect(a.count()).toBe(3);expect(sources[drumStart].disconnected).toBe(true);
  a.silencePrefix("m:drums:1:");expect(a.count()).toBe(3);
  a.silencePrefix("m:drums:0:");expect(a.count()).toBe(0);
  expect(sources.slice(drumStart).every(n=>n.stopped&&n.disconnected)).toBe(true);
  for(let i=0;i<12;i++)expect(a.noteOn("full"+i,60+i)).toBe(true);
  expect(a.hit("overflow","kick")).toBe(false);expect(a.count()).toBe(12);
  a.panic();
  const stressStart=sources.length;for(let i=0;i<40;i++)expect(a.hit("transient:"+i,"hat")).toBe(true);
  expect(a.count()).toBe(12);expect(sources.slice(stressStart,stressStart+28).every(n=>n.stopped&&n.disconnected)).toBe(true);
  a.panic();expect(a.count()).toBe(0);expect(sources.slice(stressStart).every(n=>n.stopped&&n.disconnected)).toBe(true);
  a.recordStart(1);const proc=processors[0],input={length:9000,numberOfChannels:2,getChannelData:i=>new Float32Array(9000).fill(i?-.5:.5)};
  proc.onaudioprocess({inputBuffer:input});expect(a.recordStatus()).toEqual({active:false,seconds:1});expect(proc.onaudioprocess).toBeNull();
  const w=new DataView(a.recordStop());expect(w.getUint32(40,true)).toBe(32000);expect(w.getInt16(44,true)).toBe(16384);expect(w.getInt16(46,true)).toBe(-16384);expect(a.recordStatus()).toBeNull();
  expect(connections.some(([from,to])=>to===proc&&from.detached===proc)).toBe(true);
  const pcm={rate:22050,frames:3,left:new Float32Array([.1,2,NaN]),right:new Float32Array([-.1,-2,0])};
  a.playComposition(pcm);const preview=sources.at(-1);expect(a.compositionPlaying()).toBe(true);
  expect(preview.started).toBe(true);expect(preview.buffer.getChannelData(0)[1]).toBe(1);expect(preview.buffer.getChannelData(1)[1]).toBe(-1);
  expect(preview.buffer.getChannelData(0)[2]).toBe(0);
  const output=connections.find(([from])=>from===preview)[1];
  const live=connections.filter(([,to])=>to===output).find(([from])=>from.kind==="gain")[0];
  expect(live.gain.value).toBe(0);
  a.noteOn("interrupt",62);expect(a.compositionPlaying()).toBe(false);expect(preview.stopped&&preview.disconnected).toBe(true);expect(live.gain.value).toBe(1);
  a.playComposition(pcm);expect(a.count()).toBe(0);const second=sources.at(-1);second.onended();expect(a.compositionPlaying()).toBe(false);expect(second.disconnected).toBe(true);
  a.playComposition(pcm);const third=sources.at(-1);a.panic();expect(a.compositionPlaying()).toBe(false);expect(third.stopped&&third.disconnected).toBe(true);
});
function patchForm(h,html){
  const attrs=(str,name)=>str.match(new RegExp("(?:^|\\s)"+name+'="([^"]*)"'))?.[1];
  for(const match of html.matchAll(/<input\b([^>]+)>/g)){const s=match[1],id=attrs(s,"id");if(!id)continue;const e=h.get(id);for(const k of ["min","max","step","value"])if(attrs(s,k)!==undefined)e[k]=attrs(s,k);e.checked=/\bchecked\b/.test(s);}
  for(const match of html.matchAll(/<select\b([^>]+)>([\s\S]*?)<\/select>/g)){const id=attrs(match[1],"id");if(!id)continue;const e=h.get(id);e.options=[...match[2].matchAll(/<option\b([^>]*)>([^<]*)<\/option>/g)].map(m=>({value:attrs(m[1],"value")??m[2],selected:/\bselected\b/.test(m[1])}));e.value=(e.options.find(o=>o.selected)||e.options[0])?.value??"";}
}
test("user patch round-trip and invalid import preserve instrument state",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);
  h.get("preset").value="rust";await h.get("apply-preset").emit("click");
  await h.get("patch-save").emit("click");
  if(!h.downloads.length)throw Error(h.get("patch-status").textContent);
  const p=JSON.parse(h.downloads.at(-1).parts[0]);
  expect(p.dimension).toBe(3);expect(p.numbers.reverb).toBe(.6);
  h.get("preset").value="first";await h.get("apply-preset").emit("click");
  const input=h.get("patch-load");input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");
  expect(h.get("dimension").value).toBe("3");expect(h.get("reverb").value).toBe("0.6");
  const before=h.configured.at(-1);p.numbers.feedback=2;input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");
  expect(h.configured.at(-1)).toEqual(before);expect(h.get("patch-status").textContent).toBe("Invalid patch number: feedback");
});

const G=globalThis.SpectralGenerative;
test("generative logical streams replay 1000 steps independently and stay bounded",()=>{
  const cfg={...G.defaults,density:1},a=G.create(420),b=G.create(420),c=G.create(420);
  let same=true,bounded=true,isolated=true;const drums=new Set(),notes=new Set();
  for(let i=0;i<1000;i++){const lane=["A","B","C"][i%3],x=a.step(lane,.125,62,1,cfg),y=b.step(lane,.125,62,1,cfg);
    same&&=JSON.stringify(x)===JSON.stringify(y);bounded&&=x.probability>=0&&x.probability<=1&&(x.note===null||x.note>=0&&x.note<=127);
    if(lane==="A")isolated&&=JSON.stringify(x)===JSON.stringify(c.step("A",.125,62,1,cfg));
    if(x.drum)drums.add(x.drum);if(x.note!==null)notes.add(x.note);}
  expect(same).toBe(true);expect(bounded).toBe(true);expect(isolated).toBe(true);expect(drums.size).toBe(4);expect(notes.size>4).toBe(true);
  expect(a.snapshot()).toEqual(b.snapshot());expect(a.snapshot().steps).toEqual([334,333,333]);
  expect(Math.abs(Math.hypot(...a.snapshot().pair)-1)<1e-10).toBe(true);
});
test("generative absolute grid drops missed ticks, validates config, and gates density",()=>{
  expect(G.due(null,0,125)).toEqual({next:125,skipped:0});expect(G.due(125,100,125)).toBeNull();expect(G.due(125,500,125)).toEqual({next:625,skipped:3});
  const cfg={...G.defaults,seed:0,density:0};expect(G.create(0).step("B",.2,127,1,cfg).active).toBe(false);
  let refused=false;try{G.validate({...cfg,divA:0});}catch{refused=true;}expect(refused).toBe(true);
});
test("one held D4 generates three independent lanes, stops on release and skips stalls",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);
  h.get("gen").checked=true;await h.get("gen").emit("change");h.get("genDensity").value="1";
  expect(["A","B","C"].map(l=>h.get("genDiv"+l).value)).toEqual(["3","4","2"]);
  await h.get("midi-enable").emit("click");const send=data=>h.port.onmidimessage({data:new Uint8Array(data)});
  send([144,62,127]);await Promise.resolve();await Promise.resolve();expect(h.played.length).toBe(0);
  h.frame(0);h.frame(125);h.frame(167);h.frame(250);h.frame(500);
  expect(h.played.some(x=>x[0].endsWith(":gen:A"))).toBe(true);expect(h.played.some(x=>x[0].endsWith(":gen:B"))).toBe(true);expect(h.hits.length).toBe(3);
  const count=h.played.length,drums=h.hits.length;h.frame(4000);expect(h.played.length-count).toBe(2);expect(h.hits.length-drums).toBe(1);
  send([128,62,0]);const end=h.played.length;h.frame(5000);expect(h.played.length).toBe(end);
  h.get("arp").checked=true;await h.get("arp").emit("change");expect(h.get("gen").checked).toBe(false);
});
test("generative patch persistence and legacy SYNTH-005 compatibility",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);h.get("preset").value="singularity";await h.get("apply-preset").emit("click");
  await h.get("patch-save").emit("click");const p=JSON.parse(h.downloads.at(-1).parts[0]);expect(p.generative.enabled).toBe(true);expect(p.generative.scale).toBe("phrygian");
  const input=h.get("patch-load");delete p.generative;p.flags.arp=true;input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("gen").checked).toBe(false);expect(h.get("arp").checked).toBe(true);
  p.generative={...G.defaults,enabled:true};input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("patch-status").textContent).toBe("Choose arpeggiator or generative mode");expect(h.get("gen").checked).toBe(false);
});

test("generative transport respects MIDI sustain, all-sound-off, hidden tabs and restart",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);
  h.get("gen").checked=true;await h.get("gen").emit("change");h.get("genDensity").value="1";
  await h.get("midi-enable").emit("click");const send=data=>h.port.onmidimessage({data:new Uint8Array(data)});
  send([144,62,127]);await Promise.resolve();await Promise.resolve();h.frame(0);
  const first=h.played.map(x=>x[1]);expect(first.length).toBe(2);
  send([176,64,127]);send([128,62,0]);h.frame(500);expect(h.played.length).toBe(4);
  send([176,64,0]);h.frame(1000);expect(h.played.length).toBe(4);
  send([144,62,127]);await Promise.resolve();await Promise.resolve();h.frame(1100);
  expect(h.played.slice(-2).map(x=>x[1])).toEqual(first);
  send([176,120,0]);expect(h.silenced.at(-1)).toBe("m:fixture:0:");const n=h.played.length,dr=h.hits.length;h.frame(2000);expect(h.played.length).toBe(n);expect(h.hits.length).toBe(dr);
  send([144,62,127]);await Promise.resolve();await Promise.resolve();h.frame(2100);
  h.document.hidden=true;await h.document.emit("visibilitychange");const end=h.played.length;
  send([144,64,127]);h.frame(3000);h.document.hidden=false;await h.document.emit("visibilitychange");h.frame(4000);
  expect(h.played.length).toBe(end);expect(h.get("gen-status").textContent).toBe("Hold a note · generative clock idle");
});
test("generative lane measurement collapse, density and rate controls preserve logical invariants",()=>{
  const config={...G.defaults,seed:11,density:1,rateC:0},g=G.create(11);
  for(let i=0;i<12;i++){const ev=g.step("C",.2,62,1,config);expect(ev.outcome).toBe(0);expect(ev.drum).toBe("kick");}
  expect(g.snapshot().pair).toEqual(E.basis());
  const silent={...config,percussion:false,rateC:.7};expect(g.step("C",.2,62,1,silent).active).toBe(false);
  const x=G.create(11),y=G.create(11);let diverged=false;
  for(let i=0;i<100;i++){const a=x.step("A",.2,62,1,{...config,rateA:0}),b=y.step("A",.2,62,1,{...config,rateA:.7});diverged||=a.outcome!==b.outcome;}
  expect(diverged).toBe(true);
});

const C=globalThis.SpectralComposer;
const compConfig=(overrides={})=>({settings:{...C.defaults,bars:4,...overrides},generator:{...G.defaults,density:1},bpm:240,gate:.6});
test("composition exact replay, chord progression, motif recall and bounds",()=>{
  const cfg=compConfig({bars:16,variation:0,accent:1}),a=C.build(cfg),b=C.build(cfg);
  expect(a).toEqual(b);expect(C.replay(JSON.parse(JSON.stringify(a)))).toEqual(a);
  expect(a.ppqn).toBe(840);expect(a.ticks).toBe(16*4*840);
  expect(a.arrangement.map(x=>x.section)).toEqual(["intro","intro","intro","intro","verse","verse","verse","verse","chorus","chorus","chorus","chorus","breakdown","breakdown","breakdown","breakdown"]);
  expect(a.arrangement.slice(0,4).map(x=>x.degree)).toEqual([1,6,3,7]);
  expect(a.motif.length).toBe(16);
  expect(a.events.every(e=>Number.isInteger(e.tick)&&Number.isInteger(e.duration)&&e.tick>=0&&e.tick+e.duration<=a.ticks&&e.note>=0&&e.note<=127&&e.velocity>=1&&e.velocity<=127)).toBe(true);
  expect(a.events.some(e=>e.lane==="B"&&e.tick===8*4*840&&a.events.filter(x=>x.lane==="B"&&x.tick===e.tick).length>=3)).toBe(true);
  const changed=C.build({...cfg,generator:{...cfg.generator,seed:421}});expect(JSON.stringify(changed.events)!==JSON.stringify(a.events)).toBe(true);
  const varied=C.build({...cfg,settings:{...cfg.settings,variation:1}});expect(JSON.stringify(varied.events)!==JSON.stringify(a.events)).toBe(true);
  const reordered=Object.fromEntries(Object.entries(a).reverse());expect(C.replay(reordered)).toEqual(a);
  const tampered=JSON.parse(JSON.stringify(a));tampered.events[0].note^=1;let refused=false;try{C.replay(tampered);}catch{refused=true;}expect(refused).toBe(true);
  const extremes=C.build({...cfg,settings:{...cfg.settings,root:127},generator:{...cfg.generator,divA:8,divB:8,divC:8}});
  expect(extremes.events.length>1000).toBe(true);expect(extremes.events.every(e=>e.note>=0&&e.note<=127)).toBe(true);
});
function decodeSMF(bytes){
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),str=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n)),tracks=[];
  if(str(0,4)!=="MThd"||v.getUint32(4)!==6||v.getUint16(8)!==1)throw Error("Bad MIDI header");
  const count=v.getUint16(10),ppqn=v.getUint16(12);let pos=14;
  const vlq=()=>{let n=0;for(let i=0;i<4;i++){const x=bytes[pos++];n=(n<<7)|(x&127);if(!(x&128))return n;}throw Error("VLQ overflow");};
  for(let tr=0;tr<count;tr++){
    if(str(pos,4)!=="MTrk")throw Error("Bad track header");const end=pos+8+v.getUint32(pos+4);pos+=8;let tick=0,closed=false;const events=[];
    while(pos<end){tick+=vlq();const s=bytes[pos++];if(s===255){const kind=bytes[pos++],len=vlq(),data=Array.from(bytes.slice(pos,pos+len));pos+=len;events.push({tick,s,kind,data});if(kind===47){closed=true;break;}}
      else{if(s<128||s>=240)throw Error("Unexpected status");const n=(s&240)===192?1:2,data=Array.from(bytes.slice(pos,pos+n));pos+=n;events.push({tick,s,data});}}
    if(pos!==end||!closed)throw Error("Track length mismatch");tracks.push(events);
  }
  if(pos!==bytes.length)throw Error("Trailing MIDI bytes");return {ppqn,tracks};
}
test("SMF format 1 round-trips exact note-on/off ticks and percussion channel",()=>{
  const p=C.build(compConfig()),m=decodeSMF(C.midi(p));expect(m.ppqn).toBe(840);expect(m.tracks.length).toBe(4);
  const tempo=m.tracks[0].find(x=>x.kind===81);expect(tempo.data.reduce((n,x)=>n*256+x,0)).toBe(250000);
  for(const [i,l]of ["A","B","C"].entries()){
    const track=m.tracks[i+1],ch=i===2?9:i,expected=p.events.filter(e=>e.lane===l);
    expect(track.filter(e=>e.s===(0x90|ch)).map(e=>[e.tick,...e.data])).toEqual(expected.map(e=>[e.tick,e.note,e.velocity]));
    const ons=new Map(),offs=[];for(const e of track){if(e.s===(0x90|ch)){if(ons.has(e.data[0]))throw Error("Overlapping MIDI note");ons.set(e.data[0],e.tick);}if(e.s===(0x80|ch)){offs.push([ons.get(e.data[0]),e.tick,e.data[0]]);ons.delete(e.data[0]);}}
    expect(ons.size).toBe(0);expect(offs).toEqual(expected.map(e=>[e.tick,e.tick+e.duration,e.note]));expect(track.at(-1).tick).toBe(p.ticks);
  }
});
test("aligned stereo stems sum to mix and respect mute, solo, pan and envelopes",()=>{
  const p=C.build(compConfig()),a=C.render(p,"A"),b=C.render(p,"B"),c=C.render(p,"C"),m=C.render(p);
  expect([a.frames,b.frames,c.frames,m.frames]).toEqual(Array(4).fill(m.frames));expect(m.rate).toBe(22050);
  let error=0,finite=true;for(let i=0;i<m.frames;i++){error=Math.max(error,Math.abs(m.left[i]-a.left[i]-b.left[i]-c.left[i]),Math.abs(m.right[i]-a.right[i]-b.right[i]-c.right[i]));finite&&=Number.isFinite(m.left[i])&&Number.isFinite(m.right[i]);}
  expect(error<1e-6).toBe(true);expect(finite).toBe(true);expect(a.left.some(x=>x!==0)).toBe(true);expect(b.right.some(x=>x!==0)).toBe(true);expect(c.left.some(x=>x!==0)).toBe(true);
  const solo={...C.defaults.mix,A:{...C.defaults.mix.A,solo:true,pan:-1,attack:.2},B:{...C.defaults.mix.B,mute:false}};
  const s=C.build(compConfig({mix:solo})),r=C.render(s),silence=C.render(s,"B");expect(r.right.every(x=>x===0)).toBe(true);expect(silence.left.every(x=>x===0)).toBe(true);expect(r.left.some(x=>x!==0)).toBe(true);
  const mm=decodeSMF(C.midi(s));expect(mm.tracks[2].some(e=>(e.s&240)===144)).toBe(false);expect(mm.tracks[3].some(e=>(e.s&240)===144)).toBe(false);
  const w=new DataView(C.wav(p,"A"));expect(w.getUint32(24,true)).toBe(22050);expect(w.getUint32(40,true)).toBe(a.frames*4);expect(w.getUint16(22,true)).toBe(2);expect(w.getUint16(34,true)).toBe(16);
});
test("composer UI freezes and exports plan, rejects tampering, and stops preview on live note",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);
  h.get("compBars").value="4";h.get("arpBpm").value="240";await h.get("composer-build").emit("click");await h.get("composer-save").emit("click");
  const plan=JSON.parse(h.downloads.at(-1).parts[0]);expect(plan.config.settings.root).toBe(62);expect(plan.config.settings.bars).toBe(4);
  await h.get("composer-midi").emit("click");expect(decodeSMF(h.downloads.at(-1).parts[0]).tracks.length).toBe(4);
  await h.get("composer-wav-B").emit("click");expect(new DataView(h.downloads.at(-1).parts[0]).getUint32(24,true)).toBe(22050);
  await h.get("composer-preview").emit("click");expect(h.previews.length).toBe(1);
  await h.get("midi-enable").emit("click");h.port.onmidimessage({data:new Uint8Array([144,62,127])});await Promise.resolve();await Promise.resolve();
  expect(h.previewStops()).toBe(1);expect(h.played.at(-1)[1]).toBe(62);
  h.get("compRoot").value="64";await h.get("compRoot").emit("input");const count=h.downloads.length;await h.get("composer-save").emit("click");expect(h.downloads.length).toBe(count);
  const input=h.get("composer-load");input.files=[{size:1000,text:async()=>JSON.stringify(plan)}];await input.emit("change");expect(h.get("compRoot").value).toBe("62");
  const broken=JSON.parse(JSON.stringify(plan));broken.events[0].velocity=0;input.files=[{size:1000,text:async()=>JSON.stringify(broken)}];await input.emit("change");
  expect(h.get("composer-status").textContent).toBe("Composition differs from seeded replay");await h.get("composer-save").emit("click");expect(JSON.parse(h.downloads.at(-1).parts[0])).toEqual(plan);
});
test("composer settings persist in patch and legacy patch restores defaults",async()=>{
  const h=motionFixture(appSource);patchForm(h,htmlSource);h.get("compRoot").value="67";h.get("compAVolume").value="0.3";h.get("compBSolo").checked=true;
  await h.get("patch-save").emit("click");const p=JSON.parse(h.downloads.at(-1).parts[0]);expect(p.composer.root).toBe(67);expect(p.composer.mix.A.volume).toBe(.3);expect(p.composer.mix.B.solo).toBe(true);
  const input=h.get("patch-load");h.get("compRoot").value="60";input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("compRoot").value).toBe("67");
  delete p.composer;input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("compRoot").value).toBe("62");expect(h.get("compBSolo").checked).toBe(false);
});

const W=globalThis.SpectralWorkstation;
function decodeStoredZip(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),u16=i=>d.getUint16(i,true),u32=i=>d.getUint32(i,true),str=(i,n)=>String.fromCharCode(...bytes.subarray(i,i+n));
  const end=bytes.length-22,entries=u16(end+10),start=u32(end+16);
  if(u32(end)!==0x06054b50||u16(end+4)||u16(end+6)||u16(end+8)!==entries||u16(end+20)||start+u32(end+12)!==end)throw Error("Bad ZIP directory");
  let pos=start,local=0;const files=[];
  // Independent bit-at-a-time CRC reference, not the producer's lookup table.
  const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let bit=0;bit<8;bit++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
  for(let i=0;i<entries;i++){
    if(u32(pos)!==0x02014b50||u16(pos+8)!==0||u16(pos+10)!==0||u32(pos+42)!==local)throw Error("Bad ZIP central entry");
    const n=u16(pos+28),name=str(pos+46,n),size=u32(pos+24),hash=u32(pos+16);
    if(u32(pos+20)!==size||u16(pos+30)||u16(pos+32)||u32(local)!==0x04034b50||u16(local+6)||u16(local+8)||u32(local+14)!==hash||u32(local+18)!==size||u32(local+22)!==size||u16(local+26)!==n||u16(local+28)||str(local+30,n)!==name)throw Error("Bad ZIP local entry");
    const b=bytes.subarray(local+30+n,local+30+n+size);if(b.length!==size||crc(b)!==hash)throw Error("ZIP CRC mismatch");files.push({name,bytes:b});local+=30+n+size;pos+=46+n;
  }
  if(pos!==end||local!==start)throw Error("ZIP extent mismatch");return files;
}
test("production ZIP independently decodes all six exact native exports",()=>{
 const p=C.build(compConfig()),archive=W.production(p),files=decodeStoredZip(archive);
 expect(files.map(f=>f.name)).toEqual(W.names);
 const ascii=s=>Uint8Array.from(s,x=>x.charCodeAt(0));
 const expected=[ascii(JSON.stringify(p,null,2)+"\n"),C.midi(p),...["A","B","C","mix"].map(l=>new Uint8Array(C.wav(p,l)))];
 for(let i=0;i<6;i++)expect(files[i].bytes.length===expected[i].length&&files[i].bytes.every((b,j)=>b===expected[i][j])).toBe(true);
 expect(W.crc32(ascii("123456789"))).toBe(0xcbf43926);
 const repeated=W.production(p);expect(archive.length===repeated.length&&archive.every((b,i)=>b===repeated[i])).toBe(true);
 const corrupt=archive.slice();corrupt[80]^=1;let rejected=false;try{decodeStoredZip(corrupt);}catch{rejected=true;}expect(rejected).toBe(true);
});
test("workstation session restores frozen composition, patch, octave and MIDI mappings",async()=>{
 const h=motionFixture(appSource);patchForm(h,htmlSource);
 h.get("preset").value="lattice";await h.get("apply-preset").emit("click");
 h.get("compBars").value="4";h.get("arpBpm").value="240";await h.get("octave-up").emit("click");
 await h.get("midi-enable").emit("click");h.get("factory-port").value=h.port.id;await h.get("factory-midi").emit("click");
 h.get("soft-takeover").checked=true;await h.get("composer-build").emit("click");await h.get("session-save").emit("click");
 const session=JSON.parse(h.downloads.at(-1).parts[0]);expect(session.schema).toBe("spectral.session.v1");expect(session.patch.dimension).toBe(3);expect(session.octave).toBe(5);expect(session.midi.bindings.length).toBe(8);expect(session.composition.config.bpm).toBe(240);
 h.get("preset").value="first";await h.get("apply-preset").emit("click");await h.get("learn-clear").emit("click");await h.get("octave-down").emit("click");
 const input=h.get("session-load");input.files=[{size:1000,text:async()=>JSON.stringify(session)}];await input.emit("change");
 expect(h.get("dimension").value).toBe("3");expect(h.get("octave-value").textContent).toBe("C5–B6");expect(h.get("soft-takeover").checked).toBe(true);expect(h.get("gen").checked).toBe(true);
 await h.get("session-save").emit("click");expect(JSON.parse(h.downloads.at(-1).parts[0])).toEqual(session);
 await h.get("production-zip").emit("click");expect(decodeStoredZip(h.downloads.at(-1).parts[0]).length).toBe(6);
 const bad=JSON.parse(JSON.stringify(session));bad.midi.bindings[0].cc=64;bad.patch.numbers.cutoff=200;
 const before=h.configured.length,panics=h.panics();input.files=[{size:1000,text:async()=>JSON.stringify(bad)}];await input.emit("change");
 expect(h.get("session-status").textContent).toBe("Invalid MIDI binding");expect(h.configured.length).toBe(before);expect(h.panics()).toBe(panics);
 const mismatch=JSON.parse(JSON.stringify(session));mismatch.patch.composer.root=60;input.files=[{size:1000,text:async()=>JSON.stringify(mismatch)}];await input.emit("change");
 expect(h.get("session-status").textContent).toBe("Session plan does not match patch controls");expect(h.configured.length).toBe(before);
 h.get("session-midi").checked=false;await h.get("session-save").emit("click");const privateSession=JSON.parse(h.downloads.at(-1).parts[0]);expect(privateSession.midi).toBeNull();
 input.files=[{size:1000,text:async()=>JSON.stringify(privateSession)}];await input.emit("change");await h.get("profile-save").emit("click");
 expect(JSON.parse(h.downloads.at(-1).parts[0]).bindings.length).toBe(8);
});
test("session import supersession and size refusal do not change current patch",async()=>{
 const h=motionFixture(appSource);patchForm(h,htmlSource);await h.get("session-save").emit("click");
 const session=JSON.parse(h.downloads.at(-1).parts[0]),input=h.get("session-load");let resolve;
 input.files=[{size:1000,text:()=>new Promise(r=>{resolve=r;})}];const slow=input.emit("change");
 const newer=JSON.parse(JSON.stringify(session));newer.octave=6;input.files=[{size:1000,text:async()=>JSON.stringify(newer)}];await input.emit("change");resolve(JSON.stringify(session));await slow;
 expect(h.get("octave-value").textContent).toBe("C6–B7");
 const before=h.configured.length;input.files=[{size:W.sessionCap+1,text:async()=>{throw Error("must not read");}}];await input.emit("change");
 expect(h.get("session-status").textContent).toBe("Session exceeds 4 MiB");expect(h.configured.length).toBe(before);
 await h.get("workstation-panic").emit("click");expect(h.panics()>0).toBe(true);
});
test("workstation anchors, label targets and runtime IDs remain unique",()=>{
 const ids=[...htmlSource.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),set=new Set(ids);
 expect(ids.length).toBe(set.size);
 for(const m of htmlSource.matchAll(/\bhref="#([^"]+)"/g))expect(set.has(m[1])).toBe(true);
 for(const m of appSource.matchAll(/\$\("([^"]+)"\)/g))if(!set.has(m[1]))throw Error("Missing runtime ID "+m[1]);
 for(const m of htmlSource.matchAll(/<(label|output)\b[^>]*\bfor="([^"]+)"/g))if(!set.has(m[2]))throw Error("Missing label/output target "+m[2]);
 expect(htmlSource.includes("connect-src 'none'")).toBe(true);
});
