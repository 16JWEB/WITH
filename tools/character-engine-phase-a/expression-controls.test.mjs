import assert from 'node:assert/strict';
import {normalizeExpression,solveEyeGaze,boundedChannelStep,createFaceTemporalControl} from './expression-controls.mjs';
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
