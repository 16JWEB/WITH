// Leni-only authored locomotion candidate. No extracted joint measurements.
export function createLeniLocomotion(T,{mesh,group}){
 const bones=mesh.skeleton.bones,byName=new Map(bones.map(b=>[b.name,b]));
 const bind=bones.map(b=>({b,q:b.quaternion.clone(),p:b.position.clone()}));
 const baseY=group.position.y;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const nativeIndices={'上半身':11,'下半身':14,'頭':34,'右腕':38,'右ひじ':43,'右手首':48,'左腕':68,'左ひじ':73,'左手首':78,'右足D':25,'右ひざD':26,'右足首D':27,'右足先EX':28,'左足D':29,'左ひざD':30,'左足首D':31,'左足先EX':32};
 const get=n=>{const indexed=bones[nativeIndices[n]],b=indexed?.name===n?indexed:byName.get(n);if(!b)throw Error('레니 이동 골격 없음: '+n);return b;};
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
 // Sample the actual low shoe mesh vertices in bind pose, not just ankle joints.
 // Bounded sample pool, no GPU readback and no gameplay root displacement.
 const gp=mesh.geometry.attributes.position;let lo=Infinity,hi=-Infinity;for(let j=0;j<gp.count;j++){const y=gp.getY(j);lo=Math.min(lo,y);hi=Math.max(hi,y);}
 const lowVertices=[];for(let j=0;j<gp.count;j++)if(gp.getY(j)<=lo+(hi-lo)*.075)lowVertices.push(j);
 const stride=Math.max(1,Math.ceil(lowVertices.length/256)),sole=lowVertices.filter((_,j)=>j%stride===0),soleV=V();
 function soleY(){if(!sole.length||!group.parent)return NaN;group.updateWorldMatrix(true,true);let y=Infinity;for(const j of sole){mesh.applyBoneTransform(j,soleV.fromBufferAttribute(gp,j));mesh.localToWorld(soleV);group.parent.worldToLocal(soleV);y=Math.min(y,soleV.y);}return y;}
 const soleFloor=soleY();
 const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
 const front=sides.reduce((v,s)=>v+mesh.worldToLocal(s.toe.getWorldPosition(V())).sub(mesh.worldToLocal(s.foot.getWorldPosition(V()))).z,0)>=0?1:-1;
 // Fixed pool, local visual effect only, no hit or movement logic.
 const fx=new T.Group();fx.name='Leni dash jump burst';group.add(fx);fx.visible=false;
 const sphere=new T.SphereGeometry(1,8,6),ringGeo=new T.RingGeometry(.80,1,32);
 const particles=Array.from({length:16},(_,i)=>{
  const mat=new T.MeshBasicMaterial({color:i%3===0?0xffffff:0xffa9da,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending});
  const p=new T.Mesh(sphere,mat);fx.add(p);return p;
 });
 const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xffd8ef,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));fx.add(ring);
 let burstAge=Infinity,fired=false,stage=null;
 let airMode='ground',airAge=0,airFrom=null,landingAge=Infinity,landingFrom=null;
 const unit=1/Math.max(.00001,group.scale.x);
 for(const s of sides){
  s.armAxis=s.elbow.getWorldPosition(V()).sub(s.arm.getWorldPosition(V())).normalize().applyQuaternion(s.arm.getWorldQuaternion(Q()).invert());
  s.foreAxis=s.wrist.getWorldPosition(V()).sub(s.elbow.getWorldPosition(V())).normalize().applyQuaternion(s.elbow.getWorldQuaternion(Q()).invert());
  const axis=(b,c)=>c.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize().applyQuaternion(b.getWorldQuaternion(Q()).invert());
  s.thighAxis=axis(s.thigh,s.shin);s.shinAxis=axis(s.shin,s.foot);s.footAxis=axis(s.foot,s.toe);
 }
 function aim(b,axis,dir,amount){
  b.updateWorldMatrix(true,false);
  const desired=dir.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());
  const goal=b.quaternion.clone().multiply(Q().setFromUnitVectors(axis,desired));
  b.quaternion.slerp(goal,amount).normalize();b.updateWorldMatrix(false,true);
 }
 // Separate ordinary human air motion from the authored energy-burst dash jump.
 const airBones=[spine,pelvis,head,...sides.flatMap(s=>[s.arm,s.elbow,s.wrist,s.thigh,s.shin,s.foot,s.toe])];
 const captureAir=()=>airBones.map(b=>b.quaternion.clone());
 const transition=(from,a)=>{if(from)airBones.forEach((b,i)=>b.quaternion.copy(from[i].clone().slerp(b.quaternion,a)).normalize());};
 function poseHumanAir(mode,vy,age,rad){
  // Use actual vertical velocity to move from take-off to apex and descent.
  const rising=smooth(Math.max(0,vy)/4.7),falling=smooth(Math.max(0,-vy)/4.7);
  const apex=1-Math.max(rising,falling),second=mode==='double',rush=mode==='rush';
  const kick=second?1-smooth(age/.38):0;
  const tuck=rush?.28:(.18+.55*apex+.26*kick)*(1-.77*falling);
  rotate(spine,(rush?24:8*rising+5*tuck-3*falling)*front*rad);
  rotate(pelvis,0,0,0);rotate(head,(rush?-8:-3*rising+3*falling)*front*rad);
  for(const s of sides){
   const lead=s.d===1?1:-1;
   // Directions in native mesh space; do not assume the PMX local Euler axis
   // has the same knee/shoulder orientation as the legacy rabbit.
   const hipZ=rush?(-.30+lead*.23):.58*tuck+lead*(second?.17:.06)*tuck-.13*rising;
   const shinZ=rush?(-.62+lead*.17):-.85*tuck-.22*rising;
   aim(s.thigh,s.thighAxis,V().set(s.d*.065,-1,front*hipZ),1);
   aim(s.shin,s.shinAxis,V().set(s.d*.045,-1,front*shinZ),1);
   aim(s.foot,s.footAxis,V().set(0,-.14-.28*rising-.25*(rush?1:0),front),1);
   const shoulderZ=rush?-.78:.56*rising+.70*kick+.32*apex-.14*falling;
   const elbowZ=rush?-.44:.85*rising+.95*kick+.35*apex+.12*falling;
   aim(s.arm,s.armAxis,V().set(s.d*(rush?.23:.20+.16*apex),rush?-.45:-.82+.56*rising+.38*kick,front*shoulderZ),1);
   aim(s.elbow,s.foreAxis,V().set(s.d*.11,rush?-.70:-.65+.72*rising+.30*kick,front*elbowZ),1);
   rotate(s.wrist,0,0,0);rotate(s.toe,0,0,0);
  }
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
 function reset(){restore();phase=walk=skip=hop=airBlend=0;burstAge=Infinity;fired=false;stage=null;fx.visible=false;airMode='ground';airAge=0;airFrom=landingFrom=null;landingAge=Infinity;}
 function update(dt,{speed=0,dash=false,air=false,jumpHeight=0,jumpCount=0,verticalSpeed=0,airDash=false,dashJump=null,blocked=false,gaitPhase=null}={}){
  dt=Math.min(.05,Math.max(0,Number(dt)||0));speed=Math.max(0,Number(speed)||0);
  const nextAir=!blocked&&!dashJump&&air?(airDash?'rush':jumpCount>=2?'double':'jump'):'ground';
  if(nextAir!==airMode){if(nextAir!=='ground'){airFrom=captureAir();airAge=0;landingAge=Infinity;landingFrom=null;}else if(!dashJump&&!blocked){landingFrom=captureAir();landingAge=0;}airMode=nextAir;}
  if(dashJump||blocked){airFrom=landingFrom=null;landingAge=Infinity;}
  if(airMode!=='ground')airAge+=dt;else landingAge+=dt;
  const moving=speed>.08&&!air&&!blocked&&!dashJump,skipping=moving&&dash;
  walk=blend(walk,moving&&!skipping?1:0,12,dt);skip=blend(skip,skipping?1:0,12,dt);airBlend=blend(airBlend,air?1:0,12,dt);
  const cycle=skipping?.76:Math.max(.65,Math.min(1.15,1.05/Math.max(.75,speed/2.5)));
  if(moving)phase=Number.isFinite(gaitPhase)?((gaitPhase%1)+1)%1:(phase+dt/cycle)%1;
  const a=phase*Math.PI*2,amp=walk+skip,rad=Math.PI/180;
  // Each half-cycle has a brief foot contact followed by a real visual flight arc.
  // At peak both shoes clear the floor; the gameplay jump state remains zero.
  const beat=(phase*2)%1,u=T.MathUtils.clamp((beat-.12)/.76,0,1);
  const flightArc=4*u*(1-u),desiredHop=skipping?.28*flightArc*skip:0;
  hop=skipping?desiredHop:blend(hop,0,22,dt);
  rotate(spine,(3*walk+7*skip)*front*rad,Math.sin(a)*4*amp*rad,Math.sin(a)*3*skip*rad);
  rotate(pelvis,0,-Math.sin(a)*4*amp*rad,Math.sin(a)*2.5*amp*rad);rotate(head,-3*skip*rad,0,-Math.sin(a)*2*skip*rad);
  for(const s of sides){
   const p=a+(s.d===1?0:Math.PI),swing=Math.sin(p),lift=Math.max(0,swing),back=Math.max(0,-swing);
   // Drive the native PMX axes in mesh space instead of assuming Euler X is the hinge.
   rotate(s.thigh);rotate(s.shin);rotate(s.foot);rotate(s.toe);
   s.arm.quaternion.copy(rest.get(s.arm)).multiply(s.armIdle).normalize();rotate(s.elbow);rotate(s.wrist);
   const weight=Math.min(1,amp),dashWeight=amp>1e-5?skip/amp:0;
   if(weight>.001){
    const hip=swing*(.50+.42*dashWeight),kneeBack=.10+lift*(.62+.62*dashWeight)+.20*flightArc*dashWeight;
    aim(s.thigh,s.thighAxis,V().set(s.d*.055,-1,front*hip),weight);
    aim(s.shin,s.shinAxis,V().set(s.d*.035,-1,front*(hip-kneeBack)),weight);
    aim(s.foot,s.footAxis,V().set(0,-.10-.28*back,front),weight);
    // Leni's skip: open both arms like wings, gently flutter with alternating steps.
    const flutter=.5+.5*Math.sin(a*2-.35),spread=.13+(.40+.30*flutter)*dashWeight;
    aim(s.arm,s.armAxis,V().set(s.d*spread,-.94+.30*dashWeight,front*(-swing*(.42-.16*dashWeight))),weight);
    aim(s.elbow,s.foreAxis,V().set(s.d*(.10+.26*dashWeight),-.80+.24*dashWeight,front*(.24-swing*.35+.18*dashWeight)),weight);
    rotate(s.toe,back*8*skip*front*rad);rotate(s.wrist,0,0,-s.d*5*skip*rad);
   }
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
  }else{stage=null;fired=false;
   if(airMode!=='ground'){
    poseHumanAir(airMode,Number(verticalSpeed)||0,airAge,rad);
    transition(airFrom,smooth(airAge/(airMode==='rush'?.11:.14)));
    if(airAge>=.14)airFrom=null;
   }else if(landingAge<.26&&landingFrom&&!blocked){
    const u=smooth(landingAge/.26);const flex=Math.sin(Math.PI*u);
    rotate(spine,10*flex*front*rad);
    for(const s of sides){aim(s.thigh,s.thighAxis,V().set(s.d*.06,-1,front*.38*flex),flex);aim(s.shin,s.shinAxis,V().set(s.d*.04,-1,-front*.50*flex),flex);}
    transition(landingFrom,u);
   }else landingFrom=null;
  }
  stepBurst(dt);
  group.position.y=baseY;group.updateMatrixWorld(true);
  // Ground normal locomotion uses its old ankle approximation. During skip,
  // solve the actual sampled shoe clearance first, then add the flight arc.
  // This avoids a negative floor correction swallowing the small hop.
  const correction=(floor-footY())*group.scale.y;
  const parentScale=Math.max(.001,group.parent?group.parent.getWorldScale(V()).y:1);
  if(air)group.position.y=baseY+Math.max(0,Number(jumpHeight)||0)/parentScale;
  else if(skipping){const skinned=soleY(),adjust=soleFloor-skinned;const contact=Number.isFinite(adjust)?T.MathUtils.clamp(adjust,-1,1):Number.isFinite(correction)?T.MathUtils.clamp(correction,-1,1):0;group.position.y=baseY+contact+hop/parentScale;}
  else if(Number.isFinite(correction))group.position.y=baseY+T.MathUtils.clamp(correction,-.25,.35)+(dashJump||blocked?0:hop/parentScale);
  group.updateMatrixWorld(true);
 }
 return {update,reset,dispose(){reset();group.remove(fx);sphere.dispose();ringGeo.dispose();for(const p of particles)p.material.dispose();ring.material.dispose();}};
}
