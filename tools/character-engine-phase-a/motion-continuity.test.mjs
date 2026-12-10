import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {continuityMath,repairMotionTrack,createMotionContinuity} from './motion-continuity.mjs';
function verifyContinuity(make,repair){
 const m=make(),q=a=>[0,0,Math.sin(a/2),Math.cos(a/2)],a=value=>({value,kind:"authored",sourceId:"x",confidence:null}),missing={value:null,kind:"missing",sourceId:null,confidence:null};
 const interp={lerp:(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t),slerp:(a,b,t)=>q(2*Math.atan2(b[2],b[3])*t)};let n=0;
 const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<180;i++){
  const t=i*Math.PI/180,r=m.rotationVector(q(0),q(t));
  check(Math.abs(r.angle-t)<1e-9,"rotation magnitude");
  check(Math.abs(m.rotationVector(q(0),q(t).map(v=>-v)).angle-t)<1e-9,"sign equivalence");
  check(Math.abs(m.velocity(q(0),q(t),.1,"rotation").speed-t*10)<1e-8,"angular rate");
  check(Math.abs(m.velocity([0,0,0],[t,0,0],.2,"root").speed-t*5)<1e-9,"root rate");
  const x=repair([0,.05,.1],[a([0,0,0]),missing,a([t*.1,0,0])],"root",m,interp,{sourceId:"derived",maxSpeed:5});
  check(x.repairedCount===1&&x.samples[1].kind==="inferred","short gap");
  check(x.samples[0].kind==="authored"&&x.samples[1].confidence===null,"provenance");
  check(Math.abs(x.samples[1].value[0]-t*.05)<1e-9,"repair position");
 }
 const opts={sourceId:"derived",maxSpeed:5},s=[a([0,0,0]),missing,a([.1,0,0])];
 check(repair([0,.1,.2],s,"root",m,interp,opts).gaps[0].reason==="span","long gap");
 check(repair([0,.05,.1],s,"root",m,interp,{...opts,barriers:[.05]}).gaps[0].reason==="boundary","cut");
 check(repair([0,.05,.1],[s[0],missing,{...s[2],sourceId:"y"}],"root",m,interp,opts).gaps[0].reason==="source-change","source change");
 check(repair([0,.05,.1],[missing,s[0],s[2]],"root",m,interp,opts).gaps[0].reason==="unbounded","no extrapolation");
 check(repair([0,.05,.1],[a(q(0)),missing,a(q(Math.PI))],"rotation",m,interp,{...opts,maxSpeed:100}).gaps[0].reason==="half-turn","ambiguous rotation");
 return n;
}
let n=verifyContinuity(continuityMath,repairMotionTrack);const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const s=createSkeleton(createProfile(id)),schema=createMotionSchema(s),engine=createMotionContinuity(schema,continuityMath(),motionInterpolation());
 const a=value=>({value,kind:'authored',sourceId:'fixture',confidence:null}),q=t=>[0,0,Math.sin(t/2),Math.cos(t/2)],frames=[];
 for(let i=0;i<8;i++){
  const joints={handL:a(q(i===3?2.5:0)),index2L:a(q(i*.1))};
  if(i===2)delete joints.index2L;
  if(i>=4&&i<=6)delete joints.handL;
  frames.push({time:i*.05,root:a([i*.01,0,0]),joints,contacts:i===2?{}:{footL:a('planted')}});
 }
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id+'-synthetic-v1',clipId:'fixture',category:'generic',sources:[{id:'fixture',kind:'synthetic',reference:'test',method:'generated',license:'project-authored'}],frames};
 const r=engine.process(clip),f=r.clip.frames;
 check(r.continuity.repairedCount===1,'exactly one short gap');
 check(f[2].joints.index2L.kind==='inferred'&&f[2].joints.index2L.confidence===null,'gap provenance');
 check(f[4].joints.handL.kind==='missing','long gap');
 check(f[2].contacts.footL.kind==='missing','contact untouched');
 check(f[3].joints.handL.kind==='authored'&&Math.abs(f[3].joints.handL.value[2]-q(2.5)[2])<1e-9,'known spike preserved');
 check(r.continuity.warnings.some(w=>w.channel==='handL'&&w.kind==='speed'),'speed alert');
 check(r.continuity.warnings.some(w=>w.channel==='handL'&&w.kind==='acceleration'),'acceleration alert');
 check(engine.process(clip,{repair:false}).continuity.repairedCount===0,'diagnostics only');
 check(engine.process(clip,{barriers:[.1]}).clip.frames[2].joints.index2L.kind==='missing','cut barrier');
 const p=schema.framePose(f[2],{missingPolicy:'rest'});check(Number.isFinite(s.forward(p.pose,p.root).index3L.position[0]),'FK');
}
console.log('A06c continuity assertions:',n);
