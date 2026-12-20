// Felix only. Aerial pose beats are authored from local source frame observations, not reconstructed 3D.
// Phase clock remains owned by the game. These visual keys are a retimed
// reading of frames 56–96, not source travel or reconstructed joint angles.
// [phase, visual pitch, kick hip/knee, support hip/knee, torso, kick/support arm,
// kick/support elbow, kick/support ankle]. Endpoints meet across game states.
const FELIX_AERIAL_SOURCE={
 prep:[[0,0,-15,22,24,32,12,-18,35,24,24,6,12],[.46,9,-28,14,30,44,23,-34,23,30,26,4,8],[1,35,-63,13,7,14,43,-55,11,76,34,2,16]],
 flight:[[0,35,-63,13,7,14,43,-55,11,76,34,2,16],[.15,69,-99,11,18,20,30,-52,0,80,35,3,18],[.36,130,-89,11,54,17,17,-35,-12,69,51,8,12],[.53,185,-66,12,87,15,10,-32,-5,60,57,8,10],[.69,232,-40,16,70,21,12,-18,2,57,52,5,7],[.85,278,1,15,31,34,20,-5,13,54,45,4,4],[1,312,24,17,-36,56,30,13,24,46,52,0,15]],
 land:[[0,-48,24,17,-36,56,30,13,24,46,52,0,15],[.34,-31,19,34,-23,55,34,10,21,38,42,0,11],[.72,-7,0,23,15,39,17,-8,20,33,30,0,9],[1,0,-12,13,21,22,8,-15,20,24,26,4,8]]
};

const clock={prep:[0,.12],flight:[.12,1.2],land:[1.32,.26]};
const keys=Object.entries(FELIX_AERIAL_SOURCE).flatMap(([stage,frames],i)=>{
 const [start,span]=clock[stage];
 return frames.slice(i?1:0).map(([t,pitch,...pose])=>[start+t*span,pitch+(stage==='land'?360:0),...pose]);
});
const secants=keys.slice(1).map((b,i)=>{const a=keys[i];return b.slice(1).map((v,j)=>(v-a[j+1])/(b[0]-a[0]));});
const tangents=keys.map((k,i)=>k.slice(1).map((_,j)=>{
 if(i===0||i===keys.length-1)return 0;
 const a=secants[i-1][j],b=secants[i][j];
 if(a*b<=0)return 0;
 const h0=k[0]-keys[i-1][0],h1=keys[i+1][0]-k[0],w0=2*h1+h0,w1=h1+2*h0;
 return (w0+w1)/(w0/a+w1/b);
}));
export function sampleFelixSmoothAerial(stage,progress){
 const window=clock[stage];if(!window)return null;
 const [start,span]=window,t=start+span*Math.max(0,Math.min(1,Number(progress)||0));
 let j=1;while(j<keys.length-1&&t>keys[j][0])j++;
 const a=keys[j-1],b=keys[j],h=b[0]-a[0],u=(t-a[0])/h,u2=u*u,u3=u2*u;
 return a.slice(1).map((v,k)=>(2*u3-3*u2+1)*v+(u3-2*u2+u)*h*tangents[j-1][k]+(-2*u3+3*u2)*b[k+1]+(u3-u2)*h*tangents[j][k]);
}

