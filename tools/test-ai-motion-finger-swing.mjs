import * as T from 'three';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {createAIMotionReplay} from '../world/ai-motion-replay-admin.js';
import {fingerSwing,worseProximity} from '../world/ai-motion-finger-swing-admin.js';
import {digitProximity,humanHandChains} from '../world/ai-motion-continuity-admin.js';
import {wristRows} from '../world/ai-motion-wrist-admin.js';
const path=process.argv[2], rows=fs.readFileSync(path,'utf8').trim().split(/\r?\n/).map(JSON.parse);
const hash=s=>createHash('sha256').update(fs.readFileSync(s)).digest('hex');
if(process.argv[3]&&process.argv[4]){
 const report=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
 assert.equal(hash(path),report.files_sha256['preview.jsonl']);
 assert.equal(hash(process.argv[4]),report.source_sha256);
}
const F=['thumb','index','middle','ring','pinky'],sides=['L','R'],q=a=>new T.Quaternion().fromArray(a);
const synthetic=process.argv.includes('--fixture');
if(synthetic){
 for(const row of rows)for(const c of row.motion_candidates)for(const h of c.hand_geometry_separate_model_space||[]){
  h.finger_model_local_swing_xyzw=Object.fromEntries(F.map(f=>[f,h.finger_angles_deg[f].map(a=>Number.isFinite(a)?new T.Quaternion().setFromAxisAngle(new T.Vector3(.999,0,.04).normalize(),(180-a)*Math.PI/180).toArray():null)]));
 }
}
// Basic sign equivalence, invalid input and source flag regression.
const one={finger_angles_deg:{index:[150]},finger_model_local_swing_xyzw:{index:[new T.Quaternion().setFromAxisAngle(new T.Vector3(.96,0,.28).normalize(),Math.PI/6).toArray()]}};
const f=fingerSwing(T,one,'index',1,'L');assert(f);
const neg=structuredClone(one);neg.finger_model_local_swing_xyzw.index[0]=neg.finger_model_local_swing_xyzw.index[0].map(x=>-x);
assert(q(f).angleTo(q(fingerSwing(T,neg,'index',1,'L')))<1e-6);
assert.equal(fingerSwing(T,{...one,rotation_continuity_status:'large_change_review'},'index',1,'L'),null);
assert.equal(fingerSwing(T,{...one,finger_model_local_swing_xyzw:{index:[[0,0,0,2]]}},'index',1,'L'),null);
assert(worseProximity({hits:[],min:.03},{hits:[['a','b',.01]],min:.01}));
const snapshot=JSON.stringify(rows),lab=createAIMotionReplay(T);
const ids=[...new Set(rows.flatMap(r=>r.motion_candidates.filter(c=>c.hand_geometry_separate_model_space?.some(h=>h.finger_model_local_swing_xyzw)).map(c=>c.track_id)))];
assert(ids.length>0,'need precision data');
const stats={tracks:ids.length,frames:rows.length,availableKeys:0,sourceRotationFlags:0,sourceSpatialFlags:0,validSourceChannels:0,acceptedChannels:0,changedChannels:0,excludedHands:0,proximityFallbacks:0,continuityFallbacks:0,exactHandChecks:0,exactBeforeHits:0,exactAfterHits:0,exactNewOrWorse:0,midpointChecks:0,midpointNewOrWorse:0,blockedMidpoints:0,wristHands:0,byTrack:{}};
const rig=lab.character(),wr=wristRows(rows,true);
try{
 assert.equal(rig.skeleton.bones.length,67);assert.equal(lab.fingers.length,30);
 for(const id of ids){
  const a=lab.bake(lab.build(rows,id)),b=lab.bake(lab.build(rows,id,{fingerPrecision:true})),w=lab.bake(lab.build(wr,id,{wristBend:true}));
  const st={keys:0,accepted:0,changed:0,excluded:0};stats.byTrack[id]=st;
  assert.equal(a.keys.length,b.keys.length);
  for(let i=0;i<a.keys.length;i++){
   const x=a.keys[i],y=b.keys[i];assert.equal(x.frame,y.frame);assert.equal(x.t,y.t);
   if(!x.status.available)continue;stats.availableKeys++;st.keys++;
   const prec=y.status.precisionApplied||[],rej=y.status.precisionRejected||[];
   stats.acceptedChannels+=prec.length;stats.excludedHands+=rej.length;st.accepted+=prec.length;st.excluded+=rej.length;
   stats.proximityFallbacks+=rej.filter(r=>r.reason==='new_or_worse_centerline_proximity').length;
   stats.continuityFallbacks+=rej.filter(r=>r.reason==='source_continuity_review').length;
   stats.wristHands+=w.keys[i].status.wristApplied?.length||0;
   if(y.c.v4_track_evidence?.status==='spatial_jump_review'){stats.sourceSpatialFlags++;assert.equal(prec.length,0);}
   for(const h of y.c.hand_geometry_separate_model_space||[]){
    if(h.rotation_continuity_status==='large_change_review'){stats.sourceRotationFlags++;assert(!prec.some(n=>n.endsWith(h.side==='pose_left'?'L':'R')));}
    for(const f of F)for(const z of h.finger_model_local_swing_xyzw?.[f]||[])if(z&&z.length===4&&z.every(Number.isFinite))stats.validSourceChannels++;
   }
   for(const n of Object.keys(x.q)){
    assert(Math.abs(q(y.q[n]).length()-1)<1e-6);
    const d=q(x.q[n]).angleTo(q(y.q[n]));
    if(!lab.fingers.includes(n))assert(d<1e-6,'body must stay unchanged');
    else if(d>1e-5){stats.changedChannels++;st.changed++;}
   }
   for(const s of sides){
    if(!y.c.hand_geometry_separate_model_space?.some(h=>h.side===(s==='L'?'pose_left':'pose_right')&&h.finger_model_local_swing_xyzw))continue;
    lab.sample(rig,a,x.t);const before=digitProximity(T,humanHandChains(T,rig,s),.012);
    lab.sample(rig,b,y.t);const after=digitProximity(T,humanHandChains(T,rig,s),.012);
    stats.exactHandChecks++;stats.exactBeforeHits+=before.hits.length;stats.exactAfterHits+=after.hits.length;
    if(worseProximity(before,after))stats.exactNewOrWorse++;
   }
   const n=b.keys[i+1];if(!n||!n.status.available||n.frame!==y.frame+1||n.t-y.t>.1||n.t<=y.t)continue;
   const t=(y.t+n.t)/2;
   if(!lab.sample(rig,a,t).available)continue;
   const before=sides.map(s=>digitProximity(T,humanHandChains(T,rig,s),.012));
   const result=lab.sample(rig,b,t);if(!result.available){stats.blockedMidpoints++;continue;}
   for(const [j,s] of sides.entries()){stats.midpointChecks++;if(worseProximity(before[j],digitProximity(T,humanHandChains(T,rig,s),.012)))stats.midpointNewOrWorse++;}
  }
 }
 assert.equal(JSON.stringify(rows),snapshot,'observations must stay unchanged');
 assert.equal(stats.exactNewOrWorse,0,'exact key proximity gate');
 assert(stats.acceptedChannels>0,'actual precision path must execute');
 console.log(JSON.stringify({status:'PASS',source:synthetic?'controlled swings derived from public image CPU flex':'local V4 data',sourceHashVerified:!!(process.argv[3]&&process.argv[4]),...stats,scope:'centerline proximity only; midpoint risks reported; no calibrated physical wrist twist or verified identity'},null,2));
}finally{rig.dispose();}
