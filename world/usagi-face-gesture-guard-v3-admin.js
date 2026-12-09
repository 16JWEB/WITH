// Stage 5-3: stable, visible cheek-side hand placement. Admin only.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function createFaceGestureGuardV3(T,{rig,limbs,bodyClearance}){
 const down=new T.Vector3(0,-1,0),front=new T.Vector3(0,0,1),v=new T.Vector3(),inv=new T.Matrix4(),cache=new WeakMap(),rests=new Map(limbs.map(l=>[l,l.arm.group.position.clone()]));
 function reset(){for(const [l,p] of rests)l.arm.group.position.copy(p);}
 function inspect(l){
  const part=l.arm,skin=part.skin,g=skin.geometry;let ids=cache.get(g);
  if(!ids){ids=[...new Set(g.index.array)].filter(i=>g.attributes.position.getY(i)<-.30);cache.set(g,ids);}
  rig.updateMatrixWorld(true);skin.updateMatrixWorld(true);inv.copy(rig.matrixWorld).invert();
  let max=0,fingerMax=0,sum=0,fingers=0,visible=0,meanY=0,meanZ=0;
  for(const i of ids){skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld).applyMatrix4(inv);const depth=bodyClearance(v.x,v.y,v.z,0),d=Math.max(0,depth);max=Math.max(max,d);sum+=d*d;if(i>=777){fingerMax=Math.max(fingerMax,d);fingers++;if(depth<-.008)visible++;meanY+=v.y;meanZ+=v.z;}}
  return {max,fingerMax,sum,count:ids.length,fingers,visible,meanY:fingers?meanY/fingers:0,meanZ:fingers?meanZ/fingers:0};
 }
 function solve(l,goal,palm,twist=0){
  const b=l.arm.bones,root=l.arm.group.position,a=-b[1].position.y,c=-b[2].position.y;
  const delta=goal.clone().sub(root),d=clamp(delta.length(),Math.abs(a-c)+.0001,a+c-.0001),axis=delta.normalize(),pole=new T.Vector3(l.side,.12,.30);
  pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const x=(a*a-c*c+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x)),elbow=axis.clone().multiplyScalar(x).addScaledVector(pole,h),end=axis.multiplyScalar(d);
  const q1=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize()),q2=new T.Quaternion().setFromUnitVectors(down,end.sub(elbow).normalize());
  // Keep the local +Z finger-patch surface facing the viewer instead of allowing
  // a shortest-arc 180-degree wrist turn to hide it on the back of the paw.
  const yy=palm.clone().normalize().negate(),zz=front.clone().addScaledVector(yy,-front.dot(yy)).normalize(),xx=yy.clone().cross(zz).normalize();
  const q3=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xx,yy,zz)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),twist));
  return [q1,q1.clone().invert().multiply(q2),q2.clone().invert().multiply(q3)];
 }
 function apply(l,amount,okAccent=0){
  const part=l.arm,rest=rests.get(l),base=part.bones.map(b=>b.quaternion.clone()),before=inspect(l),u=smooth(amount/.80);
  if(u<1e-7)return {before:before.max,after:before.max,samples:before.count,fingerDepth:before.fingerMax,fingerVisible:0,meanY:0,meanZ:0,anchorShift:0};
  // Embedded shoulder glide, at most .22 model units; the root must stay inside the body.
  part.group.position.copy(rest).add(new T.Vector3(l.side*.065,.19,.085).multiplyScalar(u));
  if(bodyClearance(...part.group.position.toArray(),0)<.022)part.group.position.copy(rest);
  const candidates=[[1.05,1.20,.52],[1.10,1.22,.50],[1.08,1.18,.58],[1.14,1.20,.55],[1.01,1.24,.53],[1.01,1.17,.38],[1.04,1.13,.43],[.98,1.20,.43],[1.08,1.13,.35],[1.17,1.13,.42],[1.13,1.13,.50],[.99,1.27,.42],[1.02,1.28,.35],[1.04,1.24,.44],[1.09,1.24,.36],[.94,1.32,.34],[.96,1.31,.40],[1.00,1.31,.30],[1.08,1.24,.64],[1.14,1.24,.68],[1.20,1.20,.62],[1.23,1.16,.58],[1.04,1.29,.62],[1.12,1.30,.58],[1.22,1.24,.50],[1.18,1.28,.55]];
  const variants=[];
  // Higher cheek-side targets provide clearance without lowering the paw.
  candidates.push([1.16,1.34,.68],[1.22,1.34,.66],[1.26,1.30,.72],[1.10,1.38,.72],[1.20,1.38,.58],[1.28,1.24,.75]);
  for(const [x,y,z] of candidates){
   const target=solve(l,new T.Vector3(l.side*x,y+.035,z),new T.Vector3(l.side*.24,.96,.25),-l.side*.90*okAccent);
   const qs=target.map((q,i)=>base[i].clone().slerp(q,u));
   part.bones.forEach((b,i)=>b.quaternion.copy(qs[i]));const m=inspect(l);
   const cost=3500*m.fingerMax*m.fingerMax+4*m.max*m.max+m.sum*.04+.02*(1-(m.fingers?m.visible/m.fingers:0))+40*Math.max(0,1.25-m.meanY)**2;
   variants.push({qs,m,cost});
  }
  // Continuous soft-min blend avoids winner changes producing a wrist snap.
  const best=Math.min(...variants.map(v=>v.cost)),out=variants[0].qs.map(q=>q.clone());let wsum=0;
  for(const v of variants){const w=Math.exp(-Math.min(60,(v.cost-best)*90));if(wsum===0)out.forEach((q,i)=>q.copy(v.qs[i]));else out.forEach((q,i)=>q.slerp(v.qs[i],w/(wsum+w)));wsum+=w;}
  part.bones.forEach((b,i)=>b.quaternion.copy(out[i]));let after=inspect(l);
  // Soft averaging can reintroduce penetration even when a candidate is clear.
  // Prefer a clearance-safe solution only when the blended pose fails the existing gate.
  if(after.fingerMax>=.003 || after.meanY<=1.15){
   // Refine the best measured candidates in wrist orientation and target space.
   const seeds=variants.slice().sort((a,b)=>a.cost-b.cost).slice(0,3);
   for(const seed of seeds){
    for(const pitch of [-.24,.24])for(const yaw of [-.28,0,.28]){
     const qs=seed.qs.map(q=>q.clone());
     qs[2].multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0)));
     part.bones.forEach((b,i)=>b.quaternion.copy(qs[i]));const m=inspect(l);
     const cost=3500*m.fingerMax*m.fingerMax+4*m.max*m.max+m.sum*.04+.02*(1-m.visible/Math.max(1,m.fingers))+40*Math.max(0,1.25-m.meanY)**2;
     variants.push({qs,m,cost});
    }
   }
   // Wrist-only refinement cannot raise the wrist center. Refine the IK
   // target itself and evaluate the final blended skinned vertices.
   for(const dx of [.08,.18])for(const dy of [.10,.22])for(const dz of [.10,.24]){
    const target=solve(l,new T.Vector3(l.side*(1.04+dx),1.24+dy,.48+dz),new T.Vector3(l.side*.32,.94,.18),-l.side*.90*okAccent);
    const qs=target.map((q,i)=>base[i].clone().slerp(q,u));
    part.bones.forEach((b,i)=>b.quaternion.copy(qs[i]));const m=inspect(l);
    const cost=3500*m.fingerMax*m.fingerMax+4*m.max*m.max+m.sum*.04+.02*(1-m.visible/Math.max(1,m.fingers))+40*Math.max(0,1.25-m.meanY)**2;
    variants.push({qs,m,cost});
   }
   part.bones.forEach((b,i)=>b.quaternion.copy(out[i]));after=inspect(l);
   // Project the actual skinned pose onto the clearance/height constraints.
   // Unlike target sampling, this operates on final joint rotations after blending.
   const penalty=m=>Math.pow(Math.max(0,m.fingerMax-.0015),2)*10000+Math.pow(Math.max(0,1.17-m.meanY),2)*200+Math.pow(Math.max(0,.70-m.visible/Math.max(1,m.fingers)),2)*10;
   // Start projection from the best measured constraint violation, not the
   // blended pose alone. Preserve the original as a candidate.
   const seed=variants.reduce((best,v)=>penalty(v.m)<penalty(best.m)?v:best,{qs:out,m:after});
   let current=seed.qs.map(q=>q.clone()),metric=seed.m;
   for(const step of [.24,.12,.06,.03]){
    for(let pass=0;pass<2;pass++){
     let winner=current,wm=metric,score=penalty(metric);
     for(let j=0;j<3;j++)for(const axis of [new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(0,0,1)])for(const sign of [-1,1]){
      const qs=current.map(q=>q.clone());qs[j].multiply(new T.Quaternion().setFromAxisAngle(axis,sign*step));
      part.bones.forEach((b,i)=>b.quaternion.copy(qs[i]));const m=inspect(l),p=penalty(m);
      if(p<score-1e-9 && m.max<=Math.max(before.max,.13)){winner=qs;wm=m;score=p;}
     }
     current=winner;metric=wm;
     if(score<1e-9)break;
    }
    if(penalty(metric)<1e-9)break;
   }
   variants.push({qs:current,m:metric,cost:3500*metric.fingerMax**2+4*metric.max**2+metric.sum*.04+.02*(1-metric.visible/Math.max(1,metric.fingers))+40*Math.max(0,1.25-metric.meanY)**2});
   part.bones.forEach((b,i)=>b.quaternion.copy(out[i]));after=inspect(l);
   const safe=variants.filter(v=>v.m.fingerMax<.002&&v.m.visible/Math.max(1,v.m.fingers)>.65&&v.m.meanY>1.15).sort((a,b)=>a.cost-b.cost)[0];
   if(!safe && penalty(metric)<penalty(after) && metric.max<=Math.max(before.max,.13)){part.bones.forEach((b,i)=>b.quaternion.copy(current[i]));after=inspect(l);}
   if(safe){const blend=out.map(q=>q.clone());for(let k=1;k<=8;k++){part.bones.forEach((b,i)=>b.quaternion.copy(blend[i]).slerp(safe.qs[i],k/8));after=inspect(l);if(after.fingerMax<.002 && after.meanY>1.15 && after.visible/Math.max(1,after.fingers)>.65)break;}}
  }
  // Fade the constraint correction in with gesture activation, rather than
  // switching to a fully projected pose at the first nonzero gesture frame.
  const correctionWeight=smooth(u/.65);
  if(correctionWeight<1){
   part.bones.forEach((b,i)=>{const corrected=b.quaternion.clone();b.quaternion.copy(out[i]).slerp(corrected,correctionWeight);});
   after=inspect(l);
  }
  // When the digits retract, the finger metrics become undefined (zero).
  // Fade the entire cheek reach back to the authored arm pose before that
  // topology transition, rather than allowing the candidate solver to snap.
  const release=smooth(amount/.55);
  if(release<1){
   part.bones.forEach((b,i)=>{const corrected=b.quaternion.clone();b.quaternion.copy(base[i]).slerp(corrected,release);});
   part.group.position.lerp(rest,1-release);
   after=inspect(l);
  }
  return {before:before.max,after:after.max,samples:after.count,fingerDepth:after.fingerMax,fingerVisible:after.fingers?after.visible/after.fingers:0,meanY:after.meanY,meanZ:after.meanZ,anchorShift:part.group.position.distanceTo(rest)};
 }
 return {apply,inspect,reset};
}
