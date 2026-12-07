// Stage 5-2: bounded face-side gesture placement, sampled actual distal skin.
// No shoulder detachment: keep the original V3 shoulder anchor.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function createFaceGestureGuard(T,{rig,limbs,bodyClearance}){
 if(typeof bodyClearance!=='function')throw Error('Body profile required');
 const down=new T.Vector3(0,-1,0),v=new T.Vector3(),inv=new T.Matrix4(),cache=new WeakMap();
 function distal(part){const g=part.skin.geometry;let ids=cache.get(g);if(!ids){const used=new Set(g.index.array);ids=[...used].filter(i=>g.attributes.position.getY(i)<-.30&&i%3===0);cache.set(g,ids);}return ids;}
 function inspect(part){
  rig.updateMatrixWorld(true);part.skin.updateMatrixWorld(true);inv.copy(rig.matrixWorld).invert();let max=0,sum=0,count=0;
  for(const i of distal(part)){part.skin.getVertexPosition(i,v).applyMatrix4(part.skin.matrixWorld).applyMatrix4(inv);const d=Math.max(0,bodyClearance(v.x,v.y,v.z,0));max=Math.max(max,d);sum+=d*d;count++;}
  return {max,sum,count};
 }
 function solve(l,goal,blend){
  const b=l.arm.bones,root=l.arm.group.position,a=-b[1].position.y,c=-b[2].position.y;
  const delta=goal.clone().sub(root),d=clamp(delta.length(),Math.abs(a-c)+.0001,a+c-.0001),axis=delta.normalize();
  const pole=new T.Vector3(l.side,.12,.25).addScaledVector(axis,-new T.Vector3(l.side,.12,.25).dot(axis)).normalize();
  const x=(a*a-c*c+d*d)/(2*d),y=Math.sqrt(Math.max(0,a*a-x*x)),elbow=axis.clone().multiplyScalar(x).addScaledVector(pole,y),end=axis.multiplyScalar(d);
  const q1=new T.Quaternion().setFromUnitVectors(down,elbow.clone().normalize()),q2=new T.Quaternion().setFromUnitVectors(down,end.sub(elbow).normalize());
  const palm=new T.Vector3(l.side*.20,.92,.34).normalize(),q3=new T.Quaternion().setFromUnitVectors(down,palm);
  return [q1,q1.clone().invert().multiply(q2),q2.clone().invert().multiply(q3)];
 }
 function apply(l,amount){
  const part=l.arm,base=part.bones.map(b=>b.quaternion.clone()),before=inspect(part),u=smooth(amount);
  if(u<1e-6)return {before:before.max,after:before.max,samples:before.count};
  let best=base,bestCost=Infinity,bestScore=before;
  // A stable set of outer cheek targets; never target the center of the head.
  // Blend into the authored motion during emergence, and choose actual sampled clearance.
  for(const [x,y,z] of [[.99,1.00,.20],[1.03,.99,.26],[.96,.94,.38],[1.08,.92,.20],[1.03,.85,.32]]){
   const q=solve(l,new T.Vector3(l.side*x,y,z),u).map((q,i)=>base[i].clone().slerp(q,u));
   part.bones.forEach((b,i)=>b.quaternion.copy(q[i]));const m=inspect(part);
   const cost=m.sum*4+m.max*m.max*10+.015*Math.hypot(x-1.03,y-1,z-.26)**2;
   if(cost<bestCost){best=q;bestCost=cost;bestScore=m;}
  }
  if(bestScore.max>before.max+.0001&&bestScore.sum>before.sum+.0001){best=base;bestScore=before;}
  part.bones.forEach((b,i)=>b.quaternion.copy(best[i]));rig.updateMatrixWorld(true);
  return {before:before.max,after:bestScore.max,samples:bestScore.count};
 }
 return {apply,inspect};
}
