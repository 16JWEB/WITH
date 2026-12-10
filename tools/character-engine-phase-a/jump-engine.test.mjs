import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {createBallisticArc,createJumpTracker,sampleJumpPose} from './jump-engine.mjs';
function verifyJump(make,tracker){
 let checks=0,max=0;const check=(v,msg)=>{if(!v)throw Error(msg);checks++;};
 for(let i=1;i<=120;i++){
  const speed=.5+i*.03,arc=make({origin:[.2,1,-.3],velocity:[.4,speed,-.2]});
  const a=arc.sample(arc.apexTime),end=arc.sample(arc.duration),e=Math.abs(end.position[1]-1);max=Math.max(max,e);
  check(e<1e-9,"landing elevation");check(Math.abs(a.velocity[1])<1e-9,"apex velocity");check(Math.abs(arc.impactSpeed-speed)<1e-9,"impact symmetry");check(Math.abs(end.position[0]-(.2+.4*arc.duration))<1e-9,"horizontal");check(a.phase==="apex"&&end.phase==="predicted-touchdown","flight phase");
 }
 const a=make({origin:[0,1,0],velocity:[0,2,0],landingY:.5});check(Math.abs(a.sample(a.duration).position[1]-.5)<1e-9,"lower platform");
 for(const hz of [30,60,120]){
  const arc=make({origin:[0,0,0],velocity:[0,2.5,0]}),t=tracker(),r0=t.step({time:0,clearance:0,verticalVelocity:0,support:true});check(r0.phase==="grounded","ground");
  let landing=0,flight=0;
  for(let i=1;i<=Math.ceil((arc.duration+.25)*hz);i++){
   const time=i/hz,v=arc.sample(Math.min(time,arc.duration)),support=time>=arc.duration;
   const r=t.step({time,clearance:support?0:v.position[1],verticalVelocity:time>arc.duration+1/hz?0:v.velocity[1],support});
   if(r.inFlight)flight++;if(r.landed)landing++;
  }
  check(flight>0,"flight");check(landing===1,"exactly one landing");
 }
 const t=tracker();t.step({time:0,clearance:0,verticalVelocity:0,support:true});t.step({time:.1,clearance:.2,verticalVelocity:1,support:false});
 check(!t.step({time:.2,clearance:.01,verticalVelocity:-1,support:false}).landed,"no fake contact");
 check(t.step({time:.3,clearance:0,verticalVelocity:-1,support:true}).landed,"observed touchdown");
 check(t.step({time:.31,clearance:0,verticalVelocity:0,support:true}).phase==="recovery","recovery");
 check(t.step({time:.8,clearance:0,verticalVelocity:0,support:true}).discontinuity,"gap reset");
 return {checks,maxLandingHeightErrorM:max};
}
const pure=verifyJump(createBallisticArc,createJumpTracker),m=ikMath();let n=pure.checks;
const check=(v,msg)=>{assert.ok(v,msg);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),arc=createBallisticArc({origin:[0,0,0],velocity:[.4,2,0]}),tracker=createJumpTracker();
 const pose={index2L:[0,0,.3,Math.sqrt(.91)]},start=sampleJumpPose(d,s,m,{pose});
 check(Math.abs(start.clearance)<1e-9,'rest floor');
 tracker.step({time:0,clearance:start.clearance,verticalVelocity:0,support:true});
 const t=arc.apexTime,peak=arc.sample(t),p=sampleJumpPose(d,s,m,{pose,root:peak.position});
 check(Math.abs(p.clearance-peak.position[1])<1e-9,'profile sole follows root');
 // sample intermediate to keep tracker time continuity
 tracker.reset();let lands=0;
 for(let i=0;i<=Math.ceil((arc.duration+.2)*60);i++){
 const time=i/60,v=arc.sample(Math.min(time,arc.duration)),support=i===0||time>=arc.duration,root=v.position;
 const f=sampleJumpPose(d,s,m,{pose,root}),r=tracker.step({time,clearance:f.clearance,verticalVelocity:i===0||time>arc.duration+1/60?0:v.velocity[1],support});
 if(r.landed)lands++;
 check(!r.forceVerified,'no force claim');
 }
 check(lands===1,'single contact-confirmed landing '+id);
 check(Math.abs(sampleJumpPose(d,s,m,{pose,root:arc.sample(arc.duration).position}).clearance)<1e-8,'landing clearance');
}
console.log('A04d jump assertions:',n,'pure:',pure);
