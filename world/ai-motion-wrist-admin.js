// Optional model-local wrist BEND from pose landmarks, not physical axial twist.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const length=v=>Math.hypot(...v);
const unit=v=>v.map(x=>x/length(v));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const angle=(a,b)=>Math.acos(clamp(dot(a,b),-1,1))*180/Math.PI;
const sides=['pose_left','pose_right'];
function wrist(c,side){
 if(c?.coordinate_space!=='pose_model_local_uncalibrated'||c.v4_track_evidence?.status==='spatial_jump_review')return null;
 const i=side==='pose_left'?0:1,p=c.model_local_xyz;
 if(!Array.isArray(p)||![13+i,15+i,17+i,19+i].every(j=>finite(p[j])))return null;
 const e=p[13+i],w=p[15+i],x=sub(p[17+i],w),y=sub(p[19+i],w),f=sub(w,e),g=x.map((v,j)=>(v+y[j])/2);
 const l=length(f),a=length(x),b=length(y),m=length(g);
 if(l<1e-6||Math.min(a,b,m)<1e-6||m/l<.10||m/l>.70||a/b<.45||a/b>2.20||angle(unit(x),unit(y))>65)return null;
 const forearm=unit(f),palm=unit(g),bend=angle(forearm,palm);
 if(bend>65)return null;
 return {forearm,palm,source_bend_deg:bend};
}
export function wristRows(rows,enabled=false){
 if(!enabled)return rows;
 // Ignore any externally supplied candidate fields; recompute from source pose coordinates.
 rows=rows.map(r=>({...r,motion_candidates:(r.motion_candidates||[]).map(c=>{const {v8_wrist_candidates,...base}=c;return base;})}));
 const maps=rows.map(r=>new Map((r.motion_candidates||[]).map(c=>[c.track_id,c])));
 return rows.map((r,i)=>{
  const p=rows[i-1],n=rows[i+1];
  if(!p||!n||p.frame+1!==r.frame||r.frame+1!==n.frame||p.shot_id!==r.shot_id||n.shot_id!==r.shot_id||r.cut_before||n.cut_before||!(r.relative_seconds>p.relative_seconds&&n.relative_seconds>r.relative_seconds&&r.relative_seconds-p.relative_seconds<=.10&&n.relative_seconds-r.relative_seconds<=.10))return r;
  return {...r,motion_candidates:r.motion_candidates.map(c=>{
   const a=maps[i-1].get(c.track_id),b=maps[i+1].get(c.track_id),out={};
   for(const s of sides){
    const x=wrist(a,s),y=wrist(c,s),z=wrist(b,s);
    if(!x||!y||!z||angle(x.palm,y.palm)>30||angle(y.palm,z.palm)>30||angle(x.forearm,y.forearm)>30||angle(y.forearm,z.forearm)>30||Math.abs(x.source_bend_deg-y.source_bend_deg)>20||Math.abs(y.source_bend_deg-z.source_bend_deg)>20)continue;
    out[s]={...y,status:'pose_landmark_bend_preview_only',physical_twist_verified:false};
   }
   return Object.keys(out).length?{...c,v8_wrist_candidates:out}:c;
  })};
 });
}
export function wristSwing(T,candidate,ref,parent,restAxis){
 if(candidate?.status!=='pose_landmark_bend_preview_only'||candidate.physical_twist_verified!==false||!finite(candidate.forearm)||!finite(candidate.palm)||Math.abs(length(candidate.forearm)-1)>.001||Math.abs(length(candidate.palm)-1)>.001)return null;
 if(angle(candidate.forearm,candidate.palm)>65)return null;
 const inv=parent.clone().invert();
 const f=new T.Vector3(...candidate.forearm).applyQuaternion(ref).applyQuaternion(inv).normalize();
 const p=new T.Vector3(...candidate.palm).applyQuaternion(ref).applyQuaternion(inv).normalize();
 const axis=restAxis.clone().normalize();
 if(f.angleTo(axis)>60*Math.PI/180)return null;
 const transport=new T.Quaternion().setFromUnitVectors(f,axis);
 p.applyQuaternion(transport).normalize();
 const q=new T.Quaternion().setFromUnitVectors(axis,p),id=new T.Quaternion();
 return id.slerp(q,Math.min(1,25*Math.PI/180/Math.max(1e-8,id.angleTo(q)))).normalize();
}
