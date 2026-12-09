// Administrator-only opt-in estimates. Never mutate source rows or overwrite an observed hand.
const fingers=['thumb','index','middle','ring','pinky'];
const sideOK=s=>s==='pose_left'||s==='pose_right';
const anglesOK=h=>fingers.every(f=>Array.isArray(h?.finger_angles_deg?.[f])&&h.finger_angles_deg[f].length===3&&h.finger_angles_deg[f].every(a=>Number.isFinite(a)&&a>=0&&a<=180));
function candidate(row,id){return row?.motion_candidates?.find(c=>c.track_id===id);}
function observed(row,id,side){return candidate(row,id)?.hand_geometry_separate_model_space?.find(h=>h.side===side);}
export function withEstimatedHands(rows,enabled=false){
 if(!enabled)return rows;
 return rows.map((r,i)=>{
  const candidates=r.motion_candidates.map(c=>{
   const old=c.hand_geometry_separate_model_space||[],accepted=[],sides=new Set(old.map(h=>h.side));
   for(const h of c.estimated_hand_geometry||[]){
    if(!sideOK(h.side)||sides.has(h.side)||h.status!=='estimated_temporal_preview_only'||h.physical_rotation_verified!==false||!anglesOK(h)||!Array.isArray(h.bracket_frames)||h.bracket_frames.length!==2||!Number.isInteger(h.pixel_supported_points)||h.pixel_supported_points<15||h.pixel_supported_points>21||typeof h.detector_track_id!=='string'||!h.detector_track_id)continue;
    const [l,k]=h.bracket_frames;
    if(!Number.isInteger(l)||!Number.isInteger(k)||l<0||k>=rows.length||!(l<i&&i<k)||k-l>3||r.frame!==i||rows[l].frame!==l||rows[k].frame!==k)continue;
    if(rows.slice(l,k+1).some((x,j)=>x.shot_id!==r.shot_id||!candidate(x,c.track_id)||(j>0&&x.cut_before)))continue;
    const a=observed(rows[l],c.track_id,h.side),b=observed(rows[k],c.track_id,h.side);
    const dt=rows[k].relative_seconds-rows[l].relative_seconds,t=(r.relative_seconds-rows[l].relative_seconds)/dt;
    if(!anglesOK(a)||!anglesOK(b)||!(dt>0&&dt<=.15&&t>0&&t<1))continue;
    const qa=a.model_palm_quaternion_xyzw,qb=b.model_palm_quaternion_xyzw;
    const validQ=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<=.001;
    if(!validQ(qa)||!validQ(qb)||2*Math.acos(Math.min(1,Math.abs(qa.reduce((sum,v,j)=>sum+v*qb[j],0))))*180/Math.PI>45)continue;
    if(!fingers.every(f=>h.finger_angles_deg[f].every((v,j)=>Math.abs(a.finger_angles_deg[f][j]-b.finger_angles_deg[f][j])<=40&&Math.abs(v-((1-t)*a.finger_angles_deg[f][j]+t*b.finger_angles_deg[f][j]))<=.001)))continue;
    accepted.push({side:h.side,finger_angles_deg:h.finger_angles_deg,estimate_source:'estimated_temporal_preview_only'});sides.add(h.side);
   }
   return accepted.length?{...c,hand_geometry_separate_model_space:[...old,...accepted]}:c;
  });
  return {...r,motion_candidates:candidates};
 });
}
export function estimatedSides(c){return (c?.hand_geometry_separate_model_space||[]).filter(h=>h.estimate_source==='estimated_temporal_preview_only').map(h=>h.side);}
