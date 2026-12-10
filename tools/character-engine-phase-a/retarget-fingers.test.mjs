import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {fingerRetargetMath,createFingerRetargeter} from './retarget-fingers.mjs';
function verifyFingerTargets(make){
 const m={sub:(a,b)=>a.map((x,i)=>x-b[i]),add:(a,b)=>a.map((x,i)=>x+b[i]),scale:(a,k)=>a.map(x=>x*k),len:a=>Math.hypot(...a),qnorm:q=>q,mul:(a,b)=>a,inv:q=>q,rotate:(q,v)=>v};
 const g=make(m);let n=0;
 const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<=360;i++){
  const t=i*Math.PI/180,a=[Math.cos(t),Math.sin(t),0],b=[0,0,1],c=[0,1,0],s=[{a:[0,0,0],b:a},{a,b:m.add(a,b)},{a:m.add(a,b),b:m.add(m.add(a,b),c)}],v=[{a:[1,2,3],b:[2,2,3]},{a:[2,2,3],b:[4,2,3]},{a:[4,2,3],b:[7,2,3]}];
  const r=g.targetSegments(s,v,[0,0,0,1],[0,0,0,1]);
  for(let j=0;j<3;j++)check(Math.abs(m.len(m.sub(r.points[j+1],r.points[j]))-(j+1))<1e-9,"segment length");
  check(m.len(m.sub(r.tip,m.add([1,2,3],m.add(a,m.add(m.scale(b,2),m.scale(c,3))))))<1e-9,"tip");
 }
 return n;
}
const m=ikMath(),math=fingerRetargetMath(m),geo=handGeometryMath();let n=verifyFingerTargets(fingerRetargetMath);const check=(v,s)=>{assert.ok(v,s);n++;};
for(const source of ['male','female','usagi'])for(const target of ['male','female','usagi']){
 const a=createProfile(source),b=createProfile(target),s=createSkeleton(a),t=createSkeleton(b),sc=createHandControls(source),tc=createHandControls(target),sg=createFingerSolver(a,s,sc,geo),tg=createFingerSolver(b,t,tc,geo),r=createFingerRetargeter({sourceSkeleton:s,targetSkeleton:t,sourceGeometry:sg,targetGeometry:tg,targetControls:tc,math,m});
 for(const side of ['L','R']){
  const sourcePose=sc.pose(side,{digits:{index:[[30,5,3],[42,0,0],[25,0,0]],thumb:[[20,-10,5],[25,0,0],[30,0,0]]}}).joints;
  const keep=tc.pose(side,{digits:{middle:[[20,0,0],[20,0,0],[10,0,0]]}}).joints;
  const targetPose={...keep,...tc.pose(side,{digits:{index:[[10,0,0],[20,0,0],[15,0,0]],thumb:[[10,0,0],[15,0,0],[10,0,0]]}}).joints};
  const result=r.solve({side,sourcePose,targetPose,active:['index','thumb'],iterations:12,collisionWeight:0});
  check(result.cost<=result.initialCost+1e-9,'monotone objective');check(result.after.maxPenetration<=result.before.maxPenetration+1e-8,'proxy cap');
  check(result.pose['middle2'+side]===keep['middle2'+side],'inactive finger preserved');
  check(!result.meshVerified&&!result.contactVerified,'scope');
  for(const f of ['thumb','index'])for(let k=1;k<=3;k++){
   const fit=math.fit(side,f,k,sourcePose[f+k+side],tc);
   check(fit.error<1e-6,'controller fit');
   const v=math.fit(side,f,k,result.pose[f+k+side],tc);check(v.error<1e-6,'target limit fit');
  }
  assert.throws(()=>r.solve({side,sourcePose:{},targetPose,active:['index']}));n++;
 }
}
console.log('A07c finger retarget assertions:',n);
