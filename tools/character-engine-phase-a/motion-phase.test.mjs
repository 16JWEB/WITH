import {createPhaseMap,synchronizePhase} from './motion-phase.mjs';
function verify(make,sync){
 let n=0;const check=(v)=>{if(!v)throw Error("phase assertion");n++;};
 const a=make(2,[{id:"left",time:0},{id:"right",time:.8}]),b=make(1,[{id:"left",time:0},{id:"right",time:.6}]);
 for(let i=-720;i<=720;i++){
 const t=i/120,r=sync(a,b,t),p=b.locate(r.targetTime);
 check(p.id===r.phase.id);check(Math.abs(p.fraction-r.phase.fraction)<1e-12);check(Math.abs(sync(b,a,r.targetTime).targetTime-r.sourceTime)<1e-12);check(r.targetTime>=0&&r.targetTime<1);
 }
 let bad=false;try{sync(a,make(1,[{id:"right",time:0},{id:"left",time:.5}]),0);}catch{bad=true;}check(bad);return n;
}
console.log('A08e2 assertions:',verify(createPhaseMap,synchronizePhase));
