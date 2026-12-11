import assert from 'node:assert/strict';
import {normalizeExpression,solveEyeGaze,boundedChannelStep,createFaceTemporalControl,gazeCandidateBetter,createCoordinatedGaze,gazeStepFraction,createTemporalCoordinatedGaze} from './expression-controls.mjs';
function verify(check){
 for(let i=0;i<=360;i++){
 const v=i/180-.5,a=normalizeExpression({blinkL:v,jawOpen:.3,smileR:.7},["blinkL","jawOpen","blinkR"]);
 check(a.values.blinkL===Math.max(0,Math.min(1,v)));
 check(a.values.jawOpen===.3);
 check(a.unsupported.join()==="smileR");
 check(a.missing.join()==="blinkR");
 check(a.clamped.includes("blinkL")===(v<0||v>1));
 check(!a.meshVerified);
 }
}
let n=0;verify(v=>{assert.ok(v);n++});
for(const input of [{blinkL:NaN},{unknown:0},{jawOpen:Infinity}]){assert.throws(()=>normalizeExpression(input,['blinkL']));n++;}
console.log('A10a expression assertions:',n);

function verifyGaze(check){
 for(let yaw=-80;yaw<=80;yaw+=5)for(let pitch=-60;pitch<=60;pitch+=5){
 const a=yaw*Math.PI/180,b=pitch*Math.PI/180,d=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
 const r=solveEyeGaze({target:d});
 check(Math.abs(r.yawDeg-Math.max(-35,Math.min(35,yaw)))<1e-10);
 check(Math.abs(r.pitchDeg-Math.max(-25,Math.min(25,pitch)))<1e-10);
 check(Math.abs(Math.hypot(...r.rotation)-1)<1e-12);
 const [x,y,z,w]=r.rotation,q=[2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];
 check(Math.hypot(...q.map((v,i)=>v-r.direction[i]))<1e-12);
 check(r.clamped===(Math.abs(yaw)>35||Math.abs(pitch)>25));
 check(r.clamped?r.residualDeg>0:r.residualDeg<1e-10);
 }
}
let gazeChecks=0;verifyGaze(v=>{assert.ok(v);gazeChecks++});
for(const target of [[0,0,0],[NaN,0,1],[0,Infinity,1]]){assert.throws(()=>solveEyeGaze({target}));gazeChecks++;}
console.log('A10b gaze assertions:',gazeChecks);

