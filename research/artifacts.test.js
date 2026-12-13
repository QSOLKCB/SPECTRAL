/* SPDX-License-Identifier: MIT */
import {test,expect} from "bun:test";
import "./invariant.js";
import "./artifacts.js";
const A=globalThis.MusicalArtifacts;
function wave(values){const b=new Uint8Array(44+values.length*2),d=new DataView(b.buffer);
 const str=(p,s)=>{for(let i=0;i<s.length;i++)b[p+i]=s.charCodeAt(i);};
 str(0,"RIFF");d.setUint32(4,b.length-8,true);str(8,"WAVEfmt ");d.setUint32(16,16,true);d.setUint16(20,1,true);d.setUint16(22,2,true);d.setUint32(24,22050,true);d.setUint32(28,88200,true);d.setUint16(32,4,true);d.setUint16(34,16,true);str(36,"data");d.setUint32(40,b.length-44,true);values.forEach((v,i)=>d.setInt16(44+i*2,v,true));return b;}
test("aligned PCM and residual controls",()=>{
 const a=wave([1,2,3,4]),b=wave([2,3,4,5]),c=wave([3,4,5,6]),m=wave([6,10,11,15]);
 expect(A.reconstruct(a,b,c,m)).toEqual({rate:22050,frames:2,samples:4,exact:2,plusOne:1,minusOne:1,outsideOne:0,maxAbsError:1,fullScalePositions:0,pass:true});
 expect(A.reconstruct(a,b,c,wave([8,9,12,15])).pass).toBe(false);
 expect(()=>A.reconstruct(a,b,c,wave([0,0]))).toThrow();
 expect(A.reconstruct(wave([32767,0,0,0]),wave([0,0,0,0]),wave([0,0,0,0]),wave([32767,0,0,0])).pass).toBe(false);
});
function smf(){
 const out=[77,84,104,100,0,0,0,6,0,1,0,4,3,72],chunk=d=>out.push(77,84,114,107,0,0,0,d.length,...d),end=[0xe9,0,255,47,0];
 chunk([0,255,81,3,7,161,32,0,255,88,4,4,2,24,8,...end]);
 for(let t=0;t<3;t++){const ch=t===2?9:t;chunk([0,255,3,1,65+t,...(t===2?[]:[0,192|ch,80]),0,176|ch,7,127,0,176|ch,10,64,...end]);}
 return new Uint8Array(out);
}
test("strict SMF parser accepts complete empty tracks and refuses truncation",()=>{
 const b=smf(),t=A.midi(b);expect(t.length).toBe(4);expect(t[0].tempo).toBe(500000);expect(t[0].end).toBe(13440);expect(t[3].cc[7]).toBe(127);
 expect(()=>A.midi(b.subarray(0,b.length-1))).toThrow();
 const bad=b.slice();bad[13]=0;expect(()=>A.midi(bad)).toThrow();
});
