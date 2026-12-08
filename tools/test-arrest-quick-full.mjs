import assert from 'node:assert/strict';
import * as T from 'three';
import {createArrestQuick,validateQuick} from '../world/human-arrest-quick-admin.mjs';
// Synthetic fixture tests timeline/mesh only; source-specific private data is not uploaded.
const frames=Array.from({length:412},(_,i)=>i*3).concat([349,350,1235]).sort((a,b)=>a-b);
assert.equal(frames.length,415);
const base=[[250,200],[200,270],[245,300],[350,200],[400,270],[355,300],[270,350],[255,455],[230,580],[330,350],[345,455],[370,580]];
const data={schema:'WITH_ARREST_QUICK_V1',source_sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',source_fps:30,source_frames:1236,primary:'M3',cut_frame:350,frames:frames.map(f=>({frame:f,points:base.map(([x,y],i)=>[x+15*Math.sin(f/20+i),y+10*Math.cos(f/25+i)]),flags:Array(12).fill(0)}))};
assert.equal(validateQuick(data).length,415);
assert.throws(()=>validateQuick({...data,primary:'M1'}));
assert.throws(()=>validateQuick({...data,frames:data.frames.slice(1)}));
const t=createArrestQuick(T,data);
try{
 assert.equal(t.target.rig.skeleton.bones.length,67);
 assert.deepEqual(t.segments,[[0,1236]]);
 let max=0,samples=0;
 // Full timeline plus quarter-frame cut and end checks.
 for(const f of [...Array.from({length:413},(_,i)=>Math.min(i*3,1236)),349.25,349.75,350,350.25,1235.75,1236]){
  const r=t.apply(f);assert(Number.isFinite(r.lengthError));max=Math.max(max,r.lengthError);samples++;
 }
 assert(max<1e-6);assert.throws(()=>t.apply(1236.25));
 console.log(JSON.stringify({status:'synthetic_full_timeline_mechanical_only',bones:67,samples,maxLengthError:max,duration:41.2}));
}finally{t.dispose();}