function verifyStep(check){
 for(let j=1;j<=360;j++){
  const p=j/360,dt=1/(30+j%91),rate=.5+j/360,up=boundedChannelStep(0,p,rate,dt),down=boundedChannelStep(p,0,rate,dt);
  check(up>=0&&up<=p&&up<=rate*dt+1e-12,"ascending bounded");
  check(down>=0&&down<=p&&p-down<=rate*dt+1e-12,"descending bounded");
  check(Math.abs(up+down-p)<1e-12,"symmetric step");
  check(boundedChannelStep(p,p,rate,dt)===p,"constant");
  check(boundedChannelStep(p,0,rate,0)===p,"zero elapsed");
  check(boundedChannelStep(0,p,rate,10)===p,"no overshoot");
 }
}
let temporalChecks=0;
const tc=(v,msg)=>{assert.ok(v,msg);temporalChecks++};
verifyStep(tc);
for(const fps of [30,60,120]){
 const e=createFaceTemporalControl({available:["blinkL","blinkR"],expressionRate:2,yawRateDeg:60,pitchRateDeg:40});
 const initial=e.step({time:0,expression:{blinkL:0,blinkR:1},eyes:{L:{target:[0,0,1]},R:{target:[0,0,1]}}});
 tc(initial.resetReason==="initial","initial seed");
 let last=initial;
 for(let j=1;j<=fps/4;j++){
  const time=j/fps,now=e.step({time,expression:{blinkL:1,blinkR:0},eyes:{L:{target:[1,0,1]},R:{target:[0,1,1]}}});
  tc(Math.abs(now.values.blinkL-2*time)<1e-10,"rate independent L");
  tc(Math.abs(now.values.blinkR-(1-2*time))<1e-10,"rate independent R");
  tc(Math.abs(now.eyes.L.yawDeg-60*time)<1e-10,"yaw rate");
  tc(Math.abs(now.eyes.R.pitchDeg-40*time)<1e-10,"pitch rate");
  tc(Math.abs(now.eyes.L.yawDeg-last.eyes.L.yawDeg)<=60/fps+1e-10,"no yaw jump");
  tc(now.eyes.L.targetClamped&&now.derived&&!now.meshVerified,"explicit derived scope");
  last=now;
 }
 const time=last.time+1/fps,missing=e.step({time,expression:{blinkR:0},eyes:{R:{target:[0,0,1]}}});
 tc(!Object.hasOwn(missing.values,"blinkL")&&missing.missing.includes("blinkL"),"no missing expression fill");
 tc(!Object.hasOwn(missing.eyes,"L")&&missing.missingEyes.includes("L"),"no missing gaze fill");
 const back=e.step({time:time+1/fps,expression:{blinkL:.9},eyes:{L:{target:[1,0,1]}}});
 tc(back.reseeded.includes("blinkL")&&back.values.blinkL===.9,"reappearance seed");
 tc(back.eyeReseeded.includes("L")&&Math.abs(back.eyes.L.yawDeg-35)<1e-10,"gaze reappearance seed");
 const gap=e.step({time:time+1,expression:{blinkL:.1},eyes:{L:{target:[0,0,1]}}});
 tc(gap.resetReason==="gap"&&gap.values.blinkL===.1,"gap reseed");
 assert.throws(()=>e.step({time:time+1,expression:{blinkL:0}}));temporalChecks++;
 assert.throws(()=>e.step({time:time+1.01,eyes:{L:{target:[0,0,0]}}}));temporalChecks++;
 const valid=e.step({time:time+1.01,expression:{blinkL:1}});
 tc(Math.abs(valid.values.blinkL-.12)<1e-10,"failed input does not mutate state");
 e.reset();tc(e.step({time:0,expression:{blinkL:.5}}).resetReason==="initial","explicit reset");
}
console.log("A10c temporal face assertions:",temporalChecks);

