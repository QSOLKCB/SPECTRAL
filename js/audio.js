/* SPDX-License-Identifier: MIT */
globalThis.SpectralIndustrial = (function industrial(){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const defaults=Object.freeze({filterType:"lowpass",oscMode:"classic",noise:0,ring:0,chorus:0,delayMix:0,delayTime:.25,feedback:.25,reverb:0,crush:0,lfoRate:1});
 const sources=Object.freeze(["off","lfo","x","y","z","entropy"]),targets=Object.freeze(["cutoff","pan","drive","fmIndex"]);
 function matrix(p,routes,lfo){
  const out={cutoff:p.cutoff,panOffset:0,drive:p.drive,fmIndex:p.fmIndex};
  const values={off:0,lfo,x:p.quantum?p.x:0,y:p.quantum?p.y:0,z:p.quantum?p.z:0,entropy:p.quantum&&p.dimension===4?p.entanglement:0};
  for(const r of routes){if(!sources.includes(r.source)||!targets.includes(r.target)||!Number.isFinite(r.amount)||Math.abs(r.amount)>1)throw Error("Invalid route");const v=(values[r.source]||0)*r.amount;if(r.target==="cutoff")out.cutoff*=2**(2*v);else if(r.target==="pan")out.panOffset+=v;else if(r.target==="drive")out.drive+=v;else out.fmIndex+=3*v;}
  out.cutoff=clamp(out.cutoff,40,16000);out.panOffset=clamp(out.panOffset,-1,1);out.drive=clamp(out.drive,0,1);out.fmIndex=clamp(out.fmIndex,0,3);return out;
 }
 function arpNotes(notes,pattern,octaves){
  if(!["up","down","bounce","order"].includes(pattern)||![1,2].includes(octaves))throw Error("Invalid arpeggio");
  const base=pattern==="order"?[...notes]:[...notes].sort((a,b)=>a.note-b.note),seq=[];
  for(let o=0;o<octaves;o++)for(const n of base)if(n.note+12*o<=127)seq.push({...n,note:n.note+12*o});
  if(pattern!=="order")seq.sort((a,b)=>a.note-b.note);if(pattern==="down")seq.reverse();if(pattern==="bounce"&&seq.length>2)seq.push(...seq.slice(1,-1).reverse());return seq;
 }
 function wav(left,right,rate,frames=left.length){
  if(!Number.isInteger(rate)||rate<8000||rate>192000||!Number.isInteger(frames)||frames<0||frames>rate*30||left.length<frames||right.length<frames)throw Error("Invalid PCM");
  const b=new ArrayBuffer(44+frames*4),d=new DataView(b),str=(i,s)=>{for(let j=0;j<s.length;j++)d.setUint8(i+j,s.charCodeAt(j));};
  str(0,"RIFF");d.setUint32(4,36+frames*4,true);str(8,"WAVE");str(12,"fmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,rate,true);d.setUint32(28,rate*4,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,frames*4,true);
  const pcm=x=>{x=Number.isFinite(x)?clamp(x,-1,1):0;return Math.round(x*(x<0?32768:32767));};
  for(let i=0;i<frames;i++){d.setInt16(44+4*i,pcm(left[i]),true);d.setInt16(46+4*i,pcm(right[i]),true);}return b;
 }
 return Object.freeze({defaults,sources,targets,matrix,arpNotes,wav});
})();
globalThis.SpectralAudio = (function audio(){
"use strict";
const voices=new Map(),tails=new Set(),drums=new Set(),max=12;let ctx,bus,filter,pan,master,scope,pending,dry,wet,shaper,rack,noiseBuffer,additiveWave,outputGate,liveGate,capture=null,compositionSource=null;
const I=globalThis.SpectralIndustrial;
let p={wave:"sawtooth",attack:.02,decay:.2,sustain:.65,release:.25,cutoff:1800,resonance:2,volume:.35,quantum:true,x:0,y:0,z:1,depth:1,waveB:"sine",detune:0,fmIndex:0,fmRatio:2,drive:0,dimension:2,waveC:"triangle",detuneC:0,populations:[1,0,0],c:0,waveD:"sine",detuneD:0,entanglement:0,...I.defaults,panOffset:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smooth(param,v,instant=false){const t=ctx.currentTime;param.cancelScheduledValues(t);if(instant)param.setValueAtTime(v,t);else param.setTargetAtTime(v,t,.02);}
function blend(v,instant=false){
  const d=p.quantum?p.depth:0,q=clamp(d*(1-p.z)/2,0,1);
  const weights=p.dimension>=3?p.populations.map((v,i)=>d*v+(i===0?1-d:0)):[1-q,q,0,0];
  if(p.oscMode==="additive"&&additiveWave){if(!v.additive){v.a.setPeriodicWave(additiveWave);v.additive=true;}}
  else if(v.additive||v.a.type!==p.wave){v.a.type=p.wave;v.additive=false;}
  if(v.noiseGain)smooth(v.noiseGain.gain,p.noise*.35,instant);
  if(v.ringDry){smooth(v.ringDry.gain,1-p.ring,instant);smooth(v.ringDepth.gain,p.ring,instant);}
  if(v.b.type!==p.waveB)v.b.type=p.waveB;
  smooth(v.ga.gain,weights[0],instant);smooth(v.gb.gain,weights[1],instant);
  if(v.c){if(v.c.type!==p.waveC)v.c.type=p.waveC;smooth(v.gc.gain,weights[2],instant);smooth(v.c.detune,p.detuneC+25*d*p.c+v.bend,instant);}
  if(v.d){if(v.d.type!==p.waveD)v.d.type=p.waveD;smooth(v.gd.gain,weights[3],instant);smooth(v.d.detune,p.detuneD+50*d*p.entanglement+v.bend,instant);}
  smooth(v.a.detune,v.bend,instant);smooth(v.b.detune,p.detune+25*d*p.y+v.bend,instant);
  smooth(v.mod.frequency,Math.min(v.base*Math.pow(2,v.bend/1200)*p.fmRatio,ctx.sampleRate*.45),instant);
  smooth(v.fm.gain,Math.min(v.base*p.fmIndex,ctx.sampleRate*.2),instant);
}
function configure(next,instant=false){if(next.dimension!==undefined&&next.dimension!==p.dimension)panic();p={...p,...next};if(!ctx)return;const d=p.quantum?p.depth:0;
  smooth(filter.frequency,clamp(p.cutoff*Math.pow(2,d*p.x),40,Math.min(16000,ctx.sampleRate*.45)),instant);
  filter.type=p.filterType;smooth(filter.Q,p.resonance,instant);smooth(pan.pan,clamp(.65*d*p.y+p.panOffset,-1,1),instant);
  smooth(master.gain,p.volume,instant);smooth(dry.gain,1-p.drive,instant);smooth(wet.gain,p.drive,instant);
  if(rack){smooth(rack.chorusWet.gain,p.chorus*.45,instant);smooth(rack.delayWet.gain,p.delayMix*.5,instant);smooth(rack.delay.delayTime,p.delayTime,instant);smooth(rack.feedback.gain,p.delayMix>0?p.feedback:0,instant);smooth(rack.delayInput.gain,p.delayMix>0?1:0,instant);smooth(rack.reverbWet.gain,p.reverb*.4,instant);smooth(rack.crushDry.gain,1-p.crush,instant);smooth(rack.crushWet.gain,p.crush,instant);}
  for(const v of [...voices.values(),...tails])blend(v,instant);}
function buildRack(input,output){
  if(typeof ctx.createDelay!=="function"||typeof ctx.createConvolver!=="function"||typeof ctx.createBuffer!=="function"){input.connect(output);return;}
  const sum=ctx.createGain(),chorus=ctx.createDelay(.05),chorusWet=ctx.createGain(),delay=ctx.createDelay(1),delayInput=ctx.createGain(),delayWet=ctx.createGain(),feedback=ctx.createGain(),verb=ctx.createConvolver(),reverbWet=ctx.createGain(),crush=ctx.createWaveShaper(),crushDry=ctx.createGain(),crushWet=ctx.createGain();
  const lfo=ctx.createOscillator(),lfoDepth=ctx.createGain();lfo.frequency.value=.8;lfoDepth.gain.value=.003;chorus.delayTime.value=.015;lfo.connect(lfoDepth).connect(chorus.delayTime);lfo.start();
  let seed=0x51f15e;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
  const len=Math.ceil(ctx.sampleRate*1.5),ir=ctx.createBuffer(2,len,ctx.sampleRate);
  for(let ch=0;ch<2;ch++){const samples=ir.getChannelData(ch);for(let i=0;i<len;i++)samples[i]=rand()*(1-i/len)**3;}
  verb.buffer=ir;
  noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const ns=noiseBuffer.getChannelData(0);for(let i=0;i<ns.length;i++)ns[i]=rand();
  if(typeof ctx.createPeriodicWave==="function")additiveWave=ctx.createPeriodicWave(new Float32Array(9),new Float32Array([0,1,.5,.33,.25,.2,.16,.14,.125]));
  const curve=new Float32Array(4097);for(let i=0;i<curve.length;i++)curve[i]=Math.round((2*i/(curve.length-1)-1)*15)/15;crush.curve=curve;
  input.connect(crushDry).connect(sum);input.connect(crush).connect(crushWet).connect(sum);
  sum.connect(output);sum.connect(chorus).connect(chorusWet).connect(output);
  sum.connect(delayInput).connect(delay).connect(delayWet).connect(output);delay.connect(feedback).connect(delay);
  sum.connect(verb).connect(reverbWet).connect(output);
  rack={chorusWet,delayWet,delay,delayInput,feedback,reverbWet,crushDry,crushWet};
}
function start(){if(!ctx){const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return Promise.reject(Error("Web Audio unavailable"));ctx=new C();bus=ctx.createGain();filter=ctx.createBiquadFilter();pan=ctx.createStereoPanner();master=ctx.createGain();scope=ctx.createAnalyser();const comp=ctx.createDynamicsCompressor();bus.gain.value=.1;filter.type="lowpass";scope.fftSize=2048;comp.threshold.value=-12;comp.ratio.value=8;dry=ctx.createGain();wet=ctx.createGain();shaper=ctx.createWaveShaper();
  const curve=new Float32Array(2049);for(let i=0;i<curve.length;i++)curve[i]=Math.tanh(5*(2*i/(curve.length-1)-1))/Math.tanh(5);
  shaper.curve=curve;shaper.oversample="2x";
  bus.connect(dry).connect(filter);bus.connect(shaper).connect(wet).connect(filter);
  filter.connect(pan);buildRack(pan,comp);outputGate=ctx.createGain();liveGate=ctx.createGain();outputGate.gain.value=liveGate.gain.value=1;comp.connect(master).connect(liveGate).connect(outputGate).connect(scope).connect(ctx.destination);configure({},true);}if(ctx.state==="running")return Promise.resolve();if(!pending)pending=ctx.resume().finally(()=>{pending=null;});return pending;}
function dispose(v){if(v.done)return;v.done=true;tails.delete(v);if(voices.get(v.id)===v)voices.delete(v.id);for(const n of[v.a,v.b,v.mod,v.fm,v.ga,v.gb,v.env,v.c,v.gc,v.d,v.gd,v.noise,v.noiseGain,v.ringDry,v.ringWet,v.ringDepth])if(n)n.disconnect();}
function kill(v){if(v.done)return;try{v.a.stop();}catch{}try{v.b.stop();}catch{}try{v.mod.stop();}catch{}if(v.c){try{v.c.stop();}catch{}}if(v.d){try{v.d.stop();}catch{}}if(v.noise){try{v.noise.stop();}catch{}}dispose(v);}
function disposeDrum(v){if(v.done)return;v.done=true;drums.delete(v);for(const n of v.nodes)n.disconnect();}
function killDrum(v){if(v.done)return;try{v.source.stop();}catch{}disposeDrum(v);}
function reserveVoice(){
  while(voices.size+tails.size+drums.size>=max&&tails.size)kill(tails.values().next().value);
  while(voices.size+tails.size+drums.size>=max&&drums.size)killDrum(drums.values().next().value);
  return voices.size+tails.size+drums.size<max;
}
function hit(id,kind,velocity=1){
  if(!ctx||ctx.state!=="running"||!["kick","hat","snare","tom"].includes(kind)||!Number.isFinite(velocity)||!reserveVoice())return false;
  const noise=(kind==="hat"||kind==="snare")&&noiseBuffer&&typeof ctx.createBufferSource==="function";
  const source=noise?ctx.createBufferSource():ctx.createOscillator(),env=ctx.createGain(),t=ctx.currentTime;
  const duration={kick:.18,hat:.055,snare:.13,tom:.21}[kind],nodes=[source,env],gain=clamp(velocity,0,1)*.7;
  if(noise){source.buffer=noiseBuffer;const f=ctx.createBiquadFilter();f.type=kind==="hat"?"highpass":"bandpass";f.frequency.value=Math.min(kind==="hat"?6500:1800,ctx.sampleRate*.45);f.Q.value=.8;source.connect(f).connect(env);nodes.push(f);}
  else{source.type=kind==="kick"||kind==="tom"?"sine":"triangle";const hi={kick:130,hat:4400,snare:220,tom:230}[kind],lo={kick:42,hat:2300,snare:100,tom:85}[kind];source.frequency.setValueAtTime(Math.min(hi,ctx.sampleRate*.45),t);source.frequency.linearRampToValueAtTime(Math.min(lo,ctx.sampleRate*.45),t+duration*.7);source.connect(env);}
  env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(gain,t+.003);env.gain.linearRampToValueAtTime(0,t+duration);env.connect(bus);
  const v={id,source,nodes};drums.add(v);source.onended=()=>disposeDrum(v);stopComposition();smooth(liveGate.gain,1,true);smooth(outputGate.gain,1,true);source.start(t);source.stop(t+duration+.01);return true;
}
function noteOn(id,note,velocity=1,bend=0){if(!ctx||ctx.state!=="running"||voices.has(id)||!Number.isInteger(note)||note<0||note>127||!Number.isFinite(velocity)||!Number.isFinite(bend))return false;if(!reserveVoice())return false;const a=ctx.createOscillator(),b=ctx.createOscillator(),mod=ctx.createOscillator(),fm=ctx.createGain(),ga=ctx.createGain(),gb=ctx.createGain(),env=ctx.createGain(),t=ctx.currentTime,attack=Math.max(.005,p.attack),decay=Math.max(.005,p.decay),peak=clamp(velocity,0,1),sustain=peak*p.sustain; const base=440*Math.pow(2,(note-69)/12);a.frequency.value=b.frequency.value=base;b.type=p.waveB;mod.type="sine";mod.connect(fm).connect(a.frequency);env.gain.setValueAtTime(0,t);env.gain.linearRampToValueAtTime(peak,t+attack);env.gain.linearRampToValueAtTime(sustain,t+attack+decay);a.connect(ga).connect(env);b.connect(gb).connect(env);const v={id,a,b,mod,fm,base,ga,gb,env,t,attack,decay,peak,sustain,bend:clamp(bend,-200,200)};
  if(rack){
    v.ringDry=ctx.createGain();v.ringWet=ctx.createGain();v.ringDepth=ctx.createGain();v.ringWet.gain.value=0;
    env.connect(v.ringDry).connect(bus);env.connect(v.ringWet).connect(bus);mod.connect(v.ringDepth).connect(v.ringWet.gain);
    if(noiseBuffer&&typeof ctx.createBufferSource==="function"){v.noise=ctx.createBufferSource();v.noise.buffer=noiseBuffer;v.noise.loop=true;v.noiseGain=ctx.createGain();v.noise.connect(v.noiseGain).connect(env);}
  }else env.connect(bus);
  if(p.dimension>=3){v.c=ctx.createOscillator();v.gc=ctx.createGain();v.c.frequency.value=base;v.c.type=p.waveC;v.c.connect(v.gc).connect(env);}
  if(p.dimension===4){v.d=ctx.createOscillator();v.gd=ctx.createGain();v.d.frequency.value=base;v.d.type=p.waveD;v.d.connect(v.gd).connect(env);}
  voices.set(id,v);stopComposition();smooth(liveGate.gain,1,true);smooth(outputGate.gain,1,true);blend(v,true);a.onended=()=>dispose(v);a.start(t);b.start(t);mod.start(t);if(v.c)v.c.start(t);if(v.d)v.d.start(t);if(v.noise)v.noise.start(t);return true;}
function noteOff(id){const v=voices.get(id);if(!v)return;voices.delete(id);tails.add(v);const t=ctx.currentTime,e=Math.max(0,t-v.t),end=t+Math.max(.01,p.release),level=e<v.attack?v.peak*e/v.attack:e<v.attack+v.decay?v.peak+(v.sustain-v.peak)*(e-v.attack)/v.decay:v.sustain;v.env.gain.cancelScheduledValues(t);v.env.gain.setValueAtTime(level,t);v.env.gain.linearRampToValueAtTime(0,end);v.a.stop(end+.01);v.b.stop(end+.01);v.mod.stop(end+.01);if(v.c)v.c.stop(end+.01);if(v.d)v.d.stop(end+.01);if(v.noise)v.noise.stop(end+.01);}
function bendPrefix(prefix,cents){if(!Number.isFinite(cents))return;for(const v of [...voices.values(),...tails])if(v.id.startsWith(prefix)){v.bend=clamp(cents,-200,200);blend(v);}}
function silencePrefix(prefix){for(const v of [...voices.values(),...tails])if(v.id.startsWith(prefix))kill(v);for(const v of [...drums])if(v.id.startsWith(prefix))killDrum(v);}
function panic(){stopComposition();for(const v of[...voices.values(),...tails])kill(v);for(const v of [...drums])killDrum(v);if(outputGate)smooth(outputGate.gain,0,true);}
function stopComposition(){
  const source=compositionSource;if(!source)return;compositionSource=null;source.onended=null;try{source.stop();}catch{}source.disconnect();
}
function playComposition(pcm){
  if(!ctx||ctx.state!=="running"||typeof ctx.createBufferSource!=="function")throw Error("Composition preview unavailable");
  if(!pcm||pcm.rate!==22050||!Number.isInteger(pcm.frames)||pcm.frames<1||pcm.frames>22050*97||!(pcm.left instanceof Float32Array)||!(pcm.right instanceof Float32Array)||pcm.left.length!==pcm.frames||pcm.right.length!==pcm.frames)throw Error("Invalid composition PCM");
  panic();const buffer=ctx.createBuffer(2,pcm.frames,pcm.rate);for(const [ch,samples]of [pcm.left,pcm.right].entries()){const dst=buffer.getChannelData(ch);for(let i=0;i<dst.length;i++)dst[i]=Number.isFinite(samples[i])?clamp(samples[i],-1,1):0;}smooth(liveGate.gain,0,true);
  const source=ctx.createBufferSource();source.buffer=buffer;source.connect(outputGate);compositionSource=source;
  source.onended=()=>{if(compositionSource===source)compositionSource=null;source.disconnect();};smooth(outputGate.gain,1,true);source.start();
}
function recordStart(seconds=30){
  if(capture)throw Error("Recording already active");
  if(!ctx||ctx.state!=="running"||typeof ctx.createScriptProcessor!=="function")throw Error("Live PCM capture unavailable");
  if(!Number.isFinite(seconds)||seconds<1||seconds>30||!Number.isInteger(ctx.sampleRate)||ctx.sampleRate>192000||ctx.sampleRate<8000)throw Error("Invalid recording duration or sample rate");
  const rate=ctx.sampleRate,limit=Math.floor(rate*seconds),left=new Float32Array(limit),right=new Float32Array(limit),node=ctx.createScriptProcessor(2048,2,2),mute=ctx.createGain();mute.gain.value=0;
  const rec={rate,limit,left,right,node,mute,frames:0,active:true};
  node.onaudioprocess=e=>{if(!rec.active)return;const input=e.inputBuffer,n=Math.min(input.length,limit-rec.frames),l=input.getChannelData(0),r=input.numberOfChannels>1?input.getChannelData(1):l;left.set(l.subarray(0,n),rec.frames);right.set(r.subarray(0,n),rec.frames);rec.frames+=n;if(rec.frames>=limit)detach(rec);};
  capture=rec;outputGate.connect(node);node.connect(mute).connect(ctx.destination);
}
function detach(rec){if(!rec.active)return;rec.active=false;rec.node.onaudioprocess=null;outputGate.disconnect(rec.node);rec.node.disconnect();rec.mute.disconnect();}
function recordStop(){if(!capture)return null;const rec=capture;detach(rec);capture=null;return I.wav(rec.left,rec.right,rec.rate,rec.frames);}
function recordStatus(){return capture?{active:capture.active,seconds:capture.frames/capture.rate}:null;}
return Object.freeze({start,configure,noteOn,noteOff,hit,bendPrefix,silencePrefix,panic,playComposition,stopComposition,compositionPlaying:()=>compositionSource!==null,recordStart,recordStop,recordStatus,analyser:()=>scope,count:()=>voices.size+drums.size});
})();
