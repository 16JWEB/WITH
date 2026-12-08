// Coarse 41.2s source-derived diagnostic; not release choreography.
import {createConnectedShell} from './human-shell-connected-v1-admin.js';
import {aimFixedBone} from './human-dance-fixed-limb-depth-v2-admin.mjs';
const SOURCE='7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb';
const plan=[['upperArmL','forearmL',0,1],['forearmL','handL',1,2],['upperArmR','forearmR',3,4],['forearmR','handR',4,5],['thighL','shinL',6,7],['shinL','footL',7,8],['thighR','shinR',9,10],['shinR','footR',10,11]];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=-300&&p[0]<=1532&&p[1]>=-300&&p[1]<=987;
export function validateQuick(d){
 if(d.schema!=='WITH_ARREST_QUICK_V1'||d.source_sha256!==SOURCE||d.source_fps!==30||d.source_frames!==1236||d.primary!=='M3'||d.cut_frame!==350||!Array.isArray(d.frames)||d.frames.length!==415)throw Error('Invalid quick source or schema');
 const frames=d.frames;
 if(frames[0].frame!==0||frames.at(-1).frame!==1235||!frames.some(x=>x.frame===349)||!frames.some(x=>x.frame===350))throw Error('Missing timeline boundaries');
 for(let i=0;i<frames.length;i++){const r=frames[i];if(!Number.isInteger(r.frame)||(i&&(r.frame<=frames[i-1].frame||r.frame-frames[i-1].frame>3))||!Array.isArray(r.points)||r.points.length!==12||!r.points.every(point)||!Array.isArray(r.flags)||r.flags.length!==12||!r.flags.every(x=>[0,1,2].includes(x)))throw Error('Invalid quick sample');}
 return frames;
}
export function createArrestQuick(T,data){
 const rows=validateQuick(data),target=createConnectedShell(T).character(),rig=target.rig,b=rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 if(rig.skeleton.bones.length!==67){target.dispose();throw Error('67-bone mismatch');}
 target.group.updateMatrixWorld(true);
 const rest=rig.skeleton.bones.map(n=>({n,p:n.position.clone(),s:n.scale.clone(),q:n.quaternion.clone()}));
 const axes=plan.map(([n,c])=>b[c].getWorldPosition(V()).sub(b[n].getWorldPosition(V())).applyQuaternion(b[n].getWorldQuaternion(Q()).invert()));
 const lengths=axes.map(v=>v.length());
 // Use normalized image-plane vectors; depth remains explicitly inferred, not model Z.
 const median=a=>{const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];};
 const projected=plan.map(([, ,j,k])=>median(rows.map(r=>Math.hypot(r.points[k][0]-r.points[j][0],r.points[k][1]-r.points[j][1]))));
 const scale=median(rows.map(r=>Math.max(1,Math.hypot(r.points[9][0]-r.points[6][0],r.points[9][1]-r.points[6][1]))))/.19;
 const midpoint=(a,c)=>[(a[0]+c[0])/2,(a[1]+c[1])/2];
 function bracket(f){let lo=0,hi=rows.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(rows[m].frame<=f)lo=m;else hi=m-1;}const a=rows[lo],z=rows[Math.min(lo+1,rows.length-1)];if(a.frame<350&&z.frame>=350)return [a,a,0];return [a,z,z.frame===a.frame?0:(f-a.frame)/(z.frame-a.frame)];}
 function apply(frame){
  if(!Number.isFinite(frame)||frame<0||frame>1236)throw Error('outside quick timeline');
  const f=Math.min(frame,1235),[a,z,u]=bracket(f);
  const p=a.points.map((v,j)=>v.map((x,k)=>x+(z.points[j][k]-x)*u));
  for(const {n,q} of rest)n.quaternion.copy(q);
  const hip=midpoint(p[6],p[9]),shoulder=midpoint(p[0],p[3]),start=rows[f<350?0:rows.findIndex(r=>r.frame===350)].points,base=midpoint(start[6],start[9]);
  const lean=clamp(-Math.atan2(shoulder[0]-hip[0],Math.max(20,hip[1]-shoulder[1])),-.45,.45);
  b.pelvis.quaternion.setFromEuler(new T.Euler(0,0,clamp(-Math.atan2(p[9][1]-p[6][1],Math.max(20,Math.abs(p[9][0]-p[6][0]))),-.22,.22)));
  b.spine.quaternion.setFromEuler(new T.Euler(0,0,lean*.4));b.chest.quaternion.setFromEuler(new T.Euler(0,0,lean*.35));
  target.group.position.set(clamp((hip[0]-base[0])/Math.max(scale,1),-.7,.7),0,0);target.group.updateMatrixWorld(true);
  for(let i=0;i<plan.length;i++){const [n,c,j,k]=plan[i],dx=p[k][0]-p[j][0],dy=p[k][1]-p[j][1],len=Math.hypot(dx,dy);if(len<1e-3)continue;const depth=clamp(1-len/Math.max(projected[i],1),0,.45)*(i%2===0?1:-1);const planar=Math.sqrt(1-depth*depth)*lengths[i];aimFixedBone(T,b[n],axes[i],b[n].parent.getWorldQuaternion(Q()),[dx/len*planar,-dy/len*planar,depth*lengths[i]]);target.group.updateMatrixWorld(true);}
  // Approximate floor alignment via actual deformed mesh, not measured contact.
  rig.skeleton.update();const pos=target.mesh.geometry.attributes.position,v=V();let low=Infinity;
  for(let i=0;i<pos.count;i++){target.mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,v.y);}
  if(!Number.isFinite(low))throw Error('nonfinite mesh');target.group.position.y=-low;target.group.updateMatrixWorld(true);rig.skeleton.update();
  const lengthError=Math.max(...plan.map(([n,c],i)=>Math.abs(b[n].getWorldPosition(V()).distanceTo(b[c].getWorldPosition(V()))-lengths[i])));
  const uncertain=a.flags.filter(x=>x!==0).length;
  return {frame,lengthError,activeHands:0,activeFeet:0,uncertain,quick:true};
 }
 return {target,segments:[[0,1236]],apply,dispose:target.dispose};
}
