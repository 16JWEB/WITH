import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
function verifyMotion(make){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;},bad=(fn,s)=>{let hit=false;try{fn();}catch{hit=true;}check(hit,s);};
 const m=make({order:["root","handL","handR"]}),sample=(value,kind="authored",sourceId="s",confidence=null)=>({value,kind,sourceId,confidence});
 const header={schema:"WITH_MOTION_V1",units:"m",axes:"RH_Y_UP_Z_FORWARD",rotation:"LOCAL_REST_DELTA_XYZW",timeUnit:"s",skeletonId:"fixture-v1",clipId:"fixture",category:"dance",sources:[{id:"s",kind:"synthetic",reference:"fixture",method:"generated",license:"project-authored"},{id:"v",kind:"video",reference:"private-ref",method:"tracker",license:"private"}]};
 for(let i=1;i<=360;i++){
  const t=i*Math.PI/180,frame={time:0,root:sample([.1,0,0]),joints:{handL:sample([0,0,2*Math.sin(t/2),2*Math.cos(t/2)],"inferred","v",.4)},contacts:{footL:sample("planted")}};
  const r=m.normalizeClip({...header,frames:[frame,{...frame,time:i/120}]}),f=r.clip.frames[0];
  check(r.diagnostics.durationSeconds===i/120,"timestamp duration");
  check(r.diagnostics.jointSamples.inferred===2&&r.diagnostics.jointSamples.missing===4,"coverage");
  check(Math.abs(Math.hypot(...f.joints.handL.value)-1)<1e-9,"unit rotation");
  check(f.joints.handR.kind==="missing"&&f.joints.handR.value===null,"missing remains missing");
  check(f.contacts.palmL.kind==="missing","contact unknown");
  check(m.framePose(f,{missingPolicy:"rest"}).restFallbackUsed,"explicit fallback");
  bad(()=>m.framePose(f),"reject missing");
  check(JSON.stringify(m.normalizeClip(JSON.parse(JSON.stringify(r.clip))).clip)===JSON.stringify(r.clip)||Math.abs(Math.hypot(...m.normalizeClip(r.clip).clip.frames[0].joints.handL.value)-1)<1e-9,"serialized normalization");
 }
 const frame={time:0,root:sample([0,0,0]),joints:{},contacts:{}};
 bad(()=>m.normalizeClip({...header,frames:[frame,{...frame,time:0}]}),"duplicate time");
 bad(()=>m.normalizeClip({...header,frames:[{...frame,joints:{handL:sample([0,0,0,1],"observed","s",1)}}]}),"no synthetic observation");
 bad(()=>m.normalizeClip({...header,frames:[{...frame,joints:{handL:sample([0,0,0,1],"inferred","missing",.5)}}]}),"source missing");
 bad(()=>m.normalizeClip({...header,frames:[{...frame,joints:{handL:sample([0,0,0,0])}}]}),"zero rotation");
 bad(()=>m.normalizeClip({...header,frames:[{...frame,joints:{unknown:sample([0,0,0,1])}}]}),"unknown joint");
 return n;
}
let n=verifyMotion(createMotionSchema);const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),m=createMotionSchema(s),a=value=>({value,kind:'authored',confidence:null,sourceId:'test'});
 const root=[.2,.1,-.3],pose={index2L:[0,0,Math.sin(.3),Math.cos(.3)]};
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id+'-synthetic-v1',clipId:'sample',category:'generic',sources:[{id:'test',kind:'synthetic',reference:'fixture',method:'generated',license:'project-authored'}],frames:[{time:0,root:a(root),joints:Object.fromEntries(s.order.map(j=>[j,a(pose[j]??[0,0,0,1])])),contacts:{footL:a('planted')}}]};
 const v=m.normalizeClip(clip),f=m.framePose(v.clip.frames[0]),expected=s.forward(pose,root),actual=s.forward(f.pose,f.root);
 check(!f.restFallbackUsed&&v.diagnostics.jointSamples.authored===s.order.length,'complete authored frame');
 for(const j of s.order)check(Math.hypot(...actual[j].position.map((x,i)=>x-expected[j].position[i]))<1e-9,'FK round trip');
 check(v.diagnostics.observedCoverage===0&&!v.diagnostics.captureAccuracyVerified,'not capture');
}
console.log('A06a motion schema assertions:',n);


