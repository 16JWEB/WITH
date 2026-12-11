// Native PMX sitting pose for administrator previews.
export function createPmxSeat(T,{mesh,group}){
 const byName=new Map(mesh.skeleton.bones.map(b=>[b.name,b])),get=n=>{const b=byName.get(n);if(!b)throw Error('seat bone missing '+n);return b;};
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),hips=get('下半身');
 const sides=['左','右'].map((s,i)=>({sign:i===0?1:-1,thigh:get(s+'足D'),shin:get(s+'ひざD'),foot:get(s+'足首D'),toe:get(s+'足先EX'),arm:get(s+'腕'),elbow:get(s+'ひじ'),hand:get(s+'手首')}));
 mesh.updateWorldMatrix(true,true);const point=b=>mesh.worldToLocal(b.getWorldPosition(V())),front=Math.sign(sides.reduce((n,s)=>n+point(s.toe).sub(point(s.foot)).z,0))||1;
 const axis=(a,b)=>b.getWorldPosition(V()).sub(a.getWorldPosition(V())).normalize().applyQuaternion(a.getWorldQuaternion(Q()).invert());
 for(const s of sides){s.a=axis(s.thigh,s.shin);s.b=axis(s.shin,s.foot);s.c=axis(s.foot,s.toe);s.d=axis(s.arm,s.elbow);s.e=axis(s.elbow,s.hand);}
 const baseY=group.position.y,rest=new Map(mesh.skeleton.bones.map(b=>[b,b.quaternion.clone()]));
 function aim(b,a,v,t){b.updateWorldMatrix(true,false);const d=v.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());b.quaternion.slerp(b.quaternion.clone().multiply(Q().setFromUnitVectors(a,d)),t).normalize();b.updateWorldMatrix(false,true);}
 function apply(progress,height){
  const t=T.MathUtils.clamp(Number(progress)||0,0,1);height=Math.max(0,Number(height)||0);
  for(const [b,q] of rest)b.quaternion.copy(q);group.position.y=baseY;group.updateMatrixWorld(true);
  for(const s of sides){aim(s.thigh,s.a,V().set(s.sign*.10,-.06,front),t);aim(s.shin,s.b,V().set(s.sign*.04,-1,front*.13),t);aim(s.foot,s.c,V().set(0,-.08,front),t);aim(s.arm,s.d,V().set(s.sign*.13,-1,front*.22),1);aim(s.elbow,s.e,V().set(s.sign*.05,-.45,front*.72),t);}
  group.updateMatrixWorld(true);
  const scale=group.parent?.getWorldScale(V()).y||1,ground=group.parent?.getWorldPosition(V()).y??group.getWorldPosition(V()).y;
  // Lift the seated pelvis above the actual seat top, allowing clearance for
  // the gluteal mesh and clothing. Proportional to the avatar's hip-to-knee length.
  const thighLength=sides.reduce((n,s)=>n+s.thigh.getWorldPosition(V()).distanceTo(s.shin.getWorldPosition(V())),0)/sides.length;
  const clearance=T.MathUtils.clamp(thighLength*.40,.25,.34);
  group.position.y=baseY+(ground+height+clearance-hips.getWorldPosition(V()).y)*t/scale;group.updateMatrixWorld(true);
 }
 return {apply};
}
