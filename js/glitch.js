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
 let p=validate(defaults),voices=[],counter=0,clock=0,register=p.register,last=0,hp=0,lp=0,rng=random(p.seed),sample=null,digiOwner=null,digiPhase=0,samplePos=0,noise=0,writeCount=0,manual=false;
 const hpR=Math.exp(-tau*20/rate);
 function configure(next){const n=validate({...p,...next});if(n.seed!==p.seed)rng=random(n.seed);if(n.mode!==p.mode||n.digi!==p.digi){panic();}p=n;if(p.mode==="synth"||!digiOwner)register=p.register;}
 function noteOn(id,note,velocity=1,bend=0){
  if(typeof id!=="string"||!Number.isInteger(note)||note<0||note>127||!Number.isFinite(velocity)||!Number.isFinite(bend))return false;
  if(p.mode!=="synth"&&p.digi==="sample"&&!sample)return false;
  voices=voices.filter(v=>v.id!==id);if(voices.length>=3){const i=voices.findIndex(v=>v.releasing);voices.splice(i<0?0:i,1);}
  const v={id,note,velocity:clamp(velocity,0,1),bend:clamp(bend,-200,200),phase:0,env:0,age:0,releasing:false,releaseStart:0,releaseAge:0,serial:++counter,noise:0};
  voices.push(v);if(p.mode!=="synth"){digiOwner=v;digiPhase=samplePos=clock=0;writeCount=0;}return true;
 }
 function noteOff(id){const v=voices.find(v=>v.id===id);if(v&&!v.releasing){v.releasing=true;v.releaseStart=v.env;v.releaseAge=0;}}
 function bendPrefix(prefix,cents){if(Number.isFinite(cents))for(const v of voices)if(v.id.startsWith(prefix))v.bend=clamp(cents,-200,200);}
 function silencePrefix(prefix){voices=voices.filter(v=>!v.id.startsWith(prefix));if(digiOwner&&!voices.includes(digiOwner)){digiOwner=null;clock=0;}}
 function panic(){voices=[];digiOwner=null;clock=0;register=p.register;last=hp=lp=0;manual=false;}
 function setSample(s){if(!s||!(s.samples instanceof Float32Array)||!Number.isInteger(s.rate)||s.rate<8000||s.rate>96000||!s.samples.length||s.samples.length>s.rate*10)throw Error("Invalid sample");panic();sample={rate:s.rate,samples:s.samples.slice()};}
 function clearSample(){panic();sample=null;}
 function writeRegister(value){if(!Number.isInteger(value)||value<0||value>15)throw Error("Invalid register");p={...p,register:value};register=value;manual=true;}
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
    if(clock<=0){
     let x;
     if(p.digi==="sample"){const at=Math.floor(samplePos);x=sample&&at<sample.samples.length?sample.samples[at]:0;}
     else x=wave(p.digi,digiPhase,p.pulse,2*rng()-1);
     register=nibble(x*owner.env*owner.velocity);writeCount++;
     const interval=rate/Math.min(rate,p.writeRate)*(1+(2*rng()-1)*p.jitter);
     clock+=Math.max(1,interval);
     digiPhase=(digiPhase+hz(owner)*interval/rate)%1;
     if(sample)samplePos+=sample.rate*interval/rate*2**((owner.note-60+owner.bend/100)/12);
    }clock--;
   }else register=p.register;
   // A shared register really scales every sounding oscillator. Digi-only has no oscillator carrier.
   lp+=alpha*((p.mode==="digi"?0:sum)-lp);
   if(!voices.length&&!manual){last=hp=lp=0;out[i]=0;continue;}
   const raw=(lp+p.offset*(p.model==="6581"?.65:.025))*register/15;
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
