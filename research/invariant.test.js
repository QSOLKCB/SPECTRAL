/* SPDX-License-Identifier: MIT */
import {test,expect} from "bun:test";
import "./invariant.js";
const R=globalThis.MusicalResearch;
const fixture=[{id:0,lane:"A",tick:0,duration:2,note:50,velocity:80,drum:null},{id:1,lane:"B",tick:0,duration:2,note:62,velocity:80,drum:null},{id:2,lane:"C",tick:4,duration:2,note:36,velocity:80,drum:"kick"},{id:3,lane:"B",tick:8,duration:2,note:65,velocity:80,drum:null},{id:4,lane:"B",tick:12,duration:2,note:67,velocity:80,drum:null}];
test("polyphony and affine/pitch equivalence",()=>{
 const t=R.transform(fixture,{scale:3,offset:-19,semitones:5});
 expect(R.compare(fixture,t).combined).toBe(true);expect(R.oracle(fixture,t)).toBe(true);
 expect(R.signature(fixture).onset.slice(0,2)).toEqual([["0","1"],["0","1"]]);
 expect(t[2].note).toBe(36);
});
test("drift, pitch edits, deletion and degenerate anchors",()=>{
 const c=R.controls(fixture);expect(c.every(x=>x.disposition==="PASS")).toBe(true);
 expect(c.find(x=>x.name==="local_onset_drift").result.time).toBe(false);
 expect(c.find(x=>x.name==="single_note_pitch").result.pitch).toBe(false);
 expect(c.find(x=>x.name==="delete_event").result.paired).toBe(false);
 expect(R.compare(fixture.slice(0,2),fixture.slice(0,2)).combined).toBeNull();
 expect(R.compare([fixture[2]],[fixture[2]]).combined).toBeNull();
});
test("1260 affine cases agree with independent integer oracle",()=>{
 let cases=0;
 for(let x=1;x<=8;x++)for(let y=x+1;y<=9;y++)for(let scale=1;scale<=5;scale++)for(let offset=-3;offset<=3;offset++){
  const a=fixture.map((e,i)=>({...e,tick:[0,0,x,y,y+1][i]})),b=R.transform(a,{scale,offset,semitones:3});
  if(R.compare(a,b).combined!==true||R.oracle(a,b)!==true)throw Error("positive mismatch");
  const c=b.map((e,i)=>({...e,tick:i===2?e.tick+1:e.tick}));if(R.compare(a,c).combined!==R.oracle(a,c))throw Error("negative mismatch");
  cases++;
 }
 expect(cases).toBe(1260);
});
test("score parser rejects bad percussion and ordering",()=>{
 const plan={schema:"spectral.composition.v1",ppqn:840,ticks:13440,config:{bpm:120,settings:{bars:4}},events:fixture.map(({id,drum,...e})=>({...e,outcome:0,accent:false,...(drum?{drum}:{})}))};
 expect(R.score(plan).events).toEqual(fixture);
 const bad=JSON.parse(JSON.stringify(plan));bad.events[2].note=42;expect(()=>R.score(bad)).toThrow();
 const reverse=JSON.parse(JSON.stringify(plan));reverse.events.reverse();expect(()=>R.score(reverse)).toThrow();
 expect(()=>R.transform(fixture,{scale:0})).toThrow();expect(()=>R.transform(fixture,{semitones:127})).toThrow();
});
