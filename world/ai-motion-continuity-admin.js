// V8 isolated replay continuity. Raw observation rows are never changed.
// Applies only to adjacent, same-shot triplets; no extrapolation, gap fill or wrist twist.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const norm=v=>Math.hypot(...v);
const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)&&norm(v)>1e-8;
const unit=v=>v.map(x=>x/norm(v));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const deg=180/Math.PI;
const angle=(a,b,q=false)=>Math.acos(clamp(q?Math.abs(dot(unit(a),unit(b))):dot(unit(a),unit(b)),-1,1))*deg*(q?2:1);
function mix(a,b,t,q=false){
 a=unit(a);b=unit(b);if(q&&dot(a,b)<0)b=b.map(x=>-x);
 const c=clamp(dot(a,b),-1,1);if(c>.9995)return unit(a.map((x,i)=>x*(1-t)+b[i]*t));
 const th=Math.acos(c),s=Math.sin(th);if(s<1e-8)return a;
 return unit(a.map((x,i)=>(x*Math.sin((1-t)*th)+b[i]*Math.sin(t*th))/s));
}
const keys=['11-13','13-15','12-14','14-16','23-25','25-27','27-29','29-31','24-26','26-28','28-30','30-32'];
function bounded(a,b,c,t,isQ){
 const n=isQ?4:3;if(![a,b,c].every(v=>valid(v,n)))return null;
 if(isQ&&[a,b,c].some(v=>Math.abs(norm(v)-1)>.001))return null;
 // Respect a fast movement or change of direction, rather than damping it.
 if(angle(a,c,isQ)>18||angle(a,b,isQ)>22||angle(b,c,isQ)>22)return null;
 const pred=mix(a,c,t,isQ),d=angle(b,pred,isQ);
 if(d<1.5||d>12)return null;
 const out=mix(b,pred,Math.min(.40,4/d),isQ);
 return {value:out,deltaDeg:angle(b,out,isQ)};
}
export function continuityRows(rows,enabled=false){
 if(!enabled)return rows;
 const maps=rows.map(r=>new Map((r.motion_candidates||[]).map(c=>[c.track_id,c])));
 return rows.map((r,i)=>{
  if(!i||i===rows.length-1)return r;
  const p=rows[i-1],n=rows[i+1],dt0=r.relative_seconds-p.relative_seconds,dt1=n.relative_seconds-r.relative_seconds;
  if(p.frame+1!==r.frame||r.frame+1!==n.frame||p.shot_id!==r.shot_id||n.shot_id!==r.shot_id||r.cut_before||n.cut_before||!(dt0>0&&dt1>0&&dt0<=.10&&dt1<=.10))return r;
  const t=dt0/(dt0+dt1);
  const cs=r.motion_candidates.map(c=>{
   const a=maps[i-1].get(c.track_id),b=maps[i+1].get(c.track_id);
   if(!a||!b||[a,c,b].some(x=>x.v4_track_evidence?.status==='spatial_jump_review'))return c;
   if(![a,c,b].every(x=>valid(x.torso_quaternion_xyzw,4)))return c;
   const q=bounded(a.torso_quaternion_xyzw,c.torso_quaternion_xyzw,b.torso_quaternion_xyzw,t,true);
   const dirs={...c.bone_direction_vectors};const changes=[];
   if(q)changes.push({channel:'torso',delta_deg:q.deltaDeg});
   for(const k of keys){
    const v=bounded(a.bone_direction_vectors?.[k],c.bone_direction_vectors?.[k],b.bone_direction_vectors?.[k],t,false);
    if(v){dirs[k]=v.value;changes.push({channel:k,delta_deg:v.deltaDeg});}
   }
   return changes.length?{...c,torso_quaternion_xyzw:q?q.value:c.torso_quaternion_xyzw,bone_direction_vectors:dirs,v8_replay_adjustments:changes}:c;
  });
  return {...r,motion_candidates:cs};
 });
}
// Distal chain centerline diagnostic only. Intentional finger contact is not a fault.
// Uses actual world-space bone positions, not a claim of mesh collision.
export function segmentDistance(a,b,c,d){
 const u=[b.x-a.x,b.y-a.y,b.z-a.z],v=[d.x-c.x,d.y-c.y,d.z-c.z],w=[a.x-c.x,a.y-c.y,a.z-c.z];
 const A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
 let s=0,t=0;
 if(A<=1e-12)t=C>1e-12?clamp(E/C,0,1):0;
 else if(C<=1e-12)s=clamp(-D/A,0,1);
 else{
  s=den>1e-12?clamp((B*E-C*D)/den,0,1):0;
  t=(B*s+E)/C;
  if(t<0){t=0;s=clamp(-D/A,0,1);}
  else if(t>1){t=1;s=clamp((B-D)/A,0,1);}
 }
 return Math.hypot(...w.map((x,i)=>x+s*u[i]-t*v[i]));
}
export function digitProximity(T,chains,threshold){
 const hits=[];let min=Infinity;
 for(let i=0;i<chains.length;i++)for(let j=i+1;j<chains.length;j++){
  const a=chains[i],b=chains[j];let gap=Infinity;
  for(let k=1;k<a.points.length-1;k++)for(let l=1;l<b.points.length-1;l++)
   gap=Math.min(gap,segmentDistance(a.points[k],a.points[k+1],b.points[l],b.points[l+1]));
  if(!Number.isFinite(gap))continue;
  min=Math.min(min,gap);if(gap<threshold)hits.push([a.name,b.name,gap]);
 }
 return {min:Number.isFinite(min)?min:null,hits};
}
export function humanHandChains(T,r,s){
 return ['thumb','index','middle','ring','pinky'].map(name=>{
  const bones=[1,2,3].map(i=>r.bones[name+i+s]),p=bones.map(b=>b.getWorldPosition(new T.Vector3()));
  const tip=bones[2].localToWorld(bones[2].position.clone());
  return {name,points:[...p,tip]};
 });
}
export function usagiHandChains(T,h){
 return h.digits.map(d=>({name:d.name,points:[...d.bones.map(b=>b.getWorldPosition(new T.Vector3())),h.tipWorld(d.name)]}));
}