function verifyGazeRank(check){
 for(let j=1;j<=360;j++){
  const b={maxResidualDeg:j/100,sumResidualDeg:j/50,eyeEffortDeg:20,bodyEffortDeg:10};
  check(gazeCandidateBetter({...b,maxResidualDeg:b.maxResidualDeg-.001},b),"accuracy priority");
  check(!gazeCandidateBetter({...b,maxResidualDeg:b.maxResidualDeg+.001,eyeEffortDeg:0},b),"no worst-eye regression");
  check(gazeCandidateBetter({...b,eyeEffortDeg:19},b),"reduce eye effort");
  check(!gazeCandidateBetter({...b,eyeEffortDeg:21,bodyEffortDeg:0},b),"eye effort priority");
  check(gazeCandidateBetter({...b,bodyEffortDeg:9},b),"minimize body effort on tie");
  check(!gazeCandidateBetter({...b},b),"stable tie");
 }
}
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {ikMath} from './limb-ik.mjs';
let coordinationChecks=0;const gc=(v,msg)=>{assert.ok(v,msg);coordinationChecks++};
verifyGazeRank(gc);
const gm=ikMath();
for(const profile of ['male','female','usagi']){
 const d=createProfile(profile),s=createSkeleton(d),b=createBodyControls(profile),engine=createCoordinatedGaze({def:d,skeleton:s,body:b,m:gm});
 let improved=0,maxBefore=0,maxAfter=0;
 for(const rootYaw of [0,40,-40])for(const yaw of [-75,-45,0,45,75])for(const pitch of [-20,0,20]){
  const rad=Math.PI/180,a=yaw*rad,c=pitch*rad,h=rootYaw*rad/2;
  const pose={root:[0,Math.sin(h),0,Math.cos(h)],upperArmL:[0,0,0,1]},root=[.2,.1,-.3],w=s.forward(pose,root);
  const target=gm.add(w.head.position,gm.rotate(w.root.rotation,[3*Math.sin(a)*Math.cos(c),3*Math.sin(c),3*Math.cos(a)*Math.cos(c)]));
  const fixed=engine.solve({target,pose,root,allowHead:false}),out=engine.solve({target,pose,root});
  gc(out.metrics.maxResidualDeg<=fixed.metrics.maxResidualDeg+1e-7,"worst eye not worse");
  gc(out.candidates.length===6&&fixed.candidates.length===1,"bounded candidates");
  gc(out.pose.root===pose.root&&out.pose.upperArmL===pose.upperArmL,"unrelated motion unchanged");
  gc(JSON.stringify(out.root)===JSON.stringify(root),"root unchanged");
  gc(Object.values(out.eyes).every(e=>Math.abs(e.yawDeg)<=35+1e-9&&Math.abs(e.pitchDeg)<=25+1e-9),"eye limits");
  gc(!out.meshVerified&&!out.temporalVerified&&out.derived,"scope");
  for(const id of ['neck','head'])if(out.pose[id])gc(b.constrain(id,out.pose[id]).errorDeg<1e-5,"body limits");
  const f=s.forward(out.pose,root);
  for(const id of ['eyeL','eyeR']){const x=gm.unit(gm.sub(target,f[id].position)),v=gm.rotate(f[id].rotation,[0,0,1]);gc(Math.abs(Math.atan2(gm.len(gm.cross(x,v)),gm.dot(x,v))*180/Math.PI-out.eyes[id].residualDeg)<1e-9,"actual FK eye direction");}
  if(out.metrics.maxResidualDeg<fixed.metrics.maxResidualDeg-1e-5)improved++;
  maxBefore=Math.max(maxBefore,fixed.metrics.maxResidualDeg);maxAfter=Math.max(maxAfter,out.metrics.maxResidualDeg);
 }
 gc(improved>0,"head coordination improves some targets");
 console.log("A10d coordinated gaze fixture",JSON.stringify({profile,targets:45,improved,maxBeforeDeg:maxBefore,maxAfterDeg:maxAfter}));
}
console.log("A10d coordinated gaze assertions:",coordinationChecks);

