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
 const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
 const front=sides.reduce((v,s)=>v.add(mesh.worldToLocal(s.toe.getWorldPosition(V())).sub(mesh.worldToLocal(s.foot.getWorldPosition(V()))).z),0)>=0?1:-1;
 // Fixed pool, local visual effect only, no hit or movement logic.
 const fx=new T.Group();fx.name='Leni dash jump burst';group.add(fx);fx.visible=false;
 const sphere=new T.SphereGeometry(1,8,6),ringGeo=new T.RingGeometry(.80,1,32);
 const particles=Array.from({length:16},(_,i)=>{
  const mat=new T.MeshBasicMaterial({color:i%3===0?0xffffff:0xffa9da,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  const p=new T.Mesh(sphere,mat);fx.add(p);return p;
 });
 const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xffd8ef,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));fx.add(ring);
 let burstAge=Infinity,fired=false,stage=null;
 const unit=1/Math.max(.00001,group.scale.x);
 for(const s of sides){
  s.armAxis=s.elbow.getWorldPosition(V()).sub(s.arm.getWorldPosition(V())).normalize().applyQuaternion(s.arm.getWorldQuaternion(Q()).invert());
  s.foreAxis=s.wrist.getWorldPosition(V()).sub(s.elbow.getWorldPosition(V())).normalize().applyQuaternion(s.elbow.getWorldQuaternion(Q()).invert());
 }
 function aim(b,axis,dir,amount){
  b.updateWorldMatrix(true,false);
  const desired=dir.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());
  const goal=b.quaternion.clone().multiply(Q().setFromUnitVectors(axis,desired));
  b.quaternion.slerp(goal,amount).normalize();b.updateWorldMatrix(false,true);
 }
 function beginBurst(){
  group.updateMatrixWorld(true);
  const a=group.worldToLocal(sides[0].wrist.getWorldPosition(V())),b=group.worldToLocal(sides[1].wrist.getWorldPosition(V()));
  fx.position.copy(a.add(b).multiplyScalar(.5));fx.position.z+=front*.13*unit;burstAge=0;fx.visible=true;
 }
 function stepBurst(dt){
  if(!Number.isFinite(burstAge))return;
  burstAge+=dt;const p=Math.min(1,burstAge/.42);
  fx.visible=p<1;if(p>=1){burstAge=Infinity;return;}
  for(let i=0;i<particles.length;i++){
   const a=i*Math.PI*2/particles.length,r=(.09+.56*p)*unit,o=particles[i];
   o.position.set(Math.cos(a)*r,Math.sin(a)*r,front*(.06+.75*p)*unit);
   o.scale.setScalar((.055+.025*Math.sin(i*7))*(1-.75*p)*unit);o.material.opacity=(1-p)*.87;
  }
  ring.position.z=front*(.03+.78*p)*unit;ring.scale.setScalar((.12+.76*p)*unit);ring.material.opacity=(1-p)*.8;
 }
 const blend=(v,target,k,dt)=>v+(target-v)*(1-Math.exp(-k*dt));
 function restore(){for(const {b,q,p} of bind){b.quaternion.copy(q);b.position.copy(p);}group.position.y=baseY;group.updateMatrixWorld(true);}
 function reset(){restore();phase=walk=skip=hop=airBlend=0;burstAge=Infinity;fired=false;stage=null;fx.visible=false;}
 function update(dt,{speed=0,dash=false,air=false,jumpHeight=0,dashJump=null,blocked=false}={}){
  dt=Math.min(.05,Math.max(0,Number(dt)||0));speed=Math.max(0,Number(speed)||0);
  const moving=speed>.08&&!air&&!blocked&&!dashJump,skipping=moving&&dash;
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
  if(dashJump&&!blocked){
   const {stage:kind}=dashJump,p=T.MathUtils.clamp(dashJump.progress||0,0,1);
   if(kind==='prep'&&stage!=='prep'||kind==='flight'&&stage!=='flight'){fired=false;burstAge=Infinity;fx.visible=false;}
   const tuck=kind==='prep'?smooth(p):kind==='flight'?1-smooth(p/.68):.32*(1-smooth(p));
   const reach=kind==='flight'?smooth((p-.08)/.24)*(1-smooth((p-.56)/.44)):0;
   const wind=kind==='prep'?smooth(p):kind==='flight'?1-smooth(p/.24):0;
   const land=kind==='land'?Math.sin(Math.PI*p):0;
   rotate(spine,(10*tuck+8*land-7*reach)*front*rad);rotate(head,-6*tuck*front*rad);
   for(const s of sides){
    rotate(s.thigh,(-28*tuck-12*land+(s.d===1?-10:8)*reach)*front*rad);
    rotate(s.shin,(44*tuck+23*land)*front*rad);
    rotate(s.foot,-(19*tuck+8*land)*front*rad);
    const dir=V().set(s.d*(.15+.18*wind),-.93+.76*reach,front*(-.48*wind+.96*reach));
    aim(s.arm,s.armAxis,dir,1);
    aim(s.elbow,s.foreAxis,V().set(s.d*.07,-.78+.71*reach,front*(-.28*wind+1.04*reach)),1);
    rotate(s.wrist,0,0,-s.d*8*reach*rad);
   }
   if(kind==='flight'&&p>=.32&&!fired){fired=true;beginBurst();}
   stage=kind;
  }else{stage=null;fired=false;}
  stepBurst(dt);
  group.position.y=baseY;group.updateMatrixWorld(true);
  // Approximate ankle/toe clearance (not measured skin contact). Visual hop only;
  // no alteration of world jump, collisions or movement speed.
  const correction=(floor-footY())*group.scale.y;
  if(Number.isFinite(correction))group.position.y=baseY+(air?Math.max(0,Number(jumpHeight)||0):T.MathUtils.clamp(correction,-.25,.35)+hop);
  group.updateMatrixWorld(true);
 }
 return {update,reset,dispose(){reset();group.remove(fx);sphere.dispose();ringGeo.dispose();for(const p of particles)p.material.dispose();ring.material.dispose();}};
}
