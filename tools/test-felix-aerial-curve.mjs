import assert from 'node:assert/strict';
import {sampleFelixSmoothAerial as read} from '../world/felix-locomotion-admin.mjs';
const durations={prep:.12,flight:1.2,land:.26},epsilon=1e-6;
let maxVelMismatch=0;
for(const [a,b] of [['prep','flight'],['flight','land']]){
 const at=read(a,1),bt=read(b,0),prev=read(a,1-epsilon/durations[a]),next=read(b,epsilon/durations[b]);
 for(let i=0;i<at.length;i++){
  assert(Math.abs(at[i]-bt[i])<1e-9);
  const mismatch=Math.abs((at[i]-prev[i])-(next[i]-bt[i]))/epsilon;
  maxVelMismatch=Math.max(maxVelMismatch,mismatch);
  assert(mismatch<.04,JSON.stringify({a,b,i,mismatch}));
 }
}
let minPitchRate=Infinity;
for(const stage of ['prep','flight','land']){
 let prev=read(stage,0)[0];
 for(let i=1;i<=600;i++){
  const k=read(stage,i/600);
  assert(k.every(Number.isFinite));assert(k[0]>=prev-1e-10);
  if(stage==='flight')minPitchRate=Math.min(minPitchRate,(k[0]-prev)*600/durations[stage]);
  prev=k[0];
 }
}
assert(minPitchRate>50);
assert.equal(read('land',1)[0],360);
assert.equal(read('glide',0),null);
console.log(JSON.stringify({maxVelMismatchDegPerSecond:maxVelMismatch,minFlightPitchRateDegPerSecond:minPitchRate,unwrappedPitch:[read('prep',0)[0],read('flight',0)[0],read('land',0)[0],read('land',1)[0]]}));