function verifyGazeStep(check){
 for(let j=1;j<=360;j++){
  const angle=j/2,rate=30+j/2,dt=1/(30+j%91),f=gazeStepFraction(angle,rate,dt);
  check(f>=0&&f<=1,"bounded fraction");
  check(f*angle<=rate*dt+1e-12,"angular speed bound");
  check(Math.abs(f*angle-Math.min(angle,rate*dt))<1e-12,"maximal bounded step");
  check(gazeStepFraction(angle,rate,0)===0,"zero time");
  check(gazeStepFraction(0,rate,dt)===1,"identical direction");
  check(gazeStepFraction(angle,rate,10)===1,"no overshoot");
 }
}
let movingGazeChecks=0;const mgc=(v,msg)=>{assert.ok(v,msg);movingGazeChecks++};verifyGazeStep(mgc);
for(const profile of ['male','female','usagi']){
 const d=createProfile(profile),s=createSkeleton(d),b=createBodyControls(profile),m=ikMath();
 for(const fps of [30,60,120]){
  const e=createTemporalCoordinatedGaze({def:d,skeleton:s,body:b,m,neckRateDeg:90,headRateDeg:120,eyeRateDeg:240});
  const pose={upperArmL:[0,0,0,1]},root=[.2,0,.1],center=s.forward(pose,root).head.position;
  const target=a=>m.add(center,[3*Math.sin(a),0,3*Math.cos(a)]);
  let prev=e.step({time:0,target:target(-1),pose,root}),maxNeck=0,maxHead=0,maxEye=0;
  mgc(prev.resetReason==="initial","initial");
  for(let j=1;j<=fps/2;j++){
   const now=e.step({time:j/fps,target:target(1),pose,root});
   mgc(now.angularStepsDeg.neck<=90/fps+1e-7,"neck rate");
   mgc(now.angularStepsDeg.head<=120/fps+1e-7,"head rate");
   for(const id of ["eyeL","eyeR"]){
    const p=prev.eyes[id],v=now.eyes[id];
    mgc(Math.abs(v.yawDeg-p.yawDeg)<=240/fps+1e-7&&Math.abs(v.pitchDeg-p.pitchDeg)<=240/fps+1e-7,"eye rate");
    mgc(Math.abs(v.yawDeg)<=35+1e-8&&Math.abs(v.pitchDeg)<=25+1e-8,"eye bounds");
    maxEye=Math.max(maxEye,Math.abs(v.yawDeg-p.yawDeg)*fps,Math.abs(v.pitchDeg-p.pitchDeg)*fps);
   }
   mgc(["neck","head"].every(id=>b.constrain(id,now.pose[id]).errorDeg<1e-5),"body bounds");
   mgc(now.pose.upperArmL===pose.upperArmL&&JSON.stringify(now.root)===JSON.stringify(root),"ownership");
   mgc(now.derived&&!now.meshVerified,"scope");
   maxNeck=Math.max(maxNeck,now.angularStepsDeg.neck*fps);maxHead=Math.max(maxHead,now.angularStepsDeg.head*fps);prev=now;
  }
  const missing=e.step({time:.5+1/fps,pose,root});
  mgc(missing.missing&&!Object.hasOwn(missing.pose,"eyeL")&&!missing.derived,"no target no derived gaze");
  const next=e.step({time:.5+2/fps,target:target(-1),pose,root});mgc(next.resetReason==="reappearance","explicit reseed");
  const gap=e.step({time:1,target:target(1),pose,root});mgc(gap.resetReason==="gap","gap reset");
  e.reset();mgc(e.step({time:0,target:target(0),pose,root}).resetReason==="initial","seek reset");
  console.log("A10e temporal coordinated gaze fixture",JSON.stringify({profile,fps,maxNeckDegS:maxNeck,maxHeadDegS:maxHead,maxEyeAxisDegS:maxEye,finalResidualDeg:Math.max(...Object.values(prev.eyes).map(v=>v.residualDeg))}));
 }
}
console.log("A10e temporal coordinated gaze assertions:",movingGazeChecks);


