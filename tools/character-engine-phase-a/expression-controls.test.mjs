import assert from 'node:assert/strict';
import {normalizeExpression,solveEyeGaze} from './expression-controls.mjs';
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
