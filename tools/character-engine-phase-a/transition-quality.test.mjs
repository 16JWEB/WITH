import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {motionInterpolation,createMotionSampler} from './motion-sampler.mjs';
import {createPhaseMap,synchronizePhase} from './motion-phase.mjs';
import {createCyclicCrossfade} from './cyclic-crossfade.mjs';
import {transitionMath} from './pose-transition.mjs';
import {transitionContactEvidence} from './contact-transition.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {projectHandDelta} from './constrained-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {createContactRetargeter} from './retarget-contact.mjs';
import {inspectCycle,createMovingTransitionAudit} from './transition-quality.mjs';
function verifySeam(fn){
 const m={finite:(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),qnorm:v=>v.map(x=>x/Math.hypot(...v)),dot:(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len:v=>Math.hypot(...v),sub:(a,b)=>a.map((x,i)=>x-b[i]),scale:(a,t)=>a.map(x=>x*t)};
 const a=value=>({kind:"authored",value}),q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)];let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<=360;i++){
  const d=i/100,clip={duration:1,sample:t=>({root:a([t,0,0]),joints:{hand:a(q(d*t))},contacts:{foot:a("planted")}})};
  const r=fn(clip,m);check(Math.abs(r.maxJointSeamDeg-d)<1e-9,"angle seam");check(r.status===(d>.5?"out-of-tolerance":"within-tolerance"),"threshold");check(r.rootVelocityJumpMps<1e-10,"velocity");check(r.displacementM[0]===1,"translation allowed");
 }
 const bad={duration:1,sample:t=>({root:a([t*t,0,0]),joints:{hand:a(q(0))},contacts:{foot:a(t===0?"planted":"released")}})};
 check(fn(bad,m).failures.includes("root-velocity-seam"),"velocity discontinuity");check(fn(bad,m).failures.includes("contact-conflict"),"contact mismatch");
 const missing={duration:1,sample:t=>({root:a([t,0,0]),joints:{hand:{kind:"missing",value:null}},contacts:{}})};
 check(fn(missing,m).status==="incomplete","missing");
 return n;
}
let n=verifySeam(inspectCycle);const m=ikMath(),interp=motionInterpolation(),check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d/2),Math.cos(d/2)],a=value=>({kind:'authored',value,confidence:null,sourceId:'fixture'});
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),schema=createMotionSchema(s),b=createBodyControls(id),h=createHandControls(id),joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?projectHandDelta(j.at(-1),j.startsWith('hand')?'hand':'forearm',q,m,h):b.constrain(j,q).q;
 const make=(duration,travel)=>createMotionSampler(schema,interp,{schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id,clipId:'fixture-'+duration,category:'synthetic',sources:[{id:'fixture',kind:'synthetic',reference:'synthetic test',method:'analytic cycle',license:'project-authored'}],frames:Array.from({length:13},(_,i)=>({time:duration*i/12,root:a([travel*i/12,0,0]),joints:Object.fromEntries(s.order.map(j=>[j,a(q(j==='index2L'||j==='upperArmL'?.2*Math.sin(i*Math.PI/6):0))])),contacts:{footL:a('planted'),footR:a('planted')}}))});
 const source=make(1,.02),target=make(.6,.03),sp=createPhaseMap(1,[{id:'L',time:0},{id:'R',time:.5}]),tp=createPhaseMap(.6,[{id:'L',time:0},{id:'R',time:.3}]);
 check(inspectCycle(source,m).status==='within-tolerance'&&inspectCycle(target,m).status==='within-tolerance','schema seam');
 const fade=createCyclicCrossfade({source,target,sourcePhase:sp,targetPhase:tp,synchronize:synchronizePhase,interp,curve:transitionMath().weight,regions:['footL','footR'],contactEvidence:transitionContactEvidence}).build({startTime:.8,duration:.4});
 const bc=createBodyContact(d,s,m,contactGeometry(),createContactTracker,joint),contact=createContactRetargeter({targetSkeleton:s,bodyContact:bc,m}),audit=createMovingTransitionAudit({crossfade:fade,contact,skeleton:s,m});
 let max=0,raw=0,peak=0;
 for(let i=0;i<=12;i++){
  const f=audit.step(.4*i/12,{iterations:4});
  check(f.contactWithinTolerance,'held feet');
  check(Math.abs(f.pose.index2L[2]-f.raw.pose.index2L[2])<1e-10,'finger preserved');
  max=Math.max(max,...Object.values(f.contactResidualsM));raw=Math.max(raw,f.rootShiftM);peak=Math.max(peak,f.maxJointSpeedDeg??0);
  const w=s.forward(f.pose,f.root);
  for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(w[j.id].position,w[j.parent].position))-m.len(j.offset))<1e-8,'native length');
 }
 check(max<=.005,'anchor tolerance');check(Number.isFinite(peak),'velocity measured');
 console.log(id,'A08f contact max m',max,'root correction m',raw,'peak world angular deg/s',peak);
}
console.log('A08f transition quality assertions:',n);