import {createAuthoredBlinkTrack} from './expression-controls.mjs';
let blinkChecks=0;
const bc=(v,msg)=>{assert.ok(v,msg);blinkChecks++};
for(let j=1;j<=360;j++){
 const start=j/10,close=.08,hold=.02,open=.12,peak=j/360;
 const track=createAuthoredBlinkTrack({available:["blinkL","blinkR","smileL"],events:[{start,close,hold,open,peak,sides:["blinkL"]}]});
 const at=t=>track.sample({time:t,base:{smileL:.3}});
 bc(!Object.hasOwn(at(start-.01).values,"blinkL"),"no invented pre-event value");
 bc(at(start).values.blinkL===0,"zero envelope onset");
 bc(Math.abs(at(start+close/2).values.blinkL-peak/2)<1e-10,"closing midpoint");
 bc(Math.abs(at(start+close+hold/2).values.blinkL-peak)<1e-10,"hold peak");
 bc(Math.abs(at(start+close+hold+open/2).values.blinkL-peak/2)<1e-10,"opening midpoint");
 bc(!Object.hasOwn(at(start+close+hold+open+.01).values,"blinkL"),"no stale value");
 bc(at(start+.09).missing.includes("blinkR"),"independent eye");
 bc(at(start+.09).values.smileL===.3,"other expressions unchanged");
 bc(track.sample({time:start+.09,base:{blinkL:1}}).values.blinkL===1,"no reopening a closed base eye");
}
for(const profile of ['male','female','usagi'])for(const fps of [30,60,120]){
 const def=createProfile(profile),skeleton=createSkeleton(def),pose={upperArmL:[0,0,0,1]},root=[.1,0,.2],before=skeleton.forward(pose,root);
 const track=createAuthoredBlinkTrack({available:["blinkL","blinkR","jawOpen"],events:[
 {start:.1,close:.1,hold:.05,open:.15,peak:1,sides:["blinkL"]},
 {start:.2,close:.1,hold:0,open:.2,peak:.8,sides:["blinkR"]}
 ]});
 let peakL=0,peakR=0;
 for(let j=0;j<=fps;j++){
  const time=j/fps,frame=track.sample({time,base:{blinkL:.1,blinkR:.2,jawOpen:.4}});
  bc(frame.values.blinkL>=.1&&frame.values.blinkL<=1,"L bounds");
  bc(frame.values.blinkR>=.2&&frame.values.blinkR<=.8+1e-12,"R bounds");
  bc(frame.values.jawOpen===.4&&!frame.meshVerified,"sparse unrelated expression");
  bc(JSON.stringify(track.sample({time,base:{blinkL:.1,blinkR:.2,jawOpen:.4}}))===JSON.stringify(frame),"seek deterministic");
  peakL=Math.max(peakL,frame.values.blinkL);peakR=Math.max(peakR,frame.values.blinkR);
 }
 bc(Math.abs(peakL-1)<1e-10&&Math.abs(peakR-.8)<1e-10,"sampled peak");
 bc(JSON.stringify(skeleton.forward(pose,root))===JSON.stringify(before),"skeletal pose unaffected");
 console.log("A10f authored blink fixture",JSON.stringify({profile,fps,peakL,peakR}));
}
const event={start:0,close:.1,hold:0,open:.1,peak:1,sides:["blinkL"]};
for(const events of [[{...event,close:0}],[{...event,peak:1.1}],[{...event,sides:["blinkR"]}],[event,{...event,start:.1}]]){
 assert.throws(()=>createAuthoredBlinkTrack({available:["blinkL"],events}));blinkChecks++;
}
const track=createAuthoredBlinkTrack({available:["blinkL"],events:[event]});
for(const sample of [{time:-1},{time:NaN},{time:0,base:{blinkL:2}},{time:0,base:{blinkR:.5}}]){
 assert.throws(()=>track.sample(sample));blinkChecks++;
}
console.log("A10f authored blink assertions:",blinkChecks);


