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

// Independent three-level state engine. No projection of a qubit into a qutrit.
globalThis.SpectralQutrit = (function qutrit(){
  "use strict";
  const pairs={1:[0,1,false],2:[0,1,true],4:[0,2,false],5:[0,2,true],6:[1,2,false],7:[1,2,true]};
  function normalize(s){
    if(!Array.isArray(s)||s.length!==6||!s.every(Number.isFinite))throw Error("Invalid qutrit");
    const n=Math.hypot(...s);if(!n||!Number.isFinite(n))throw Error("Invalid norm");return s.map(v=>v/n);
  }
  function basis(k=0){if(!Number.isInteger(k)||k<0||k>2)throw Error("Invalid basis state");const s=[0,0,0,0,0,0];s[2*k]=1;return s;}
  function phasePair(s,i,theta){const a=s[2*i],b=s[2*i+1],c=Math.cos(theta),t=Math.sin(theta);s[2*i]=c*a-t*b;s[2*i+1]=t*a+c*b;}
  // U = exp(-i theta lambda_k / 2). Each Gell-Mann generator is traceless.
  function rotate(s,k,theta){
    if(!Number.isInteger(k)||k<1||k>8||!Number.isFinite(theta))throw Error("Invalid SU(3) rotation");
    const v=normalize(s),w=v.slice(),h=theta/2;
    if(k===3){phasePair(w,0,-h);phasePair(w,1,h);}
    else if(k===8){phasePair(w,0,-h/Math.sqrt(3));phasePair(w,1,-h/Math.sqrt(3));phasePair(w,2,2*h/Math.sqrt(3));}
    else{
      const [i,j,y]=pairs[k],a=v[2*i],b=v[2*i+1],c=v[2*j],d=v[2*j+1],co=Math.cos(h),si=Math.sin(h);
      if(y){w[2*i]=co*a-si*c;w[2*i+1]=co*b-si*d;w[2*j]=co*c+si*a;w[2*j+1]=co*d+si*b;}
      else{w[2*i]=co*a+si*d;w[2*i+1]=co*b-si*c;w[2*j]=co*c+si*b;w[2*j+1]=co*d-si*a;}
    }
    return normalize(w);
  }
  function fourier(s,inverse=false){
    const v=normalize(s),w=[0,0,0,0,0,0];
    for(let j=0;j<3;j++)for(let k=0;k<3;k++){const angle=(inverse?-1:1)*2*Math.PI*j*k/3,c=Math.cos(angle)/Math.sqrt(3),t=Math.sin(angle)/Math.sqrt(3);w[2*j]+=c*v[2*k]-t*v[2*k+1];w[2*j+1]+=t*v[2*k]+c*v[2*k+1];}
    return normalize(w);
  }
  function gate(s,g){
    const v=normalize(s);
    if(g==="X")return [v[4],v[5],v[0],v[1],v[2],v[3]];
    if(g==="Z"){phasePair(v,1,2*Math.PI/3);phasePair(v,2,4*Math.PI/3);return normalize(v);}
    if(g==="F")return fourier(v);
    if(g==="Fi")return fourier(v,true);
    throw Error("Unknown qutrit gate");
  }
  function probabilities(s,b="Z"){
    if(!["Z","F"].includes(b))throw Error("Invalid qutrit basis");
    const v=b==="F"?fourier(s,true):normalize(s),p=[0,1,2].map(i=>v[2*i]**2+v[2*i+1]**2),sum=p.reduce((a,b)=>a+b,0);
    return p.map(x=>x/sum);
  }
  function expectations(s){
    const v=normalize(s),p=probabilities(v),re=(i,j)=>2*(v[2*i]*v[2*j]+v[2*i+1]*v[2*j+1]),im=(i,j)=>2*(v[2*i]*v[2*j+1]-v[2*i+1]*v[2*j]);
    return [re(0,1),im(0,1),p[0]-p[1],re(0,2),im(0,2),re(1,2),im(1,2),(p[0]+p[1]-2*p[2])/Math.sqrt(3)];
  }
  function measure(s,b,u){
    if(!Number.isFinite(u)||u<0||u>=1)throw Error("Invalid sample");
    const p=probabilities(s,b);let cumulative=0,outcome=p.findLastIndex(x=>x>0);
    for(let i=0;i<3;i++){cumulative+=p[i];if(u<cumulative){outcome=i;break;}}
    const v=basis(outcome);return {outcome,probability:p[outcome],state:b==="F"?fourier(v):v};
  }
  function evolve(s,k,rate,dt){
    if(!Number.isFinite(rate)||!Number.isFinite(dt)||dt<0)throw Error("Invalid qutrit evolution");
    return rotate(s,k,2*Math.PI*rate*dt);
  }
  function modulation(s){
    const p=probabilities(s),e=expectations(s);
    return {populations:p,x:e[0],y:e[1],z:e[2],c:e[4]};
  }
  function selfTest(){
    let n=0;const check=(v,m)=>{if(!v)throw Error("Qutrit test failed: "+m);n++;},near=(a,b)=>Math.abs(a-b)<1e-11,eq=(a,b)=>a.length===b.length&&a.every((v,i)=>near(v,b[i]));
    const z=basis(),f=gate(z,"F"),s=normalize([.3,.4,-.2,.1,.5,-.6]);
    check(eq(probabilities(z),[1,0,0]),"basis 0");
    check(eq(probabilities(gate(z,"X")),[0,1,0]),"shift");
    check(eq(probabilities(gate(gate(z,"X"),"X")),[0,0,1]),"shift 2");
    check(eq(gate(gate(gate(s,"X"),"X"),"X"),s),"X cubed");
    check(eq(gate(gate(gate(s,"Z"),"Z"),"Z"),s),"Z cubed");
    check(eq(probabilities(f),[1/3,1/3,1/3]),"Fourier uniform");
    check(eq(gate(gate(s,"F"),"Fi"),s),"Fourier inverse");
    check(eq(probabilities(f,"F"),[1,0,0]),"Fourier basis");
    check(eq(rotate(z,1,Math.PI),[0,0,0,-1,0,0]),"lambda1 sign");
    check(eq(rotate(z,2,Math.PI),basis(1)),"lambda2 sign");
    check(eq(rotate(z,4,Math.PI),[0,0,0,0,0,-1]),"lambda4 sign");
    check(eq(rotate(z,5,Math.PI),basis(2)),"lambda5 sign");
    check(eq(rotate(basis(1),6,Math.PI),[0,0,0,0,0,-1]),"lambda6 sign");
    check(eq(rotate(basis(1),7,Math.PI),basis(2)),"lambda7 sign");
    check(eq(rotate(z,3,Math.PI),[0,-1,0,0,0,0]),"lambda3 phase");
    check(eq(rotate(basis(2),8,Math.PI*Math.sqrt(3)/2),[0,0,0,0,0,1]),"lambda8 phase");
    for(let k=1;k<=8;k++){
      check(eq(rotate(rotate(s,k,.71),k,-.71),s),"inverse "+k);
      check(eq(evolve(evolve(s,k,.23,.2),k,.23,.3),evolve(s,k,.23,.5)),"composition "+k);
      check(near(Math.hypot(...rotate(s,k,1.3)),1),"norm "+k);
      // Independent infinitesimal sign check through expectation derivative <s|U|s>.
      const epsilon=1e-5,v=rotate(s,k,epsilon);let imaginary=0;
      for(let j=0;j<6;j+=2)imaginary+=s[j]*v[j+1]-s[j+1]*v[j];
      check(Math.abs(-2*imaginary/epsilon-expectations(s)[k-1])<1e-8,"generator expectation "+k);
    }
    for(const b of ["Z","F"])for(const u of [.1,.4,.8]){
      const state=b==="Z"?f:z,m=measure(state,b,u);
      check(m.outcome===Math.floor(u*3)&&near(m.probability,1/3)&&near(probabilities(m.state,b)[m.outcome],1),"collapse "+b+" "+u);
    }
    const p=s.slice();for(let i=0;i<3;i++)phasePair(p,i,.73);
    check(eq(probabilities(s),probabilities(p)),"global phase populations");
    check(eq(expectations(s),expectations(p)),"global phase expectations");
    const m1=modulation(s),m2=modulation(p);check(eq(m1.populations,m2.populations)&&["x","y","z","c"].every(k=>near(m1[k],m2[k])),"global phase modulation");
    check(near(expectations(s).reduce((a,x)=>a+x*x,0),4/3),"pure state generalized Bloch norm");
    let drift=s;for(let i=0;i<1000;i++)drift=evolve(drift,1+i%8,.3,1/30);
    check(near(Math.hypot(...drift),1),"1000 rotations");
    for(const fn of [()=>rotate(s,0,1),()=>rotate(s,1,NaN),()=>measure(s,"X",.5),()=>measure(s,"Z",1),()=>evolve(s,1,.2,-1),()=>normalize([0,0,0,0,0,0])]){let rejected=false;try{fn();}catch{rejected=true;}check(rejected,"invalid input");}
    return n;
  }
  return Object.freeze({basis,gate,rotate,evolve,probabilities,expectations,measure,modulation,selfTest});
})();

