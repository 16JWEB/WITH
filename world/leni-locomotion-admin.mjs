import {createLeniGoldLeap} from './leni-gold-leap-fx-admin.mjs?v=2';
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
 const goldLeap=createLeniGoldLeap(T,group);
 let airMode='ground',airAge=0,airFrom=null,landingAge=Infinity,landingFrom=null;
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
 const blend=(v,target,k,dt)=>v+(target-v)*(1-Math.exp(-k*dt));
 function restore(){for(const {b,q,p} of bind){b.quaternion.copy(q);b.position.copy(p);}group.position.y=baseY;group.updateMatrixWorld(true);}
 function reset(){restore();phase=walk=skip=hop=airBlend=0;goldLeap.reset();airMode='ground';airAge=0;airFrom=landingFrom=null;landingAge=Infinity;}
 function update(dt,{speed=0,dash=false,air=false,jumpHeight=0,jumpCount=0,verticalSpeed=0,airDash=false,dashJump=null,blocked=false,gaitPhase=null}={}){
  dt=Math.min(.05,Math.max(0,Number(dt)||0));speed=Math.max(0,Number(speed)||0);
  const nextAir=!blocked&&!dashJump&&air?(airDash?'rush':jumpCount>=2?'double':'jump'):'ground';
  if(nextAir!==airMode){if(nextAir!=='ground'){airFrom=captureAir();airAge=0;landingAge=Infinity;landingFrom=null;}else if(!dashJump&&!blocked){landingFrom=captureAir();landingAge=0;}airMode=nextAir;}
  if(dashJump||blocked){airFrom=landingFrom=null;landingAge=Infinity;}
  if(airMode!=='ground')airAge+=dt;else landingAge+=dt;
  const moving=speed>.08&&!air&&!blocked&&!dashJump,skipping=moving&&dash;
  walk=blend(walk,moving&&!skipping?1:0,12,dt);skip=blend(skip,skipping?1:0,12,dt);airBlend=blend(airBlend,air?1:0,12,dt);
  const cycle=skipping?.76:Math.max(.64,Math.min(.88,.78/Math.max(.8,speed/3.5)));
  if(moving)phase=Number.isFinite(gaitPhase)?((gaitPhase%1)+1)%1:(phase+dt/cycle)%1;
  const a=phase*Math.PI*2,amp=walk+skip,rad=Math.PI/180;
  // Each half-cycle has a brief foot contact followed by a real visual flight arc.
  // At peak both shoes clear the floor; the gameplay jump state remains zero.
  const beat=(phase*2)%1,u=T.MathUtils.clamp((beat-.12)/.76,0,1);
  const flightArc=4*u*(1-u),compression=Math.pow(Math.max(0,Math.cos(beat*2*Math.PI)),2);
  const desiredHop=moving?flightArc*(.28*skip+.085*walk):0;
  hop=moving?desiredHop:blend(hop,0,22,dt);
  rotate(spine,(3*walk+7*skip)*front*rad,Math.sin(a)*4*amp*rad,Math.sin(a)*3*skip*rad);
  rotate(pelvis,0,-Math.sin(a)*4*amp*rad,Math.sin(a)*2.5*amp*rad);rotate(head,-3*skip*rad,0,-Math.sin(a)*2*skip*rad);
  for(const s of sides){
   const p=a+(s.d===1?0:Math.PI),swing=Math.sin(p),lift=Math.max(0,swing),back=Math.max(0,-swing);
   // Drive the native PMX axes in mesh space instead of assuming Euler X is the hinge.
   rotate(s.thigh);rotate(s.shin);rotate(s.foot);rotate(s.toe);
   s.arm.quaternion.copy(rest.get(s.arm)).multiply(s.armIdle).normalize();rotate(s.elbow);rotate(s.wrist);
   const weight=Math.min(1,amp),dashWeight=amp>1e-5?skip/amp:0;
   if(weight>.001){
    const hip=swing*(.50+.42*dashWeight)+.08*compression*(1-dashWeight),kneeBack=.10+lift*(.62+.62*dashWeight)+.20*flightArc*dashWeight+.26*compression*(1-dashWeight)+.12*flightArc*(1-dashWeight);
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
   const tuck=kind==='prep'?smooth(p):kind==='flight'?smooth(p/.24)*(1-smooth((p-.64)/.36)):.42*(1-smooth(p));
   const launch=kind==='flight'?smooth(p/.17)*(1-smooth((p-.52)/.48)):0;
   const land=kind==='land'?1-smooth(p/.58):0;
   rotate(spine,(14*tuck+20*land-10*launch)*front*rad);rotate(head,-7*launch*front*rad);
   for(const s of sides){
    const lead=s.d===1?1:-1;
    const hip=.20*tuck+.63*launch+lead*.24*launch+.32*land,knee=.18+.76*tuck+.65*land;
    aim(s.thigh,s.thighAxis,V().set(s.d*.08,-1,front*hip),1);
    aim(s.shin,s.shinAxis,V().set(s.d*.05,-1,front*(hip-knee)),1);
    aim(s.foot,s.footAxis,V().set(0,-.16-.18*launch,front),1);
    aim(s.arm,s.armAxis,V().set(s.d*(.20+.48*launch),-.90+.82*launch,front*(-.42*tuck+.65*launch)),1);
    aim(s.elbow,s.foreAxis,V().set(s.d*(.12+.28*launch),-.72+.55*launch,front*(.25+.50*launch)),1);
   }
   goldLeap.update(dt,kind,p,dashJump.target);
  }else{goldLeap.update(dt,null,0,null);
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
  group.position.y=baseY;group.updateMatrixWorld(true);
  // Ground normal locomotion uses its old ankle approximation. During skip,
  // solve the actual sampled shoe clearance first, then add the flight arc.
  // This avoids a negative floor correction swallowing the small hop.
  const correction=(floor-footY())*group.scale.y;
  const parentScale=Math.max(.001,group.parent?group.parent.getWorldScale(V()).y:1);
  if(air)group.position.y=baseY+Math.max(0,Number(jumpHeight)||0)/parentScale;
  else if(moving){const skinned=soleY(),adjust=soleFloor-skinned;const contact=Number.isFinite(adjust)?T.MathUtils.clamp(adjust,-1,1):Number.isFinite(correction)?T.MathUtils.clamp(correction,-1,1):0;group.position.y=baseY+contact+(hop-.035*walk*compression)/parentScale;}
  else if(Number.isFinite(correction))group.position.y=baseY+T.MathUtils.clamp(correction,-.25,.35)+(dashJump||blocked?0:hop/parentScale);
  group.updateMatrixWorld(true);
 }
 return {update,reset,dispose(){reset();goldLeap.dispose();}};
}
