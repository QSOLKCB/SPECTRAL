/* SPDX-License-Identifier: MIT */
import { test, expect } from "bun:test";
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