// Joint pure state in computational order |00>, |01>, |10>, |11>.
globalThis.SpectralPair = (function pairEngine(){
  "use strict";
  const axes=["I","X","Y","Z"],h=Math.SQRT1_2;
  function normalize(s){if(!Array.isArray(s)||s.length!==8||!s.every(Number.isFinite))throw Error("Invalid pair state");const n=Math.hypot(...s);if(!n||!Number.isFinite(n))throw Error("Invalid norm");return s.map(x=>x/n);}
  function basis(k=0){if(!Number.isInteger(k)||k<0||k>3)throw Error("Invalid basis");const v=Array(8).fill(0);v[k*2]=1;return v;}
  function local(s,g,side){if((!axes.includes(g)&&g!=="H")||!["A","B"].includes(side))throw Error("Invalid local gate");const v=normalize(s),w=v.slice(),mask=side==="A"?2:1;
    for(let i=0;i<4;i++)if(!(i&mask)){const j=i|mask,a=v[2*i],b=v[2*i+1],c=v[2*j],d=v[2*j+1];let u;
      switch(g){case"I":u=[a,b,c,d];break;case"X":u=[c,d,a,b];break;case"Y":u=[d,-c,-b,a];break;case"Z":u=[a,b,-c,-d];break;case"H":u=[(a+c)*h,(b+d)*h,(a-c)*h,(b-d)*h];break;}
      [w[2*i],w[2*i+1],w[2*j],w[2*j+1]]=u;}
    return normalize(w);
  }
  function gate(s,g){const v=normalize(s);if(g==="CZ"){v[6]*=-1;v[7]*=-1;return v;}if(!["CNOT","SWAP"].includes(g))throw Error("Invalid joint gate");const w=Array(8).fill(0);for(let i=0;i<4;i++){const j=g==="CNOT"?(i&2?i^1:i):((i&1)<<1)|((i&2)>>1);w[2*j]=v[2*i];w[2*j+1]=v[2*i+1];}return w;}
  function bell(name){if(!["Phi+","Phi-","Psi+","Psi-"].includes(name))throw Error("Unknown Bell state");let v=gate(local(basis(),"H","A"),"CNOT");if(name.startsWith("Psi"))v=local(v,"X","B");if(name.endsWith("-"))v=local(v,"Z","A");return v;}
  function product(s,op){if(typeof op!=="string"||op.length!==2||![...op].every(a=>axes.includes(a)))throw Error("Invalid Pauli product");return local(local(s,op[0],"A"),op[1],"B");}
  function expectation(s,op){const v=normalize(s),w=product(v,op);return Math.max(-1,Math.min(1,v.reduce((a,x,i)=>a+x*w[i],0)));}
  function rotate(s,op,theta){if(!Number.isFinite(theta)||op==="II")throw Error("Invalid rotation");const v=normalize(s),w=product(v,op),c=Math.cos(theta/2),t=Math.sin(theta/2);return normalize(v.map((x,i)=>c*x+(i%2?-t*w[i-1]:t*w[i+1])));}
  function evolve(s,op,rate,dt){if(!Number.isFinite(rate)||!Number.isFinite(dt)||dt<0)throw Error("Invalid time");return rotate(s,op,2*Math.PI*rate*dt);}
  function probabilities(s){const v=normalize(s),p=Array.from({length:4},(_,i)=>v[2*i]**2+v[2*i+1]**2),n=p.reduce((a,b)=>a+b,0);return p.map(x=>x/n);}
  function reduced(s,side){if(!["A","B"].includes(side))throw Error("Invalid subsystem");const e=a=>expectation(s,side==="A"?a+"I":"I"+a),x=e("X"),y=e("Y"),z=e("Z");return {x,y,z,matrix:[[[ (1+z)/2,0],[x/2,-y/2]],[[x/2,y/2],[(1-z)/2,0]]]};}
  function entropy(s){const v=normalize(s);const mul=(i,j)=>[v[2*i]*v[2*j]-v[2*i+1]*v[2*j+1],v[2*i]*v[2*j+1]+v[2*i+1]*v[2*j]];const a=mul(0,3),b=mul(1,2),d=Math.min(.25,(a[0]-b[0])**2+(a[1]-b[1])**2);const small=2*d/(1+Math.sqrt(Math.max(0,1-4*d)));return small===0?0:-small*Math.log2(small)-(1-small)*Math.log2(1-small);}
  function measure(s,which,b,u){if(!["AB","A","B"].includes(which)||!["Z","X"].includes(b)||!Number.isFinite(u)||u<0||u>=1)throw Error("Invalid measurement");let v=normalize(s);const sides=which==="AB"?["A","B"]:[which];if(b==="X")for(const side of sides)v=local(v,"H",side);
    const group=i=>which==="AB"?i:which==="A"?i>>1:i&1;const p=Array(which==="AB"?4:2).fill(0);probabilities(v).forEach((x,i)=>p[group(i)]+=x);
    let cumulative=0,outcome=p.findLastIndex(x=>x>0);for(let i=0;i<p.length;i++){cumulative+=p[i];if(u<cumulative){outcome=i;break;}}
    v=normalize(v.map((x,i)=>group(i>>1)===outcome?x:0));if(b==="X")for(const side of sides)v=local(v,"H",side);return {outcome,probability:p[outcome],state:v};
  }
  function modulation(s){return {populations:probabilities(s),x:expectation(s,"XX"),y:expectation(s,"YY"),z:expectation(s,"ZZ"),c:expectation(s,"ZZ"),entanglement:entropy(s)};}
  function selfTest(){let n=0;const ck=(v,m)=>{if(!v)throw Error("Pair test failed: "+m);n++;},near=(a,b)=>Math.abs(a-b)<1e-10,eq=(a,b)=>a.length===b.length&&a.every((x,i)=>near(x,b[i]));
    const z=basis(),s=normalize([1,2,3,-1,-2,4,1,-3]);
    ck(eq(probabilities(z),[1,0,0,0]),"basis");ck(eq(gate(basis(2),"CNOT"),basis(3)),"CNOT");ck(eq(gate(basis(1),"SWAP"),basis(2)),"SWAP");ck(eq(gate(basis(3),"CZ"),[0,0,0,0,0,0,-1,0]),"CZ sign");
    for(const g of ["CNOT","CZ","SWAP"])ck(eq(gate(gate(s,g),g),s),g+" inverse");
    for(const side of ["A","B"])for(const g of ["X","Y","Z","H"])ck(eq(local(local(s,g,side),g,side),s),"local "+side+g);
    const signs=[[1,-1,1],[-1,1,1],[1,1,-1],[-1,-1,-1]];
    for(const [i,name] of ["Phi+","Phi-","Psi+","Psi-"].entries()){const v=bell(name);ck(near(entropy(v),1),"Bell entropy "+name);ck(eq(["XX","YY","ZZ"].map(op=>expectation(v,op)),signs[i]),"Bell correlations "+name);for(const side of ["A","B"]){const r=reduced(v,side);ck(eq([r.x,r.y,r.z],[0,0,0]),"mixed marginal "+name+side);}}
    ck(near(entropy(z),0),"product entropy");ck(near(entropy(local(z,"H","A")),0),"product superposition");ck(near(entropy(local(s,"Y","A")),entropy(s)),"local invariant");
    const v=bell("Phi+");for(const b of ["Z","X"])for(const side of ["A","B","AB"])for(const u of [.2,.8]){const m=measure(v,side,b,u);ck(near(m.probability,.5)&&near(entropy(m.state),0),"collapse "+side+b);ck(measure(m.state,side,b,.3).outcome===m.outcome,"repeat "+side+b);}
    ck(eq(measure(v,"A","Z",.8).state,basis(3)),"conditional outcome");
    const w=rotate(z,"XX",Math.PI/2);ck(eq(w,[h,0,0,0,0,0,0,-h]),"XX sign");ck(near(entropy(w),1),"entangling evolution");
    for(const op of ["XI","YI","ZI","IX","IY","IZ","XX","YY","ZZ","XZ","ZX"]){ck(eq(rotate(rotate(s,op,.71),op,-.71),s),"inverse "+op);ck(eq(evolve(evolve(s,op,.23,.2),op,.23,.3),evolve(s,op,.23,.5)),"composition "+op);}
    const a=modulation(s),p=modulation(s.flatMap((x,i)=>i%2?[]:[-s[i+1],x]));ck(eq(a.populations,p.populations)&&["x","y","z","entanglement"].every(k=>near(a[k],p[k])),"global phase");
    const partial=normalize([Math.sqrt(.8),0,0,0,0,0,Math.sqrt(.2),0]);ck(near(entropy(partial),-.8*Math.log2(.8)-.2*Math.log2(.2)),"partial entropy");
    ck(eq(reduced(partial,"A").matrix.flat(2),[.8,0,0,0,0,0,.2,0]),"reduced density");
    let drift=s;for(let i=0;i<1000;i++)drift=evolve(drift,["XX","ZI","IY"][i%3],.31,1/30);ck(near(Math.hypot(...drift),1),"1000 rotations");
    for(const fn of [()=>rotate(s,"QQ",1),()=>rotate(s,"II",1),()=>measure(s,"C","Z",.1),()=>measure(s,"A","Z",1),()=>evolve(s,"XX",1,-1),()=>normalize(Array(8).fill(0))]){let rejected=false;try{fn();}catch{rejected=true;}ck(rejected,"invalid input");}return n;
  }
  return Object.freeze({basis,local,gate,bell,expectation,rotate,evolve,probabilities,reduced,entropy,measure,modulation,selfTest});
})();
