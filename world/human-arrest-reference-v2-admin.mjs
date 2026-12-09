// Reference-video diagnostic only. The 10Hz file contains NEW AI candidates, not the old skeleton.
// All missing coordinates are marked; depth, foot alignment, hand rotations are estimates.
import {createArrestQuick} from './human-arrest-quick-admin.mjs?v=19';
import {composeFullR19,donorWeightAt} from './human-arrest-full-r19-admin.mjs?v=19';
import {aimFixedBone} from './human-dance-fixed-limb-depth-v2-admin.mjs';
import {stabilizePalmTrack} from './human-arrest-source-lock-r18-admin.mjs';
export const REFERENCE_SHA='04f29b1305df9c56b56da784b906d72c8724143c4d447157226da24e4d5e752f';
export const DATA_SHA='fe1927f26800883616561b3d325d3275cc009f7fde4bc5f675b2c04450e827a1';
// MediaPipe uses anatomical side; WITH's rest rig labels L at negative X, R at positive X.
// Front-facing reference: subject right (12/14/16,24/26/28) belongs to rig L.
// Keep identity fixed through crossing poses rather than sorting joints per frame.
const core=[12,14,16,11,13,15,24,26,28,23,25,27], fingers=['thumb','index','middle','ring','pinky'];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(p,n)=>Array.isArray(p)&&p.length===n&&p.every(Number.isFinite);
export function validateReference(d){
 if(d.schema!=='WITH_ARREST_REFERENCE_10HZ_V2'||d.reference_sha256!==REFERENCE_SHA||d.reference_fps!==10||d.reference_frames!==412||d.source_fps!==30||d.source_frames!==1236||d.primary!=='M3'||d.cut_frame!==350||d.frames?.length!==412)throw Error('참고 영상 데이터 형식 불일치');
 for(const [i,r] of d.frames.entries()){
  if(r.frame!==i||r.points?.length!==33||!r.points.every(p=>finite(p,2)&&p[0]>=0&&p[0]<=864&&p[1]>=30&&p[1]<=480)||r.flags?.length!==33||!r.flags.every(v=>[0,1,2].includes(v))||r.confidence?.length!==33||!r.confidence.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!Array.isArray(r.hands)||r.hands.length>2)throw Error('관절 후보 오류: '+i);
  for(const h of r.hands)if(![0,1].includes(h.side)||h.points?.length!==21||!h.points.every(p=>finite(p,3))||!Number.isFinite(h.wrist_error_px)||h.wrist_error_px>24)throw Error('손 후보 오류: '+i);
 }
 return d.frames;
}
export function adaptReference(d){
 const rows=validateReference(d);
 const map=(r,frame)=>({frame,points:core.map(j=>r.points[j].slice()),flags:core.map(j=>r.flags[j])});
 const result=rows.map(r=>map(r,r.frame*3));
 // Synthetic endpoints prevent blending across the camera cut; these are not new measurements.
 for(const [i,f] of [[116,349],[117,350],[411,1235]]){const r=map(rows[i],f);r.flags.fill(2);result.push(r);}
 result.sort((a,b)=>a.frame-b.frame);
 // Legacy renderer compatibility envelope only. This is NOT a claim that the original 30fps file was inferred.
 return {schema:'WITH_ARREST_QUICK_V1',source_sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',source_fps:30,source_frames:1236,primary:'M3',cut_frame:350,frames:result};
}
// R6: bounded, cut-aware offline filtering. No new measurements are inferred by this filter.
export function stabilizeReference(d){
 const rows=validateReference(d),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 return rows.map((r,i)=>{
  if(i===0||i===116||i===117||i===411)return r;
  const a=rows[i-1],z=rows[i+1],points=r.points.map((p,j)=>{
   const p0=a.points[j],p1=z.points[j],motion=dist(p0,p1),err=dist(p,[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2]);
   // Preserve high-speed changes and strong measured peaks; damp small stationary jitter.
   const stationary=motion<=8&&err<=12,weak=r.flags[j]!==0||r.confidence[j]<.7;
   const strength=stationary?(weak?.58:.32):(weak&&motion<=20&&err>12?.28:0);
   const maxShift=stationary?4:5;
   const dx=((p0[0]+p1[0])/2-p[0])*strength,dy=((p0[1]+p1[1])/2-p[1])*strength,k=Math.min(1,maxShift/Math.max(.001,Math.hypot(dx,dy)));
   return [p[0]+dx*k,p[1]+dy*k];
  });
  return {...r,points};
 });
}
export function createArrestReference(T,d,{fullPositionLock=false}={}){
 const rows=validateReference(d),filtered=stabilizeReference(d),adapted=adaptReference({...d,frames:filtered}),bodyData=fullPositionLock?composeFullR19(adapted):adapted,base=createArrestQuick(T,bodyData,{connected:true,sourcePositionLock:fullPositionLock,fullSourceLock:fullPositionLock}),target=base.target,b=target.rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 target.group.updateMatrixWorld(true);
 const handAxes=Object.fromEntries(['L','R'].map(s=>[s,b['middle1'+s].getWorldPosition(V()).sub(b['hand'+s].getWorldPosition(V())).applyQuaternion(b['hand'+s].getWorldQuaternion(Q()).invert())]));
 // R8: palm orientation and individual finger directions share the same wrist transform.
 function basis(forward,across){
  const y=forward.clone().normalize(),x=across.clone().addScaledVector(y,-across.dot(y));
  if(forward.lengthSq()<1e-8||x.lengthSq()<1e-6)return null;
  x.normalize();const z=x.clone().cross(y).normalize();
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)).normalize();
 }
 const handRest={};
 for(const s of ['L','R']){
  const hand=b['hand'+s],inv=hand.getWorldQuaternion(Q()).invert(),wrist=hand.getWorldPosition(V());
  const loc=n=>b[n+s].getWorldPosition(V()).sub(wrist).applyQuaternion(inv);
  const restBasis=basis(loc('middle1'),loc('index1').sub(loc('pinky1')));
  if(!restBasis)throw Error('invalid rest palm basis '+s);
  const joints=[];
  for(const [j,name] of fingers.entries())for(let k=1;k<=3;k++){
   const bone=b[name+k+s],child=k<3?b[name+(k+1)+s]:null;
   if(!bone)throw Error('missing finger '+name+k+s);
   // Distal tip has no separate bone; its rest outgoing axis is approximated from the previous phalanx.
   const offset=(child?.position??bone.position).clone();
   if(offset.lengthSq()<1e-10)throw Error('invalid finger axis '+bone.name);
   joints.push({bone,offset:offset.normalize(),rest:bone.quaternion.clone(),index:1+4*j+k-1,limit:(k===1?100:k===2?110:80)*Math.PI/180});
  }
  handRest[s]={basis:restBasis,joints};
 }
 const skeletonRest=target.rig.skeleton.bones.map(n=>({n,parent:n.parent,p:n.position.clone(),s:n.scale.clone()}));
 const restHead=b.head.quaternion.clone(),restNeck=b.neck?.quaternion.clone();
 const restFeet=Object.fromEntries(['L','R'].map(s=>[s,b['foot'+s].quaternion.clone()]));
 const rad=Math.PI/180,sameCut=(i,j)=>(i<117)===(j<117);
 const weight=(r,j)=>r.flags[j]===0?clamp(r.confidence[j],0,1):r.flags[j]===1?.35:.10;
 function poseHead(r){
  const h=r.R4_head?.smoothed_deg??r.R4_head;
  if(h&&[h.yaw_deg,h.pitch_deg,h.roll_deg].every(Number.isFinite))return [clamp(h.pitch_deg*rad,-.35,.35),clamp(h.yaw_deg*rad,-.65,.65),clamp(-h.roll_deg*rad,-.4,.4),r.R4_head.source==='model_face_plane_estimate'?.8:.35];
  const p=r.points,ears=Math.hypot(p[7][0]-p[8][0],p[7][1]-p[8][1]);
  if(ears<8||[0,7,8,9,10].some(j=>weight(r,j)<.55))return [0,0,0,0];
  const ex=(p[7][0]+p[8][0])/2,ey=(p[7][1]+p[8][1])/2,mx=(p[9][0]+p[10][0])/2,my=(p[9][1]+p[10][1])/2;
  return [clamp(((p[0][1]-ey)/Math.max(8,my-ey)-.45)*.45,-.3,.3),clamp((p[0][0]-ex)/ears*1.6,-.6,.6),clamp(-Math.atan2(p[7][1]-p[8][1],Math.max(1,Math.abs(p[7][0]-p[8][0]))),-.35,.35),.65];
 }
 const heads=filtered.map(poseHead);
 // Orientation samples must belong to the same anatomical side. No donor
 // palm is substituted into the primary track. Local Z remains estimated.
 const palms=[0,1].map(side=>stabilizePalmTrack(rows.map((row,i)=>{
  const h=(row.R4_hands??row.hands).find(h=>h.side===side&&h.source!=='donor_hand_transfer');
  if(!h||h.points?.length!==21||!h.points.every(p=>finite(p,3)))return {q:null,segment:i<117?0:1};
  const point=k=>V().set(h.points[k][0],-h.points[k][1],h.points[k][2]*.25);
  const forward=point(9).sub(point(0)),across=point(5).sub(point(17));
  if(forward.length()<2||across.length()<forward.length()*.13)return {q:null,segment:i<117?0:1};
  const q=basis(forward,across);
  return {q:q?.toArray()??null,segment:i<117?0:1};
 }),3));
 function palmAt(side,lo,hi,u){
  const a=palms[side][lo],z=palms[side][hi];
  if(!a&&!z)return null;
  const q=Q().fromArray((a??z).q);
  if(a&&z)q.slerp(Q().fromArray(z.q),u);
  return {q:q.normalize(),weight:(a?.weight??0)*(1-u)+(z?.weight??0)*u,observed:!!(a?.observed&&z?.observed)};
 }
 function sample(frame){
  const x=clamp(frame/3,0,411),lo=frame<350?Math.min(116,Math.floor(x)):Math.max(117,Math.floor(x)),hi=frame<350?Math.min(116,lo+1):Math.min(411,lo+1),u=clamp(x-lo,0,1);
  return {x,lo,hi,u,r:rows[u<.5?lo:hi]};
 }
 function apply(frame){
  const result=base.apply(frame),{x,lo,hi,u,r}=sample(frame);let active=0,palmProxies=0,feet=0,palmFrames=0,fingerJoints=0,palmEstimated=0;
  const donorWeight=fullPositionLock?donorWeightAt(frame):0,primaryWeight=1-donorWeight;
  const h0=heads[lo],h1=heads[hi],ang=h0.map((v,k)=>v+(h1[k]-v)*u),w=ang[3]*primaryWeight;
  b.head.quaternion.copy(restHead).multiply(Q().setFromEuler(new T.Euler(ang[0]*w*.8,ang[1]*w*.8,ang[2]*w*.8,'YXZ'))).normalize();
  if(restNeck)b.neck.quaternion.copy(restNeck).multiply(Q().setFromEuler(new T.Euler(ang[0]*w*.2,ang[1]*w*.2,ang[2]*w*.2,'YXZ'))).normalize();
  target.group.updateMatrixWorld(true);
  for(const [side,s] of [[0,'R'],[1,'L']]){
   if(primaryWeight<=1e-6)continue; // donor palm/face/foot rotation unmeasured
   // Each side remains independent. Blend consecutive hand candidates rather than restarting at every 10Hz sample.
   const near=[];
   for(let i=Math.max(0,lo-1);i<=Math.min(411,hi+1);i++){
    if(!sameCut(i,lo))continue;const dt=Math.abs(i-x);if(dt>=1.5)continue;
    const row=rows[i],canonical=row.R4_hands;const h=canonical?canonical.find(h=>h.side===side&&h.source!=='donor_hand_transfer'):row.hands.find(h=>h.side===side),donor=canonical?.find(h=>h.side===side&&h.source==='donor_hand_transfer');
    const candidate=h??(fullPositionLock?null:donor);if(!candidate||candidate.points?.length!==21||!candidate.points.every(p=>finite(p,3)))continue;
    // Keep each candidate wrist-relative and normalize by its palm scale before blending.
    // A moving wrist or a donor ROI scale must not distort finger angles.
    const cp=candidate.points,origin=cp[0],size=Math.hypot(cp[9][0]-origin[0],cp[9][1]-origin[1],(cp[9][2]-origin[2])*.25);
    if(!Number.isFinite(size)||size<2)continue;
    const error=Number.isFinite(candidate.wrist_error_px)?candidate.wrist_error_px:24;
    const reliability=h?clamp(1-error/48,.5,1):.35;
    const w=(1-dt/1.5)*reliability,relative=cp.map(p=>p.map((v,k)=>(v-origin[k])/size));
    near.push({p:relative,w,direct:!!h});
   }
   const total=near.reduce((a,c)=>a+c.w,0),node=b['hand'+s],axis=handAxes[s];
   let p=null,blend=0,dir=null;
   if(total>1e-5){
    p=Array.from({length:21},(_,j)=>Array.from({length:3},(_,k)=>near.reduce((a,c)=>a+c.p[j][k]*c.w,0)/total));
    // Opposite-facing hand candidates can cancel; do not drive the wrist with a near-zero blended axis.
    blend=Math.min(.82,total*.82);dir=V().set(p[9][0]-p[0][0],p[0][1]-p[9][1],(p[9][2]-p[0][2])*.25);
    if(dir.length()<.45){dir=null;blend=0;}else{if(near.some(n=>n.direct))active++;else palmProxies++;}
   }
   else {
    // Body-model wrist/finger landmarks are a palm direction proxy only, never 21 measured fingers.
    const j=side===0?15:16,ids=[j,j+2,j+4,j+6],p0=filtered[lo].points,p1=filtered[hi].points;
    const get=k=>p0[k].map((v,n)=>v+(p1[k][n]-v)*u),a=get(j),c=get(j+4);
    const palm=rows[lo].R4_palms?.find(h=>h.side===side),nextPalm=rows[hi].R4_palms?.find(h=>h.side===side);if(palm&&nextPalm&&palm.points?.length===4&&nextPalm.points?.length===4){const d0=palm.points[2].map((v,k)=>v-palm.points[0][k]),d1=nextPalm.points[2].map((v,k)=>v-nextPalm.points[0][k]);dir=V().set(d0[0]+(d1[0]-d0[0])*u,-(d0[1]+(d1[1]-d0[1])*u),0);blend=.22;palmProxies++;}else if(ids.every(k=>weight(rows[lo],k)>.5&&weight(rows[hi],k)>.5)){dir=V().set(c[0]-a[0],a[1]-c[1],0);blend=.28;palmProxies++;}
   }
   const stable=palmAt(side,lo,hi,u);
   if(stable&&stable.weight>0){
    dir=V().set(0,1,0).applyQuaternion(stable.q);
    blend=Math.max(blend,.72*stable.weight);
    if(!stable.observed)palmEstimated++;
   }
   blend*=primaryWeight;
   if(dir&&dir.length()>1e-5&&axis.length()>1e-5&&blend>0){
    const before=node.quaternion.clone(),parentInv=node.parent.getWorldQuaternion(Q()).invert(),rest=handRest[s];
    const point=i=>V().set(p[i][0],-p[i][1],p[i][2]*.25);
    const across=p?point(5).sub(point(17)):null;
    // Reject degenerate palms and very narrow side projections rather than inventing axial twist.
    const sourceBasis=p&&across.length()>.13?basis(point(9).sub(point(0)),across):null;
    let goal;
    if(stable){
     goal=parentInv.clone().multiply(stable.q).multiply(rest.basis.clone().invert()).normalize();palmFrames++;
    }else if(sourceBasis){
     goal=parentInv.clone().multiply(sourceBasis).multiply(rest.basis.clone().invert()).normalize();palmFrames++;
    }else{
     const from=axis.clone().normalize().applyQuaternion(before),to=dir.clone().normalize().applyQuaternion(parentInv);
     goal=Q().setFromUnitVectors(from,to).multiply(before).normalize();
    }
    const delta=before.angleTo(goal),amount=blend*Math.min(1,(105*rad)/Math.max(1e-6,delta));
    node.quaternion.slerpQuaternions(before,goal,amount).normalize();target.group.updateMatrixWorld(true);
    if(p&&sourceBasis){
     // Express all 15 segments in the observed palm frame, then re-express them in
     // the actual posed wrist frame. This keeps spread, curl and thumb opposition
     // attached to the wrist even when the wrist rotation is partially blended.
     const palmToWorld=node.getWorldQuaternion(Q()).multiply(rest.basis).multiply(sourceBasis.clone().invert());
     for(const j of rest.joints){
      const v=point(j.index+1).sub(point(j.index));
      if(v.lengthSq()<1e-6)continue;
      v.normalize().applyQuaternion(palmToWorld).applyQuaternion(j.bone.parent.getWorldQuaternion(Q()).invert());
      const restDir=j.offset.clone().applyQuaternion(j.rest),swing=Q().setFromUnitVectors(restDir,v);
      const angle=Q().angleTo(swing),goal=Q().slerp(swing,Math.min(1,j.limit/Math.max(1e-6,angle))).multiply(j.rest).normalize();
      j.bone.quaternion.slerpQuaternions(j.rest,goal,blend).normalize();j.bone.updateMatrixWorld(true);fingerJoints++;
     }
    }
   }
   // Heel/toe image-plane direction informs limited shoe roll, not measured depth or foot contact.
   const j=side===0?29:30,foot=b['foot'+s],shoeAngle=i=>{const row=filtered[i],shoe=row.shoe_orientation?.find(h=>h.side===side);if(shoe&&finite(shoe.direction_xy,2)&&shoe.source!=='unresolved'){const [x,y]=shoe.direction_xy;return clamp(Math.atan2(x,Math.max(.15,Math.abs(y))),-.42,.42);}const a=row.points[j],c=row.points[j+2];if(weight(row,j)<.55||weight(row,j+2)<.55||Math.hypot(c[0]-a[0],c[1]-a[1])<5)return null;return clamp(Math.atan2(c[0]-a[0],Math.max(4,Math.abs(c[1]-a[1]))),-.42,.42);};
   const a=shoeAngle(lo),c=shoeAngle(hi);foot.quaternion.copy(restFeet[s]);
   if(a!==null&&c!==null){foot.quaternion.multiply(Q().setFromEuler(new T.Euler(0,0,(a+(c-a)*u)*.55*primaryWeight))).normalize();feet++;}
   target.group.updateMatrixWorld(true);
  }
  target.rig.skeleton.update();
  if(feet){const mesh=target.mesh,pos=mesh.geometry.attributes.position,v=V();let low=Infinity;for(let i=0;i<pos.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}if(Number.isFinite(low)){target.group.position.y+=fullPositionLock?Math.max(0,-low):-low;target.group.updateMatrixWorld(true);target.rig.skeleton.update();}}
  const rigError=Math.max(...skeletonRest.map(({n,p,s,parent})=>n.parent!==parent||!n.scale.equals(s)?Infinity:n.position.distanceTo(p)));
  const finiteRig=target.rig.skeleton.boneMatrices.every(Number.isFinite);
  if(!finiteRig||rigError>1e-6||result.lengthError>1e-6)throw Error('R9 skeleton invariant failed');
  return {...result,rigError,finiteRig,activeHands:active,activeFeet:feet,palmProxies,palmFrames,palmEstimated,fingerJoints,headProxy:w>0,referenceAI:donorWeight===0,fullR19:fullPositionLock,donorWeight,bodyProvenance:fullPositionLock?bodyData.frames[Math.min(1235,Math.round(frame))].provenance:'legacy_10hz_candidate',uncertain:fullPositionLock?result.uncertain:core.filter(j=>r.flags[j]!==0).length,shortGap:donorWeight>0?0:core.filter(j=>r.flags[j]===1).length,longGap:donorWeight>0?0:core.filter(j=>r.flags[j]===2).length};
 }
 return {...base,apply};
}
