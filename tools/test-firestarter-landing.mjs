import assert from 'node:assert/strict';
import {firestarterDancePose as pose,FIRESTARTER_DURATION,FIRESTARTER_SYNC} from '../world/firestarter-dance-admin.js';

function verify(check){
 check(FIRESTARTER_DURATION===16&&FIRESTARTER_SYNC.frames===481&&FIRESTARTER_SYNC.offset===0,'source clock unchanged');
 const results=[];
 for(const [fps,limit] of [[30,.41],[60,.22],[120,.14]]){
  let prev=null,maxDelta=0;
  for(let i=0;i<=16*fps;i++){
   const t=i/fps,p=pose(t);
   check(p.support.length===2&&p.support.every(v=>Number.isFinite(v)&&v>=0&&v<=1),'valid support weights');
   check([...p.arms.flat(),...p.legs.flat(),...p.rootTravel,p.air,p.floor,p.yaw].every(Number.isFinite),'finite authored channels');
   if(prev&&t>=320/30&&t<=329/30)maxDelta=Math.max(maxDelta,...p.support.map((v,j)=>Math.abs(v-prev[j])));
   prev=p.support;
  }
  check(maxDelta<=limit,'bounded touchdown support change at '+fps+' FPS');
  results.push({fps,samples:16*fps+1,maxDelta});
 }
 check(pose(322/30).support.every(v=>v===0),'no premature horizontal plant');
 check(pose(323/30).air===0&&pose(323/30).support[0]>0,'touchdown starts on reference frame');
 check(pose(325/30).support[0]>.78,'support resumes by reference frame 325');
 check(pose(16).floor===1,'final floor pose preserved');
 return results;
}
console.log(verify(assert.ok));
