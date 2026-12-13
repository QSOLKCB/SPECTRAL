/* SPDX-License-Identifier: MIT */
import {test,expect} from "bun:test";
import {readFileSync} from "node:fs";
import "../js/glitch.js";
const G=globalThis.SpectralGlitch;
const block=(e,n=1024)=>e.render(new Float32Array(n));
const peak=a=>a.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
test("four-bit register and shared offset mixer",()=>{
 expect(Array.from({length:16},(_,i)=>G.nibble(i*2/15-1))).toEqual(Array.from({length:16},(_,i)=>i));
 expect(G.nibble(-100)).toBe(0);expect(G.nibble(100)).toBe(15);
 expect(G.mixer(0,0,"6581",1)).toBe(0);expect(G.mixer(0,15,"6581",1)).toBe(.65);
 expect(G.mixer(0,15,"8580",1)).toBe(.025);expect(G.mixer(.3,15,"6581",0)).toBe(.3);
 expect(()=>G.mixer(0,16,"6581",1)).toThrow();
});
test("idle register steps and 6581/8580 difference without a carrier",()=>{
 const a=G.engine(48000),b=G.engine(48000);a.configure({mode:"digi",offset:1});b.configure({mode:"digi",offset:1,model:"8580"});
 expect(peak(block(a))).toBe(0);a.writeRegister(0);b.writeRegister(0);const x=block(a),y=block(b);
 expect(peak(x)>peak(y)*20).toBe(true);expect(peak(x)>0).toBe(true);
 a.panic();expect(peak(block(a))).toBe(0);
 a.configure({offset:0});a.noteOn("x",62);expect(peak(block(a))).toBe(0);
});
test("seeded digi repeat, clock count, bounded notes, release and panic",()=>{
 const cfg={mode:"hybrid",digi:"noise",jitter:.2,seed:17};
 const a=G.engine(48000),b=G.engine(48000);for(const e of [a,b]){e.configure(cfg);e.noteOn("n",62);}
 expect(Array.from(block(a))).toEqual(Array.from(block(b)));
 for(let i=0;i<20;i++)a.noteOn("m:p:0:"+i,60+i);
 expect(a.status().voices).toBe(3);expect(peak(block(a))<=.7).toBe(true);
 a.silencePrefix("m:p:0:");expect(a.status().voices).toBe(0);expect(peak(block(a))).toBe(0);
 a.configure({mode:"digi",jitter:0,writeRate:8000});a.noteOn("x",62);block(a,4800);expect(a.status().writes).toBe(800);
 a.noteOff("x");block(a,6000);expect(a.status().voices).toBe(0);a.panic();expect(peak(block(a))).toBe(0);
 expect(()=>a.configure({writeRate:0})).toThrow();
});
test("sample WAV validation and bounded one-shot register writes",()=>{
 const bytes=new Uint8Array(G.wav(new Float32Array(800).fill(.5),8000)),s=G.parseWav(bytes);
 expect(s.rate).toBe(8000);expect(s.samples.length).toBe(800);expect(Math.abs(s.samples[0]-.5)<.0001).toBe(true);
 const a=G.engine(8000);a.configure({mode:"digi",digi:"sample",writeRate:8000});expect(a.noteOn("x",60)).toBe(false);
 a.setSample(s);expect(a.noteOn("x",60)).toBe(true);block(a,1600);expect(a.status().writes).toBe(800);expect(a.status().register).toBe(8);
 block(a,1600);expect(a.status().writes).toBe(800);a.clearSample();expect(a.status().hasSample).toBe(false);
 expect(()=>G.parseWav(bytes.subarray(0,bytes.length-1))).toThrow();
 const bad=bytes.slice();new DataView(bad.buffer).setUint16(34,8,true);expect(()=>G.parseWav(bad)).toThrow();
});
test("standalone HTML IDs and runtime references",()=>{
 const h=readFileSync(new URL("../glitch.html",import.meta.url),"utf8"),a=readFileSync(new URL("../js/glitch.js",import.meta.url),"utf8"),ids=[...h.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]),set=new Set(ids);
 expect(ids.length).toBe(set.size);expect(h.includes('src="js/glitch.js"')).toBe(true);
 expect(h.includes('src="js/app.js"')).toBe(false);expect(h.includes("connect-src 'none'")).toBe(true);
 for(const m of h.matchAll(/<(?:label|output)\b[^>]*\bfor="([^"]+)"/g))if(!set.has(m[1]))throw Error("Missing label");
 for(const m of a.matchAll(/\$\("([^"]+)"\)/g))if(!set.has(m[1]))throw Error("Missing runtime ID "+m[1]);
 for(const k of Object.keys(G.defaults))expect(set.has("g-"+k)).toBe(true);
});

