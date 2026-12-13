/* SPDX-License-Identifier: MIT */
globalThis.SpectralAudio = (function audio(){
"use strict";
const voices=new Map(),tails=new Set(),max=12;let ctx,bus,filter,pan,master,scope,pending,dry,wet,shaper;
let p={wave:"sawtooth",attack:.02,decay:.2,sustain:.65,release:.25,cutoff:1800,resonance:2,volume:.35,quantum:true,x:0,y:0,z:1,depth:1,waveB:"sine",detune:0,fmIndex:0,fmRatio:2,drive:0,dimension:2,waveC:"triangle",detuneC:0,populations:[1,0,0],c:0,waveD:"sine",detuneD:0,entanglement:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(param,v,instant=false){const t=ctx.currentTime;param.cancelScheduledValues(t);if(instant)param.setValueAtTime(v,t);else param.setTargetAtTime(v,t,.02);}
function blend(v,instant=false){
  const d=p.quantum?p.depth:0,q=clamp(d*(1-p.z)/2,0,1);
  const weights=p.dimension>=3?p.populations.map((v,i)=>d*v+(i===0?1-d:0)):[1-q,q,0,0];
  if(v.a.type!==p.wave)v.a.type=p.wave;
  if(v.b.type!==p.waveB)v.b.type=p.waveB;
  smooth(v.ga.gain,weights[0],instant);smooth(v.gb.gain,weights[1],instant);
  if(v.c){if(v.c.type!==p.waveC)v.c.type=p.waveC;smooth(v.gc.gain,weights[2],instant);smooth(v.c.detune,p.detuneC+25*d*p.c+v.bend,instant);}
  if(v.d){if(v.d.type!==p.waveD)v.d.type=p.waveD;smooth(v.gd.gain,weights[3],instant);smooth(v.d.detune,p.detuneD+50*d*p.entanglement+v.bend,instant);}
  smooth(v.a.detune,v.bend,instant);smooth(v.b.detune,p.detune+25*d*p.y+v.bend,instant);
  smooth(v.mod.frequency,Math.min(v.base*Math.pow(2,v.bend/1200)*p.fmRatio,ctx.sampleRate*.45),instant);
  smooth(v.fm.gain,Math.min(v.base*Math.pow(2,v.bend/1200)*p.fmIndex,ctx.sampleRate*.2),instant);
}
function configure(next,instant=false){if(next.dimension!==undefined&&next.dimension!==p.dimension)panic();p={...p,...next};if(!ctx)return;const d=p.quantum?p.depth:0;
  smooth(filter.frequency,clamp(p.cutoff*Math.pow(2,d*p.x),40,Math.min(16000,ctx.sampleRate*.45)),instant);
  smooth(filter.Q,p.resonance,instant);smooth(pan.pan,.65*d*p.y,instant);
  smooth(master.gain,p.volume,instant);smooth(dry.gain,1-p.drive,instant);smooth(wet.gain,p.drive,instant);
  for(const v of [...voices.values(),...tails])blend(v,instant);}
function start(){if(!ctx){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return Promise.reject(Error("Web Audio unavailable"));ctx=new C();bus=ctx.createGain();filter=ctx.createBiquadFilter();pan=ctx.createStereoPanner();master=ctx.createGain();scope=ctx.createAnalyser();const comp=ctx.createDynamicsCompressor();bus.gain.value=.1;filter.type="lowpass";scope.fftSize=2048;comp.threshold.value=-12;comp.ratio.value=8;dry=ctx.createGain();wet=ctx.createGain();shaper=ctx.createWaveShaper();
  const curve=new Float32Array(2049);for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(5*(2*i/(curve.length-1)-1))/Math.tanh(5);
  shaper.curve=curve;shaper.oversample="2x";
  bus.connect(dry).connect(filter);bus.connect(shaper).connect(wet).connect(filter);
  filter.connect(pan).connect(comp).connect(master).connect(scope).connect(ctx.destination);configure({},true);}if(ctx.state==="running")return Promise.resolve();if(!pending)pending=ctx.resume().finally(()=>{pending=null;});return pending;}
function dispose(v){if(v.done)return;v.done=true;tails.delete(v);if(voices.get(v.id)===v)voices.delete(v.id);for(const n of[v.a,v.b,v.mod,v.fm,v.ga,v.gb,v.env,v.c,v.gc,v.d,v.gd])if(n)n.disconnect();}
function kill(v){if(v.done)return;try{v.a.stop();}catch{}try{v.b.stop();}catch{}try{v.mod.stop();}catch{}if(v.c){try{v.c.stop();}catch{}}if(v.d){try{v.d.stop();}catch{}}dispose(v);}
function noteOn(id,note,velocity=1,bend=0){if(!ctx||ctx.state!=="running"||voices.has(id)||!Number.isInteger(note)||note<0||note>127||!Number.isFinite(velocity)||!Number.isFinite(bend))return false;while(voices.size+tails.size>=max&&tails.size)kill(tails.values().next().value);if(voices.size>=max)return false;const a=ctx.createOscillator(),b=ctx.createOscillator(),mod=ctx.createOscillator(),fm=ctx.createGain(),ga=ctx.createGain(),gb=ctx.createGain(),env=ctx.createGain(),t=ctx.currentTime,attack=Math.max(.005,p.attack),decay=Math.max(.005,p.decay),peak=clamp(velocity,0,1),sustain=peak*p.sustain; const base=440*Math.pow(2,(note-69)/12);a.frequency.value=b.frequency.value=base;b.type=p.waveB;mod.type="sine";mod.connect(fm).connect(a.frequency);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(peak,t+attack);env.gain.linearRampToValueAtTime(sustain,t+attack+decay);a.connect(ga).connect(env);b.connect(gb).connect(env);env.connect(bus);const v={id,a,b,mod,fm,base,ga,gb,env,t,attack,decay,peak,sustain,bend:clamp(bend,-200,200)};
  if(p.dimension>=3){v.c=ctx.createOscillator();v.gc=ctx.createGain();v.c.frequency.value=base;v.c.type=p.waveC;v.c.connect(v.gc).connect(env);}
  if(p.dimension===4){v.d=ctx.createOscillator();v.gd=ctx.createGain();v.d.frequency.value=base;v.d.type=p.waveD;v.d.connect(v.gd).connect(env);}
  voices.set(id,v);blend(v,true);a.onended=()=>dispose(v);a.start(t);b.start(t);mod.start(t);if(v.c)v.c.start(t);if(v.d)v.d.start(t);return true;}
function noteOff(id){const v=voices.get(id);if(!v)return;voices.delete(id);tails.add(v);const t=ctx.currentTime,e=Math.max(0,t-v.t),end=t+Math.max(.01,p.release),level=e<v.attack?v.peak*e/v.attack:e<v.attack+v.decay?v.peak+(v.sustain-v.peak)*(e-v.attack)/v.decay:v.sustain;v.env.gain.cancelScheduledValues(t);v.env.gain.setValueAtTime(level,t);v.env.gain.linearRampToValueAtTime(0,end);v.a.stop(end+.01);v.b.stop(end+.01);v.mod.stop(end+.01);if(v.c)v.c.stop(end+.01);if(v.d)v.d.stop(end+.01);}
function bendPrefix(prefix,cents){if(!Number.isFinite(cents))return;for(const v of [...voices.values(),...tails])if(v.id.startsWith(prefix)){v.bend=clamp(cents,-200,200);blend(v);}}
function silencePrefix(prefix){for(const v of [...voices.values(),...tails])if(v.id.startsWith(prefix))kill(v);}
function panic(){for(const v of[...voices.values(),...tails])kill(v);}
return Object.freeze({start,configure,noteOn,noteOff,bendPrefix,silencePrefix,panic,analyser:()=>scope,count:()=>voices.size});
})();
