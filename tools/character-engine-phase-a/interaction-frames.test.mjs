import assert from 'node:assert/strict';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
function verifyFrames(make){
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,t)=>a.map(x=>x*t),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a),finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),qnorm=q=>{if(!finite(q,4)||len(q)<1e-12)throw Error("bad q");return scale(q,1/len(q));},mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],inv=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
 const m={add,sub,scale,dot,len,finite,qnorm,mul,inv,rotate},f=make(m);let n=0,max=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<720;i++){
  const t=i*Math.PI/360,object={position:[Math.sin(t),.5,Math.cos(t)],rotation:[0,Math.sin(t/2),0,Math.cos(t/2)]},anchor={position:[.1,.2,.3],rotation:[Math.sin(t/4),0,0,Math.cos(t/4)]},offset={position:[.03,-.02,.08],rotation:[0,0,Math.sin(t/6),Math.cos(t/6)]};
  const r=f.resolve({object,anchor,effectorOffset:offset,approachDistance:.15}),err=f.measure(r.goal,offset,r.contact);max=Math.max(max,err.positionM);
  check(err.positionM<1e-12,"contact point");check(err.rotationDeg<1e-9,"contact orientation");
  check(Math.abs(len(sub(r.approach.position,r.goal.position))-.15)<1e-12,"approach distance");
  check(len(sub(f.compose(object,f.inverse(object)).position,[0,0,0]))<1e-12,"inverse");
  check(Math.abs(len(r.normal)-1)<1e-12,"unit normal");
 }
 return {assertions:n,maxPositionErrorM:max};
}
let n=verifyFrames(createInteractionFrames).assertions;const m=ikMath(),f=createInteractionFrames(m),check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),ik=createLimbIK(d,s,m),world=s.forward({}),I=[0,0,0,1];
 for(const side of ['L','R']){
  const hand=world['hand'+side],offset={position:[(side==='L'?1:-1)*d.proportions.palm*.5,0,0],rotation:I},object=f.compose(hand,offset),r=f.resolve({object,anchor:{position:[0,0,0],rotation:I},effectorOffset:offset,approachDistance:.1});
  const solve=ik.solve({side,limb:'arm',target:r.goal.position,pole:m.add(world['forearm'+side].position,[0,0,.2]),endRotation:r.goal.rotation});
  const actual=s.forward(solve.pose)['hand'+side],error=f.measure(actual,offset,r.contact);
  check(error.positionM<1e-8&&error.rotationDeg<1e-5,'reachable object contact frame');check(!r.contactVerified&&!r.meshVerified,'scope');
 }
}
console.log('A09a interaction frame assertions:',n);