import {createLipCueTrack} from './expression-controls.mjs';
let lipChecks=0;
const lc=(v,msg)=>{assert.ok(v,msg);lipChecks++};
for(let j=1;j<=360;j++){
 const a=j/360,b=1-a,track=createLipCueTrack({available:["jawOpen","lipClose","lipRound","lipWide"],cues:[{start:0,end:1,values:{jawOpen:a,lipClose:.2,lipWide:a}},{start:1,end:2,values:{jawOpen:b,lipRound:.8,lipWide:b}}]});
 const l=track.sample(.98),m=track.sample(1),r=track.sample(1.02);
 lc(Math.abs(m.values.jawOpen-.5)<1e-12,"midpoint");
 lc(Math.abs(l.values.jawOpen-.5)<=Math.abs(a-.5)+1e-12,"left bound");
 lc(Math.abs(r.values.jawOpen-.5)<=Math.abs(b-.5)+1e-12,"right bound");
 lc(l.missing.includes("lipRound"),"no missing round fill");
 lc(m.missing.includes("lipClose"),"no missing close fill");
 lc(track.sample(2).provenance==="missing","end missing");
 lc(track.sample(.5).values.jawOpen===a,"original left");
 lc(track.sample(1.5).values.jawOpen===b,"original right");
 lc(Math.abs(m.values.lipWide-.5)<1e-12,"wide midpoint");
 lc(Math.abs(track.sample(1-1e-8).values.jawOpen-track.sample(1+1e-8).values.jawOpen)<1e-6,"continuous shared channel");
}
for(const profile of ['male','female','usagi'])for(const fps of [30,60,120]){
 const skeleton=createSkeleton(createProfile(profile)),pose={upperArmL:[0,0,0,1]},root=[.1,0,.2],before=skeleton.forward(pose,root);
 const available=["jawOpen","lipClose","lipRound","lipWide"],cues=[
 {start:0,end:.4,values:{jawOpen:.8,lipClose:0,lipRound:0,lipWide:.9}},
 {start:.4,end:.6,values:{jawOpen:.2,lipClose:0,lipRound:.9,lipWide:0}},
 {start:.6,end:.8,values:{jawOpen:0,lipClose:1,lipRound:0,lipWide:0}},
 {start:.9,end:1,values:{jawOpen:0,lipClose:0,lipRound:0,lipWide:0}}
 ];
 const track=createLipCueTrack({available,cues});
 available.push("invalid");cues[0].values.jawOpen=NaN;
 let peakRound=0,peakClose=0,maxStep=0,prev=null;
 for(let j=0;j<=fps;j++){
  const t=j/fps,out=track.sample(t);
  lc(JSON.stringify(out)===JSON.stringify(track.sample(t)),"seek deterministic");
  lc(!out.meshVerified,"synthetic scope");
  if(t>=.8&&t<.9||t===1){lc(out.provenance==="missing"&&out.missing.length===4,"gap no fill");prev=null;continue;}
  lc(Object.values(out.values).length===4&&Object.values(out.values).every(v=>Number.isFinite(v)&&v>=0&&v<=1),"bounded complete sample");
  peakRound=Math.max(peakRound,out.values.lipRound);peakClose=Math.max(peakClose,out.values.lipClose);
  if(prev)maxStep=Math.max(maxStep,Math.abs(out.values.jawOpen-prev.values.jawOpen));
  prev=out;
 }
 lc(peakRound===.9&&peakClose===1,"peak shapes");
 lc(JSON.stringify(skeleton.forward(pose,root))===JSON.stringify(before),"unrelated pose unchanged");
 console.log("A10g lip cue fixture",JSON.stringify({profile,fps,peakRound,peakClose,maxJawStep:maxStep}));
}
const cue={start:0,end:1,values:{jawOpen:.5}};
for(const settings of [{available:["bad"]},{available:["jawOpen","jawOpen"]},{available:["jawOpen"],cues:[cue,{...cue,start:.5,end:2}]},{available:["jawOpen"],cues:[{...cue,values:{jawOpen:NaN}}]},{available:["jawOpen"],cues:[{...cue,values:{lipRound:.4}}]},{available:["jawOpen"],maxTransition:-1}]){
 assert.throws(()=>createLipCueTrack(settings));lipChecks++;
}
const lipTrack=createLipCueTrack({available:["jawOpen"],cues:[cue]});
for(const t of [-1,NaN,Infinity]){assert.throws(()=>lipTrack.sample(t));lipChecks++;}
lc(createLipCueTrack({available:["jawOpen"],cues:[cue,{start:1,end:2,values:{jawOpen:1}}],maxTransition:0}).sample(1).values.jawOpen===1,"explicit hard cut");
console.log("A10g lip cue assertions:",lipChecks);


