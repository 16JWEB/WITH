import assert from 'node:assert/strict';
import {arrest2FingerAngles,arrest2HandCue} from '../world/arrest2-quick-fix.mjs';
const corrected=arrest2FingerAngles('promise',0,1,{review:true}),legacy=arrest2FingerAngles('promise',0,1,{review:false}),pinky=arrest2FingerAngles('pinky');
assert.deepEqual(corrected,pinky);assert.notDeepEqual(legacy,corrected);assert(corrected[0][1]>1&&corrected.slice(1,4).every(a=>a[1]>1)&&corrected[4].every(v=>v<.1));
assert.deepEqual(arrest2FingerAngles('fist',1,1,{review:true}),corrected);
assert.deepEqual(arrest2FingerAngles('threeFinger',0,1,{review:true}),arrest2FingerAngles('threeFinger',0,1,{review:false}));
assert.equal(arrest2HandCue(20.5,'right').pose,'promise');assert.equal(arrest2HandCue(23.55,'left').pose,'whistle');
console.log('V008 promise shape definition verified; lyric timing, wrist direction and rendered hand still require visual verification.');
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
