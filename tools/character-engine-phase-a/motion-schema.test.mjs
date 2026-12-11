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


import {createLandmarkDirectionSolver} from './motion-schema.mjs';
import {ikMath} from './limb-ik.mjs';
let directionChecks=0;
const dc=(v,msg)=>{assert.ok(v,msg);directionChecks++};
const dm=ikMath(),identity=[0,0,0,1];
for(const profile of ["male","female","usagi"]){
 const def=createProfile(profile),skeleton=createSkeleton(def);
 for(const side of ["L","R"]){
  const a="upperArm"+side,b="forearm"+side,c="hand"+side;
  const solver=createLandmarkDirectionSolver({def,skeleton,m:dm,edges:[{joint:b,child:c},{joint:a,child:b}]});
  let maxEndpoint=0,maxDirection=0;
  for(let j=1;j<=120;j++){
   const x=j/120,y=j/180,root=[.1,.2,.3],base={root:[0,Math.sin(.15),0,Math.cos(.15)],index2L:[0,0,Math.sin(.1),Math.cos(.1)]},pose={...base,[a]:[0,0,Math.sin(x/2),Math.cos(x/2)],[b]:[0,Math.sin(y/2),0,Math.cos(y/2)]},world=skeleton.forward(pose,root);
   const landmarks=Object.fromEntries([a,b,c].map(id=>[id,{value:world[id].position,kind:"inferred",confidence:null,visibility:"unknown"}]));
   const frame={time:j/30,subjectId:profile,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",landmarks};
   const out=solver.solve({frame,referencePose:base,root,assumeWorldAligned:true}),actual=skeleton.forward(out.pose,root),err=dm.len(dm.sub(actual[c].position,world[c].position));
   maxEndpoint=Math.max(maxEndpoint,err);maxDirection=Math.max(maxDirection,out.diagnostics[a].residualDeg,out.diagnostics[b].residualDeg);
   dc(err<1e-8,"two-link FK endpoint");
   dc(dm.len(dm.sub(actual[b].position,world[b].position))<1e-8,"intermediate FK point");
   dc([a,b].every(id=>out.joints[id].kind==="inferred"&&out.joints[id].confidence===null&&!out.diagnostics[id].twistObserved),"derived rotations not observed");
   dc(out.pose.index2L===base.index2L&&out.pose.root===base.root,"unrelated channels retained");
   dc(!out.meshVerified&&!out.worldRegistrationVerified&&!out.limitsApplied,"explicit scope");
   delete landmarks[c];
   const missing=solver.solve({frame,referencePose:base,root,assumeWorldAligned:true});
   dc(missing.joints[b].kind==="missing"&&!Object.hasOwn(missing.pose,b),"missing endpoint not fabricated");
  }
  console.log("A11b landmark direction fixture",JSON.stringify({profile,side,maxEndpointM:maxEndpoint,maxDirectionDeg:maxDirection}));
 }
}
const dd=createProfile("male"),ds=createSkeleton(dd),solver=createLandmarkDirectionSolver({def:dd,skeleton:ds,m:dm,edges:[{joint:"upperArmL",child:"forearmL"}]});
const state=ds.forward({},[0,0,0]),origin=state.upperArmL.position,tip=state.forearmL.position,point=value=>({value,kind:"observed",visibility:"visible",confidence:.9});
const frame={time:0,subjectId:"m3",space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",landmarks:{upperArmL:point(origin),forearmL:point(origin.map((x,i)=>2*x-tip[i]))}};
const request={frame,referencePose:{},root:[0,0,0],assumeWorldAligned:true};
dc(solver.solve(request).diagnostics.upperArmL.reason==="ambiguous-half-turn","reject ambiguous antipode");
frame.landmarks.forearmL=point(origin);
dc(solver.solve(request).diagnostics.upperArmL.reason==="degenerate","reject zero direction");
assert.throws(()=>solver.solve({...request,assumeWorldAligned:false}));directionChecks++;
assert.throws(()=>solver.solve({...request,frame:{...frame,space:"camera"}}));directionChecks++;
assert.throws(()=>createLandmarkDirectionSolver({def:dd,skeleton:ds,m:dm,edges:[{joint:"upperArmL",child:"handL"}]}));directionChecks++;
console.log("A11b landmark direction assertions:",directionChecks);


import {fitLandmarkOrientation} from './motion-schema.mjs';
let orientationChecks=0;
const oc=(v,msg)=>{assert.ok(v,msg);orientationChecks++};
const oq=(axis,a)=>[...dm.scale(dm.unit(axis),Math.sin(a/2)),Math.cos(a/2)];
for(const profile of ["male","female","usagi"]){
 const def=createProfile(profile),skeleton=createSkeleton(def),defs=new Map(def.joints.map(j=>[j.id,j]));
 for(const side of ["L","R"]){
  const joint="hand"+side,a="index1"+side,b="pinky1"+side,localPrimary=defs.get(a).offset,localSecondary=defs.get(b).offset;
  let maxError=0,maxPlane=0;
  for(let j=0;j<=120;j++){
   const root=[.1,.2,-.3],base={root:oq([0,1,0],.4),["forearm"+side]:oq([0,0,1],.3),["index2"+side]:oq([0,0,1],.2)},goal=oq([1,2,3],j*Math.PI/60),world=skeleton.forward({...base,[joint]:goal},root);
   const fit=fitLandmarkOrientation({localPrimary,localSecondary,worldPrimary:dm.sub(world[a].position,world[joint].position),worldSecondary:dm.sub(world[b].position,world[joint].position),parentRotation:world[defs.get(joint).parent].rotation,restRotation:defs.get(joint).rest},dm);
   const actual=skeleton.forward({...base,[joint]:fit.delta},root);
   const err=dm.len(dm.sub(actual[a].position,world[a].position))+dm.len(dm.sub(actual[b].position,world[b].position));
   maxError=Math.max(maxError,err);maxPlane=Math.max(maxPlane,fit.planeResidualDeg);
   oc(err<1e-8,"two landmark positions");
   oc(Math.abs(dm.dot(fit.delta,goal))>1-1e-10,"local orientation including twist");
   oc(fit.primaryResidualDeg<1e-5&&fit.planeResidualDeg<1e-5,"basis residual");
   oc(fit.kind==="inferred"&&fit.confidence===null&&!fit.orientationVerified,"no observed rotation claim");
   oc(Math.abs(dm.len(fit.delta)-1)<1e-10,"unit quaternion");
  }
  console.log("A11c palm orientation fixture",JSON.stringify({profile,side,maxEndpointM:maxError,maxPlaneDeg:maxPlane}));
 }
 const joint="pelvis",a="thighL",b="spine",localPrimary=defs.get(a).offset,localSecondary=defs.get(b).offset;
 for(let j=0;j<=60;j++){
  const root=[0,.1,0],base={root:oq([0,1,0],.3)},goal=oq([1,2,3],j*Math.PI/30),w=skeleton.forward({...base,[joint]:goal},root);
  const fit=fitLandmarkOrientation({localPrimary,localSecondary,worldPrimary:dm.sub(w[a].position,w[joint].position),worldSecondary:dm.sub(w[b].position,w[joint].position),parentRotation:w.root.rotation},dm);
  oc(Math.abs(dm.dot(fit.delta,goal))>1-1e-10,"pelvis two-axis recovery");
 }
}
const standard={localPrimary:[1,0,0],localSecondary:[0,1,0],worldPrimary:[-1,0,0],worldSecondary:[0,1,0]};
oc(fitLandmarkOrientation(standard,dm).planeResidualDeg<1e-8,"second axis resolves antipode");
for(const bad of [{localSecondary:[1,0,0]},{worldSecondary:[-1,.001,0]},{worldPrimary:[0,0,0]}]){
 const f=fitLandmarkOrientation({...standard,...bad},dm);oc(f.kind==="missing"&&f.delta===null,"degenerate evidence is missing");
}
assert.throws(()=>fitLandmarkOrientation({...standard,minSin:0},dm));orientationChecks++;
console.log("A11c orientation assertions:",orientationChecks);


import {compareLandmarkEvidence} from './motion-schema.mjs';
let consensusChecks=0;
const cc=(v,msg)=>{assert.ok(v,msg);consensusChecks++};
const cp=(value,kind="observed")=>({value,kind,confidence:null,visibility:kind==="observed"?"visible":"occluded"});
const cf=(modelId,s,time=0)=>({subjectId:"m3",time,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",model:{modelId},landmarks:{handL:s}});
for(let j=1;j<=360;j++){
 const x=j/100,opts={landmarkIds:["handL","handR"],assumeCommonWorld:true,maxDistanceM:.03};
 const a=cf("a",cp([x,0,0]),.001),b=cf("b",cp([x+.01,0,0]),.002),c=cf("c",cp([x+.2,0,0])),d=cf("d",cp([x,0,0],"inferred"));
 const out=compareLandmarkEvidence({...opts,frames:[a,b,c,d]});
 cc(out.landmarks.handL.kind==="inferred"&&out.landmarks.handL.confidence===null);cc(Math.abs(out.landmarks.handL.value[0]-x-.005)<1e-12);cc(out.diagnostics.handL.acceptedModels.join()==="a,b");cc(out.diagnostics.handL.rejectedObserved.join()==="c");cc(out.diagnostics.handL.inferredModels.join()==="d");cc(out.landmarks.handR.kind==="missing");cc(!out.captureAccuracyVerified&&!out.modelIndependenceVerified);cc(compareLandmarkEvidence({...opts,frames:[a,d]}).diagnostics.handL.reason==="insufficient-observed");cc(compareLandmarkEvidence({...opts,frames:[a,c]}).landmarks.handL.kind==="missing");
 const middle=cf("e",cp([x+.025,0,0])),far=cf("f",cp([x+.05,0,0]));
 cc(compareLandmarkEvidence({...opts,frames:[a,middle,far]}).diagnostics.handL.reason==="ambiguous-consensus");
 cc(JSON.stringify(out)===JSON.stringify(compareLandmarkEvidence({...opts,frames:[d,c,b,a]})));cc(out.time===0&&out.timeSkewSeconds===.002);
}
for(const profile of ["male","female","usagi"]){
 const def=createProfile(profile),skeleton=createSkeleton(def);
 for(const side of ["L","R"]){
  const a="upperArm"+side,b="forearm"+side,c="hand"+side,landmarkIds=[a,b,c],root=[.1,0,.2];
  const solver=createLandmarkDirectionSolver({def,skeleton,m:dm,edges:[{joint:a,child:b},{joint:b,child:c}]});
  const adapters=["a","b","c"].map(modelId=>createLandmarkAdapter({manifest:{modelId,version:"1",license:"test-only",artifactRef:"synthetic-fixture",units:"m",space:"world",axes:[1,2,3],handedness:"RH"},mapping:landmarkIds.map(id=>({source:id,target:id}))}));
  let maxEndpoint=0;
  for(let j=1;j<=60;j++){
   const goal={[a]:oq([0,0,1],j/60),[b]:oq([0,1,0],j/90)},world=skeleton.forward(goal,root);
   // Deliberately simulated visible observations exercise the policy; not real capture.
   const frames=adapters.map((adapter,i)=>adapter.normalize({time:j/30,subjectId:profile,landmarks:Object.fromEntries(landmarkIds.map(id=>[id,cp(world[id].position.map((v,k)=>v+(k===0?[0,.01,.2][i]:0)))]))}));
   const fused=compareLandmarkEvidence({frames,landmarkIds,assumeCommonWorld:true}),fit=solver.solve({frame:fused,referencePose:{},root,assumeWorldAligned:true}),actual=skeleton.forward(fit.pose,root),error=dm.len(dm.sub(actual[c].position,world[c].position));
   maxEndpoint=Math.max(maxEndpoint,error);
   cc(error<1e-8,"aligned synthetic consensus to actual FK");
   cc(landmarkIds.every(id=>fused.landmarks[id].kind==="inferred"&&fused.diagnostics[id].acceptedModels.join()==="a,b"),"no observed promotion");
   cc(fit.joints[a].kind==="inferred"&&fit.joints[b].kind==="inferred","derived motion evidence");
   cc(landmarkIds.every(id=>fused.diagnostics[id].rejectedObserved.join()==="c"),"outlier detection");
   cc(!fused.worldRegistrationVerified&&!fit.captureAccuracyVerified,"scope");
  }
  console.log("A11d consensus FK fixture",JSON.stringify({profile,side,maxEndpointM:maxEndpoint}));
 }
}
const ca=cf("a",cp([0,0,0])),cb=cf("b",cp([.01,0,0])),cs={frames:[ca,cb],landmarkIds:["handL"],assumeCommonWorld:true};
for(const patch of [{assumeCommonWorld:false},{frames:[ca,ca]},{frames:[ca,{...cb,subjectId:"other"}]},{frames:[ca,{...cb,time:.1}]},{frames:[ca,{...cb,space:"camera"}]},{frames:[ca,{...cb,landmarks:{handL:{...cp([0,0,0]),visibility:"occluded"}}}]}]){
 assert.throws(()=>compareLandmarkEvidence({...cs,...patch}));consensusChecks++;
}
cc(compareLandmarkEvidence({...cs,frames:[ca,cb,cf("c",cp([.2,0,0])),cf("d",cp([.21,0,0]))]}).landmarks.handL.kind==="missing","equal groups rejected");
console.log("A11d consensus assertions:",consensusChecks);


import {createLandmarkContinuityGate} from './motion-schema.mjs';
let continuityChecks=0;
const ec=(v,msg)=>{assert.ok(v,msg);continuityChecks++};
for(const profile of ["male","female","usagi"])for(const fps of [30,60,120]){
 const def=createProfile(profile),skeleton=createSkeleton(def),ids=["upperArmL","forearmL","handL","handR"],root=[.1,0,.2];
 const gate=createLandmarkContinuityGate({landmarkIds:ids,maxSpeedMps:2,perLandmarkSpeed:{handR:4}});
 const solver=createLandmarkDirectionSolver({def,skeleton,m:dm,edges:[{joint:"upperArmL",child:"forearmL"},{joint:"forearmL",child:"handL"}]});
 let maxEndpoint=0,rejected=0;
 for(let j=0;j<=fps;j++){
  const time=j/fps,goal={upperArmL:oq([0,0,1],time),forearmL:oq([0,1,0],time*.5)},w=skeleton.forward(goal,root);
  const landmarks=Object.fromEntries(ids.map(id=>[id,cp(w[id].position)]));
  if(j===Math.floor(fps/2))landmarks.handL.value=landmarks.handL.value.map((v,k)=>v+(k===0?1:0));
  const frame={time,subjectId:profile,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",landmarks};
  const out=gate.step(frame),fit=solver.solve({frame:out.frame,referencePose:{},root,assumeWorldAligned:true});
  ec(!out.identityVerified&&!out.frame.captureAccuracyVerified,"declared identity is not verified");
  ec(out.frame.landmarks.handR.kind==="observed","unrelated point preserved");
  if(j===Math.floor(fps/2)){
   ec(out.diagnostics.handL.status==="speed-rejected"&&out.frame.landmarks.handL.kind==="missing","spike rejected");
   ec(fit.joints.forearmL.kind==="missing","rejected evidence not used for direction fit");rejected++;
  }else{
   ec(out.frame.landmarks.handL.kind==="observed","valid point retained");
   const actual=skeleton.forward(fit.pose,root),error=dm.len(dm.sub(actual.handL.position,w.handL.position));
   maxEndpoint=Math.max(maxEndpoint,error);ec(error<1e-8,"accepted points to FK");
  }
 }
 ec(rejected===1,"one isolated spike per fixture");
 console.log("A11e continuity FK fixture",JSON.stringify({profile,fps,rejected,maxEndpointM:maxEndpoint}));
}
const eg=createLandmarkContinuityGate({landmarkIds:["handL","handR"],maxSpeedMps:2,maxGapSeconds:.15});
const ef=(time,x,subjectId="m3")=>({time,subjectId,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",landmarks:{handL:cp([x,0,0]),handR:cp([x,0,0],"inferred")}});
const e0=eg.step(ef(0,0));e0.frame.landmarks.handL.value[0]=99;
ec(eg.step(ef(.01,.01)).diagnostics.handL.status==="accepted","no aliasing");
assert.throws(()=>eg.step(ef(.02,.02,"other")));continuityChecks++;
const invalid=ef(.02,.02);invalid.landmarks.handR.value=[NaN,0,0];
assert.throws(()=>eg.step(invalid));continuityChecks++;
const e1=eg.step(ef(.02,.02));ec(e1.diagnostics.handL.status==="accepted","atomic rejection");
ec(e1.frame.landmarks.handR.confidence===null,"inferred confidence absent");
const gap=eg.step(ef(1,5));ec(gap.frameGap&&gap.diagnostics.handL.status==="frame-gap-reseed","explicit gap reseed");
const em=ef(1.01,5);delete em.landmarks.handL;ec(eg.step(em).frame.landmarks.handL.kind==="missing","missing not filled");
const er=eg.step(ef(1.02,5.02));ec(er.diagnostics.handL.status==="accepted","short gap uses last valid point");
eg.reset();ec(eg.step(ef(0,0,"other")).diagnostics.handL.status==="initial","explicit subject reset");
console.log("A11e continuity assertions:",continuityChecks);


import {createLandmarkPipeline} from './motion-schema.mjs';
let pipelineChecks=0;
const pc=(v,msg)=>{assert.ok(v,msg);pipelineChecks++};
for(const profile of ["male","female","usagi"])for(const fps of [30,60,120]){
 const def=createProfile(profile),skeleton=createSkeleton(def),ids=["upperArmL","forearmL","handL"],root=[.1,.2,.3];
 const models=["a","b","c"].map(modelId=>({manifest:{modelId,version:"1",license:"test-only",artifactRef:"fixture",units:"m",space:"world",axes:[1,2,3],handedness:"RH"},mapping:ids.map(id=>({source:id,target:id}))}));
 const pipeline=createLandmarkPipeline({def,skeleton,m:dm,models,landmarkIds:ids,edges:[{joint:ids[0],child:ids[1]},{joint:ids[1],child:ids[2]}],assumeCommonWorld:true,continuity:{maxSpeedMps:2}});
 const groups=[],expected=[];
 for(let j=0;j<=fps;j++){
  const t=j/fps,pose={upperArmL:oq([0,0,1],t),forearmL:oq([0,1,0],t*.5)},w=skeleton.forward(pose,root);expected.push(w.handL.position);
  groups.push(models.map((model,i)=>({modelId:model.manifest.modelId,frame:{time:t,subjectId:profile,landmarks:Object.fromEntries(ids.map(id=>[id,{value:w[id].position.map((v,k)=>v+(k===0?(i===2?.2:i===1?.01:0)+(id==="handL"&&j===Math.floor(fps/2)?1:0):0)),kind:"observed",visibility:"visible",confidence:.8}]))}})));
 }
 const out=pipeline.run({groups,referencePose:{},root});pc(out.frames.length===fps+1);pc(out.counts.rejected===1);pc(!out.captureAccuracyVerified&&!out.orientationFitIntegrated);
 let maxEndpointM=0;
 for(let j=0;j<=fps;j++){
  const f=out.frames[j],a=out.audit[j];pc(a.consensus.handL.rejectedObserved.join()==="c");pc(f.joints.upperArmL.kind==="inferred");
  if(j===Math.floor(fps/2)){pc(f.joints.forearmL.kind==="missing");pc(a.continuity.handL.status==="speed-rejected");}
  else{pc(f.joints.forearmL.kind==="inferred");const pose=Object.fromEntries(Object.entries(f.joints).map(([k,v])=>[k,v.value])),actual=skeleton.forward(pose,root),err=dm.len(dm.sub(actual.handL.position,expected[j]));maxEndpointM=Math.max(maxEndpointM,err);pc(err<1e-8);}
 }
 pc(JSON.stringify(out)===JSON.stringify(pipeline.run({groups:groups.map(g=>[...g].reverse()),referencePose:{},root})));
 const request={groups,referencePose:{},root};
 for(const bad of [{groups:[groups[0].slice(0,2)]},{groups:[groups[0],groups[0]]},{groups:[groups[0],[...groups[1]].map(x=>({...x,frame:{...x.frame,subjectId:"other"}}))]}]){
  assert.throws(()=>pipeline.run({...request,...bad}));pipelineChecks++;
 }
 pc(JSON.stringify(out)===JSON.stringify(pipeline.run(request)),"failed batch cannot poison next run");
 console.log("A11f pipeline fixture",JSON.stringify({profile,fps,maxEndpointM,rejected:out.counts.rejected}));
}
console.log("A11f pipeline assertions:",pipelineChecks);


import {exportLandmarkMotionClip,createLandmarkPoseSolver} from './motion-schema.mjs';
let exportChecks=0;
const xc=(v,msg)=>{assert.ok(v,msg);exportChecks++};
for(const profile of ["male","female","usagi"])for(const side of ["L","R"]){
 const def=createProfile(profile),skeleton=createSkeleton(def),a="upperArm"+side,b="forearm"+side,c="hand"+side,d="index1"+side,e="pinky1"+side,ids=[a,b,c,d,e],root=[.1,.2,.3];
 const models=["a","b","c"].map(modelId=>({manifest:{modelId,version:"1",license:"test-only",artifactRef:"fixture",units:"m",space:"world",axes:[1,2,3],handedness:"RH"},mapping:ids.map(id=>({source:id,target:id}))}));
 const pipeline=createLandmarkPipeline({def,skeleton,m:dm,models,landmarkIds:ids,edges:[{joint:b,child:c},{joint:a,child:b}],orientations:[{joint:c,primary:d,secondary:e}],assumeCommonWorld:true,continuity:{maxSpeedMps:10}});
 const groups=[],expected=[];
 for(let j=0;j<=120;j++){
  const t=j/120,pose={[a]:oq([0,0,1],t),[b]:oq([0,1,0],t*.5),[c]:oq([1,2,3],t*2*Math.PI)},w=skeleton.forward(pose,root);expected.push(w);
  groups.push(models.map((model,i)=>({modelId:model.manifest.modelId,frame:{time:1+t,subjectId:profile,landmarks:Object.fromEntries(ids.filter(id=>j!==60||id!==e).map(id=>[id,{value:w[id].position.map((v,k)=>v+(k===0?(i===2?.2:i===1?.01:0):0)),kind:"observed",visibility:"visible",confidence:.8}]))}})));
 }
 const out=pipeline.run({groups,referencePose:{},root});xc(out.orientationFitIntegrated);xc(out.frames.length===121);
 const settings={result:out,skeleton,skeletonId:profile,clipId:"test",category:"dance",derivedSource:{reference:"fixture",license:"test-only"}};
 const exported=exportLandmarkMotionClip(settings);
 xc(exported.timeOrigin===1&&exported.clip.frames[0].time===0);xc(exported.clip.frames[120].time===1);xc(!exported.rootExported&&exported.diagnostics.observedCoverage===0);
 let maxPalmEndpointM=0;
 for(let j=0;j<=120;j++){
  const f=out.frames[j],x=exported.clip.frames[j];xc(x.root.kind==="missing"&&x.joints[a].kind==="inferred"&&x.joints[b].kind==="inferred");
  if(j===60){xc(f.joints[c].kind==="missing"&&x.joints[c].kind==="missing");continue;}
  xc(f.joints[c].kind==="inferred"&&x.joints[c].sourceId==="landmark-fit");
  const pose=Object.fromEntries(Object.entries(f.joints).map(([k,v])=>[k,v.value])),w=skeleton.forward(pose,root),err=dm.len(dm.sub(w[d].position,expected[j][d].position))+dm.len(dm.sub(w[e].position,expected[j][e].position));maxPalmEndpointM=Math.max(maxPalmEndpointM,err);xc(err<1e-8);
 }
 assert.throws(()=>createLandmarkPoseSolver({def,skeleton,m:dm,edges:[{joint:c,child:d}],orientations:[{joint:c,primary:d,secondary:e}]}));exportChecks++;
 assert.throws(()=>exportLandmarkMotionClip({...settings,derivedSource:{reference:"fixture",license:""}}));exportChecks++;
 assert.throws(()=>exportLandmarkMotionClip({...settings,result:{...out,frames:[{...out.frames[0],joints:{[a]:{kind:"observed",value:[0,0,0,1],confidence:null}}}]}}));exportChecks++;
 xc(exported.sourceManifests.length===3&&exported.clip.sources[0].kind==="derived","provenance separated");
 assert.throws(()=>createMotionSchema(skeleton).framePose(exported.clip.frames[0]));exportChecks++;
 console.log("A11g orientation export fixture",JSON.stringify({profile,side,maxPalmEndpointM}));
}
console.log("A11g orientation export assertions:",exportChecks);

import {createMotionSampler,motionInterpolation} from './motion-sampler.mjs';
function verifyPipelineRoundTrip(api,check){
 const m=api.ikMath(),q=(axis,a)=>[...m.scale(m.unit(axis),Math.sin(a/2)),Math.cos(a/2)],reports=[];
 for(const profile of ["male","female","usagi"]){
  const def=api.createProfile(profile),skeleton=api.createSkeleton(def),schema=api.createMotionSchema(skeleton),root=[.1,.2,.3],ids=["upperArmL","forearmL","handL","index1L","pinky1L"],[a,b,c,d,e]=ids;
  const models=["a","b","c"].map(modelId=>({manifest:{modelId,version:"1",license:"test-only",artifactRef:"fixture",units:"m",space:"world",axes:[1,2,3],handedness:"RH"},mapping:ids.map(id=>({source:id,target:id}))}));
  const pipeline=api.createLandmarkPipeline({def,skeleton,m,models,landmarkIds:ids,edges:[{joint:a,child:b},{joint:b,child:c}],orientations:[{joint:c,primary:d,secondary:e}],assumeCommonWorld:true,continuity:{maxSpeedMps:10}});
  const groups=[];
  for(let j=0;j<=30;j++){
   const t=j/30,pose={[a]:q([0,0,1],t),[b]:q([0,1,0],t*.5),[c]:q([1,2,3],t*2)},w=skeleton.forward(pose,root);
   groups.push(models.map((model,i)=>({modelId:model.manifest.modelId,frame:{time:2+t,subjectId:profile,landmarks:Object.fromEntries(ids.filter(id=>j!==15||id!==e).map(id=>[id,{value:w[id].position.map((v,k)=>v+(k===0?(i===2?.2:i===1?.01:0):0)),kind:"observed",visibility:"visible",confidence:.8}]))}})));
  }
  const result=pipeline.run({groups,referencePose:{},root}),exported=api.exportLandmarkMotionClip({result,skeleton,skeletonId:profile,clipId:"a12-fixture",category:"dance",derivedSource:{reference:"synthetic",license:"test-only"}});
  const sampler=api.createMotionSampler(schema,api.motionInterpolation(),exported.clip);
  let maxError=0,missing=0,known=0;
  for(const fps of [30,60,120]){
   const res=sampler.resample(fps),frames=res.clip.frames;
   check(frames.length===fps+1);check(frames[0].time===0&&frames.at(-1).time===1);check(res.diagnostics.observedCoverage===0);
   for(const f of frames){
    check(f.root.kind==="missing"&&Object.values(f.contacts).every(s=>s.kind==="missing"));
    check(f.joints[a].kind==="inferred"&&f.joints[b].kind==="inferred");
    const t=f.time,absent=t>14/30+1e-9&&t<16/30-1e-9;
    check(f.joints[c].kind===(absent?"missing":"inferred"));
    if(absent){missing++;continue;}
    known++;
    const pose=Object.fromEntries([a,b,c].map(id=>[id,f.joints[id].value])),actual=skeleton.forward(pose,root),goal=skeleton.forward({[a]:q([0,0,1],t),[b]:q([0,1,0],t*.5),[c]:q([1,2,3],t*2)},root);
    const err=m.len(m.sub(actual[d].position,goal[d].position))+m.len(m.sub(actual[e].position,goal[e].position));maxError=Math.max(maxError,err);
    check(err<.002);
    check([a,b,c].every(id=>Math.abs(m.len(f.joints[id].value)-1)<1e-10));
    check([a,b,c].every(id=>f.joints[id].confidence===null&&res.clip.sources.some(s=>s.id===f.joints[id].sourceId)));
   }
   let rejected=false;try{schema.framePose(frames[0]);}catch{rejected=true;}check(rejected);
   check(schema.framePose(frames[0],{missingPolicy:"rest"}).restFallbackUsed);
  }
  reports.push({profile,known,missing,maxPalmErrorM:maxError});
 }
 return reports;
}
let roundTripChecks=0;
const roundTripReports=verifyPipelineRoundTrip({createLandmarkPipeline,exportLandmarkMotionClip,createSkeleton,createProfile,ikMath,createMotionSchema,createMotionSampler,motionInterpolation},v=>{assert.ok(v,"A12a round-trip assertion "+roundTripChecks);roundTripChecks++;});
for(const report of roundTripReports)console.log("A12a round-trip fixture",JSON.stringify(report));
console.log("A12a round-trip assertions:",roundTripChecks);


 // A12b independent brute-force oracle for the optimized consensus policy.
let optimizedChecks=0;
let optSeed=16342;
const optRandom=()=>{optSeed=(Math.imul(optSeed,1664525)+1013904223)>>>0;return optSeed/4294967296;};
function optOracle(frames,id,threshold){
 const observed=frames.filter(f=>f.landmarks[id]?.kind==="observed").map(f=>({id:f.model.modelId,value:f.landmarks[id].value})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 let best=[],ties=0;
 for(let mask=1;mask<(1<<observed.length);mask++){
  const group=observed.filter((_,i)=>mask&(1<<i));
  if(group.length<2||group.length<best.length||group.some((a,i)=>group.slice(i+1).some(b=>Math.hypot(...a.value.map((v,k)=>v-b.value[k]))>threshold)))continue;
  if(group.length>best.length){best=group;ties=1;}else ties++;
 }
 const accepted=ties===1&&best.length>observed.length/2;
 return {size:best.length,reason:accepted?"agreement":observed.length<2?"insufficient-observed":ties>1?"ambiguous-consensus":"no-majority",ids:accepted?best.map(p=>p.id):[],value:accepted?[0,1,2].map(i=>best.reduce((sum,p)=>sum+p.value[i]/best.length,0)):null};
}
const optIds=Array.from({length:7},(_,i)=>"p"+i);
for(let n=2;n<=8;n++)for(let j=0;j<150;j++){
 const mode=j%3?"mixed":"agree";
 const frames=Array.from({length:n},(_,i)=>({subjectId:"m3",time:.001*i/n,space:"world",units:"m",axes:"RH_Y_UP_Z_FORWARD",model:{modelId:"model"+i},landmarks:Object.fromEntries(optIds.flatMap((id,k)=>{
  if(mode==="mixed"&&optRandom()<.12)return [];
  const inferred=mode==="mixed"&&optRandom()<.2;
  return [[id,{value:[k*.01+(mode==="agree"?optRandom()*.005:optRandom()*.12),optRandom()*.01,0],kind:inferred?"inferred":"observed",visibility:inferred?"occluded":"visible",confidence:null}]];
 }))}));
 const result=compareLandmarkEvidence({frames,landmarkIds:optIds,assumeCommonWorld:true});
 for(const id of optIds){
  const expected=optOracle(frames,id,.03),actual=result.diagnostics[id];
  assert.deepEqual({size:actual.consensusSize,reason:actual.reason,ids:actual.acceptedModels,value:result.landmarks[id].value},expected);
  optimizedChecks++;
 }
}
console.log("A12b consensus oracle comparisons:",optimizedChecks);
