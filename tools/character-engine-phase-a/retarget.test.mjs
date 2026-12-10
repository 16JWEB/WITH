import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {retargetMath,createRetargeter} from './retarget.mjs';
function verifyRetarget(make){
 const m=make(),aa=(a,t)=>[...a.map(v=>v*Math.sin(t/2)),Math.cos(t/2)],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 let n=0,max=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,source=aa([0,1,0],t),target=aa([1,0,0],t*.7),q=aa([0,0,1],t*.5),b=m.basis(source,target),converted=m.convert(q,b);
  const v=[.3,.5,-.1],expected=m.rotate(source,m.rotate(q,m.rotate(m.inv(source),v))),actual=m.rotate(target,m.rotate(converted,m.rotate(m.inv(target),v))),e=dist(expected,actual);
  max=Math.max(max,e);check(e<1e-9,"world rest-axis displacement");
  check(Math.abs(Math.hypot(...converted)-1)<1e-9,"unit rotation");
  const round=m.convert(converted,m.basis(target,source));check(Math.abs(Math.abs(round.reduce((s,x,j)=>s+x*q[j],0))-1)<1e-9,"roundtrip");
  const identity=m.convert([0,0,0,1],b);check(Math.abs(Math.abs(identity[3])-1)<1e-9,"rest preserved");
  check(dist(m.rotate(converted,v),m.rotate(m.convert(q.map(x=>-x),b),v))<1e-9,"sign invariant");
 }
 return {checks:n,maxVectorError:max};
}
const pure=verifyRetarget(retargetMath),m=retargetMath();let n=pure.checks;const check=(v,s)=>{assert.ok(v,s);n++;},dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])),q=(a,t)=>[...a.map(v=>v*Math.sin(t/2)),Math.cos(t/2)];
for(const source of ['male','female','usagi'])for(const target of ['male','female','usagi']){
 const a=createProfile(source),b=createProfile(target),s=createSkeleton(a),t=createSkeleton(b);
 const ids=new Set(b.joints.map(j=>j.id)),mapping=a.joints.filter(j=>ids.has(j.id)).map(j=>({source:j.id,target:j.id}));
 const scale=(b.proportions.thigh+b.proportions.shin)/(a.proportions.thigh+a.proportions.shin),r=createRetargeter(a,b,s,t,m,{mapping,rootScale:[scale,scale,scale]});
 const p={pelvis:q([0,1,0],.4),upperArmL:q([0,0,1],.7),index2L:q([0,0,1],-.4),index2R:q([0,0,1],.5)},out=r.pose(p,[.2,.1,-.3]),w=t.forward(out.pose,out.root);
 check(dist(out.root,[.2*scale,.1*scale,-.3*scale])<1e-9,'explicit locomotion scale');
 for(const j of b.joints.filter(j=>j.parent!==null))check(Math.abs(dist(w[j.id].position,w[j.parent].position)-Math.hypot(...j.offset))<1e-9,'target bone length');
 check(Math.abs(m.convert(p.index2L,[0,0,0,1])[2]-out.pose.index2L[2])<1e-9,'left independent finger');
 check(out.pose.index2R[2]>0&&out.pose.index2L[2]<0,'asymmetric direction');
 check(r.unmappedTarget.length===(target==='usagi'&&source!=='usagi'?8:0),'extension mapping');
 const sample=value=>({value,kind:'authored',confidence:null,sourceId:'fixture'}),ss=createMotionSchema(s),ts=createMotionSchema(t);
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:source,clipId:'fixture',category:'generic',sources:[{id:'fixture',kind:'synthetic',reference:'fixture',method:'generated',license:'project-authored'}],frames:[{time:0,root:sample([.2,.1,-.3]),joints:{index2L:sample(p.index2L)},contacts:{footL:sample('planted')}}]};
 const x=r.clip(clip,ss,ts,{targetSkeletonId:target});
 check(x.clip.frames[0].joints.index2L.kind==='inferred','retarget derived');
 check(x.clip.frames[0].joints.index2R.kind==='missing','unknown remains missing');
 check(x.clip.frames[0].contacts.footL.kind==='missing','contact not fabricated');
 check(x.diagnostics.observedCoverage===0,'not capture');
}
// Explicitly different nonidentity rest bases, parent chains still equivalent.
const a=createProfile('male'),b=createProfile('male');
b.joints=b.joints.map(j=>({...j,rest:j.id==='upperArmL'?q([1,0,0],.8):j.id==='forearmL'?q([0,1,0],.4):j.rest}));
const s=createSkeleton(a),t=createSkeleton(b),mapping=a.joints.map(j=>({source:j.id,target:j.id})),r=createRetargeter(a,b,s,t,m,{mapping});
const p={upperArmL:q([0,0,1],.7),forearmL:q([0,1,0],-.6),index2L:q([1,0,0],.2)},out=r.pose(p),S=s.forward(p),T=t.forward(out.pose),Sr=s.forward(),Tr=t.forward();
for(const j of s.order){
 const x=m.mul(S[j].rotation,m.inv(Sr[j].rotation)),y=m.mul(T[j].rotation,m.inv(Tr[j].rotation));
 check(Math.abs(Math.abs(x.reduce((z,v,i)=>z+v*y[i],0))-1)<1e-9,'world rest-relative orientation');
}
assert.throws(()=>createRetargeter(a,b,s,t,m,{mapping:[{source:'upperArmL',target:'upperArmL'}]}));n++;
console.log('A07a retarget assertions:',n,'pure:',pure);
