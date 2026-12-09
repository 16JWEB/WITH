// Private replay audit: use exact public runtime with local source and verified preview.
// No media upload. Centerline proximity is a diagnostic, not proof of mesh intersection.
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createAIMotionReplay} from '../world/ai-motion-replay-admin.js';
import {createAIUsagiReplay} from '../world/ai-usagi-replay-admin.js';
import {withEstimatedHands} from '../world/ai-motion-estimates-admin.js';
import {continuityRows,digitProximity,humanHandChains,usagiHandChains} from '../world/ai-motion-continuity-admin.js';
import {wristRows} from '../world/ai-motion-wrist-admin.js';
const [source,preview,report,output]=process.argv.slice(2);
assert(source&&preview&&report&&output);
assert(!fs.existsSync(output));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const m=JSON.parse(fs.readFileSync(report,'utf8'));
assert.equal(sha(source),m.source_sha256,'original source hash');
assert.equal(sha(preview),m.files_sha256['preview.jsonl'],'preview hash');
const rows=fs.readFileSync(preview,'utf8').trim().split(/\r?\n/).map(JSON.parse),snapshot=JSON.stringify(rows);
const prepared=continuityRows(withEstimatedHands(rows,true),true),active=wristRows(prepared,true);
const ids=[...new Set(active.flatMap(r=>r.motion_candidates.filter(c=>Object.keys(c.v8_wrist_candidates||{}).length).map(c=>c.track_id)))];
const angle=(a,b)=>new T.Quaternion().fromArray(a).angleTo(new T.Quaternion().fromArray(b))*180/Math.PI;
const pos=b=>b.getWorldPosition(new T.Vector3());
const names=['thumb','index','middle','ring','pinky'];
function fullHand(c,side){
 const h=c?.hand_geometry_separate_model_space?.find(v=>v.side===side);
 return h&&names.every(n=>h.finger_angles_deg?.[n]?.length===3&&h.finger_angles_deg[n].every(v=>Number.isFinite(v)&&v>=0&&v<=180));
}
function skinVertices(r,kind,side){
 const j=side==='pose_left'?0:1,s=j?'R':'L',mesh=kind==='human'?r.mesh:r.limbs[j].arm.skin;
 const geo=mesh.geometry,inds=geo.attributes.skinIndex,weights=geo.attributes.skinWeight;
 const wanted=new Set(mesh.skeleton.bones.map((b,i)=>[b.name,i]).filter(([name])=>kind==='human'?name===('hand'+s)||names.some(n=>name.startsWith(n)&&name.endsWith(s)):name.includes('_')||name===r.limbs[j].arm.bones[2].name).map(x=>x[1]));
 let count=0;const v=new T.Vector3();
 mesh.updateMatrixWorld(true);
 for(let i=0;i<geo.attributes.position.count;i+=5){
  let weight=0;for(let a=0;a<4;a++)if(wanted.has(inds.getComponent(i,a)))weight+=weights.getComponent(i,a);
  if(weight<.8)continue;
  mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
  assert(v.toArray().every(Number.isFinite),'finite actual skinned hand vertex');count++;
 }
 return count;
}
function checks(r,kind,c){
 const out={hands:0,pairs:0,vertices:0,closePairs:[]};
 for(const [i,side] of ['pose_left','pose_right'].entries()){
  if(!fullHand(c,side)||(kind==='usagi'&&r.hands[i].amount<.95))continue;
  const chains=kind==='human'?humanHandChains(T,r,i?'R':'L'):usagiHandChains(T,r.hands[i]);
  const d=digitProximity(T,chains,kind==='human'?.012:.018);
  out.hands++;out.pairs+=d.hits.length;out.closePairs.push(...d.hits.map(v=>side+':'+v[0]+':'+v[1]));out.vertices+=skinVertices(r,kind,side);
 }
 return out;
}
const result={schema:'with-ai-motion-lab-private-wrist-rig-audit-v1',source_sha256:m.source_sha256,preview_sha256:sha(preview),total_frames:rows.length,track_candidates:ids.length,mode:'V8 continuity and opt-in estimated hands enabled; compare wrist OFF vs ON',rigs:{},limitations:['Actual Three.js skeletal and sampled skinned vertex evaluation, not WebGL screenshot or physical accuracy.','Distal finger centerline proximity is not verified mesh penetration; intentional contact may be flagged.','No calibrated physical wrist axial twist.']};
for(const kind of ['human','usagi']){
 const lab=kind==='human'?createAIMotionReplay(T):createAIUsagiReplay(T),r=lab.character();
 const stats={source_candidates:0,applied_wrist_channels:0,rejected_at_retarget:0,max_wrist_delta_deg:0,adjacent_both_applied:0,max_adjacent_wrist_change_deg:0,adjacent_over_25_deg:0,checked_poses:0,skin_vertices_checked:0,checked_hands:0,proximity_pairs_off:0,proximity_pairs_on:0,new_proximity_pairs:0,other_channels_changed:0,missing_or_cut_intervals:0,midpoint_samples:0};
 const examples=[];
 try{
  for(const id of ids){
   const build=(rs,on)=>kind==='human'?lab.bake(lab.build(rs,id,{wristBend:on})):lab.build(rs,id,{softHands:true,wristBend:on});
   const off=build(active,false),on=build(active,true);
   assert.equal(on.keys.length,off.keys.length);
   let prev=null;
   for(let i=0;i<on.keys.length;i++){
    const a=off.keys[i],b=on.keys[i];assert.equal(a.t,b.t);assert.equal(a.frame,b.frame);
    const wants=Object.keys(b.c?.v8_wrist_candidates||{});stats.source_candidates+=wants.length;
    if(!b.status.available){prev=null;continue;}
    const applied=b.status.wristApplied||[];stats.applied_wrist_channels+=applied.length;stats.rejected_at_retarget+=wants.length-applied.length;
    assert(applied.every(s=>wants.includes(s)));assert.equal((a.status.wristApplied||[]).length,0);
    const get=(k,s)=>kind==='human'?k.q['hand'+(s==='pose_left'?'L':'R')]:k.limbs[s==='pose_left'?0:2][2];
    for(const side of applied){
     const d=angle(get(a,side),get(b,side));assert(d<=25.0001,'wrist limit');stats.max_wrist_delta_deg=Math.max(stats.max_wrist_delta_deg,d);
     if(prev&&prev.frame+1===b.frame&&prev.shot===b.shot&&b.t-prev.t<=.10&&(prev.status.wristApplied||[]).includes(side)){
      const step=angle(get(prev,side),get(b,side));stats.adjacent_both_applied++;stats.max_adjacent_wrist_change_deg=Math.max(stats.max_adjacent_wrist_change_deg,step);
      if(step>25)stats.adjacent_over_25_deg++;
     }
    }
    if(kind==='human'){
     for(const n of Object.keys(a.q))if(!applied.some(s=>n==='hand'+(s==='pose_left'?'L':'R'))&&angle(a.q[n],b.q[n])>1e-5)stats.other_channels_changed++;
    }else{
     assert.deepEqual(a.body,b.body);
     for(let x=0;x<4;x++)for(let y=0;y<3;y++)if(!(y===2&&applied.some(s=>x===(s==='pose_left'?0:2)))&&angle(a.limbs[x][y],b.limbs[x][y])>1e-5)stats.other_channels_changed++;
    }
    if(applied.length){
     assert(lab.sample(r,off,a.t).available);const x=checks(r,kind,a.c);
     assert(lab.sample(r,on,b.t).available);const y=checks(r,kind,b.c);
     stats.checked_poses++;stats.skin_vertices_checked+=x.vertices+y.vertices;stats.checked_hands+=y.hands;stats.proximity_pairs_off+=x.pairs;stats.proximity_pairs_on+=y.pairs;
     const novel=y.closePairs.filter(p=>!x.closePairs.includes(p));stats.new_proximity_pairs+=novel.length;
     if(novel.length&&examples.length<50)examples.push({track_id:id,frame:b.frame,new_pairs:novel});
    }
    if(i>0&&prev){
     const valid=prev.frame+1===b.frame&&prev.shot===b.shot&&b.t-prev.t<=.10&&b.t>prev.t;
     if(valid&&(applied.length||(prev.status.wristApplied||[]).length)){
      const state=lab.sample(r,on,(prev.t+b.t)/2);assert(state.available);stats.midpoint_samples++;
      const sk=kind==='human'?[r.skeleton]:r.parts.map(p=>p.skin.skeleton);
      assert(sk.every(s=>s.boneMatrices.every(Number.isFinite)));
     }else if(!valid&&b.t>prev.t){assert(!lab.sample(r,on,(prev.t+b.t)/2).available);stats.missing_or_cut_intervals++;}
    }
    prev=b;
   }
  }
  assert.equal(stats.other_channels_changed,0,'unrelated bone channels changed');
  result.rigs[kind]={...stats,proximity_examples:examples};
 }finally{r.dispose();}
 console.log(kind,JSON.stringify(result.rigs[kind]));
}
assert.equal(JSON.stringify(rows),snapshot,'source data unchanged');
result.original_observation_rows_preserved=true;
fs.writeFileSync(output,JSON.stringify(result,null,2),{flag:'wx'});
