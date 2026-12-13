/* SPDX-License-Identifier: MIT */
globalThis.SpectralMIDI = Object.freeze({decode: function decodeMidi(data){
  if(!data||data.length!==3||!Array.from(data).every(x=>Number.isInteger(x)&&x>=0&&x<=255)||data[1]>127||data[2]>127)return null;
  const kind=data[0]&240,channel=data[0]&15,a=data[1],b=data[2];
  if(kind===144&&b>0)return{type:"on",channel,note:a,velocity:b/127};
  if(kind===128||kind===144)return{type:"off",channel,note:a};
  if(kind===176)return{type:"cc",channel,controller:a,value:b};
  return null;
}});
(function app(){
"use strict";
if(typeof document==="undefined")return;
const Q=globalThis.SpectralQuantum,A=globalThis.SpectralAudio,$=id=>document.getElementById(id),held=new Map(),buttons=new Map(),status=$("status");
let s=Q.reset(),rng=Q.random(420),oct=4,ok=false,lastMotion=null,midi=null;
const notes=["C","C♯","D","D♯","E","F","F♯","G","G♯","A","A♯","B"],codes=["KeyZ","KeyS","KeyX","KeyD","KeyC","KeyV","KeyG","KeyB","KeyH","KeyN","KeyJ","KeyM","KeyQ","Digit2","KeyW","Digit3","KeyE","KeyR","Digit5","KeyT","Digit6","KeyY","Digit7","KeyU"],hints="Z S X D C V G B H N J M Q 2 W 3 E R 5 T 6 Y 7 U".split(" ");
const controls=["attack","decay","sustain","release","cutoff","resonance","volume","detune","fmRatio","fmIndex","drive","depth"],rates=["rateX","rateY","rateZ"],fmt=v=>(Math.abs(v)<.0005?0:v).toFixed(3);
function settings(){const p={};for(const id of controls){const el=$(id);p[id]=Number(el.value);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}A.configure({...p,...Q.bloch(s),wave:$("wave").value,waveB:$("waveB").value,quantum:$("quantum-mode").checked});}
function sphere(){const c=$("bloch"),g=c.getContext("2d"),x=c.width/2,y=c.height/2,r=Math.min(c.width,c.height)*.36;g.clearRect(0,0,c.width,c.height);const proj=(a,b,z)=>[x+r*(.866*a-.5*b),y-r*(.25*a+.433*b+.866*z)];function line(a,b,color,width=1){g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();}g.strokeStyle="#526673";g.lineWidth=1;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.stroke();for(let j=0;j<3;j++){g.beginPath();for(let i=0;i<=80;i++){const a=i*Math.PI/40,u=Math.cos(a),v=Math.sin(a),p=proj(...(j===0?[u,v,0]:j===1?[u,0,v]:[0,u,v]));i?g.lineTo(...p):g.moveTo(...p);}g.strokeStyle="#334752";g.stroke();}for(const [a,b,z,label] of [[1,0,0,"X"],[0,1,0,"Y"],[0,0,1,"Z"]]){const p=proj(a,b,z);line(proj(-a,-b,-z),p,"#667a85");g.fillStyle="#a5b9c3";g.font="12px monospace";g.fillText(label,p[0]+5,p[1]-5);}const b=Q.bloch(s),p=proj(b.x,b.y,b.z);line([x,y],p,"#52e9c1",3);g.fillStyle="#52e9c1";g.beginPath();g.arc(...p,5,0,2*Math.PI);g.fill();}
function update(){const b=Q.bloch(s),p=Q.probability(s);$("amplitudes").textContent="α "+fmt(s[0])+" + ("+fmt(s[1])+")i · β "+fmt(s[2])+" + ("+fmt(s[3])+")i";$("coordinates").textContent="X "+fmt(b.x)+" · Y "+fmt(b.y)+" · Z "+fmt(b.z);$("p0").textContent="P(0) "+(p*100).toFixed(1)+"%";$("p1").textContent="P(1) "+((1-p)*100).toFixed(1)+"%";$("probability").value=p;sphere();settings();}
function sync(){const active=new Set([...held.values()].map(v=>v.note));for(const [n,b]of buttons)b.classList.toggle("active",active.has(n));$("voices").textContent=A.count()+" / 12 voices";}
async function press(id,n,velocity=1){if(!ok||held.has(id))return;const token={note:n};held.set(id,token);sync();try{await A.start();if(held.get(id)!==token)return;if(!A.noteOn(id,n,velocity))held.delete(id);status.textContent="Audio active";sync();}catch(e){if(held.get(id)===token)held.delete(id);status.textContent=e.message;sync();}}
function release(id){held.delete(id);A.noteOff(id);sync();}
const sustainChannels=new Set(),deferredNotes=new Set(),ports=new Map();
function panic(){held.clear();sustainChannels.clear();deferredNotes.clear();A.panic();sync();}
function motionSettings(){lastMotion=null;for(const id of rates){const el=$(id);$(id+"-out").textContent=el.value+" "+el.dataset.unit;}}
function tickMotion(now){
  if(!$("motion").checked||document.hidden){lastMotion=null;return;}
  if(lastMotion===null){lastMotion=now;return;}
  const elapsed=(now-lastMotion)/1000;
  if(elapsed<1/30)return;
  lastMotion=now;
  s=Q.evolve(s,rates.map(id=>Number($(id).value)),Math.min(.1,elapsed));
  update();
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
  if(document.hidden||!midi||ports.get(port.id)!==port)return;
  const m=globalThis.SpectralMIDI.decode(event.data);if(!m)return;
  const channel=prefixFor(port.id)+m.channel+":";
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
    else if(cc===1||cc===7||cc===74){
      const id=cc===1?"depth":cc===7?"volume":"cutoff",el=$(id);
      el.value=String(Number(el.min)+(Number(el.max)-Number(el.min))*v/127);settings();
    }
  }
}
function reconcileMidi(){
  if(!midi)return;
  const connected=new Map([...midi.inputs.values()].filter(p=>p.state==="connected").map(p=>[p.id,p]));
  for(const [id,port]of ports)if(connected.get(id)!==port){port.onmidimessage=null;ports.delete(id);clearMidi(prefixFor(id),true);}
  for(const [id,port]of connected)if(!ports.has(id)){ports.set(id,port);port.onmidimessage=e=>midiMessage(port,e);}
  $("midi-status").textContent=ports.size?ports.size+" MIDI input(s) connected":"MIDI enabled · no connected inputs";
}
function stopMidi(){
  if(midi)midi.onstatechange=null;
  for(const [id,port]of ports){port.onmidimessage=null;clearMidi(prefixFor(id),true);}
  ports.clear();midi=null;$("midi-enable").textContent="ENABLE MIDI";$("midi-status").textContent="MIDI disabled";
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
const basePatch={wave:"sawtooth",waveB:"sine",attack:.02,decay:.2,sustain:.65,release:.25,cutoff:1800,resonance:2,volume:.35,detune:0,fmRatio:2,fmIndex:0,drive:0,depth:1,rateX:0,rateY:.25,rateZ:0,motion:false,gate:null};
const patches={
  first:{},
  bass:{wave:"square",waveB:"triangle",attack:.005,decay:.1,sustain:.8,release:.12,cutoff:740,resonance:4,drive:.22,rateY:.18,motion:true},
  lead:{wave:"sawtooth",waveB:"square",cutoff:3300,resonance:3,detune:7,fmRatio:2,fmIndex:.35,drive:.1,rateX:.31,rateY:.17,rateZ:.23,motion:true,gate:"H"},
  acid:{wave:"sawtooth",waveB:"square",attack:.005,decay:.13,sustain:.35,release:.12,cutoff:950,resonance:9,drive:.3,rateX:.8,rateY:.21,motion:true,gate:"H"},
  dirac:{wave:"square",waveB:"sawtooth",cutoff:2400,resonance:3,detune:-12,fmRatio:2.5,fmIndex:1.25,drive:.7,rateX:.15,rateY:.4,rateZ:.13,motion:true},
  drone:{wave:"triangle",waveB:"sine",attack:.8,decay:1.4,sustain:.85,release:2.5,cutoff:1300,detune:12,fmRatio:1.5,fmIndex:.15,rateX:.045,rateY:.035,rateZ:.08,motion:true,gate:"H"}
};
function applyPatch(){
  const name=$("preset").value;
  if(!Object.hasOwn(patches,name))return;
  panic();const p={...basePatch,...patches[name]};
  for(const id of [...controls,...rates,"wave","waveB"])$(id).value=String(p[id]);
  $("quantum-mode").checked=true;$("motion").checked=p.motion;
  s=Q.reset();if(p.gate)s=Q.gate(s,p.gate);
  motionSettings();update();$("measurement").textContent="Factory patch loaded · state reset";
}
function dragSphere(){
  const c=$("bloch");let drag=null;
  c.addEventListener("pointerdown",e=>{if(e.button!==0||drag)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId);});
  c.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const scale=2*Math.PI/Math.max(1,c.clientWidth,c.clientHeight),dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;s=Q.rotate(Q.rotate(s,"Y",dx*scale),"X",dy*scale);lastMotion=null;update();});
  for(const ev of ["pointerup","pointercancel","lostpointercapture"])c.addEventListener(ev,e=>{if(drag?.id===e.pointerId)drag=null;});
}
function keyboard(){const el=$("keyboard");el.replaceChildren();buttons.clear();let w=0;for(let i=0;i<24;i++){const n=(oct+1)*12+i,b=document.createElement("button"),black=notes[n%12].includes("♯");b.type="button";b.className="key "+(black?"black":"white");if(black)b.style.setProperty("--pos",String(w-.315));else w++;const name=notes[n%12]+(Math.floor(n/12)-1);b.setAttribute("aria-label",name);const label=document.createElement("span"),hint=document.createElement("small");label.textContent=name;hint.textContent=hints[i];b.append(label,hint);b.addEventListener("pointerdown",e=>{if(e.button!==0)return;e.preventDefault();b.setPointerCapture(e.pointerId);press("p"+e.pointerId,n);});for(const ev of["pointerup","pointercancel","lostpointercapture"])b.addEventListener(ev,e=>release("p"+e.pointerId));b.addEventListener("click",e=>{if(e.detail===0){const id="a"+n;if(held.has(id))return;press(id,n);setTimeout(()=>release(id),300);}});el.append(b);buttons.set(n,b);}$("octave-value").textContent="C"+oct+"–B"+(oct+1);}
function draw(now){tickMotion(now);const c=$("scope"),g=c.getContext("2d"),w=c.width,h=c.height;g.clearRect(0,0,w,h);g.strokeStyle="#263b46";g.lineWidth=1;g.beginPath();for(let i=0;i<=8;i++){g.moveTo(i*w/8,0);g.lineTo(i*w/8,h);}for(let i=0;i<=4;i++){g.moveTo(0,i*h/4);g.lineTo(w,i*h/4);}g.stroke();g.strokeStyle="#52e9c1";g.lineWidth=2;g.beginPath();const a=A.analyser();if(a){if(!draw.data||draw.data.length!==a.fftSize)draw.data=new Uint8Array(a.fftSize);a.getByteTimeDomainData(draw.data);for(let i=0;i<draw.data.length;i++){const x=i*w/(draw.data.length-1),y=h*draw.data[i]/256;i?g.lineTo(x,y):g.moveTo(x,y);}}else{g.moveTo(0,h/2);g.lineTo(w,h/2);}g.stroke();requestAnimationFrame(draw);}
try{$("tests").textContent="Mathematics: "+Q.selfTest()+" checks PASS";ok=true;}catch(e){status.textContent=e.message;$("tests").textContent="Mathematics: FAIL";return;}
$("start").addEventListener("click",async()=>{try{await A.start();status.textContent="Audio active";}catch(e){status.textContent=e.message;}});$("panic").addEventListener("click",panic);
for(const id of [...controls,"wave","waveB","quantum-mode"])$(id).addEventListener("input",settings);
for(const id of [...rates,"motion"])$(id).addEventListener("input",motionSettings);
$("apply-preset").addEventListener("click",applyPatch);$("midi-enable").addEventListener("click",toggleMidi);dragSphere();
for(const b of document.querySelectorAll("[data-gate]"))b.addEventListener("click",()=>{s=Q.gate(s,b.dataset.gate);$("measurement").textContent="Gate "+b.dataset.gate;update();});
$("reset").addEventListener("click",()=>{s=Q.reset();$("measurement").textContent="Reset |0⟩";update();});
for(const b of document.querySelectorAll("[data-rotate]"))b.addEventListener("click",()=>{if(!$("angle").reportValidity())return;const angle=Number($("angle").value);s=Q.rotate(s,b.dataset.rotate,Number(b.dataset.sign)*angle*Math.PI/180);$("measurement").textContent="R"+b.dataset.rotate+" applied";update();});
function reseed(){if(!$("seed").reportValidity()||$("seed").value==="")return false;try{rng=Q.random(Number($("seed").value));$("measurement").textContent="Measurement stream reset";return true;}catch(e){$("measurement").textContent=e.message;return false;}}
$("seed").addEventListener("change",reseed);$("reseed").addEventListener("click",reseed);$("measure").addEventListener("click",()=>{if(!$("seed").reportValidity()||$("seed").value==="")return;const axis=$("basis").value,m=Q.measure(s,axis,rng());s=m.state;$("measurement").textContent=axis+" outcome "+(axis==="Z"?m.outcome:m.outcome?"−":"+")+" · probability "+(m.probability*100).toFixed(1)+"%";update();});
$("octave-down").addEventListener("click",()=>{panic();oct=Math.max(1,oct-1);keyboard();});$("octave-up").addEventListener("click",()=>{panic();oct=Math.min(7,oct+1);keyboard();});
document.addEventListener("keydown",e=>{if(e.code==="Escape"){panic();return;}if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input:not([type=range]):not([type=checkbox]),select,textarea,[contenteditable]"))return;const i=codes.indexOf(e.code);if(i<0)return;e.preventDefault();press("k"+e.code,(oct+1)*12+i);});document.addEventListener("keyup",e=>{if(codes.includes(e.code))release("k"+e.code);});window.addEventListener("blur",panic);document.addEventListener("visibilitychange",()=>{lastMotion=null;if(document.hidden)panic();});keyboard();motionSettings();update();requestAnimationFrame(draw);
})();