const source=readFileSync(new URL("../js/glitch.js",import.meta.url),"utf8");
function fixture(){
 const nodes=new Map(),frames=[],downloads=[],processors=[],windows=new Map();
 function element(){const listeners=new Map();return {value:"",textContent:"",checked:false,disabled:false,width:900,height:180,
 classList:{toggle(){}},style:{setProperty(){}},setAttribute(){},append(){},replaceChildren(){},click(){},setPointerCapture(){},
 getContext:()=>new Proxy({}, {get:()=>()=>{}}),
 addEventListener(n,fn){const a=listeners.get(n)||[];a.push(fn);listeners.set(n,a);},
 async emit(n,e={}){for(const fn of listeners.get(n)||[])await fn(e);}
 };}
 const get=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const doc=Object.assign(element(),{hidden:false,getElementById:get,createElement:element});
 const node=()=>({connect(x){return x;},start(){},offset:{value:0}});
 class Context{
  constructor(){this.sampleRate=8000;this.state="running";this.destination=node();}
  createScriptProcessor(){const n=node();processors.push(n);return n;}
  createConstantSource(){return node();}
  createAnalyser(){return {...node(),getByteTimeDomainData(b){b.fill(128);}};}
  async resume(){this.state="running";}async close(){this.state="closed";}
 }
 const port={id:"test:port",name:"MK-425C",state:"connected"},access={inputs:new Map([[port.id,port]])};
 const globals={AudioContext:Context},nav={requestMIDIAccess:async options=>{if(options.sysex!==false)throw Error("SysEx not allowed");return access;}};
 new Function("globalThis","document","window","navigator","requestAnimationFrame","Blob","URL","setTimeout",source)(globals,doc,{addEventListener(n,fn){windows.set(n,fn);}},nav,fn=>frames.push(fn),class{constructor(parts,options){this.parts=parts;this.type=options.type;}},{createObjectURL(blob){downloads.push(blob);return "blob:mock";},revokeObjectURL(){}},()=>0);
 return {get,doc,port,access,downloads,windows,frame(){frames.shift()();},render(n=512){const l=new Float32Array(n),r=new Float32Array(n);processors[0].onaudioprocess({outputBuffer:{getChannelData:i=>i?r:l}});if(l.some((x,i)=>x!==r[i]))throw Error("Stereo mismatch");return l;}};
}
test("MIDI handlers, register learn, sustain, hidden-tab silence and recorder export",async()=>{
 const h=fixture();await h.get("glitch-midi").emit("click");expect(h.get("glitch-midi-status").textContent).toBe("1 MIDI input(s) connected");
 const send=(...data)=>h.port.onmidimessage({data:new Uint8Array(data)}),flush=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve();};
 send(144,62,127);await flush();expect(peak(h.render())>0).toBe(true);h.frame();expect(h.get("glitch-voices").textContent).toBe("1 / 3 voices");
 send(176,64,127);send(128,62,0);h.render(2000);h.frame();expect(h.get("glitch-voices").textContent).toBe("1 / 3 voices");
 send(176,64,0);h.render(2000);h.frame();expect(h.get("glitch-voices").textContent).toBe("0 / 3 voices");
 h.get("glitch-target").value="writeRate";await h.get("glitch-learn").emit("click");send(176,72,127);expect(h.get("g-writeRate").value).toBe("16000");
 send(144,62,127);await flush();h.render();send(176,120,0);expect(peak(h.render())).toBe(0);
 send(144,62,127);await flush();h.doc.hidden=true;await h.doc.emit("visibilitychange");expect(peak(h.render())).toBe(0);
 send(144,64,127);await flush();h.doc.hidden=false;expect(peak(h.render())).toBe(0);
 await h.get("glitch-record").emit("click");send(144,62,127);await flush();h.render();await h.get("glitch-save-wav").emit("click");
 const w=new DataView(h.downloads.at(-1).parts[0]);expect(w.getUint32(24,true)).toBe(8000);expect(w.getUint32(40,true)).toBe(512*4);
 await h.get("glitch-panic").emit("click");expect(peak(h.render())).toBe(0);
 await h.get("glitch-midi").emit("click");expect(h.port.onmidimessage).toBeNull();
});
test("patch import is validated and manual register audition produces sound at idle",async()=>{
 const h=fixture();await h.get("glitch-start").emit("click");expect(peak(h.render())).toBe(0);
 await h.get("glitch-register-test").emit("click");expect(peak(h.render())>0).toBe(true);
 await h.get("glitch-panic").emit("click");expect(peak(h.render())).toBe(0);
 h.get("glitch-preset").value="broken";await h.get("glitch-preset-load").emit("click");await h.get("glitch-save-patch").emit("click");
 const p=JSON.parse(h.downloads.at(-1).parts[0]);expect(p.settings.jitter).toBe(.25);
 h.get("glitch-preset").value="classic";await h.get("glitch-preset-load").emit("click");
 const input=h.get("glitch-load-patch");input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("g-jitter").value).toBe("0.25");
 p.settings.writeRate=0;input.files=[{size:1000,text:async()=>JSON.stringify(p)}];await input.emit("change");expect(h.get("g-writeRate").value).toBe("2500");
 expect(h.get("glitch-status").textContent).toBe("Invalid writeRate");
});