import {createLandmarkAdapter} from './motion-schema.mjs';
let adapterChecks=0;
const ac=(v,msg)=>{assert.ok(v,msg);adapterChecks++};
const manifest=()=>({modelId:"synthetic",version:"1",license:"test-only",artifactRef:"fixture",units:"mm",space:"camera",axes:[1,-2,3],handedness:"LH"});
const mapping=()=>[{source:"left",target:"handL"},{source:"right",target:"handR"},{source:"hidden",target:"fingerL"}];
for(let j=1;j<=360;j++){
 const m=manifest(),p=mapping(),adapter=createLandmarkAdapter({manifest:m,mapping:p});
 m.axes[0]=3;p[0].target="handR";
 const f=adapter.normalize({time:j/30,subjectId:"m3",landmarks:{left:{kind:"observed",value:[j,2*j,3*j],visibility:"visible",confidence:.8},hidden:{kind:"inferred",value:[j,0,0],visibility:"occluded",confidence:.99}}});
 ac(Math.abs(f.landmarks.handL.value[0]-j*.001)<1e-12);ac(f.landmarks.handL.value[1]===-2*j*.001);ac(f.landmarks.handL.kind==="observed");ac(f.landmarks.handR.kind==="missing");ac(f.landmarks.fingerL.kind==="inferred"&&f.landmarks.fingerL.confidence===null);ac(f.counts.observed===1&&f.counts.inferred===1&&f.counts.missing===1);ac(f.space==="camera"&&!f.worldRegistrationVerified);ac(!f.captureAccuracyVerified);
 f.model.axes[0]=2;ac(adapter.normalize({time:0,subjectId:"m3",landmarks:{}}).model.axes[0]===1);
}
for(const profile of ["male","female","usagi"]){
 const s=createSkeleton(createProfile(profile)),w=s.forward({},[0,0,0]);
 for(const unit of ["m","cm","mm"]){
  const scale={m:1,cm:100,mm:1000}[unit],m={...manifest(),units:unit,axes:[1,2,3],handedness:"RH",space:"world"};
  const adapter=createLandmarkAdapter({manifest:m,mapping:[{source:"a",target:"handL"},{source:"b",target:"handR"}]});
  const frame=adapter.normalize({time:0,subjectId:profile,landmarks:{a:{kind:"inferred",value:w.handL.position.map(v=>v*scale),confidence:null,visibility:"unknown"},b:{kind:"inferred",value:w.handR.position.map(v=>v*scale),confidence:null,visibility:"unknown"}}});
  for(const id of ["handL","handR"])ac(Math.hypot(...frame.landmarks[id].value.map((v,i)=>v-w[id].position[i]))<1e-9,"synthetic metric point round trip");
  ac(frame.counts.inferred===2&&frame.counts.observed===0,"no synthetic observed claim");
  ac(!frame.worldRegistrationVerified&&frame.space==="world","world declaration not registration proof");
 }
}
for(const m of [{...manifest(),units:"pixels"},{...manifest(),axes:[1,1,3]},{...manifest(),handedness:"RH"},{...manifest(),license:""}]){
 assert.throws(()=>createLandmarkAdapter({manifest:m,mapping:mapping()}));adapterChecks++;
}
assert.throws(()=>createLandmarkAdapter({manifest:manifest(),mapping:[{source:"a",target:"handL"},{source:"b",target:"handL"}]}));adapterChecks++;
const adapter=createLandmarkAdapter({manifest:manifest(),mapping:mapping()});
for(const landmarks of [{left:{kind:"observed",value:[1,2,3],visibility:"occluded",confidence:.9}},{left:{kind:"observed",value:[1,2,NaN],visibility:"visible",confidence:null}},{left:{kind:"missing",value:[0,0,0],confidence:null,visibility:"unknown"}},{unknown:null}]){
 assert.throws(()=>adapter.normalize({time:0,subjectId:"m3",landmarks}));adapterChecks++;
}
console.log("A11a landmark adapter assertions:",adapterChecks);