function sourceAerialAllowed(){
 if(typeof window==='undefined')return true; // native local QA entry
 try{return window.parent!==window&&new URLSearchParams(window.location.search).get('admin')==='1'&&window.parent.withWorldAccess?.(window)===true;}
 catch{return false;}
}
export function createFelixLocomotion(T,{mesh,group,boneAliases={},dashAerial=sourceAerialAllowed()?'source':'stock'}){
 const all=mesh.skeleton.bones,byName=new Map(all.map(b=>[b.name,b])),native={'腰':4,'上半身':11,'上半身2':12,'下半身':14,'頭':34,'右腕':38,'右ひじ':43,'右手首':48,'左腕':53,'左ひじ':58,'左手首':63,'右足D':25,'右ひざD':26,'右足首D':27,'右足先EX':28,'左足D':29,'左ひざD':30,'左足首D':31,'左足先EX':32},get=n=>{const b=all[native[n]]?.name===n?all[native[n]]:byName.get(boneAliases[n]??n);if(!b)throw Error('Felix bone missing: '+n);return b;};
 const waist=get('腰'),spine=get('上半身'),chest=get('上半身2'),head=get('頭'),hips=get('下半身');
 const sides=['左','右'].map((s,i)=>({d:i===0?1:-1,arm:get(s+'腕'),elbow:get(s+'ひじ'),wrist:get(s+'手首'),thigh:get(s+'足D'),shin:get(s+'ひざD'),foot:get(s+'足首D'),toe:get(s+'足先EX')}));
 const controlled=[waist,spine,chest,head,hips,...sides.flatMap(s=>[s.arm,s.elbow,s.wrist,s.thigh,s.shin,s.foot,s.toe])];
 const rest=new Map(controlled.map(b=>[b,b.quaternion.clone()]));
 const baseY=group.position.y,baseMeshQ=mesh.quaternion.clone(),baseMeshP=mesh.position.clone(),V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),rad=Math.PI/180,clamp=T.MathUtils.clamp;
 const setSpin=angle=>{const q=Q().setFromAxisAngle(V().set(0,1,0),angle);mesh.quaternion.copy(baseMeshQ).premultiply(q);mesh.position.copy(baseMeshP).applyQuaternion(q);};
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 mesh.updateWorldMatrix(true,true);
 const point=b=>mesh.worldToLocal(b.getWorldPosition(V()));
 const front=Math.sign(sides.reduce((a,s)=>a+point(s.toe).sub(point(s.foot)).z,0))||1;
 const axis=(b,c)=>c.getWorldPosition(V()).sub(b.getWorldPosition(V())).normalize().applyQuaternion(b.getWorldQuaternion(Q()).invert());
 for(const s of sides){s.armAxis=axis(s.arm,s.elbow);s.foreAxis=axis(s.elbow,s.wrist);s.thighAxis=axis(s.thigh,s.shin);s.shinAxis=axis(s.shin,s.foot);s.footAxis=axis(s.foot,s.toe);if([s.armAxis,s.foreAxis,s.thighAxis,s.shinAxis,s.footAxis].some(v=>v.lengthSq()<.9))throw Error('Felix invalid limb axis');}
 // Save complete neutral foot orientation in mesh space, including the sole roll.
 for(const s of sides)s.flatFoot=mesh.getWorldQuaternion(Q()).invert().multiply(s.foot.getWorldQuaternion(Q()));
 function alignWalkingFoot(s,pitch,weight){
  s.foot.updateWorldMatrix(true,false);
  const desired=mesh.getWorldQuaternion(Q()).multiply(Q().setFromAxisAngle(V().set(1,0,0),front*pitch*rad)).multiply(s.flatFoot);
  const local=s.foot.parent.getWorldQuaternion(Q()).invert().multiply(desired);
  s.foot.quaternion.slerp(local,weight).normalize();
  s.foot.updateWorldMatrix(false,true);
 }
 const lowest=()=>Math.min(...sides.flatMap(s=>[point(s.foot).y,point(s.toe).y]));
 const floor=lowest();
 // Correct the native sagittal torso axis, not a guessed PMX Euler sign.
 const neck=byName.get(boneAliases['首']??'首')||head;
 function torsoPitch(){const d=point(neck).sub(point(spine));return Math.atan2(d.z,Math.max(.001,d.y));}
 const restPitch=torsoPitch(),uprightPitch=clamp(restPitch,-2*rad,2*rad);
 // Rotate the visual body about the pelvis, not the feet or the world travel root.
 const aerialPivot=group.worldToLocal(waist.getWorldPosition(V()));
 function setAerial(pitch){
  // The forward travel plane is the carrier's Y/Z plane. Never yaw the body sideways.
  const q=Q().setFromAxisAngle(V().set(1,0,0),pitch);
  mesh.quaternion.copy(baseMeshQ).premultiply(q).normalize();
  mesh.position.copy(baseMeshP).sub(aerialPivot).applyQuaternion(q).add(aerialPivot);
 }
 const uprightCorrection=clamp(uprightPitch-restPitch,-15*rad,15*rad);
 function pitchInMesh(b,angle){if(Math.abs(angle)<1e-6)return;b.updateWorldMatrix(true,false);const axis=V().set(1,0,0).applyQuaternion(mesh.getWorldQuaternion(Q()));if(b.parent)axis.applyQuaternion(b.parent.getWorldQuaternion(Q()).invert());b.quaternion.premultiply(Q().setFromAxisAngle(axis.normalize(),angle)).normalize();b.updateWorldMatrix(false,true);}
 // Bind-pose shoe surface baseline, measured in parent-local units. Used only
 // for standing and walking; no collision or jump-height modifications.
 const gp=mesh.geometry.attributes.position;let minY=Infinity,maxY=-Infinity;
 for(let j=0;j<gp.count;j++){minY=Math.min(minY,gp.getY(j));maxY=Math.max(maxY,gp.getY(j));}
 const low=[];for(let j=0;j<gp.count;j++)if(gp.getY(j)<=minY+(maxY-minY)*.065)low.push(j);
 const sample=low.filter((_,j)=>j%Math.max(1,Math.ceil(low.length/192))===0),sv=V();
 function soleY(){if(!group.parent||!sample.length)return NaN;group.updateWorldMatrix(true,true);let y=Infinity;for(const j of sample){mesh.applyBoneTransform(j,sv.fromBufferAttribute(gp,j));mesh.localToWorld(sv);group.parent.worldToLocal(sv);y=Math.min(y,sv.y);}return y;}
 const soleFloor=soleY();
 // Use both actual shoe meshes for source-based skill contact. Separate
 // neutral offsets avoid a single stride-biased floor sample favoring a shoe.
 const shoeVertices=[[],[]],shoeBind=sides.map(s=>point(s.foot));
 if(dashAerial!=='stock')for(let i=0;i<gp.count;i++){
  if(gp.getY(i)>minY+(maxY-minY)*.075)continue;
  sv.fromBufferAttribute(gp,i);
  const side=shoeBind[0].distanceToSquared(sv)<=shoeBind[1].distanceToSquared(sv)?0:1;
  shoeVertices[side].push(i);
 }
 function skillSoleYs(){
  if(!group.parent||shoeVertices.some(s=>!s.length))return [NaN,NaN];
  group.updateWorldMatrix(true,true);
  return shoeVertices.map(list=>{
   let y=Infinity;
   for(const i of list){mesh.applyBoneTransform(i,sv.fromBufferAttribute(gp,i));mesh.localToWorld(sv);group.parent.worldToLocal(sv);y=Math.min(y,sv.y);}
   return y;
  });
 }
 const skillSoleBind=skillSoleYs();
 function skillSoleOffset(){
  const current=skillSoleYs();
  return current.every(Number.isFinite)&&skillSoleBind.every(Number.isFinite)?Math.min(...current.map((y,i)=>y-skillSoleBind[i])):soleY()-soleFloor;
 }
 // Stratified actual skin samples: include extremities and each height band.
 const aerialSamples=new Set(sample),bands=Array.from({length:16},()=>[]);
 for(let j=0;j<gp.count;j++){const b=Math.min(15,Math.max(0,Math.floor((gp.getY(j)-minY)/Math.max(1e-6,maxY-minY)*16)));bands[b].push(j);}
 for(const band of bands){const stride=Math.max(1,Math.ceil(band.length/48));for(let j=0;j<band.length;j+=stride)aerialSamples.add(band[j]);}
 function bodyFloorY(){if(!group.parent)return NaN;group.updateWorldMatrix(true,true);let y=Infinity;for(const j of aerialSamples){mesh.applyBoneTransform(j,sv.fromBufferAttribute(gp,j));mesh.localToWorld(sv);group.parent.worldToLocal(sv);y=Math.min(y,sv.y);}return y;}
 let aerialClearance=0,landingContact=null,dashRecoveryAge=Infinity;
 const e=new T.Euler(0,0,0,'XYZ');
 function rotate(b,x=0,y=0,z=0){b.quaternion.copy(rest.get(b)).multiply(Q().setFromEuler(e.set(x*rad,y*rad,z*rad))).normalize();}
 function aim(b,a,d){b.updateWorldMatrix(true,false);const v=d.normalize().applyQuaternion(mesh.getWorldQuaternion(Q())).applyQuaternion(b.getWorldQuaternion(Q()).invert());b.quaternion.multiply(Q().setFromUnitVectors(a,v)).normalize();b.updateWorldMatrix(false,true);}
 const down=(degrees,x=0)=>V().set(x,-Math.cos(degrees*rad),front*Math.sin(degrees*rad));
 const footDir=degrees=>V().set(0,-Math.sin(degrees*rad),front*Math.cos(degrees*rad));
 function limbs(s,hip,knee,arm,fore,spread=.10,footPitch=0,turn=0){
  const twist=Q().setFromAxisAngle(V().set(0,1,0),turn*rad);
  aim(s.thigh,s.thighAxis,down(hip,s.d*.045).applyQuaternion(twist));
  aim(s.shin,s.shinAxis,down(hip-knee,s.d*.025).applyQuaternion(twist));
  aim(s.foot,s.footAxis,footDir(footPitch).applyQuaternion(twist));
  aim(s.arm,s.armAxis,down(arm,s.d*spread).applyQuaternion(twist));
  aim(s.elbow,s.foreAxis,down(arm+fore,s.d*spread*.55).applyQuaternion(twist));
 }
 let phase=0,gait=0,run=0,mode='ground',age=0,from=null,lead=1,landing=Infinity,lastAir=false;
 const capture=()=>controlled.map(b=>b.quaternion.clone());
 function reset(){for(const b of controlled)b.quaternion.copy(rest.get(b));setSpin(0);group.position.y=baseY;group.updateMatrixWorld(true);phase=gait=run=age=0;mode='ground';from=null;lead=1;landing=Infinity;lastAir=false;aerialClearance=0;landingContact=null;dashRecoveryAge=Infinity;}
 function update(dt,{speed=0,dash=false,air=false,jumpHeight=0,jumpCount=0,verticalSpeed=0,airDash=false,dashJump=null,blocked=false,gaitPhase=null}={}){
  dt=clamp(Number(dt)||0,0,.05);speed=Math.max(0,Number(speed)||0);
  const next=blocked?'ground':dashJump?'skill-'+dashJump.stage:air?(airDash?'rush':jumpCount>=2?'double':'jump'):'ground';
  if(next!==mode){const continuous=dashAerial==='source'&&(mode==='skill-prep'&&next==='skill-flight'||mode==='skill-flight'&&next==='skill-land');from=continuous?null:capture();age=0;dashRecoveryAge=dashAerial!=='stock'&&mode==='skill-land'&&next==='ground'&&!blocked?0:Infinity;if(next==='skill-prep')lead=Math.cos(phase*Math.PI*2)>=0?1:-1;else if(next==='skill-flight'&&!mode.startsWith('skill-'))lead=Math.cos(phase*Math.PI*2)>=0?1:-1;if(next==='ground'&&lastAir)landing=0;mode=next;}
  age+=dt;landing+=dt;dashRecoveryAge+=dt;lastAir=air;
  const moving=mode==='ground'&&!blocked&&speed>.09;
  const mix=(v,target)=>v+(target-v)*(1-Math.exp(-12*dt));
  gait=mix(gait,moving?1:0);run=mix(run,moving&&dash?1:0);
  if(moving)phase=Number.isFinite(gaitPhase)?((gaitPhase%1)+1)%1:(phase+dt/(dash?.60:.91))%1;
  const a=phase*2*Math.PI,amp=gait,fast=run,swing=Math.sin(a);
  setSpin(0);let aerialRoll=0;
  for(const b of controlled)b.quaternion.copy(rest.get(b));
  if(mode.startsWith('skill-')){
   const kind=dashJump.stage,p=clamp(Number(dashJump.progress)||0,0,1);
   const prep=kind==='prep'?smooth(p):0,flight=kind==='flight'?1:0,land=kind==='land'?1:0;
   // Reference: drive one foot into the floor, swing the rear leg up and
   // over in the direction of travel, then follow with the support leg.
   // Hip flexion/extension is sagittal, NOT a sideways straddle.
   const samplePose=(keys,t)=>{let j=1;while(j<keys.length-1&&t>keys[j][0])j++;const a=keys[j-1],b=keys[j],u=smooth((t-a[0])/Math.max(1e-6,b[0]-a[0]));return a.slice(1).map((v,i)=>v+(b[i+1]-v)*u);};
   // [phase, swing hip, knee, push hip, knee, torso lean, swing arm, push arm]
   const pose=kind==='prep'?samplePose([
    [0,-15,22,24,32,12,-18,35],[.45,-34,18,22,39,29,-45,30],[1,-65,16,8,6,48,-62,10]
   ],p):kind==='flight'?samplePose([
    [0,-65,16,8,6,48,-62,10],[.18,-100,10,25,22,28,-46,4],
    [.43,-76,8,70,12,10,-30,-10],[.65,-48,8,65,18,8,-20,8],
    [.86,8,10,-22,45,16,5,24],[1,26,16,-32,55,23,18,32]
   ],p):samplePose([
    [0,26,16,-32,55,23,18,32],[.30,20,36,-20,50,35,9,24],
    [.65,4,21,14,32,16,-12,18],[1,-12,8,22,18,6,-15,20]
   ],p);
   const source=dashAerial==='source'?sampleFelixSmoothAerial(kind,p):null;
   const [kickHip,kickKnee,pushHip,pushKnee,lean,kickArm,pushArm]=source?source.slice(1,8):pose;
   aerialRoll=source?front*source[0]*rad:flight?front*Math.PI*2*smooth((p-.025)/.94):0;
   // Keep shoulder, pelvis and face forward; the only whole-body rotation is pitch.
   rotate(waist,front*lean*.28,0,0);
   rotate(hips,0,0,0);
   rotate(spine,front*lean*.72,0,0);
   rotate(chest,0,0,0);rotate(head,-front*Math.min(12,lean*.28),0,0);
   for(const s of sides){
    const kicking=s.d===lead,hip=kicking?kickHip:pushHip,knee=kicking?kickKnee:pushKnee,arm=kicking?kickArm:pushArm;
    limbs(s,hip,knee,arm,source?source[kicking?8:9]:kind==='flight'?36:24,.09,source?source[kicking?10:11]:kicking?6:12,0);
   }
  }else if(mode!=='ground'){
   const rising=smooth(Math.max(0,verticalSpeed)/4.7),fall=smooth(Math.max(0,-verticalSpeed)/4.7),apex=1-Math.max(rising,fall);
   const kick=mode==='double'?1-smooth(age/.32):0,rush=mode==='rush',tuck=(.20+.56*apex+.28*kick)*(1-.8*fall);
   rotate(spine,front*(rush?25:8*rising+7*tuck-4*fall));rotate(head,front*(rush?-8:-4*rising));
   for(const s of sides)limbs(s,rush?-24+s.d*12:42*tuck+s.d*9*kick,rush?36:12+63*tuck,rush?-38:32*rising+32*kick+18*apex, rush?25:30+35*rising,.16,rush?26:12*rising);
  }else{
   const bend=landing<.26?Math.sin(Math.PI*smooth(landing/.26)):0;
   rotate(spine,front*(2*amp+8*fast+10*bend),swing*3*amp,0);
   rotate(hips,0,-swing*4*amp,swing*1.6*amp);rotate(chest,0,swing*3*amp);rotate(head,-front*3*fast);
   // Stand upright at rest, retaining a controlled forward lean in motion.
   pitchInMesh(spine,uprightCorrection);
   pitchInMesh(head,-uprightCorrection*.35);
   for(const s of sides){
    const p=a+(s.d===1?0:Math.PI),f=Math.sin(p),swingLeg=Math.max(0,Math.cos(p)),hip=f*(26*amp+19*fast)+16*bend;
    const knee=5*amp+(38*amp+42*fast)*swingLeg+27*bend;
    // Keep native leg alignment at idle rather than forcing both legs into
    // synthetic vertical axes; blend only when the gait or landing needs it.
    const lower=[s.thigh,s.shin,s.foot,s.toe],idleWeight=1-clamp(amp+bend,0,1);
    limbs(s,hip,knee,-f*(20*amp+22*fast),10+23*amp+53*fast,.12+.05*fast,Math.max(0,-f)*16*fast);
    for(const b of lower)b.quaternion.slerp(rest.get(b),idleWeight).normalize();
    // Match the complete shoe orientation, not only its toe direction. Preserve
    // a small sagittal lift on swing and a neutral sole during support.
    if(amp>1e-4){alignWalkingFoot(s,-Math.max(0,Math.cos(p))*6*(1-fast)+Math.max(0,-f)*12*fast,clamp(amp*(1-fast*.25),0,1));s.toe.quaternion.copy(rest.get(s.toe));}
   }
  }
  const duration=mode==='ground'?.20:.12;
  if(from){const u=smooth(age/duration);controlled.forEach((b,i)=>b.quaternion.copy(from[i].clone().slerp(b.quaternion,u)).normalize());if(u>=1)from=null;}
  if(mode.startsWith('skill-'))setAerial(aerialRoll);else setSpin(0);
  group.position.y=baseY;group.updateMatrixWorld(true);
  // Root height follows the existing world jump. Ground correction is a
  // heel/toe marker approximation, not a measured skinned-surface foot lock.
  const parentScale=group.parent?group.parent.getWorldScale(V()).y:1;
  let floorAdjust=clamp((floor-lowest())*group.scale.y,-.32,.42);
  if(!air&&mode==='ground'&&fast<.25){const actual=soleY();if(Number.isFinite(soleFloor)&&Number.isFinite(actual))floorAdjust=clamp(soleFloor-actual,-.35,.45);}
  group.position.y=baseY+(air?Math.max(0,Number(jumpHeight)||0)/Math.max(.001,parentScale):floorAdjust);
  group.updateMatrixWorld(true);
  // Correct only the visual carrier; never change collision or travel root.
  if(mode==='skill-flight'&&air&&Number.isFinite(soleFloor)){
   const p=clamp(Number(dashJump.progress)||0,0,1),min=bodyFloorY(),margin=.015*Math.sin(Math.PI*p);
   const needed=Number.isFinite(min)?Math.max(0,soleFloor+margin-min):0;
   aerialClearance=Math.max(needed,aerialClearance*Math.exp(-18*dt));

   // Blend the visual shoe support height over takeoff/landing instead of
   // immediately exchanging floor guards. Motion authority stays in the world.
   const edge=dashAerial==='source'?Math.max(1-smooth(p/.10),smooth((p-.82)/.18)):0;
   if(edge>0){
    const gap=skillSoleOffset();
    const jumpY=Math.max(0,Number(jumpHeight)||0)/Math.max(.001,parentScale);
    if(Number.isFinite(gap))aerialClearance+=(jumpY-gap-aerialClearance)*edge;
   }

   group.position.y+=aerialClearance;landingContact=null;
  }else if((mode==='skill-land'||mode==='skill-prep')&&!air&&Number.isFinite(soleFloor)){
   aerialClearance=0;
   if(dashAerial!=='stock'){const gap=skillSoleOffset();if(Number.isFinite(gap))group.position.y-=gap;}
   else{const min=soleY();if(Number.isFinite(min))group.position.y+=soleFloor-min;}
   landingContact=dashAerial!=='stock' ? skillSoleOffset() : soleY()-soleFloor;
  }else if(mode==='ground'&&!air&&!blocked&&dashRecoveryAge<.24&&Number.isFinite(soleFloor)){
   // Only the exiting dash-jump pose can get this short visual handoff.
   // No parent/root move and no correction to ordinary locomotion.
   aerialClearance=0;landingContact=null;
   const gap=skillSoleOffset(),weight=1-smooth((dashRecoveryAge-.14)/.10);
   if(Number.isFinite(gap))group.position.y+=Math.max(0,-gap)*weight;
  }else{aerialClearance=0;landingContact=null;}
  group.updateMatrixWorld(true);
 }
 return {update,reset,dispose:reset,get aerialDiagnostics(){return {clearanceCorrection:aerialClearance,landingContact,bodySamples:aerialSamples.size};}};
}
