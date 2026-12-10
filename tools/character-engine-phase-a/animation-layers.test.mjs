import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {ikMath} from './limb-ik.mjs';
import {createBodyMask} from './body-mask.mjs';
import {createAnimationLayers} from './animation-layers.mjs';
function verifyLayers(make){
 const q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)],deg=a=>2*Math.atan2(a[2],a[3])*180/Math.PI;
 const m={finite:(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),qnorm:a=>{if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite)||Math.hypot(...a)<1e-12)throw Error("bad q");return a.map(v=>v/Math.hypot(...a));},mul:(a,b)=>q(deg(a)+deg(b)),inv:a=>q(-deg(a))};
 const interp={slerp:(a,b,t)=>q(deg(a)+(deg(b)-deg(a))*t),lerp:(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)};
 const e=make({order:["arm","leg","digit"]},m,interp),frame=(d,x=0)=>({pose:{arm:q(d),leg:q(d),digit:q(d)},root:[x,0,0]}),base=frame(0);let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<=360;i++){
  const w=i/360,low={id:"walk",priority:0,mode:"override",weight:1,mask:{arm:1,leg:1},frame:frame(20,2),rootWeight:1},high={id:"wave",priority:10,mode:"override",weight:w,mask:{arm:1},frame:frame(60)},add={id:"accent",priority:20,mode:"additive",weight:w,mask:{arm:1,digit:1},frame:frame(30),reference:frame(10)};
  const r=e.compose(base,{layers:[add,high,low],protectedJoints:["digit"]});
  check(Math.abs(deg(r.pose.arm)-(20+60*w))<1e-9,"ordered override and additive");
  check(Math.abs(deg(r.pose.leg)-20)<1e-9,"independent lower");
  check(Math.abs(deg(r.pose.digit))<1e-9,"protected digit");
  check(r.root[0]===2&&r.rootOwner==="walk","single root");
  check(r.owners.arm.map(x=>x.id).join()==="walk,wave,accent"||w===0&&r.owners.arm.length===1,"ownership trace");
  const other=e.compose(base,{layers:[low,high,add],protectedJoints:["digit"]});check(Math.abs(deg(other.pose.arm)-deg(r.pose.arm))<1e-9,"input order invariant");
 }
 return n;
}
let n=verifyLayers(createAnimationLayers);const m=ikMath(),interp=motionInterpolation(),check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),mask=createBodyMask(d,s,interp),engine=createAnimationLayers(s,m,interp),rest=Object.fromEntries(s.order.map(j=>[j,q(0)]));
 const base={pose:rest,root:[0,0,0]},walk={id:'walk',priority:0,mode:'override',weight:1,rootWeight:1,mask:mask.compile({groups:['lower']}),frame:{pose:{...rest,thighL:q(25)},root:[.1,0,0]}},wave={id:'wave',priority:10,mode:'override',weight:1,mask:mask.compile({groups:['armL']}),frame:{pose:{...rest,upperArmL:q(45),index2L:q(30)},root:[2,0,0]}},accent={id:'accent',priority:20,mode:'additive',weight:.5,mask:mask.compile({include:['upperArmL','index2L']}),frame:{pose:{...rest,upperArmL:q(20),index2L:q(20)},root:[0,0,0]},reference:base};
 const v=engine.compose(base,{layers:[accent,wave,walk],protectedJoints:['index2L']});
 check(Math.abs(v.pose.upperArmL[2]-q(55)[2])<1e-9,'additive accent');
 check(Math.abs(v.pose.index2L[2])<1e-9,'protected base joint');
 check(Math.abs(v.pose.thighL[2]-q(25)[2])<1e-9&&v.root[0]===.1,'locomotion retained');
 const w=s.forward(v.pose,v.root);
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(w[j.id].position,w[j.parent].position))-m.len(j.offset))<1e-8,'native length');
 assert.throws(()=>engine.compose(base,{layers:[walk,{...wave,rootWeight:1}]}));n++;
 const sparse={...wave,frame:{...wave.frame,pose:{...wave.frame.pose}}};delete sparse.frame.pose.index2L;
 assert.throws(()=>engine.compose(base,{layers:[sparse]}));n++;
 check(engine.compose(base,{layers:[sparse],missingPolicy:'preserve-base'}).reports[0].missing.includes('index2L'),'explicit missing');
 check(!v.meshVerified&&!v.contactVerified&&!v.jointLimitsVerified,'scope');
}
console.log('A08d layer assertions:',n);
