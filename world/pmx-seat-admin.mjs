// Native PMX sitting pose for administrator previews.
export function createPmxSeat(T,{mesh,group}){
 const byName=new Map(mesh.skeleton.bones.map(b=>[b.name,b])),get=n=>{const b=byName.get(n);if(!b)throw Error('seat bone missing '+n);return b;};
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),hips=get('下半身');
 const sides=['左','右'].map((s,i)=>({sign:i===0?1:-1,thigh:get(s+'足D'),shin:get(s+'ひざD'),foot:get(s+'足首D'),toe:get(s+'足先EX'),arm:get(s+'腕'),elbow:get(s+'ひじ'),hand:get(s+'手首')}));
 mesh.updateWorldMatrix(true,true);const point=b=>mesh.worldToLocal(b.getWorldPosition(V())),front=Math.sign(sides.reduce((n,s)=>n+point(s.toe).sub(point(s.foot)).z,0))||1;
 const axis=(a,b)=>b.getWorldPosition(V()).sub(a.getWorldPosition(V())).normalize().applyQuaternion(a.getWorldQuaternion(Q()).invert());
 for(const s of sides){s.a=axis(s.thigh,s.shin);s.b=axis(s.shin,s.foot);s.c=axis(s.foot,s.toe);s.d=axis(s.arm,s.elbow);s.e=axis(s.elbow,s.hand);}
 const baseY=group.position.y,rest=new Map(mesh.skeleton.bones.map(b=>[b,b.quaternion.clone()]));
 // Identify the rear pelvis and upper thigh surface in the original mesh,
 // not a guessed hip-joint offset. Reject lower legs, arms and tail geometry.
 const g=mesh.geometry.attributes.position,indices=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight;
 const center=point(sides[0].thigh).add(point(sides[1].thigh)).multiplyScalar(.5);
 const leg=sides.reduce((n,s)=>n+point(s.thigh).distanceTo(point(s.shin)),0)/2;
 const halfWidth=Math.abs(point(sides[0].thigh).x-point(sides[1].thigh).x)/2;
 const hipBones=new Set(mesh.skeleton.bones.map((b,i)=>({b,i})).filter(({b})=>b===hips||sides.some(s=>s.thigh===b)||/^(?:腰|[左右]足(?:D)?|[左右]足補助|[左右]尻)/.test(b.name)&&!/(?:首|先|IK|ＩＫ)/i.test(b.name)).map(x=>x.i));
 const candidates=[],loose=[],v=V();
 for(let i=0;i<g.count;i++){
  v.fromBufferAttribute(g,i);
  const rear=(v.z-center.z)*front;
  if(v.y<center.y-leg*.55||v.y>center.y+leg*.28||Math.abs(v.x-center.x)>halfWidth+leg*.38||rear<-leg*.72||rear>leg*.14)continue;
  loose.push(i);
  let weight=0;if(indices&&weights)for(let k=0;k<4;k++)if(hipBones.has(indices.getComponent(i,k)))weight+=weights.getComponent(i,k);
  if(weight>=.42)candidates.push(i);
 }
 const supportVertices=candidates.length>=12?candidates:loose;
 let cachedContact=null,lastContact=null;
 function measureContact(){
  group.updateMatrixWorld(true);mesh.skeleton.update();
  const hip=point(sides[0].thigh).add(point(sides[1].thigh)).multiplyScalar(.5);
  const ys=[];
  for(const i of supportVertices){
   mesh.applyBoneTransform(i,v.fromBufferAttribute(g,i));
   const z=(v.z-hip.z)*front;
   if(z<-leg*.72||z>leg*.32||Math.abs(v.x-hip.x)>halfWidth+leg*.43)continue;
   mesh.localToWorld(v);group.worldToLocal(v);ys.push(v.y);
  }
  if(ys.length<8)return null;
  ys.sort((a,b)=>a-b);
  // A low percentile avoids a single stray clothing vertex dictating height.
  return {y:ys[Math.floor((ys.length-1)*.02)],count:ys.length};
 }
 function aim(b,a,v,t){b.updateWorldMatrix(true,false);const d=v.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());b.quaternion.slerp(b.quaternion.clone().multiply(Q().setFromUnitVectors(a,d)),t).normalize();b.updateWorldMatrix(false,true);}
 function pose(t){
  for(const [b,q] of rest)b.quaternion.copy(q);group.position.y=baseY;group.updateMatrixWorld(true);
  for(const s of sides){aim(s.thigh,s.a,V().set(s.sign*.10,-.06,front),t);aim(s.shin,s.b,V().set(s.sign*.04,-1,front*.13),t);aim(s.foot,s.c,V().set(0,-.08,front),t);aim(s.arm,s.d,V().set(s.sign*.13,-1,front*.22),1);aim(s.elbow,s.e,V().set(s.sign*.05,-.45,front*.72),t);}
  group.updateMatrixWorld(true);
 }
 function apply(progress,height){
  const t=T.MathUtils.clamp(Number(progress)||0,0,1);height=Number(height)||0;
  group.parent?.updateWorldMatrix(true,false);
  // Compute the actual seated underside once in avatar space, independent
  // of bench height, player position or the length of the dangling feet.
  if(!cachedContact){
   pose(1);cachedContact=measureContact();
  }
  pose(t);
  const scale=group.parent?.getWorldScale(V()).y||1;
  const ground=group.parent?.getWorldPosition(V()).y??group.getWorldPosition(V()).y;
  const seatedY=cachedContact?group.localToWorld(V().set(0,cachedContact.y,0)).y:
   hips.getWorldPosition(V()).y-T.MathUtils.clamp(leg*group.getWorldScale(V()).y*.40,.25,.34);
  const target=ground+height+.012;
  group.position.y=baseY+(target-seatedY)*t/scale;
  group.updateMatrixWorld(true);
  lastContact={method:cachedContact?'mesh-surface':'pelvis-fallback',vertices:cachedContact?.count||0,seatTop:ground+height,contactY:cachedContact?group.localToWorld(V().set(0,cachedContact.y,0)).y:null};
 }
 return {apply,get contact(){return lastContact;} };
}
