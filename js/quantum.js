/* SPDX-License-Identifier: MIT */
globalThis.SpectralQuantum = (function quantum(){
"use strict";
const h=Math.SQRT1_2, reset=()=>[1,0,0,0];
function normalize(s){if(!Array.isArray(s)||s.length!==4||!s.every(Number.isFinite))throw Error("Invalid state");const n=Math.hypot(...s);if(!n||!Number.isFinite(n))throw Error("Invalid norm");return s.map(v=>v/n);}
function gate(s,g){const [a,b,c,d]=normalize(s);switch(g){case"X":return[c,d,a,b];case"Y":return[d,-c,-b,a];case"Z":return[a,b,-c,-d];case"H":return normalize([(a+c)*h,(b+d)*h,(a-c)*h,(b-d)*h]);default:throw Error("Unknown gate");}}
function rotate(s,g,theta){if(!["X","Y","Z"].includes(g)||!Number.isFinite(theta))throw Error("Invalid rotation");const v=normalize(s),w=gate(v,g),c=Math.cos(theta/2),t=Math.sin(theta/2);return normalize([c*v[0]+t*w[1],c*v[1]-t*w[0],c*v[2]+t*w[3],c*v[3]-t*w[2]]);}
function evolve(s,rates,seconds){
  if(!Array.isArray(rates)||rates.length!==3||!rates.every(Number.isFinite)||!Number.isFinite(seconds)||seconds<0)throw Error("Invalid evolution");
  const v=normalize(s), speed=Math.hypot(...rates);
  if(!Number.isFinite(speed))throw Error("Invalid rotation speed");
  if(speed===0||seconds===0)return v;
  const theta=2*Math.PI*speed*seconds;
  if(!Number.isFinite(theta))throw Error("Invalid evolution angle");
  const w=[0,0,0,0];
  for(let j=0;j<3;j++){const g=gate(v,["X","Y","Z"][j]);for(let i=0;i<4;i++)w[i]+=rates[j]/speed*g[i];}
  const c=Math.cos(theta/2),t=Math.sin(theta/2);
  return normalize([c*v[0]+t*w[1],c*v[1]-t*w[0],c*v[2]+t*w[3],c*v[3]-t*w[2]]);
}
function bloch(s){const[a,b,c,d]=normalize(s);return{x:2*(a*c+b*d),y:2*(a*d-b*c),z:a*a+b*b-c*c-d*d};}
function probability(s,axis="Z"){if(!["X","Y","Z"].includes(axis))throw Error("Invalid basis");return Math.max(0,Math.min(1,(1+bloch(s)[axis.toLowerCase()])/2));}
function measure(s,axis,u){if(!Number.isFinite(u)||u<0||u>=1)throw Error("Invalid sample");const p=probability(s,axis),outcome=u<p?0:1,sign=outcome?-1:1;return{outcome,probability:outcome?1-p:p,state:axis==="Z"?(outcome?[0,0,1,0]:reset()):axis==="X"?[h,0,sign*h,0]:[h,0,0,sign*h]};}
function random(seed){if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error("Seed must be uint32");let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
function selfTest(){let n=0;const check=(x,m)=>{if(!x)throw Error("Quantum test failed: "+m);n++;},near=(a,b)=>Math.abs(a-b)<1e-12,eq=(a,b)=>a.every((v,i)=>near(v,b[i]));const s=reset(),p=gate(s,"H");check(eq(gate(s,"X"),[0,0,1,0]),"X");check(eq(gate(s,"Y"),[0,0,0,1]),"Y");check(eq(gate(s,"Z"),s),"Z");check(eq(gate(p,"H"),s),"H²");check(near(probability(p),.5),"Born Z");check(near(probability(p,"X"),1),"Born X");check(near(probability(gate(p,"Z"),"X"),0),"minus X");check(near(bloch(rotate(s,"X",Math.PI/2)).y,-1),"Rx");check(near(bloch(rotate(s,"Y",Math.PI/2)).x,1),"Ry");check(near(bloch(rotate(p,"Z",Math.PI/2)).y,1),"Rz");for(const a of ["X","Y","Z"])for(const u of [.1,.9]){const m=measure(rotate(p,"Y",.3),a,u);check(near(probability(m.state,a),1-m.outcome),"collapse "+a);}let v=s;for(let i=0;i<1000;i++)v=rotate(v,["X","Y","Z"][i%3],.137);check(near(Math.hypot(...v),1),"1000 rotations");const r=random(0),t=random(0);check(Array.from({length:100},()=>r()===t()).every(Boolean),"seed replay");check(random(1)()!==random(2)(),"distinct seeds");
  const rates=[.4,-.2,.7],state=rotate(p,"Y",.37),one=evolve(state,rates,.8),two=evolve(evolve(state,rates,.3),rates,.5);
  check(eq(one,two),"constant-Hamiltonian composition");
  check(eq(evolve(s,[1,0,0],.25),rotate(s,"X",Math.PI/2)),"X evolution");
  check(eq(evolve(s,[0,1,0],.25),rotate(s,"Y",Math.PI/2)),"Y evolution");
  check(eq(evolve(p,[0,0,1],.25),rotate(p,"Z",Math.PI/2)),"Z evolution");
  check(eq(evolve(state,[0,0,0],10),state),"zero Hamiltonian");
  check(eq(evolve(state,rates,0),state),"zero duration");
  const phase=.731,co=Math.cos(phase),si=Math.sin(phase),ph=[co*state[0]-si*state[1],si*state[0]+co*state[1],co*state[2]-si*state[3],si*state[2]+co*state[3]];
  const b1=bloch(evolve(state,rates,.41)),b2=bloch(evolve(ph,rates,.41));
  check(["x","y","z"].every(k=>near(b1[k],b2[k])),"global phase invariant");
  let drift=state;for(let i=0;i<1000;i++)drift=evolve(drift,rates,1/60);
  check(near(Math.hypot(...drift),1),"continuous norm");
  const b=bloch(drift);check(near(Math.hypot(b.x,b.y,b.z),1),"Bloch norm");
  for(const args of [[[0,0,0],-1],[[NaN,0,0],1],[[1,2],1],[[1,2,3],Infinity]]){let rejected=false;try{evolve(state,...args);}catch{rejected=true;}check(rejected,"reject invalid evolution");}
  return n;}
return Object.freeze({reset,gate,rotate,evolve,bloch,probability,measure,random,selfTest});
})();
