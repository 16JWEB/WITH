import assert from 'node:assert/strict';
import {T,make,get} from './neon-palm-meet-fixture.mjs';
import {bindNeonBPlantedReveal} from '../world/neon-return-sway.mjs';
const keys=['pelvis','footL','footR','shinL','shinR','head','chest','upperArmL','upperArmR'];
for(const id of ['leni','felix','apprentice']){
 for(const stageYaw of [0,Math.PI,Math.PI/2]){
  const r=await make('duet-b',id), act=bindNeonBPlantedReveal(T,{...r,stageYaw});assert(act,'expected reveal on '+id);
  const snapshot=()=>Object.fromEntries(keys.map(k=>[k,get(r,k)]));
  const at=t=>{act.restore();r.read(t);const a=snapshot();act(t);return [a,snapshot()]};
  let invariant=0,after=0;
  for(let f=0;f<=200;f++){
   const t=f/60,[a,b]=at(t);
   invariant=Math.max(invariant,...keys.slice(0,5).map(k=>a[k].distanceTo(b[k])));
   if(t<=1.40||t>=3.08)after=Math.max(after,...keys.map(k=>a[k].distanceTo(b[k])));
  }
  const [a,b]=at(1.67);const left=new T.Vector3(Math.cos(stageYaw),0,-Math.sin(stageYaw));
  const dx=b.head.clone().sub(a.head).dot(left);
  at(10);const [,again]=at(1.67);
  assert(invariant<1e-8&&after<1e-8&&again.head.distanceTo(b.head)<1e-8,id+' feet, shape, or repeat drifted');
  assert(dx<-.025,id+' head did not peek to stage-left');
  console.log({id,stageYaw,headLeft:dx,invariant,after});
 }
}
const a=await make('duet-a','leni');
assert.equal(bindNeonBPlantedReveal(T,a),null);
