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
