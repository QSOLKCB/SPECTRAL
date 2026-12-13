/* SPDX-License-Identifier: MIT */
"use strict";
// Independent symbolic oracle; no imports from the live instrument.
const lanes=["A","B","C"],drumNotes={kick:36,hat:42,snare:38,tom:45};
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function requireThat(ok,message){if(!ok)throw Error(message);}
function validate(es){
 requireThat(Array.isArray(es)&&es.length<=4096,"Invalid event collection");
 const ids=new Set();let last=-Infinity;
 for(const e of es){
  requireThat(e&&int(e.id,0,4095)&&!ids.has(e.id)&&lanes.includes(e.lane)&&int(e.tick,-1e12,1e12)&&e.tick>=last&&int(e.duration,1,1e12)&&int(e.note,0,127)&&int(e.velocity,1,127)&&(e.lane==="C"?Object.hasOwn(drumNotes,e.drum)&&drumNotes[e.drum]===e.note:e.drum===null),"Invalid paired event");
  ids.add(e.id);last=e.tick;
 }return es;
}
function score(p){
 requireThat(p?.schema==="spectral.composition.v1"&&p.ppqn===840&&[13440,26880,53760].includes(p.ticks)&&p.config?.settings?.bars*3360===p.ticks&&int(p.config?.bpm,40,240)&&Array.isArray(p.events)&&p.events.length<=4096,"Invalid composition bounds");
 let last=-1,l=-1,n=-1;
 const events=p.events.map((e,i)=>{
  requireThat(e&&lanes.includes(e.lane)&&int(e.tick,0,p.ticks-1)&&int(e.duration,1,p.ticks-e.tick)&&int(e.note,0,127)&&int(e.velocity,1,127)&&int(e.outcome,0,e.lane==="A"?1:e.lane==="B"?2:3)&&typeof e.accent==="boolean","Invalid event "+i);
  const k=lanes.indexOf(e.lane);
  requireThat(e.tick>last||e.tick===last&&(k>l||k===l&&e.note>n),"Noncanonical event order "+i);
  requireThat(e.lane==="C"?["kick","hat","snare","tom"][e.outcome]===e.drum&&!(!Object.hasOwn(drumNotes,e.drum)||drumNotes[e.drum]!==e.note):!Object.hasOwn(e,"drum"),"Invalid drum identity");
  last=e.tick;l=k;n=e.note;return {id:i,lane:e.lane,tick:e.tick,duration:e.duration,note:e.note,velocity:e.velocity,drum:e.drum??null};
 });
 return {schema:"spectral.research.score.v1",ppqn:p.ppqn,bpm:p.config.bpm,ticks:p.ticks,events:validate(events)};
}
function fraction(n,d){n=BigInt(n);d=BigInt(d);let a=n,b=d;while(b)[a,b]=[b,a%b];return [String(n/a),String(d/a)];}
function signature(events){
 const es=validate(events),span=es.length?es.at(-1).tick-es[0].tick:0,p=es.find(e=>e.lane!=="C");
 return {ids:es.map(e=>[e.id,e.lane]),onset:span>0?es.map(e=>fraction(e.tick-es[0].tick,span)):null,pitch:p?es.map(e=>e.lane==="C"?null:e.note-p.note):null,drums:es.map(e=>e.drum)};
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function compare(a,b){
 const x=signature(a),y=signature(b),paired=same(x.ids,y.ids);
 if(!paired)return {paired:false,time:null,pitch:null,drums:null,combined:null};
 const time=x.onset&&y.onset?same(x.onset,y.onset):null,pitch=x.pitch&&y.pitch?same(x.pitch,y.pitch):null,drums=same(x.drums,y.drums);
 return {paired,time,pitch,drums,combined:time===false||pitch===false||!drums?false:time===null||pitch===null?null:true};
}
function oracle(a,b){
 validate(a);validate(b);
 if(a.length!==b.length||a.some((e,i)=>e.id!==b[i].id||e.lane!==b[i].lane))return null;
 const x=a.length?BigInt(a.at(-1).tick)-BigInt(a[0].tick):0n,y=b.length?BigInt(b.at(-1).tick)-BigInt(b[0].tick):0n,i=a.findIndex(e=>e.lane!=="C");
 const time=x>0n&&y>0n?a.every((e,j)=>(BigInt(e.tick)-BigInt(a[0].tick))*y===(BigInt(b[j].tick)-BigInt(b[0].tick))*x):null;
 const pitch=i>=0?a.every((e,j)=>e.lane==="C"||e.note-a[i].note===b[j].note-b[i].note):null;
 const drums=a.every((e,j)=>e.drum===b[j].drum);
 return time===false||pitch===false||!drums?false:time===null||pitch===null?null:true;
}
function transform(es,{scale=1,offset=0,semitones=0}={}){
 validate(es);requireThat(int(scale,1,1000)&&int(offset,-1e9,1e9)&&int(semitones,-127,127),"Invalid transform");
 return validate(es.map(e=>({...e,tick:e.tick*scale+offset,duration:e.duration*scale,note:e.note+(e.lane==="C"?0:semitones)})));
}
function controls(es){
 const s=signature(es),eligible=Boolean(s.onset&&s.pitch),pitched=es.filter(e=>e.lane!=="C"),shift=[3,-3,1,-1].find(k=>pitched.every(e=>int(e.note+k,0,127)));
 const groups=[...new Set(es.map(e=>e.tick))],inner=groups.slice(1,-1).find(t=>groups[groups.indexOf(t)+1]-t>1),p=pitched[1];
 const cases=[["copy",eligible?true:null,transform(es)],["affine_clock",eligible?true:null,transform(es,{scale:2,offset:17})],
 ["uniform_transposition",eligible?true:null,shift===undefined?null:transform(es,{semitones:shift})],["combined",eligible?true:null,shift===undefined?null:transform(es,{scale:3,offset:-19,semitones:shift})],
 ["local_onset_drift",false,inner===undefined?null:es.map(e=>({...e,tick:e.tick===inner?e.tick+1:e.tick}))],
 ["single_note_pitch",false,p?es.map(e=>({...e,note:e.id===p.id?e.note+(e.note===127?-1:1):e.note})):null],
 ["delete_event",null,es.length?es.slice(1):null]];
 return cases.map(([name,expected,events])=>{if(events===null)return {name,expected,result:null,oracle:null,disposition:"NOT_APPLICABLE"};const result=compare(es,events),o=oracle(es,events);return {name,expected,result,oracle:o,disposition:result.combined===expected&&o===expected?"PASS":"FAIL"};});
}
globalThis.MusicalResearch=Object.freeze({score,signature,compare,oracle,transform,controls});
