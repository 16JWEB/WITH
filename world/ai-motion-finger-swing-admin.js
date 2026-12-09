// Opt-in experimental mapping of V4 palm-local segment swings to the authored rig.
 // Only spread is inferred from the signed source axis; flex retains the existing
 // anatomical convention. Source axial twist and absolute palm orientation are not calibrated.
import {anatomy} from './master-motion-v2-admin.js?v=2';
const F=['thumb','index','middle','ring','pinky'];
const finiteQ=q=>Array.isArray(q)&&q.length===4&&q.every(Number.isFinite)&&Math.abs(Math.hypot(...q)-1)<.001;
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function fingerSwing(T,h,f,i,s){
 if(!F.includes(f)||!['L','R'].includes(s)||i<1||i>3)return null;
 if(!h||h.rotation_continuity_status==='large_change_review'||h.status==='estimated_temporal_preview_only'||h.physical_rotation_verified===false)return null;
 const q=h.finger_model_local_swing_xyzw?.[f]?.[i-1],a=h.finger_angles_deg?.[f]?.[i-1];
 if(!finiteQ(q)||!Number.isFinite(a)||a<0||a>180)return null;
 const name=f+i+s,rule=anatomy.rules[name],src=new T.Quaternion().fromArray(q).normalize();
 if(src.w<0)src.set(-src.x,-src.y,-src.z,-src.w);
 const angle=2*Math.atan2(Math.hypot(src.x,src.y,src.z),src.w)/rad;
 if(Math.abs(angle-(180-a))>3)return null;
 const l=Math.hypot(src.x,src.y,src.z);
 if(l<1e-7)return anatomy.constrain(name,[0,0,0,1]).q;
 // Palm x points indexward (+Z on this rig); palm y points along the hand.
 // Palm z is their cross product (opposite rule.u). Reject large ambiguous axial components.
 if(Math.abs(src.y/l)>.40)return null;
 const spread=clamp(-src.z/l*angle,-(i===1?12:3),i===1?12:3);
 const flex=clamp(180-a,0,rule.vr[1]);
 const vector=rule.u.map((x,j)=>x*spread+rule.v[j]*flex),len=Math.hypot(...vector);
 const out=len<1e-8?[0,0,0,1]:anatomy.angleAxis(vector.map(x=>x/len),len);
 return anatomy.constrain(name,out).q;
}
export function precisionBlocked(c,h){
 return c?.v4_track_evidence?.status==='spatial_jump_review'||h?.rotation_continuity_status==='large_change_review';
}
export function worseProximity(before,after,threshold=.012){
 // Reject new close pairs, or more than 2mm narrowing of an already close pair.
 const old=new Map(before.hits.map(([a,b,g])=>[a+':'+b,g]));
 return after.hits.some(([a,b,g])=>!old.has(a+':'+b)||old.get(a+':'+b)-g>.002)||(
 Number.isFinite(before.min)&&Number.isFinite(after.min)&&after.min<threshold&&before.min-after.min>.002);
}
