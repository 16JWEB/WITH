// Felix only. Authored reference-inspired motions; no measured video rotations.
export function createFelixLocomotion(T,{mesh,group}){
 const all=mesh.skeleton.bones,byName=new Map(all.map(b=>[b.name,b])),native={'腰':4,'上半身':11,'上半身2':12,'下半身':14,'頭':34,'右腕':38,'右ひじ':43,'右手首':48,'左腕':53,'左ひじ':58,'左手首':63,'右足D':25,'右ひざD':26,'右足首D':27,'右足先EX':28,'左足D':29,'左ひざD':30,'左足首D':31,'左足先EX':32},get=n=>{const b=all[native[n]]?.name===n?all[native[n]]:byName.get(n);if(!b)throw Error('Felix bone missing: '+n);return b;};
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
 const neck=byName.get('首')||head;
 function torsoPitch(){const d=point(neck).sub(point(spine));return Math.atan2(d.z,Math.max(.001,d.y));}
 const restPitch=torsoPitch(),uprightPitch=clamp(restPitch,-2*rad,2*rad);
 // Rotate the visual body about the pelvis, not the feet or the world travel root.
 const aerialPivot=group.worldToLocal(waist.getWorldPosition(V()));
 function setAerial(roll,yaw){
  const q=Q().setFromAxisAngle(V().set(1,0,0),roll).multiply(Q().setFromAxisAngle(V().set(0,1,0),yaw));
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
 // Stratified actual skin samples: include extremities and each height band.
 const aerialSamples=new Set(sample),bands=Array.from({length:16},()=>[]);
 for(let j=0;j<gp.count;j++){const b=Math.min(15,Math.max(0,Math.floor((gp.getY(j)-minY)/Math.max(1e-6,maxY-minY)*16)));bands[b].push(j);}
 for(const band of bands){const stride=Math.max(1,Math.ceil(band.length/48));for(let j=0;j<band.length;j+=stride)aerialSamples.add(band[j]);}
 function bodyFloorY(){if(!group.parent)return NaN;group.updateWorldMatrix(true,true);let y=Infinity;for(const j of aerialSamples){mesh.applyBoneTransform(j,sv.fromBufferAttribute(gp,j));mesh.localToWorld(sv);group.parent.worldToLocal(sv);y=Math.min(y,sv.y);}return y;}
 let aerialClearance=0,landingContact=null;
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
 function reset(){for(const b of controlled)b.quaternion.copy(rest.get(b));setSpin(0);group.position.y=baseY;group.updateMatrixWorld(true);phase=gait=run=age=0;mode='ground';from=null;lead=1;landing=Infinity;lastAir=false;aerialClearance=0;landingContact=null;}
 function update(dt,{speed=0,dash=false,air=false,jumpHeight=0,jumpCount=0,verticalSpeed=0,airDash=false,dashJump=null,blocked=false,gaitPhase=null}={}){
  dt=clamp(Number(dt)||0,0,.05);speed=Math.max(0,Number(speed)||0);
  const next=blocked?'ground':dashJump?'skill-'+dashJump.stage:air?(airDash?'rush':jumpCount>=2?'double':'jump'):'ground';
  if(next!==mode){from=capture();age=0;if(next==='skill-prep')lead=Math.sin(phase*Math.PI*2)>=0?1:-1;else if(next==='skill-flight'&&!mode.startsWith('skill-'))lead=Math.sin(phase*Math.PI*2)>=0?1:-1;if(next==='ground'&&lastAir)landing=0;mode=next;}
  age+=dt;landing+=dt;lastAir=air;
  const moving=mode==='ground'&&!blocked&&speed>.09;
  const mix=(v,target)=>v+(target-v)*(1-Math.exp(-12*dt));
  gait=mix(gait,moving?1:0);run=mix(run,moving&&dash?1:0);
  if(moving)phase=Number.isFinite(gaitPhase)?((gaitPhase%1)+1)%1:(phase+dt/(dash?.60:.91))%1;
  const a=phase*2*Math.PI,amp=gait,fast=run,swing=Math.sin(a);
  setSpin(0);let aerialRoll=0,aerialYaw=0;
  for(const b of controlled)b.quaternion.copy(rest.get(b));
  if(mode.startsWith('skill-')){
   const kind=dashJump.stage,p=clamp(Number(dashJump.progress)||0,0,1);
   const prep=kind==='prep'?smooth(p):0,flight=kind==='flight'?1:0,land=kind==='land'?1:0;
   // Reference-inspired forward aerial: windup, planted drive, sequential
   // scissor exchange, inverted rotation, leading-foot landing and recovery.
   // The world travel root retains its original heading and displacement.
   const t=kind==='prep'?.20*p:kind==='flight'?.20+.64*p:.84+.16*p;
   const keys=[
    // t, pitch rotation, yaw, torso lean, lead hip/knee, trail hip/knee, lead arm, trail arm, elbow
    [0,0,0,8,18,18,-15,22,-25,30,30],
    [.08,0,-24,20,27,28,-18,28,55,-48,24],
    [.16,0,18,50,32,44,-46,16,-55,46,32],
    [.20,0,36,68,18,28,-83,12,-45,25,65],
    [.29,35,55,55,8,15,-112,9,-30,12,80],
    [.40,105,65,24,52,12,-70,12,-20,16,85],
    [.51,183,54,8,92,14,-35,22,-12,15,85],
    [.62,255,30,12,35,26,-92,14,-20,22,75],
    [.73,320,12,28,-32,25,54,18,-26,20,58],
    [.84,360,0,38,24,38,-38,23,-30,26,48],
    [.92,360,0,22,25,39,-15,37,-18,25,42],
    [1,360,0,8,12,16,-12,20,-20,25,35]
   ];
   const u=clamp(t,0,1);let k=0;while(k<keys.length-2&&u>keys[k+1][0])k++;
   const lo=keys[k],hi=keys[k+1],f=clamp((u-lo[0])/(hi[0]-lo[0]),0,1);
   const v=lo.map((x,i)=>x+(hi[i]-x)*f);
   aerialRoll=front*v[1]*rad;
   aerialYaw=lead*v[2]*rad;
   // Yaw returns to zero before touchdown; no inward travel or rebound.
   rotate(waist,front*v[3]*.30,lead*v[2]*.10,lead*Math.sin(Math.PI*u)*5);
   rotate(spine,front*v[3]*.55,lead*v[2]*.12,0);
   rotate(chest,front*v[3]*.15,-lead*v[2]*.08,0);
   rotate(head,-front*v[3]*.20,0,0);
   for(const s of sides){
    const primary=s.d===lead;
    limbs(s,primary?v[4]:v[6],primary?v[5]:v[7],primary?v[8]:v[9],v[10],.14+.18*Math.sin(Math.PI*u),primary?-5:10,lead*(primary?8:-8)*Math.sin(Math.PI*u));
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
  if(mode.startsWith('skill-'))setAerial(aerialRoll,aerialYaw);else setSpin(0);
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
   group.position.y+=aerialClearance;landingContact=null;
  }else if((mode==='skill-land'||mode==='skill-prep')&&!air&&Number.isFinite(soleFloor)){
   aerialClearance=0;const min=soleY();if(Number.isFinite(min))group.position.y+=soleFloor-min;
   landingContact=soleY()-soleFloor;
  }else{aerialClearance=0;landingContact=null;}
  group.updateMatrixWorld(true);
 }
 return {update,reset,dispose:reset,get aerialDiagnostics(){return {clearanceCorrection:aerialClearance,landingContact,bodySamples:aerialSamples.size};}};
}
