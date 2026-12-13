/* SPDX-License-Identifier: MIT */
import {test,expect} from "bun:test";
import "../js/quantum.js";
import "../js/audio.js";
import "../js/app.js";
import "./invariant.js";
import "./artifacts.js";
const R=globalThis.MusicalResearch,A=globalThis.MusicalArtifacts,C=globalThis.SpectralComposer,G=globalThis.SpectralGenerative;
test("native composer MIDI agrees with independent parser including mute and solo",()=>{
 const settings={...C.defaults,bars:4},generator={...G.defaults,scale:"pentatonic",divB:5,density:.75},cfg={settings,generator,bpm:160,gate:.6};
 for(const mix of [settings.mix,{...settings.mix,A:{...settings.mix.A,mute:true}},{...settings.mix,B:{...settings.mix.B,solo:true}}]){
  const p=C.build({...cfg,settings:{...settings,mix}}),bytes=C.midi(p);
  expect(A.compareMidi(p,bytes).pass).toBe(true);
  const bad=JSON.parse(JSON.stringify(p));bad.events[0].velocity=bad.events[0].velocity===127?126:bad.events[0].velocity+1;
  if(A.compareMidi(bad,bytes).counts.find(x=>x.lane===bad.events[0].lane).expected&&(!mix[bad.events[0].lane].mute&&(!Object.values(mix).some(m=>m.solo)||mix[bad.events[0].lane].solo)))expect(A.compareMidi(bad,bytes).pass).toBe(false);
  expect(R.controls(R.score(p).events).every(x=>x.disposition==="PASS")).toBe(true);
 }
});
test("native composer rendered stems are aligned and quantization residual is measured",()=>{
 const p=C.build({settings:{...C.defaults,bars:4},generator:G.defaults,bpm:240,gate:.6});
 const bytes=["A","B","C","mix"].map(l=>new Uint8Array(C.wav(p,l))),r=A.reconstruct(...bytes);
 expect(r.frames).toBe(Math.ceil((4*4*60/240+.5)*22050));
 expect(r.samples).toBe(r.frames*2);expect(r.exact+r.plusOne+r.minusOne+r.outsideOne).toBe(r.samples);
 expect(r.maxAbsError<=2).toBe(true);expect(r.fullScalePositions).toBe(0);
});
