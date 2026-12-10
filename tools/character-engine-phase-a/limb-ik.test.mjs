import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
function verifyIK(make){
 const m=make(),{len,sub,add,scale,dot,rotate,solveTwoLink}=m;let n=0,max=0;
 const check=(v,msg)=>{if(!v)throw Error(msg);n++;};
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,origin=[.1,-.2,.3],dir=[Math.cos(t)*.8,Math.sin(t)*.8,.6],target=add(origin,scale(dir,.15+(i%60)*.012)),pole=add(origin,[.1,1,-.2]),a=.5,b=.4,r=solveTwoLink({origin,target,pole,lengths:[a,b]});
  const e=Math.max(Math.abs(len(sub(r.mid,origin))-a),Math.abs(len(sub(r.end,r.mid))-b));max=Math.max(max,e);
  check(e<1e-9,"lengths");check(r.residual<1e-9&&r.reachable,"reach");
  check(dot(sub(r.mid,origin),r.bendDirection)>0,"pole side");
  const mirror=v=>[-v[0],v[1],v[2]],s=solveTwoLink({origin:mirror(origin),target:mirror(target),pole:mirror(pole),lengths:[a,b]});
  check(len(sub(s.mid,mirror(r.mid)))<1e-9,"mirror");
  const q=m.aim(dir,scale(dir,-1));check(len(sub(rotate(q,dir),scale(dir,-1)))<1e-8,"antipodal");
 }
 const far=solveTwoLink({origin:[0,0,0],target:[3,0,0],pole:[0,1,0],lengths:[.5,.4]});
 check(!far.reachable&&Math.abs(far.residual-2.1)<1e-9,"unreachable far");
 const near=solveTwoLink({origin:[0,0,0],target:[0,0,0],pole:[0,1,0],lengths:[.5,.2]});
 check(!near.reachable&&Math.abs(near.residual-.3)<1e-9,"unreachable near");
 const fold=solveTwoLink({origin:[0,0,0],target:[0,0,0],pole:[0,1,0],lengths:[.5,.5]});
 check(fold.reachable&&fold.singular&&len(fold.end)<1e-9&&Math.abs(len(fold.mid)-.5)<1e-9,"equal folded");
 const col=solveTwoLink({origin:[0,0,0],target:[.5,0,0],pole:[1,0,0],previousMid:[.2,0,1],lengths:[.5,.4]});
 check(col.poleFallback&&col.mid[2]>0,"prior bend");
 return {checks:n,maxLengthError:max};
}
const pure=verifyIK(ikMath),m=ikMath();let n=pure.checks,max=0;
const check=(v,msg)=>{assert.ok(v,msg);n++;};
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),ik=createLimbIK(def,s,m),root=[.3,.2,-.4],q=[0,Math.sin(.3),0,Math.cos(.3)],pose={root:q,index2L:[0,0,.3,Math.sqrt(.91)]},w=s.forward(pose,root);
 for(const side of ['L','R'])for(const limb of ['arm','leg']){
  const a=(limb==='arm'?'upperArm':'thigh')+side,b=(limb==='arm'?'forearm':'shin')+side,c=(limb==='arm'?'hand':'foot')+side;
  const l=m.len(m.sub(w[b].position,w[a].position))+m.len(m.sub(w[c].position,w[b].position));
  for(let i=0;i<24;i++){
   const t=i*Math.PI/12,dir=[Math.cos(t)*.8,-.6,Math.sin(t)*.8],target=m.add(w[a].position,m.scale(dir,l*.72)),pole=m.add(w[a].position,[.1,.4,1]);
   const r=ik.solve({side,limb,target,pole,pose,root,endRotation:[0,0,0,1]});
   max=Math.max(max,r.geometricResidual);
   check(r.reachable&&r.targetResidual<1e-7,'world target '+id);
   check(r.geometricResidual<1e-7,'FK reconstruction');
   check(r.pose.index2L===pose.index2L,'preserve other channels');
   const f=s.forward(r.pose,root);
   check(Math.abs(f[c].rotation[3])>1-1e-9,'end orientation');
   for(const j of def.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(f[j.id].position,f[j.parent].position))-m.len(j.offset))<1e-8,'bone length');
  }
  const far=ik.solve({side,limb,target:m.add(w[a].position,[10,10,10]),pole:[0,1,0],pose,root});
  check(!far.reachable&&far.geometricResidual<1e-7&&far.targetResidual>1,'unreachable');
 }
}
console.log('A03a checks:',n,'max FK residual m:',max,'pure:',pure);
