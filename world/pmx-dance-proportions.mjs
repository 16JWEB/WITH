// Native-length two-bone reconstruction in model coordinates, shared by PMX donors.
// Source supplies pose intent; target rest anatomy supplies all lengths.
export function createProportionSolver(T,source,target,sb,tb,fallback){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const point=(mesh,b)=>mesh.worldToLocal(b.getWorldPosition(V()));
 const dist=(mesh,map,a,b)=>map.has(a)&&map.has(b)?point(mesh,map.get(a)).distanceTo(point(mesh,map.get(b))):NaN;
 const ratio=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&b>1e-5?a/b:fallback;
 const measure=(a,b)=>({source:dist(source,sb,a,b),target:dist(target,tb,a,b)});
 const segments={};
 const add=(name,a,b)=>{const m=measure(a,b);segments[name]={...m,ratio:ratio(m.target,m.source)};return segments[name];};
 const shoulders=add('shoulderWidth','左腕','右腕'),hips=add('hipWidth','左足D','右足D'),torso=add('torso','下半身','首');
 const neck=add('neck','首','頭');
 const chains=[];
 for(const side of ['左','右']){
  for(const [kind,names] of [['arm',['腕','ひじ','手首']],['leg',['足D','ひざD','足首D']]]){
   const keys=names.map(n=>side+n),s=keys.map(k=>sb.get(k)),t=keys.map(k=>tb.get(k));
   if(s.some(x=>!x)||t.some(x=>!x))throw Error('Incomplete proportion chain '+side+kind);
   const upper=add(side+kind+'Upper',keys[0],keys[1]),lower=add(side+kind+'Lower',keys[1],keys[2]);
   if(![upper.source,upper.target,lower.source,lower.target].every(x=>Number.isFinite(x)&&x>1e-5))throw Error('Invalid limb dimensions '+side+kind);
   chains.push({kind,s,t,upper,lower});
  }
  add(side+'foot',side+'足首D',side+'足先EX');
  add(side+'palm',side+'手首',side+'中指1');
  for(const digit of ['親指','人指','中指','薬指','小指']){
   const first=digit==='親指'?0:1;
   for(let j=first;j<first+2;j++)add(side+digit+j,side+digit+j,side+digit+(j+1));
  }
 }
 const legs=chains.filter(c=>c.kind==='leg');
 const arms=chains.filter(c=>c.kind==='arm');
 const sum=(cs,key)=>cs.reduce((a,c)=>a+c.upper[key]+c.lower[key],0);
 const legRatio=ratio(sum(legs,'target'),sum(legs,'source')),armRatio=ratio(sum(arms,'target'),sum(arms,'source'));
 const ratios={horizontal:(shoulders.ratio+hips.ratio)/2,vertical:legRatio,depth:armRatio,torso:torso.ratio,neck:neck.ratio,shoulders:shoulders.ratio,hips:hips.ratio,arms:armRatio,legs:legRatio};
 const sourceWorld=Q(),targetWorld=Q(),parentQ=Q(),desiredQ=Q(),endQ=Q(),turn=Q();
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const footFrames=[],footAudit={samples:0,maxGroundRoll:0,maxAirRoll:0,minSoleUp:1};
 const jointAudit={samples:0,maxElbowBend:0,maxKneeBend:0,maxWristFrameError:0,palmSamples:0,maxHeadDown:0,headSamples:0};
 let previousSeconds=-Infinity;
 const rad=Math.PI/180;
 const supportAudit={samples:0,lockedSamples:0,sourceContactSamples:0,maxRootShiftRatio:0,maxAnchorErrorRatio:0,maxSourceStepRatio:0,maxTargetStepRatio:0};
 const supportRoot=['センター','グルーブ','全ての親'].map(n=>tb.get(n)).find(b=>b&&legs.every(c=>{for(let p=c.t[0].parent;p;p=p.parent)if(p===b)return true;return false;}));
 const nativeLeg=sum(legs,'target')/legs.length;
 const horizontal=v=>{v.y=0;return v;};
 const inRigQ=(mesh,b)=>mesh.getWorldQuaternion(Q()).invert().multiply(b.getWorldQuaternion(Q()));
 const basis=(forward,up)=>{const z=forward.clone().normalize(),x=up.clone().cross(z).normalize(),y=z.clone().cross(x).normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));};
 const nativeForward=(mesh,ankle,toe)=>{const v=point(mesh,toe).sub(point(mesh,ankle));v.y=0;if(v.lengthSq()<1e-8)throw Error('Invalid native foot axis '+ankle.name);return v.normalize();};
 for(const side of ['左','右']){
  const sa=sb.get(side+'足首D'),st=sb.get(side+'足先EX'),ta=tb.get(side+'足首D'),tt=tb.get(side+'足先EX');
  if(!sa||!st||!ta||!tt)throw Error('Missing native foot axis '+side);
  const sf=nativeForward(source,sa,st),tf=nativeForward(target,ta,tt),up=V().set(0,1,0);
  const sRest=inRigQ(source,sa),tRest=inRigQ(target,ta);
  const sBasis=basis(sf,up),tBasis=basis(tf,up);
  footFrames.push({sa,st,ta,tt,sRestInv:sRest.invert(),sourceToTarget:tBasis.clone().multiply(sBasis.clone().invert()),sourceForward:sf,sourceHeight:point(source,sa).y,targetBind:tBasis.clone().invert().multiply(tRest),sToeRest:st.quaternion.clone().invert(),tToeRest:tt.quaternion.clone(),legLength:chains.find(c=>c.kind==='leg'&&c.s[2]===sa).upper.source+chains.find(c=>c.kind==='leg'&&c.s[2]===sa).lower.source});
 }
 // Anatomical palm calibration uses two independent axes, not a wrist's
 // local Euler axes (which vary between PMX models).
 const palms=[];
 function palmFrame(mesh,map,side){
  const wrist=map.get(side+'手首'),middle=map.get(side+'中指1'),index=map.get(side+'人指1'),pinky=map.get(side+'小指1');
  if(!wrist||!middle||!index||!pinky)return null;
  const z=point(mesh,middle).sub(point(mesh,wrist)).normalize();
  const x=point(mesh,index).sub(point(mesh,pinky));x.addScaledVector(z,-x.dot(z)).normalize();
  if(z.lengthSq()<.9||x.lengthSq()<.9)return null;
  const y=z.clone().cross(x).normalize();
  return {wrist,q:Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))};
 }
 for(const side of ['左','右']){
  const s=palmFrame(source,sb,side),t=palmFrame(target,tb,side);
  if(s&&t)palms.push({s:s.wrist,t:t.wrist,sourceLocal:inRigQ(source,s.wrist).invert().multiply(s.q),targetLocal:t.q.clone().invert().multiply(inRigQ(target,t.wrist))});
 }
 const sourceHead=sb.get('頭'),targetHead=tb.get('頭');
 const sourceHeadRest=sourceHead?inRigQ(source,sourceHead).invert():null,targetHeadRest=targetHead?inRigQ(target,targetHead):null;
 function correctHead(){
  if(!sourceHeadRest||!targetHeadRest)return;
  // Transfer the donor's already leveled head delta in model space.
  const d=inRigQ(source,sourceHead).multiply(sourceHeadRest);
  const e=new T.Euler().setFromQuaternion(d,'XYZ');
  // Same head-only downward ceiling as Leni; keep yaw and side tilt.
  e.x=Math.min(e.x,3*rad);
  const wanted=Q().setFromEuler(e).multiply(targetHeadRest);
  target.getWorldQuaternion(targetWorld);
  targetHead.parent.getWorldQuaternion(parentQ).invert();
  targetHead.quaternion.copy(parentQ.multiply(targetWorld).multiply(wanted)).normalize();
  targetHead.updateWorldMatrix(false,true);
  jointAudit.headSamples++;jointAudit.maxHeadDown=Math.max(jointAudit.maxHeadDown,e.x/rad);
 }
 function correctPalms(){
  target.getWorldQuaternion(targetWorld);
  for(const p of palms){
   const frame=inRigQ(source,p.s).multiply(p.sourceLocal);
   const desired=frame.clone().multiply(p.targetLocal);
   p.t.parent.getWorldQuaternion(parentQ).invert();
   p.t.quaternion.copy(parentQ.multiply(targetWorld).multiply(desired)).normalize();
   p.t.updateWorldMatrix(false,true);
   jointAudit.palmSamples++;jointAudit.maxWristFrameError=Math.max(jointAudit.maxWristFrameError,inRigQ(target,p.t).angleTo(desired)/rad);
  }
 }
 function correctFeet(){
  const up=V().set(0,1,0),rad=Math.PI/180;
  target.getWorldQuaternion(targetWorld);
  for(const f of footFrames){
   // Reconstruct anatomical foot forward and sole normal from the donor's
   // rest-relative rotation, expressed in the target foot's own bind axes.
   const d=inRigQ(source,f.sa).multiply(f.sRestInv);
   const forward=f.sourceForward.clone().applyQuaternion(d).applyQuaternion(f.sourceToTarget).normalize();
   const normal=up.clone().applyQuaternion(d).applyQuaternion(f.sourceToTarget).normalize();
   const lift=point(source,f.sa).y-f.sourceHeight;
   const ground=lift<=f.legLength*.075;
   const horizontal=forward.clone();horizontal.y=0;
   if(horizontal.lengthSq()<1e-7){horizontal.copy(f.sourceForward).applyQuaternion(f.sourceToTarget);horizontal.y=0;}
   horizontal.normalize();
   const pitch=clamp(Math.asin(clamp(forward.y,-1,1)),(ground?-42:-75)*rad,(ground?42:75)*rad);
   const z=horizontal.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch)).normalize();
   const x=up.clone().cross(z).normalize(),y=z.clone().cross(x).normalize();
   const n=normal.addScaledVector(z,-normal.dot(z));
   const requested=n.lengthSq()>1e-8?Math.atan2(-n.dot(x),n.dot(y)):0;
   const limit=(ground?24:52)*rad,roll=clamp(requested,-limit,limit);
   const sole=y.applyAxisAngle(z,roll);
   const q=basis(z,sole).multiply(f.targetBind);
   f.ta.parent.getWorldQuaternion(parentQ).invert();f.ta.quaternion.copy(parentQ.multiply(targetWorld).multiply(q)).normalize();f.ta.updateWorldMatrix(false,true);
   // Toe flexion is local to the actual Felix toe, never an independent
   // world rotation that could counter-rotate the sandal after ankle IK.
   const toeDelta=f.sToeRest.clone().multiply(f.st.quaternion).normalize();
   if(toeDelta.w<0)toeDelta.set(-toeDelta.x,-toeDelta.y,-toeDelta.z,-toeDelta.w);
   const angle=2*Math.acos(clamp(toeDelta.w,-1,1));
   if(angle>35*rad)toeDelta.copy(Q().slerp(toeDelta,35*rad/angle));
   f.tt.quaternion.copy(f.tToeRest).multiply(toeDelta).normalize();f.tt.updateWorldMatrix(false,true);
   footAudit.samples++;footAudit.minSoleUp=Math.min(footAudit.minSoleUp,sole.y);
   const key=ground?'maxGroundRoll':'maxAirRoll';footAudit[key]=Math.max(footAudit[key],Math.abs(roll)/rad);
  }
 }
 function aim(b,child,direction){
  const current=child.getWorldPosition(V()).sub(b.getWorldPosition(V()));
  if(current.lengthSq()<1e-12||direction.lengthSq()<1e-12)return;
  turn.setFromUnitVectors(current.normalize(),direction.clone().normalize());
  b.getWorldQuaternion(desiredQ);desiredQ.premultiply(turn);
  b.parent.getWorldQuaternion(parentQ).invert();
  b.quaternion.copy(parentQ.multiply(desiredQ)).normalize();
  b.updateWorldMatrix(false,true);
 }
 function naturalLegGoal(c){
  const [s0,s1,s2]=c.s.map(b=>point(source,b)),a=point(target,c.t[0]);
  const goal=a.add(s1.clone().sub(s0).normalize().multiplyScalar(c.upper.target)).add(s2.clone().sub(s1).normalize().multiplyScalar(c.lower.target));
  const sp=point(source,sb.get('下半身')),tp=point(target,tb.get('下半身')),d=s2.clone().sub(sp);
  d.set(d.x*ratios.hips,d.y*legRatio,d.z*legRatio);
  return goal.lerp(tp.add(d),.35);
 }
 function updateSupport(seconds,dt,reset){
  const shift=V();let weights=0;
  for(const c of legs){
   const f=footFrames.find(x=>x.sa===c.s[2]),p=point(source,c.s[2]),toe=point(source,f.st);
   if(reset||!c.support)c.support={previous:null,previousTarget:null,age:0,weight:0,anchor:null,previousToe:null};
   const s=c.support,goal=naturalLegGoal(c);
   const ankleSpeed=s.previous&&dt>0?horizontal(p.clone().sub(s.previous)).length()/dt/f.legLength:Infinity;
   const toeSpeed=s.previousToe&&dt>0?horizontal(toe.clone().sub(s.previousToe)).length()/dt/f.legLength:Infinity;
   const near=p.y-f.sourceHeight<=f.legLength*.065;
   const enter=near&&ankleSpeed<.20&&toeSpeed<.28;
   const stay=p.y-f.sourceHeight<=f.legLength*.095&&ankleSpeed<.38&&toeSpeed<.46;
   if(dt>0){
    s.age=enter?s.age+dt:0;
    if(!s.anchor&&s.age>=.055)s.anchor=(s.previousTarget??goal).clone();
    const requested=s.anchor&&stay?1:0;
    s.weight=clamp(s.weight+(requested?dt/.075:-dt/.06),0,1);
    if(!requested&&s.weight===0)s.anchor=null;
   }
   s.previous=p;s.previousToe=toe;s.sourceStep=Number.isFinite(ankleSpeed)?ankleSpeed*dt:0;
   if(near)supportAudit.sourceContactSamples++;
   if(s.anchor&&s.weight>0){
    shift.addScaledVector(horizontal(s.anchor.clone().sub(goal)),s.weight);weights+=s.weight;
   }
  }
  if(supportRoot&&weights>0){
   shift.divideScalar(weights).multiplyScalar(.38*Math.min(1,weights));
   if(shift.length()>nativeLeg*.045)shift.setLength(nativeLeg*.045);
   const a=supportRoot.parent.worldToLocal(target.localToWorld(V()));
   const b=supportRoot.parent.worldToLocal(target.localToWorld(shift.clone()));
   supportRoot.position.add(b.sub(a));target.updateMatrixWorld(true);
   supportAudit.maxRootShiftRatio=Math.max(supportAudit.maxRootShiftRatio,shift.length()/nativeLeg);
  }
 }
 function apply(seconds){
  source.updateMatrixWorld(true);target.updateMatrixWorld(true);
  const reset=seconds<previousSeconds||seconds-previousSeconds>.15||!Number.isFinite(previousSeconds);
  const dt=reset?0:Math.max(0,seconds-previousSeconds);
  if(reset)for(const c of chains)c.lastPole=null;
  previousSeconds=seconds;
  updateSupport(seconds,dt,reset);
  source.getWorldQuaternion(sourceWorld).invert();target.getWorldQuaternion(targetWorld);
  const sChest=sb.get('上半身2')??sb.get('上半身'),tChest=tb.get('上半身2')??tb.get('上半身');
  const sPelvis=sb.get('下半身'),tPelvis=tb.get('下半身');
  for(const c of chains){
   const [s0,s1,s2]=c.s.map(b=>point(source,b)),[a,b,end]=c.t.map(b=>point(target,b));
   // Build an anatomically scaled endpoint from EACH segment; never scale the target bones.
   const u=s1.clone().sub(s0),l=s2.clone().sub(s1);
   const reach=u.clone().normalize().multiplyScalar(c.upper.target).add(l.clone().normalize().multiplyScalar(c.lower.target));
   const goal=a.clone().add(reach);
   // For near-body hand cues, preserve the reference relative to chest/waist,
   // using shoulder/torso/depth proportions, rather than letting hands float away.
   const waist=seconds<6.18||(seconds>=9.95&&seconds<13.25);
   const whistle=seconds>=23.45&&seconds<25.94;
   if(c.kind==='arm'&&(waist||whistle)){
    const sp=point(source,waist?sPelvis:sChest),tp=point(target,waist?tPelvis:tChest);
    const d=s2.clone().sub(sp);d.set(d.x*ratios.shoulders,d.y*ratios.torso,d.z*armRatio);
    goal.lerp(tp.add(d),.65);
   }else if(c.kind==='leg'){
    const sp=point(source,sPelvis),tp=point(target,tPelvis),d=s2.clone().sub(sp);
    d.set(d.x*ratios.hips,d.y*legRatio,d.z*legRatio);
    goal.lerp(tp.add(d),.35);
    const s=c.support;
    if(s?.anchor&&s.weight>0){goal.x+=(s.anchor.x-goal.x)*s.weight;goal.z+=(s.anchor.z-goal.z)*s.weight;}
   }
   const axis=goal.clone().sub(a),distance=axis.length();
   if(distance<1e-7)continue;axis.divideScalar(distance);
   // Actual current target chain lengths include any intervening PMX helper bones.
   const A=b.distanceTo(a),B=end.distanceTo(b);
   if(Math.min(A,B)<1e-7)continue;
   // Limit anatomical flexion using actual lengths; straight = 0 degrees.
   const maxBend=(c.kind==='leg'?150:155)*rad;
   const minReach=Math.sqrt(Math.max(0,A*A+B*B+2*A*B*Math.cos(maxBend)));
   const r=clamp(distance,Math.max(Math.abs(A-B)+1e-5,minReach),A+B-1e-5);
   const x=(A*A+r*r-B*B)/(2*r),h=Math.sqrt(Math.max(0,A*A-x*x));
   const pole=u.clone().addScaledVector(axis,-u.dot(axis));
   if(pole.lengthSq()<1e-8){pole.copy(b).sub(a);pole.addScaledVector(axis,-pole.dot(axis));}
   if(pole.lengthSq()<1e-8){pole.set(0,0,1).addScaledVector(axis,-axis.z);if(pole.lengthSq()<1e-8)pole.set(1,0,0).addScaledVector(axis,-axis.x);}
   // Near extension the bend plane is poorly conditioned. Reuse its
   // last reliable direction only in this narrow region, avoiding knee flips.
   pole.normalize();
   if(c.lastPole&&h/Math.min(A,B)<.12){const old=c.lastPole.clone().addScaledVector(axis,-c.lastPole.dot(axis));if(old.lengthSq()>1e-6){old.normalize();if(old.dot(pole)<0)pole.copy(old);else pole.lerp(old,.65).normalize();}}
   c.lastPole=pole.clone();
   const elbow=a.clone().addScaledVector(axis,x).addScaledVector(pole,h);
   const wrist=a.clone().addScaledVector(axis,r);
   c.t[2].getWorldQuaternion(endQ);
   const worldElbow=target.localToWorld(elbow),worldWrist=target.localToWorld(wrist);
   aim(c.t[0],c.t[1],worldElbow.sub(c.t[0].getWorldPosition(V())));
   aim(c.t[1],c.t[2],worldWrist.sub(c.t[1].getWorldPosition(V())));
   // Preserve donor wrist/ankle orientation after the IK chain correction.
   c.t[2].parent.getWorldQuaternion(parentQ).invert();c.t[2].quaternion.copy(parentQ.multiply(endQ)).normalize();
   c.t[2].updateWorldMatrix(false,true);
   const aa=point(target,c.t[0]),bb=point(target,c.t[1]),ee=point(target,c.t[2]);
   const actual=bb.sub(aa).angleTo(ee.sub(point(target,c.t[1])))/rad;
   jointAudit.samples++;const key=c.kind==='leg'?'maxKneeBend':'maxElbowBend';jointAudit[key]=Math.max(jointAudit[key],actual);
  }
  correctHead();correctPalms();correctFeet();
  for(const c of legs){const s=c.support,p=point(target,c.t[2]);supportAudit.samples++;
   if(s.anchor&&s.weight>.9){supportAudit.lockedSamples++;supportAudit.maxAnchorErrorRatio=Math.max(supportAudit.maxAnchorErrorRatio,horizontal(p.clone().sub(s.anchor)).length()/nativeLeg);supportAudit.maxSourceStepRatio=Math.max(supportAudit.maxSourceStepRatio,s.sourceStep);if(s.previousTarget)supportAudit.maxTargetStepRatio=Math.max(supportAudit.maxTargetStepRatio,horizontal(p.clone().sub(s.previousTarget)).length()/nativeLeg);}
   s.previousTarget=p;
  }
 }
 return {ratios,segments,footAudit,jointAudit,supportAudit,apply};
}
