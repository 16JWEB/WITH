import assert from 'node:assert/strict';
import {arrest2FingerAngles,arrest2HandCue,arrest2PalmUpWeight,arrest2OutwardArmWeight,arrest2OutwardRollDegrees} from '../world/arrest2-quick-fix.mjs';
const corrected=arrest2FingerAngles('promise',0,1,{review:true}),legacy=arrest2FingerAngles('promise',0,1,{review:false}),pinky=arrest2FingerAngles('pinky');
assert.deepEqual(corrected,pinky);assert.notDeepEqual(legacy,corrected);assert(corrected[0][1]>1&&corrected.slice(1,4).every(a=>a[1]>1)&&corrected[4].every(v=>v<.1));
assert.deepEqual(arrest2FingerAngles('fist',1,1,{review:true}),corrected);
assert.deepEqual(arrest2FingerAngles('threeFinger',0,1,{review:true}),arrest2FingerAngles('threeFinger',0,1,{review:false}));
for(let f=20*60;f<=21.72*60;f++){
 const t=f/60, l=arrest2HandCue(t,'left');
 assert.equal(l.pose,'outwardShaka','moving left arm must hold the shape at every frame');
 assert.equal(l.weight,1);
 assert.equal(arrest2HandCue(t,'right'),null);
 const shape=arrest2FingerAngles(l.pose);
 assert(shape[0].every(v=>v<.1)&&shape[4].every(v=>v<.1)&&shape.slice(1,4).every(d=>d[1]>1));
}
assert.equal(arrest2PalmUpWeight(18.2),1);assert.equal(arrest2PalmUpWeight(17.8),0);assert.equal(arrest2PalmUpWeight(18.7),0);
const handoff=arrest2HandCue(21.73,'left');
assert.equal(handoff.fromPose,'outwardShaka');assert(handoff.promise>0&&handoff.promise<1);
assert.equal(arrest2HandCue(21.8,'left').pose,'fist');
assert.equal(arrest2HandCue(23.55,'left').pose,'whistle');
console.log('18s wrist accent and 20–21.72s left shaka are verified frame by frame; rendered rigs still need visual verification.');
const leni={pinkySide:'left'};
let inHold=0;
for(let f=0;f<2472;f++){
 const t=f/60,r=arrest2HandCue(t,'right'),l=arrest2HandCue(t,'left');
 const rr=arrest2HandCue(t,'right',leni),ll=arrest2HandCue(t,'left',leni);
 if(r?.pose==='pinky'){
  assert.equal(ll?.pose,'pinky',`Leni left cue at ${f}`);
  assert.equal(ll.weight,r.weight);
  assert.notEqual(rr?.pose,'pinky');
  if(t>=13.67&&t<=17.05)inHold++;
 }else{assert.deepEqual(rr,r);assert.deepEqual(ll,l);}
}
assert.equal(inHold,203);
console.log('Leni reassigns only the 13.67–17.05s hold, with all other cue frames unchanged.');

assert.equal(arrest2OutwardArmWeight(20.70),0,'must stay close in first beat');
assert.equal(arrest2OutwardArmWeight(21.40),1,'must open on source accent');
assert.equal(arrest2OutwardRollDegrees(20.1),0);
assert.equal(arrest2OutwardRollDegrees(21.72),0);
for(const [inside,outside] of [[20.31,20.44],[20.57,20.72],[20.89,21.15]]){
 assert(arrest2OutwardRollDegrees(inside)>18&&arrest2OutwardRollDegrees(outside)<-25);
}
for(let f=0;f<2472;f++){
 assert(Math.abs(arrest2OutwardRollDegrees(f/60))<=42);
 if(f/60<20.19||f/60>21.70)assert.equal(arrest2OutwardRollDegrees(f/60),0);
 if(f)assert(Math.abs(arrest2OutwardRollDegrees(f/60)-arrest2OutwardRollDegrees((f-1)/60))<13);
}
console.log('Three bounded roll reversals; lateral accent delayed to 21.34–21.58s.');
