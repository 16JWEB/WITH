// Leni-only authored locomotion candidate. No extracted joint measurements.
export function createLeniLocomotion(T,{mesh,group}){
 const bones=mesh.skeleton.bones,byName=new Map(bones.map(b=>[b.name,b]));
 const bind=bones.map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
 const baseY=group.position.y;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const get=n=>{const b=byName.get(n);if(!b)throw Error('레니 이동 골격 없음: '+n);return b;};
 const spine=get('上半身'),head=get('頭'),pelvis=get('下半身');
 const sides=['左','右'].map((s,i)=>({d:i===0?1:-1,arm:get(s+'腕'),elbow:get(s+'ひじ'),wrist:get(s+'手首'),thigh:get(s+'足D'),shin:get(s+'ひざD'),foot:get(s+'足首D'),toe:get(s+'足先EX')}));
 const rest=new Map(bind.map(x=>[x.b,x.q]));const e=new T.Euler(0,0,0,'XYZ'),q=Q();
 function rotate(b,x=0,y=0,z=0){b.quaternion.copy(rest.get(b)).multiply(q.setFromEuler(e.set(x,y,z))).normalize();}
 mesh.updateWorldMatrix(true,true);
 for(const s of sides){
  const dir=s.elbow.getWorldPosition(V()).sub(s.arm.getWorldPosition(V())).normalize().applyQuaternion(s.arm.getWorldQuaternion(Q()).invert());
  const target=V().set(s.d*.13,-1,.05).normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(s.arm.getWorldQuaternion(Q()).invert());
  s.armIdle=Q().setFromUnitVectors(dir,target);
 }
 const footY=()=>Math.min(...sides.flatMap(s=>[s.foot,s.toe].map(b=>mesh.worldToLocal(b.getWorldPosition(V())).y)));
 const floor=footY();let phase=0,walk=0,skip=0,hop=0,airBlend=0;
 const blend=(v,target,k,dt)=>v+(target-v)*(1-Math.exp(-k*dt));
 function restore(){for(const {b,q,p} of bind){b.quaternion.copy(q);b.position.copy(p);}group.position.y=baseY;group.updateMatrixWorld(true);}
 function reset(){restore();phase=walk=skip=hop=airBlend=0;}
 function update(dt,{speed=0,dash=false,air=false,blocked=false}={}){
  dt=Math.min(.05,Math.max(0,Number(dt)||0));speed=Math.max(0,Number(speed)||0);
  const moving=speed>.08&&!air&&!blocked,skipping=moving&&dash;
  walk=blend(walk,moving&&!skipping?1:0,12,dt);skip=blend(skip,skipping?1:0,12,dt);airBlend=blend(airBlend,air?1:0,12,dt);
  const cycle=skipping?.80:Math.max(.65,Math.min(1.15,1.05/Math.max(.75,speed/2.5)));
  if(moving)phase=(phase+dt/cycle)%1;
  const a=phase*Math.PI*2,amp=walk+skip,rad=Math.PI/180;
  const desiredHop=air||blocked?0:Math.pow(Math.max(0,Math.sin(a*2-.35)),1.6)*.065*skip;
  hop=blend(hop,desiredHop,22,dt);
  rotate(spine,(3*walk+7*skip)*rad,Math.sin(a)*4*amp*rad,Math.sin(a)*3*skip*rad);
  rotate(pelvis,0,-Math.sin(a)*4*amp*rad,Math.sin(a)*2.5*amp*rad);rotate(head,-3*skip*rad,0,-Math.sin(a)*2*skip*rad);
  for(const s of sides){
   const p=a+(s.d===1?0:Math.PI),swing=Math.sin(p),lift=Math.max(0,swing),back=Math.max(0,-swing);
   const thigh=(-27*swing*walk+(-45*lift+23*back)*skip-12*airBlend)*rad;
   const knee=(8*walk+32*lift*walk+10*skip+49*lift*skip+15*airBlend)*rad;
   rotate(s.thigh,thigh,0,s.d*2*skip*rad);rotate(s.shin,knee);rotate(s.foot,-(thigh+knee)*.65+back*8*skip*rad);rotate(s.toe,back*8*skip*rad);
   s.arm.quaternion.copy(rest.get(s.arm)).multiply(s.armIdle).multiply(q.setFromEuler(e.set((22*swing*walk+17*swing*skip)*rad,0,s.d*(5+24*skip+5*lift*skip)*rad))).normalize();
   rotate(s.elbow,-(9+16*walk+32*skip+10*lift*skip)*rad);rotate(s.wrist,0,0,-s.d*5*skip*rad);
  }
  group.position.y=baseY;group.updateMatrixWorld(true);
  // Approximate ankle/toe clearance (not measured skin contact). Visual hop only;
  // no alteration of world jump, collisions or movement speed.
  const correction=(floor-footY())*group.scale.y;
  if(Number.isFinite(correction))group.position.y=baseY+(air?0:T.MathUtils.clamp(correction,-.25,.35)+hop);
  group.updateMatrixWorld(true);
 }
 return {update,reset};
}