import {mixFaceChannels,createCompositeFaceTrack} from './expression-controls.mjs';
let mixChecks=0;
const mc=(v,msg)=>{assert.ok(v,msg);mixChecks++};
for(let j=0;j<=360;j++){
 const x=j/360,available=["blinkL","blinkR","jawOpen","smileL","smileR","browRaiseL","lipClose","lipRound","lipWide"],base={blinkL:.8,blinkR:.1,jawOpen:.4,smileL:x,smileR:1-x,browRaiseL:.6},blink={blinkL:x,blinkR:x},lip={jawOpen:x,lipRound:x,lipClose:1-x};
 const a=mixFaceChannels({available,base,blink,lip}),b=mixFaceChannels({available,base,blink,lip,smileConflictWeight:.5});
 mc(a.values.blinkL===Math.max(.8,x));mc(a.values.blinkR===Math.max(.1,x));mc(a.values.jawOpen===x&&a.sources.jawOpen==="lip");mc(a.values.smileL===x&&a.values.smileR===1-x);mc(a.values.browRaiseL===.6);mc(a.missing.join()==="lipWide");mc(Math.abs(b.values.smileL-x*(1-.5*Math.max(x,1-x)))<1e-12);mc(b.values.smileR<=a.values.smileR);mc(base.jawOpen===.4&&base.smileL===x);mc(!b.meshVerified);
}
for(const profile of ['male','female','usagi'])for(const fps of [30,60,120]){
 const skeleton=createSkeleton(createProfile(profile)),pose={upperArmL:[0,0,0,1]},root=[.1,0,.2],before=skeleton.forward(pose,root);
 const available=["blinkL","blinkR","jawOpen","smileL","smileR","browRaiseL","lipClose","lipRound","lipWide"],base={blinkL:.1,blinkR:.3,jawOpen:.4,smileL:.8,smileR:.6,browRaiseL:.5};
 const settings={available,blinkEvents:[{start:.2,close:.1,hold:.1,open:.1,peak:1,sides:["blinkL"]}],lipCues:[{start:0,end:.6,values:{jawOpen:.8,lipRound:.4}},{start:.6,end:.8,values:{jawOpen:0,lipClose:1}}]};
 const plain=createCompositeFaceTrack(settings),guarded=createCompositeFaceTrack({...settings,smileConflictWeight:.5});
 let peak=0,overlap=0,gaps=0;
 for(let j=0;j<=fps;j++){
  const t=j/fps,a=plain.sample({time:t,base}),b=guarded.sample({time:t,base});
  mc(a.values.blinkR===.3&&a.values.browRaiseL===.5,"independent unrelated expression");
  mc(a.values.smileL===.8&&a.values.smileR===.6,"default preserves expression");
  mc(a.values.blinkL>=.1&&a.values.blinkL<=1,"blink max blend");
  mc(a.values.jawOpen>=0&&a.values.jawOpen<=.8,"jaw bounds");
  mc(b.values.smileL<=a.values.smileL&&b.values.smileR<=a.values.smileR,"optional attenuation");
  mc(a.missing.includes("lipWide")&&!a.meshVerified,"missing and scope");
  mc(JSON.stringify(a)===JSON.stringify(plain.sample({time:t,base})),"deterministic seek");
  if(t>=.8){mc(a.values.jawOpen===.4&&a.sources.jawOpen==="base"&&a.lipProvenance==="missing","restore known base outside cues");gaps++;}
  else {mc(a.sources.jawOpen==="lip","lip owns active jaw");if(a.values.blinkL>.5&&a.values.jawOpen>.5)overlap++;}
  peak=Math.max(peak,a.values.blinkL);
 }
 mc(peak===1&&overlap>0&&gaps>0,"simultaneous face layers");
 mc(JSON.stringify(skeleton.forward(pose,root))===JSON.stringify(before),"skeletal pose untouched");
 console.log("A10h composite face fixture",JSON.stringify({profile,fps,peakBlink:peak,simultaneousFrames:overlap,gaps}));
}
const reduced=mixFaceChannels({available:["blinkL"],base:{jawOpen:.3},blink:{blinkL:.8},lip:{lipRound:.5}});
mc(reduced.unsupported.length===2&&reduced.values.blinkL===.8,"explicit unsupported capabilities");
for(const s of [{available:["bad"]},{available:["jawOpen","jawOpen"]},{available:["jawOpen"],blink:{jawOpen:.4}},{available:["blinkL"],lip:{blinkL:.4}},{available:["jawOpen"],base:{jawOpen:NaN}},{available:["jawOpen"],smileConflictWeight:2}]){
 assert.throws(()=>mixFaceChannels(s));mixChecks++;
}
console.log("A10h composite face assertions:",mixChecks);
