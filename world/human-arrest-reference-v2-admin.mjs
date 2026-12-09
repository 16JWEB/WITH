// Reference-video diagnostic only. The 10Hz file contains NEW AI candidates, not the old skeleton.
// All missing coordinates are marked; depth, foot alignment, hand rotations are estimates.
import {createArrestQuick} from './human-arrest-quick-admin.mjs';
import {aimFixedBone} from './human-dance-fixed-limb-depth-v2-admin.mjs';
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
export function createArrestReference(T,d){
 const rows=validateReference(d),base=createArrestQuick(T,adaptReference(d)),target=base.target,b=target.rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 target.group.updateMatrixWorld(true);
 const handAxes=Object.fromEntries(['L','R'].map(s=>[s,b['middle1'+s].getWorldPosition(V()).sub(b['hand'+s].getWorldPosition(V())).applyQuaternion(b['hand'+s].getWorldQuaternion(Q()).invert())]));
 function apply(frame){
  const result=base.apply(frame),sample=clamp(frame/3,0,411),idx=Math.round(sample),r=rows[idx];let active=0;
  // Do not transfer hand ownership across gaps/camera cut. Fade candidates to neutral outside a short measured neighborhood.
  for(const [side,s] of [[0,'R'],[1,'L']]){
   let nearest=null;
   for(let i=Math.max(0,idx-1);i<=Math.min(411,idx+1);i++){
    if((i<117)!==(sample<350/3))continue;
    const h=rows[i].hands.find(h=>h.side===side),dt=Math.abs(i-sample);
    if(h&&dt<=1&&(!nearest||dt<nearest.dt))nearest={h,dt};
   }
   if(!nearest)continue;
   const {h,dt}=nearest,w=clamp(1-dt,0,1)*.8,p=h.points,dir=V().set(p[9][0]-p[0][0],p[0][1]-p[9][1],(p[9][2]-p[0][2])*.25),node=b['hand'+s],axis=handAxes[s];
   if(dir.length()<1e-5||axis.length()<1e-5||w<=0)continue;
   const before=node.quaternion.clone();aimFixedBone(T,node,axis,node.parent.getWorldQuaternion(Q()),dir.normalize().multiplyScalar(axis.length()).toArray());node.quaternion.slerpQuaternions(before,node.quaternion.clone(),w).normalize();
   for(const [j,name] of fingers.entries())for(let k=1;k<=3;k++){
    const i=1+4*j+k-1,A=p[k===1?0:i-1],B=p[i],C=p[i+1],a=V().set(B[0]-A[0],A[1]-B[1],B[2]-A[2]),c=V().set(C[0]-B[0],B[1]-C[1],C[2]-B[2]),bone=b[name+k+s];
    if(!bone||a.length()<1e-5||c.length()<1e-5)continue;
    // Hand model flex proxy, not independently measured anatomical angle.
    bone.quaternion.multiply(Q().setFromAxisAngle(V().set(0,0,1),(s==='L'?1:-1)*clamp(a.angleTo(c),0,1.1)*w)).normalize();
   }
   active++;
  }
  target.group.updateMatrixWorld(true);target.rig.skeleton.update();
  return {...result,activeHands:active,referenceAI:true,uncertain:core.filter(j=>r.flags[j]!==0).length,shortGap:core.filter(j=>r.flags[j]===1).length,longGap:core.filter(j=>r.flags[j]===2).length};
 }
 return {...base,apply};
}
