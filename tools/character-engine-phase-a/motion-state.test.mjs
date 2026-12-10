import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {transitionMath,createPoseTransition} from './pose-transition.mjs';
import {createMotionStateMachine} from './motion-state.mjs';
function verifyState(make){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const transition={build(a,b,{duration}){return {sample(t){let w=t/duration;return {pose:{root:[0,0,0,1]},root:a.root.map((v,i)=>v+(b.root[i]-v)*w)};}};}};
 const state=(id,x)=>({id,endpoint:{pose:{root:[0,0,0,1]},root:[x,0,0]}}),states=[state("idle",0),state("walk",1),state("run",2),state("jump",3)];
 const edges=[{from:"idle",to:"walk",duration:1},{from:"walk",to:"run",duration:1},{from:"run",to:"jump",duration:.5,interruptible:false},{from:"jump",to:"idle",duration:1}];
 for(let i=1;i<360;i++){
  const m=make({states,edges,initial:"idle",transition}),t=i/360;
  check(m.request("walk",0).accepted,"start");
  const before=m.tick(t),r=m.request("run",t);
  check(r.accepted&&r.reason==="interrupted","interrupt");
  check(Math.abs(r.root[0]-before.root[0])<1e-12,"position continuity");
  check(m.tick(t+1).phase==="settled"&&m.state().state==="run","complete");
  check(m.request("jump",t+1).accepted,"jump");
  check(m.request("idle",t+1.1).reason==="transition-locked","locked");
  check(m.request("idle",t+1.5).accepted,"unlock");
  check(m.tick(t+2.5).state==="idle","idle");
 }
 const m=make({states,edges,initial:"idle",transition});
 check(m.request("run",0).reason==="edge-not-allowed","edge");
 check(m.request("idle",0).reason==="already-target","same");
 let thrown=false;try{m.tick(-1);}catch{thrown=true;}check(thrown,"clock");
 return n;
}
let n=verifyState(createMotionStateMachine);const check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),transition=createPoseTransition(s,motionInterpolation(),transitionMath()),rest=Object.fromEntries(s.order.map(j=>[j,q(0)]));
 const states=[{id:'idle',endpoint:{pose:rest,root:[0,0,0]}},{id:'walk',endpoint:{pose:{...rest,upperArmL:q(30),index2L:q(20)},root:[.2,0,0]}},{id:'dance',endpoint:{pose:{...rest,upperArmL:q(70),index2L:q(60)},root:[.4,0,.1]}}];
 const edges=[{from:'idle',to:'walk',duration:.4},{from:'walk',to:'dance',duration:.3},{from:'dance',to:'idle',duration:.25}];
 const machine=createMotionStateMachine({states,edges,initial:'idle',transition});
 machine.request('walk',0);const a=machine.tick(.15),b=machine.request('dance',.15);
 check(b.accepted&&b.reason==='interrupted','interruption');
 check(dist(a.root,b.root)<1e-12,'root continuous');
 for(const j of s.order)check(dist(a.pose[j],b.pose[j])<1e-12,'local rotation continuous');
 for(let i=0;i<=36;i++){
  const f=machine.tick(.15+.3*i/36),w=s.forward(f.pose,f.root);
  for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(dist(w[j.id].position,w[j.parent].position)-Math.hypot(...j.offset))<1e-8,'bone length');
 }
 check(machine.state().state==='dance'&&machine.state().phase==='settled','arrival');
 check(machine.request('idle',.46).accepted,'return');
 check(machine.tick(.71).phase==='settled','return arrival');
 check(!machine.state().angularVelocityContinuous,'scope');
 const snapshot=machine.state();snapshot.pose.index2L[0]=99;check(machine.state().pose.index2L[0]!==99,'defensive copy');
}
console.log('A08b state assertions:',n);
