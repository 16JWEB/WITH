import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {motionInterpolation,createMotionSampler} from './motion-sampler.mjs';
function verifyInterpolation(make){
 const m=make(),q=a=>[0,0,Math.sin(a/2),Math.cos(a/2)],distance=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))));
 let n=0,max=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<=179;i++)for(let k=0;k<=10;k++){
  const angle=i*Math.PI/180,t=k/10,b=q(angle),v=m.slerp(q(0),b,t),err=distance(v,q(angle*t));max=Math.max(max,err);
  check(err<1e-5,"angular interpolation");
  check(Math.abs(Math.hypot(...v)-1)<1e-10,"unit quaternion");
  check(distance(v,m.slerp(q(0),b.map(x=>-x),t))<1e-6,"sign invariant");
  check(Math.abs(m.lerp([0,1,2],[2,3,4],t)[0]-2*t)<1e-10,"root linear");
 }
 check(distance(m.slerp(q(0),[0,0,1,0],.5),m.slerp(q(0),[0,0,-1,0],.5))<1e-6,"half-turn tie");
 return {checks:n,maxAngularErrorRad:max};
}
const pure=verifyInterpolation(motionInterpolation);let n=pure.checks;const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const s=createSkeleton(createProfile(id)),schema=createMotionSchema(s),math=motionInterpolation(),a=value=>({value,kind:'observed',confidence:.9,sourceId:'v'});
 const frame=(time,angle,state)=>({time,root:a([time,0,0]),joints:{index2L:a([0,0,Math.sin(angle/2),Math.cos(angle/2)])},contacts:{footL:a(state),footR:a('planted')}});
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id+'-synthetic-v1',clipId:'sample',category:'generic',sources:[{id:'v',kind:'video',reference:'synthetic fixture only',method:'fixture of observed metadata',license:'project-authored'}],frames:[frame(0,0,'planted'),frame(.1,.8,'released'),frame(.4,1,'released')]};
 const sampler=createMotionSampler(schema,math,clip),mid=sampler.sample(.05);
 check(mid.joints.index2L.kind==='inferred'&&mid.joints.index2L.confidence===null,'derived provenance');
 check(mid.joints.index2R.kind==='missing','missing remains missing');
 check(mid.contacts.footL.kind==='missing'&&mid.contacts.footR.kind==='inferred','contact boundary');
 check(sampler.sample(.2).root.kind==='missing','long gap not filled');
 check(sampler.sample(.1).joints.index2L.kind==='observed','original preserved');
 for(const fps of [30,60,120]){
  const r=sampler.resample(fps),frames=r.clip.frames;
  check(frames.length===Math.round(.4*fps)+1,'frame count');
  check(frames.at(-1).time===.4,'exact final timestamp');
  check(frames.every((f,i)=>i===0||f.time>frames[i-1].time),'monotonic');
  check(r.diagnostics.jointSamples.observed===3,'no fabricated observed frames');
  const pose=schema.framePose(frames[1],{missingPolicy:'rest'});check(Number.isFinite(s.forward(pose.pose,pose.root).index3L.position[0]),'FK');
 }
 assert.throws(()=>sampler.resample(120,{maxFrames:2}));n++;
}
console.log('A06b interpolation assertions:',n,'pure:',pure);
