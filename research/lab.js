/* SPDX-License-Identifier: MIT */
import {readFileSync,writeFileSync,lstatSync,mkdirSync,readdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {createHash} from "node:crypto";
import "./invariant.js";
import "./artifacts.js";
const R=globalThis.MusicalResearch,A=globalThis.MusicalArtifacts;
const names=["spectral-composition.json","spectral-composition.mid","spectral-stem-A.wav","spectral-stem-B.wav","spectral-stem-C.wav","spectral-mix.wav"];
const hash=b=>createHash("sha256").update(b).digest("hex");
const encode=x=>JSON.stringify(x,null,2)+"\n";
function read(path,cap){
 const st=lstatSync(path);if(!st.isFile()||st.size>cap)throw Error("Not a bounded regular file: "+path);
 const b=readFileSync(path);if(b.length!==st.size||b.length>cap)throw Error("File size changed: "+path);return b;
}
function inspect(dir){
 const inputs=Object.fromEntries(names.map((n,i)=>[n,read(join(dir,n),i===0?2097152:i===1?1048576:9000000)]));
 const plan=JSON.parse(inputs[names[0]].toString("utf8")),s=R.score(plan),signature=R.signature(s.events),controls=R.controls(s.events);
 const midi=A.compareMidi(plan,inputs[names[1]]),audio=A.reconstruct(...names.slice(2).map(n=>inputs[n]));
 const expectedFrames=Math.ceil((s.ticks*(60/s.bpm/s.ppqn)+.5)*22050);
 audio.expectedFrames=expectedFrames;audio.pass=audio.pass&&audio.frames===expectedFrames;
 const manifest={schema:"spectral.research.bundle.v1",classification:"DEVELOPMENT_ONLY",files:names.map(n=>({name:n,bytes:inputs[n].length,sha256:hash(inputs[n])})),scoreSha256:hash(encode(s)),signatureSha256:hash(encode(signature)),observations:{events:s.events.length,pairedTimeEligible:signature.onset!==null,pairedPitchEligible:signature.pitch!==null,controls,midi,audio},pass:controls.every(c=>c.disposition!=="FAIL")&&midi.pass&&audio.pass,limits:["Fixed symbolic correspondence; not acoustic retrieval","No seeded renderer replay or author authenticity asserted","No prospective or model evaluation performed"]};
 return {inputs,manifest};
}
function verify(dir){
 const expected=read(join(dir,"manifest.json"),2097152).toString("utf8"),actual=inspect(dir).manifest;
 if(encode(actual)!==expected)throw Error("Bundle manifest mismatch");
 if(readdirSync(dir).sort().join("\n")!==[...names,"manifest.json"].sort().join("\n"))throw Error("Unexpected bundle entries");
 return actual;
}
try{
 const [command,input,output,...rest]=process.argv.slice(2);
 if(!input||rest.length||!["inspect","bundle","verify"].includes(command)||(command==="bundle")!==Boolean(output))throw Error("Usage: bun research/lab.js inspect INPUT | bundle INPUT NEW_DIR | verify BUNDLE");
 let manifest;
 if(command==="verify")manifest=verify(resolve(input));
 else{
  const result=inspect(resolve(input));manifest=result.manifest;
  if(command==="bundle"){
   if(!manifest.pass)throw Error("Qualification failed; bundle not created; run inspect to retain diagnostics");
   const out=resolve(output);mkdirSync(out);for(const n of names)writeFileSync(join(out,n),result.inputs[n],{flag:"wx"});
   writeFileSync(join(out,"manifest.json"),encode(manifest),{flag:"wx"});verify(out);
  }
 }
 console.log(encode(manifest).trimEnd());if(!manifest.pass)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}
