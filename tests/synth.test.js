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
  for(const data of [[],[144,60],[144,128,1],[144,60,-1],[240,1,2],[224,0,64],[144,60,NaN]])expect(M.decode(data)).toBeNull();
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
    expect(A.noteOn("pair",60)).toBe(true);expect(oscillators.length-start).toBe(5);
    const w=()=>[0,1,3,4].map(i=>oscillators[start+i].connections[0].gain.value);
    expect(w()).toEqual([0,0,0,1]);expect(oscillators[start+4].detune.value).toBe(50);
    A.configure({quantum:false});expect(w()).toEqual([1,0,0,0]);
    A.noteOff("pair");expect(oscillators.slice(start).every(x=>x.stopped)).toBe(true);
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
  const nodes=new Map(), frames=[], configured=[];
  const drawing=new Proxy({}, {get:()=>()=>{}});
  function element(){
    const listeners=new Map();
    return {value:"0",min:"-2",max:"2",dataset:{unit:"turn/s"},checked:false,width:480,height:320,
      classList:{toggle(){}},style:{setProperty(){}},setAttribute(){},append(){},replaceChildren(){},
      getContext:()=>drawing,reportValidity:()=>true,
      addEventListener(name,fn){(listeners.get(name)||listeners.set(name,[]).get(name)).push(fn);},
      async emit(name,event={}){for(const fn of listeners.get(name)||[])await fn(event);}
    };
  }
  const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  get("generator").value="1";get("pair-generator").value="XX";get("pair-side").value="A";get("pair-basis").value="Z";get("pair-measure-side").value="AB";get("bell-state").value="Phi+";get("quantum-mode").checked=true;
  const hadamard=element();hadamard.dataset.gate="H";
  const document={hidden:false,getElementById:get,createElement:element,querySelectorAll:selector=>selector==="[data-gate]"?[hadamard]:[],addEventListener(){}};
  const port={id:"fixture",name:"MK-425C fixture",state:"connected"};
  const globals={SpectralQuantum:Q,SpectralQutrit:T,SpectralPair:globalThis.SpectralPair,SpectralAudio:{
    configure(p){configured.push(p);},start:async()=>{},panic(){},count:()=>0,analyser:()=>null
  }};
  const navigator={requestMIDIAccess:async()=>({inputs:new Map([[port.id,port]])})};
  new Function("globalThis","document","window","navigator","requestAnimationFrame",source)(
    globals,document,{addEventListener(){}},navigator,fn=>frames.push(fn));
  return {get,document,port,configured,hadamard,frame(now){const fn=frames.shift();if(!fn)throw Error("No scheduled frame");fn(now);}};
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
