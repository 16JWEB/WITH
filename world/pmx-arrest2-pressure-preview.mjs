import {createStageFootContactPlan} from './common-stage-foot-contact.mjs';
import {createCanonicalRetargetTimeline,frameTiming} from './retarget-pose-core.mjs';
import {loadDanceMaster} from './shared-dance-masters.mjs?v=neon-planted-389';
import {bindArrest2Head,loadArrest2Head} from './arrest2-head-track.mjs?v=pmx-head1';
// Direct source-to-PMX adapter: no Leni model, animation, or proportions.
// All source points and manual teaching cues are shared; target bind dimensions stay native.
import {polishMasterPositions} from './arrest2-motion-polish.mjs?v=1';
import {decodeSharedDance} from './shared-dance-retarget.mjs?v=common-dance-369';
import {adminArrestV005Buffer} from './arrest2-knee-v005-admin.mjs?v=1';
import {createArrestV006Native,arrestV006FootPitch,arrestV006Enabled} from './arrest2-v006-review.mjs';
import {ARREST2_SOURCE,inIntervals} from './arrest2-source-metadata.mjs?v=arrest-support-v004';
import {createLeniArrest2Fix,aimArrest2Arm} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
export async function bindPmxArrest2Source(T,rig,canPlay=()=>true,{gunGap=.70,reviewClearance=true,scopedStageContact=null}={}){
 const [master,headTrack]=await Promise.all([loadDanceMaster('arrest2'),loadArrest2Head()]);
 const clip=decodeSharedDance(adminArrestV005Buffer(master.raw,'shared'));
 if(clip.fps!==60||clip.count!==2472||!canPlay())throw Error('Invalid or cancelled Arrest2 source');
 const polishedPositions=polishMasterPositions(T,clip.positions,clip.count);
 const source={...clip,positions:polishedPositions,cuts:ARREST2_SOURCE.cuts};
 const timeline=createCanonicalRetargetTimeline(T,source);
 const plan=(scopedStageContact||globalThis.__WITH_LOCAL_CONTACT_QA__===true)?createStageFootContactPlan({
  fps:clip.fps,frameCount:clip.count,cuts:source.cuts,contacts:ARREST2_SOURCE.contact,entryFrames:0,releaseFrames:5
 }):null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),clamp=T.MathUtils.clamp,rad=Math.PI/180;
 const bones=rig.skeleton.bones,byName=new Map(bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>byName.get(n);
 const original=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 const restore=a=>{for(const {b,p,q,s} of a){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}};
 try{
 rig.skeleton.pose();rig.updateWorldMatrix(true,true);
 const bind=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
 const p=b=>rig.worldToLocal(b.getWorldPosition(V())),mid=(a,b)=>a.clone().lerp(b,.5),vec=(a,b)=>b.clone().sub(a);
 const modelQ=b=>rig.getWorldQuaternion(Q()).invert().multiply(b.getWorldQuaternion(Q()));
 const setQ=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(rig.getWorldQuaternion(Q())).multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 function frame(up,across){
  const y=up.clone().normalize(),z=across.clone().cross(y).normalize(),x=y.clone().cross(z).normalize();
  if(Math.min(x.lengthSq(),y.lengthSq(),z.lengthSq())<.9)return null;
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 }
 function calibrate(b,q){if(!b||!q)return null;return {b,offset:q.clone().invert().multiply(modelQ(b))};}
 function orient(c,q,weight=1){if(c&&q){const desired=q.clone().multiply(c.offset);setQ(c.b,modelQ(c.b).slerp(desired,weight));}}
 const sourcePoint=(i,k)=>V().fromArray(polishedPositions,i*210+k*3).multiplyScalar(.0001);
 const sample=(i,j,t,k)=>sourcePoint(i,k).lerp(sourcePoint(j,k),t);
 const sideDefs=[{letter:'左',index:0,shoulder:5,elbow:7,wrist:62,hip:9,knee:11,ankle:13,toe:15,heel:17},{letter:'右',index:1,shoulder:6,elbow:8,wrist:41,hip:10,knee:12,ankle:14,toe:18,heel:20}];
 const descendant=(b,a)=>{for(let n=b.parent;n;n=n.parent)if(n===a)return true;return false;};
 const chain=(names)=>{const a=names.map(get);return a.every(Boolean)&&descendant(a[1],a[0])&&descendant(a[2],a[1])?a:null;};
 const digitNames=['親指','人指','中指','薬指','小指'];
 const sides=sideDefs.map(s=>{
  const n=s.letter,arm=chain([n+'腕',n+'ひじ',n+'手首']),leg=chain([n+'足D',n+'ひざD',n+'足首D']),regular=chain([n+'足',n+'ひざ',n+'足首']);
  if(!arm||!leg)throw Error('Required PMX chain missing '+n);
  const fingers=digitNames.map((name,f)=>Array.from({length:3},(_,j)=>get(n+name+(f===0?j:j+1))));
  const toe=get(n+'足先EX');if(!toe)throw Error('Missing PMX toe '+n);
  const footForward=vec(p(leg[2]),p(toe));footForward.y=0;
  if(footForward.lengthSq()<1e-8)throw Error('Degenerate foot '+n);
  const footBasis=frame(V().set(0,1,0),V().set(0,1,0).cross(footForward.normalize()));
  const palmFrame=(points)=>{const z=vec(points[0],points[1]).normalize(),x=vec(points[3],points[2]);x.addScaledVector(z,-x.dot(z)).normalize();const y=z.clone().cross(x).normalize();return x.lengthSq()>.9&&y.lengthSq()>.9?Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)):null;};
  const hand=arm[2],palmCal=fingers.every(a=>a.every(Boolean))?calibrate(hand,palmFrame([p(hand),p(fingers[2][0]),p(fingers[1][0]),p(fingers[4][0])])):null;
  const lengths=a=>[p(a[0]).distanceTo(p(a[1])),p(a[1]).distanceTo(p(a[2]))];
  return {...s,arm,leg,regular,fingers,toeBone:toe,footCal:calibrate(leg[2],footBasis),regularFoot:regular?calibrate(regular[2],footBasis):null,palmFrame,palmCal,armLengths:lengths(arm),legLengths:lengths(leg),anchor:null,lastContact:false};
 });
 const hips=sides.map(s=>p(s.leg[0])),shoulders=sides.map(s=>p(s.arm[0]));
 const hip=mid(...hips),shoulder=mid(...shoulders);
 const pelvis=get('腰')??get('下半身'),lower=get('下半身'),chest=get('上半身'),chest2=get('上半身2');
 const pelvisBasis=frame(vec(hip,shoulder),vec(hips[1],hips[0])),chestBasis=frame(vec(hip,shoulder),vec(shoulders[1],shoulders[0]));
 const pelvisCal=calibrate(pelvis,pelvisBasis),lowerCal=calibrate(lower,pelvisBasis),chestCal=calibrate(chest,chestBasis),chest2Cal=calibrate(chest2,chestBasis);
 const applyHead=bindArrest2Head(T,rig,headTrack);
 const root=['センター','グルーブ','全ての親'].map(get).find(b=>b&&sides.every(s=>descendant(s.leg[0],b)&&descendant(s.arm[0],b)));
 if(!root)throw Error('No common PMX translation root');
 const rootRest=root.position.clone(),targetLeg=(sides[0].legLengths.reduce((a,b)=>a+b)+sides[1].legLengths.reduce((a,b)=>a+b))/2;
 const sourceLeg=[];for(let i=0;i<clip.count;i+=12){for(const s of sides){sourceLeg.push(sourcePoint(i,s.hip).distanceTo(sourcePoint(i,s.knee))+sourcePoint(i,s.knee).distanceTo(sourcePoint(i,s.ankle)));}}sourceLeg.sort((a,b)=>a-b);
 const scale=targetLeg/sourceLeg[Math.floor(sourceLeg.length/2)];if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid source scale');
 const teaching=createLeniArrest2Fix(T,rig,{correctNeck:false,gunGap});
 const reviewV006=createArrestV006Native(T,rig,{clearanceEnabled:reviewClearance}),v006=arrestV006Enabled();
 if(teaching.mappedHands!==2)throw Error('Teaching requires both 15-joint PMX hands');
 const diagnostics={source:'arrest2-shared.motion',teachingHands:teaching.mappedHands,frames:0,authoredFrames:0,contactSamples:0,maxBoneDrift:0,maxFootPitch:0,cutResets:0};
 function aim(b,child,d){
  if(!b||!child||d.lengthSq()<1e-10)return;
  const old=vec(p(b),p(child)).normalize();if(old.lengthSq()<.9)return;
  setQ(b,Q().setFromUnitVectors(old,d.clone().normalize()).multiply(modelQ(b)));
 }
 function moveRoot(delta){
  const a=root.parent.worldToLocal(rig.localToWorld(V())),b=root.parent.worldToLocal(rig.localToWorld(delta.clone()));
  root.position.copy(rootRest).add(b.sub(a));rig.updateWorldMatrix(true,true);
 }
 function solve(a,points,goal,limit){
  const u=vec(points[0],points[1]),l=vec(points[1],points[2]);
  aim(a[0],a[1],u);aim(a[1],a[2],l);
  if(goal){
   // Restrict maximum flexion before two-link solve, keep native lengths.
   const start=p(a[0]),d=vec(start,goal),A=p(a[0]).distanceTo(p(a[1])),B=p(a[1]).distanceTo(p(a[2]));
   const min=Math.sqrt(A*A+B*B+2*A*B*Math.cos(limit*rad));
   if(d.lengthSq()>1e-10){d.setLength(clamp(d.length(),min,A+B-1e-5));aimArrest2Arm(T,...a,rig.localToWorld(start.add(d)),1);}
  }
 }
 const stageOrigins=new Map();
 const hipAt=frame=>mid(sourcePoint(frame,9),sourcePoint(frame,10));
 function placeTorso(points,shot){
  let origin=stageOrigins.get(shot);if(!origin){origin=hipAt(shot);stageOrigins.set(shot,origin);}
  const h=mid(points[9],points[10]),sh=mid(points[5],points[6]);
  moveRoot(vec(origin,h).multiplyScalar(scale));
  const pf=frame(vec(h,sh),vec(points[10],points[9])),cf=frame(vec(h,sh),vec(points[6],points[5]));
  orient(pelvisCal,pf);orient(lowerCal,pf);orient(chestCal,cf,.67);orient(chest2Cal,cf);
 }
 const limbGoal=(a,src,len)=>p(a[0]).add(vec(src[0],src[1]).normalize().multiplyScalar(len[0])).add(vec(src[1],src[2]).normalize().multiplyScalar(len[1]));
 const anchors=sides.map(()=>new Map());
 function prepareAnchor(side,event){
  if(!event||anchors[side.index].has(event.anchorFrame))return;
  restore(bind);rig.updateWorldMatrix(true,true);
  const points=timeline.samplePoints(event.anchorFrame/clip.fps);
  placeTorso(points,event.shotStart);
  anchors[side.index].set(event.anchorFrame,limbGoal(side.leg,[points[side.hip],points[side.knee],points[side.ankle]],side.legLengths));
 }
 let previous=-Infinity,prevShot=-1;
 function apply(seconds){
  const {frame:i}=frameTiming(source,seconds);
  const shot=i>=ARREST2_SOURCE.cuts[0]?ARREST2_SOURCE.cuts[0]:0;
  if(shot!==prevShot||seconds<previous||seconds-previous>.15){for(const s of sides){s.anchor=null;s.lastContact=false;}diagnostics.cutResets++;}
  const sourceFrame=seconds*clip.fps,scope=scopedStageContact;
  const mixU=scope?(scope.enabled?clamp(Math.min(sourceFrame-scope.start,scope.end-sourceFrame)/scope.ramp,0,1):0):1;
  const stageMix=mixU*mixU*(3-2*mixU);
  const planActive=plan&&stageMix>0;
  const constraints=sides.map(s=>planActive?plan.sample(s.index,seconds):null);
  for(const s of sides)prepareAnchor(s,constraints[s.index]);
  prevShot=shot;previous=seconds;restore(bind);rig.updateWorldMatrix(true,true);
  const points=timeline.samplePoints(seconds);
  placeTorso(points,shot);
  applyHead(seconds);
  for(const s of sides){
   const ap=[points[s.shoulder],points[s.elbow],points[s.wrist]],lp=[points[s.hip],points[s.knee],points[s.ankle]];

   solve(s.arm,ap,limbGoal(s.arm,ap,s.armLengths),155);
   const contact=inIntervals(ARREST2_SOURCE.contact[s.index],i),goal=limbGoal(s.leg,lp,s.legLengths);
   if(contact)diagnostics.contactSamples++;
   if(scope||!plan){
    if(contact&&(!s.lastContact||!s.anchor))s.anchor=goal.clone();
    if(!contact)s.anchor=null;
   }
   if(planActive){
    const event=constraints[s.index],anchor=event?anchors[s.index].get(event.anchorFrame):null;
    const px=anchor?goal.x+(anchor.x-goal.x)*event.weight:goal.x;
    const pz=anchor?goal.z+(anchor.z-goal.z)*event.weight:goal.z;
    const bx=contact&&s.anchor?s.anchor.x:goal.x,bz=contact&&s.anchor?s.anchor.z:goal.z;
    goal.x=bx+(px-bx)*stageMix;goal.z=bz+(pz-bz)*stageMix;
   }else if(contact&&s.anchor){goal.x=s.anchor.x;goal.z=s.anchor.z;}
   s.lastContact=contact;solve(s.leg,lp,goal,150);if(s.regular)solve(s.regular,lp,goal,150);
   const fd=vec(points[s.heel],points[s.toe]),pitch=arrestV006FootPitch(seconds,s.index,contact,Math.atan2(fd.y,Math.hypot(fd.x,fd.z))/rad,v006)*rad;
   fd.y=0;if(fd.lengthSq()>1e-8){fd.normalize();const z=fd.multiplyScalar(Math.cos(pitch)).add(V().set(0,Math.sin(pitch),0));const x=V().set(0,1,0).cross(z).normalize(),up=z.clone().cross(x).normalize();const fq=frame(up,x);orient(s.footCal,fq);orient(s.regularFoot,fq);}
   diagnostics.maxFootPitch=Math.max(diagnostics.maxFootPitch,Math.abs(pitch)/rad);
   const fingers=Array.from({length:5},(_,k)=>[3,2,1,0].map(j=>points[s.wrist-20+k*4+j]));
   orient(s.palmCal,s.palmFrame([points[s.wrist],fingers[2][0],fingers[1][0],fingers[4][0]]));
   for(let k=0;k<5;k++){const a=s.fingers[k];if(!a.every(Boolean))continue;for(let l=0;l<2;l++)aim(a[l],a[l+1],vec(fingers[k][l],fingers[k][l+1]));const local=vec(fingers[k][2],fingers[k][3]);const prior=vec(p(a[1]),p(a[2])).normalize();if(local.lengthSq()>1e-9&&prior.lengthSq()>.9)setQ(a[2],Q().setFromUnitVectors(prior,local.normalize()).multiply(modelQ(a[2])));}
  }
  // All additional user-taught timing and finger shapes are evaluated here,
  // on this character's native palm axes, exactly as on Leni.
  teaching(seconds);
  // Judge additive arm correction against this frame's shared 3D source, not Leni's joint axes.
  reviewV006(seconds,{directionScore:side=>{
   const s=sides[side.index],ids=[s.shoulder,s.elbow,s.wrist];
   return [0,1].map(k=>vec(p(s.arm[k]),p(s.arm[k+1])).angleTo(vec(points[ids[k]],points[ids[k+1]]))/rad);
  }});
  diagnostics.frames++;if(ARREST2_SOURCE.authored.some(a=>inIntervals(a,i)))diagnostics.authoredFrames++;
  rig.updateWorldMatrix(true,true);rig.skeleton.update();
 }
 // The stabilized source uses Y-up ground near zero. Preserve its air height;
 // during a verified contact bring the lowest visible sole to ground.
 function groundClearance(seconds){
  const f=clamp(seconds*clip.fps,0,clip.count-1),i=Math.floor(f),j=ARREST2_SOURCE.cuts.includes(i+1)?i:Math.min(i+1,clip.count-1),t=f-i;
  const low=Math.min(...[15,17,18,20].map(k=>sample(i,j,t,k).y));
  let weight=0;
  for(const ranges of ARREST2_SOURCE.contact)for(const [a,b] of ranges){
   const distance=f<a?a-f:f>b-1?f-(b-1):0;
   const u=clamp(1-distance/4,0,1);
   weight=Math.max(weight,u*u*(3-2*u));
  }
  return Math.max(0,low)*scale*Math.abs(rig.getWorldScale(V()).y)*(1-weight);
 }
 return {duration:clip.count/clip.fps,upperBodyRevision:v006&&reviewClearance&&reviewV006.clearanceStats?'v006-felix-source-review2':null,clearanceStats:reviewV006.clearanceStats??null,apply,groundClearance,deterministicStageContact:plan!==null,diagnostics,dispose(){restore(original);rig.updateWorldMatrix(true,true);rig.skeleton.update();}};
 }catch(e){restore(original);rig.updateWorldMatrix(true,true);throw e;}
}
