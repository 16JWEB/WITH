import assert from 'node:assert/strict';
import {continuityRows,segmentDistance} from '../world/ai-motion-continuity-admin.js';
import {createAIUsagiReplay} from '../world/ai-usagi-replay-admin.js';
import * as T from 'three';
import fs from 'node:fs';
const rad=x=>x*Math.PI/180;
const v=x=>[Math.sin(rad(x)),0,Math.cos(rad(x))];
const q=x=>[0,Math.sin(rad(x)/2),0,Math.cos(rad(x)/2)];
const fixture=(angles=[0,8,0])=>angles.map((x,i)=>({frame:i,shot_id:0,cut_before:false,relative_seconds:i/30,motion_candidates:[{track_id:'a',torso_quaternion_xyzw:q(x),bone_direction_vectors:{'11-13':v(x)},hand_geometry_separate_model_space:[]}]}));
const a=fixture(),raw=JSON.stringify(a),b=continuityRows(a,true);
assert.equal(continuityRows(a,false),a);
assert.equal(JSON.stringify(a),raw);
assert.equal(b[1].motion_candidates[0].v8_replay_adjustments.length,2);
assert(b[1].motion_candidates[0].v8_replay_adjustments.every(x=>x.delta_deg>0&&x.delta_deg<=4.000001));
for(const input of [fixture([0,80,0]),fixture([0,1,0]),fixture([0,8,25])])assert.deepEqual(continuityRows(input,true),input);
for(const alter of [r=>r[1].cut_before=true,r=>r[2].shot_id=1,r=>r[1].motion_candidates=[],r=>r[2].relative_seconds=.5,r=>r[0].motion_candidates[0].v4_track_evidence={status:'spatial_jump_review'}]){
 const input=fixture();alter(input);assert.deepEqual(continuityRows(input,true),input);
}
const p=(x,y,z)=>new T.Vector3(x,y,z);
assert(segmentDistance(p(0,0,0),p(1,0,0),p(.5,-1,0),p(.5,1,0))<1e-10);
assert(Math.abs(segmentDistance(p(0,0,0),p(1,0,0),p(0,2,0),p(1,2,0))-2)<1e-10);
assert(Math.abs(segmentDistance(p(0,0,0),p(0,0,0),p(1,1,0),p(1,2,0))-Math.SQRT2)<1e-10);
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').map(JSON.parse),id=rows[0].motion_candidates[0].track_id;
const c=rows[3].motion_candidates.find(x=>x.track_id===id);
c.hand_geometry_separate_model_space=c.hand_geometry_separate_model_space.filter(h=>h.side!=='pose_left');
const lab=createAIUsagiReplay(T),r=lab.character();
try{
 const clip=lab.build(rows,id,{softHands:true}),t=(clip.keys[2].t+clip.keys[3].t)/2;
 const state=lab.sample(r,clip,t);assert(state.available&&state.missing.includes('left_index_1'));assert(Math.abs(r.hands[0].amount-.5)<1e-8);assert.equal(r.hands[1].amount,1);
 lab.sample(r,clip,clip.keys[3].t);assert.equal(r.hands[0].amount,0);
 lab.sample(r,clip,clip.keys[2].t);assert.equal(r.hands[0].amount,1);
 console.log('PASS: actual Usagi rig hand fade, untouched right hand, explicit missing status, bounded same-shot continuity and analytic distance');
}finally{r.dispose();}
