/* SPDX-License-Identifier: MIT */
"use strict";
// Strict subset: native SPECTRAL 44-byte stereo PCM16 and format-1 SMF.
function need(ok,msg){if(!ok)throw Error(msg);}
function view(bytes){return new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);}
function ascii(bytes,i,n){return String.fromCharCode(...bytes.subarray(i,i+n));}
function wav(bytes){
 const d=view(bytes);need(bytes.length>=44&&bytes.length<=9000000,"Invalid WAV size");
 need(ascii(bytes,0,4)==="RIFF"&&d.getUint32(4,true)===bytes.length-8&&ascii(bytes,8,8)==="WAVEfmt "&&d.getUint32(16,true)===16&&d.getUint16(20,true)===1&&d.getUint16(22,true)===2&&d.getUint32(24,true)===22050&&d.getUint32(28,true)===88200&&d.getUint16(32,true)===4&&d.getUint16(34,true)===16&&ascii(bytes,36,4)==="data"&&d.getUint32(40,true)===bytes.length-44&&(bytes.length-44)%4===0,"Unsupported WAV format");
 const samples=(bytes.length-44)/2;need(samples>0&&samples<=22050*97*2,"WAV frame cap");
 return {samples,frames:samples/2,rate:22050,sample:i=>d.getInt16(44+2*i,true)};
}
function reconstruct(a,b,c,m){
 const ws=[a,b,c,m].map(wav),n=ws[0].samples;need(ws.every(x=>x.samples===n),"Stem lengths differ");
 let peak=0,exact=0,plus=0,minus=0,outside=0,clipped=0;
 for(let i=0;i<n;i++){
  const v=ws.map(w=>w.sample(i)),error=v[3]-v[0]-v[1]-v[2];peak=Math.max(peak,Math.abs(error));
  if(v.some(x=>x===32767||x===-32768))clipped++;
  if(error===0)exact++;else if(error===1)plus++;else if(error===-1)minus++;else outside++;
 }
 return {rate:22050,frames:n/2,samples:n,exact,plusOne:plus,minusOne:minus,outsideOne:outside,maxAbsError:peak,fullScalePositions:clipped,pass:outside===0&&clipped===0};
}
function midi(bytes){
 const d=view(bytes);need(bytes.length>=14&&bytes.length<=1048576,"Invalid MIDI size");
 need(ascii(bytes,0,4)==="MThd"&&d.getUint32(4)===6&&d.getUint16(8)===1&&d.getUint16(10)===4&&d.getUint16(12)===840,"Invalid SMF header");
 let pos=14;const tracks=[];
 for(let t=0;t<4;t++){
  need(pos+8<=bytes.length&&ascii(bytes,pos,4)==="MTrk","Invalid track");const end=pos+8+d.getUint32(pos+4);pos+=8;need(end<=bytes.length,"Truncated track");
  const byte=()=>{need(pos<end,"Truncated event");return bytes[pos++];},vlq=()=>{let v=0;for(let i=0;i<4;i++){const x=byte();v=(v<<7)|(x&127);if(!(x&128))return v;}throw Error("Invalid VLQ");};
  let tick=0,closed=false,tempo=null,signature=null;const events=[],active=new Map(),cc={};let program=null;
  while(pos<end){
   tick+=vlq();need(tick<=53760,"MIDI tick cap");const s=byte();
   if(s===255){
    const type=byte(),n=vlq();need(n<=end-pos,"Truncated meta");const v=bytes.subarray(pos,pos+n);pos+=n;
    if(type===47){need(n===0&&active.size===0&&pos===end,"Invalid end of track");closed=true;break;}
    if(type===81){need(t===0&&n===3&&tick===0&&tempo===null,"Invalid tempo");tempo=v[0]*65536+v[1]*256+v[2];}
    else if(type===88){need(t===0&&n===4&&tick===0&&signature===null,"Invalid time signature");signature=Array.from(v);}
    else need(type===3&&t>0&&n===1&&v[0]===64+t&&tick===0,"Unexpected metadata");
   }else{
    const kind=s&240,ch=s&15;need(t>0&&ch===(t===3?9:t-1)&&[128,144,176,192].includes(kind),"Unexpected MIDI status");
    const x=byte(),y=kind===192?null:byte();need(x<128&&(y===null||y<128),"Invalid MIDI data");
    if(kind===192){need(t!==3&&tick===0&&program===null,"Invalid program");program=x;}
    else if(kind===176){need(tick===0&&[7,10].includes(x)&&!Object.hasOwn(cc,x),"Invalid mixer control");cc[x]=y;}
    else if(kind===144){need(y>0&&!active.has(x),"Overlapping or zero note-on");const e={tick,note:x,velocity:y,duration:null};active.set(x,e);events.push(e);}
    else{const e=active.get(x);need(e&&y===0&&tick>e.tick,"Unpaired note-off");e.duration=tick-e.tick;active.delete(x);}
   }
  }
  need(closed,"Missing end of track");tracks.push({end:tick,tempo,signature,cc,program,events});
 }
 need(pos===bytes.length,"Trailing MIDI bytes");return tracks;
}
function compareMidi(plan,bytes){
 const s=globalThis.MusicalResearch.score(plan),tracks=midi(bytes),mix=plan.config.settings.mix,lanes=["A","B","C"];
 need(mix&&lanes.every(l=>{const m=mix[l];return m&&typeof m.mute==="boolean"&&typeof m.solo==="boolean"&&Number.isFinite(m.volume)&&m.volume>=0&&m.volume<=1&&Number.isFinite(m.pan)&&Math.abs(m.pan)<=1&&["sine","triangle","square","sawtooth"].includes(m.wave);}),"Invalid plan mixer");
 const audible=l=>!mix[l].mute&&(!lanes.some(k=>mix[k].solo)||mix[l].solo);
 const programs={sine:80,triangle:81,sawtooth:81,square:80};
 const counts=lanes.map((l,i)=>{
  const expected=s.events.filter(e=>e.lane===l&&audible(l)).map(({tick,note,velocity,duration})=>({tick,note,velocity,duration}));
  const tr=tracks[i+1],pass=JSON.stringify(expected)===JSON.stringify(tr.events)&&tr.cc[7]===Math.round(mix[l].volume*127)&&tr.cc[10]===Math.round((mix[l].pan+1)*63.5)&&tr.program===(l==="C"?null:programs[mix[l].wave]);
  return {lane:l,expected:expected.length,observed:tr.events.length,pass};
 });
 const timing=tracks.every(t=>t.end===s.ticks)&&tracks[0].tempo===Math.round(60000000/s.bpm)&&JSON.stringify(tracks[0].signature)===JSON.stringify([4,2,24,8]);
 return {ppqn:840,timing,counts,pass:timing&&counts.every(c=>c.pass)};
}
globalThis.MusicalArtifacts=Object.freeze({wav,reconstruct,midi,compareMidi});
