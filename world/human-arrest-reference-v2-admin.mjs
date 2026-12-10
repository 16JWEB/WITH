// Reference-video diagnostic only. The 10Hz file contains NEW AI candidates, not the old skeleton.
// All missing coordinates are marked; depth, foot alignment, hand rotations are estimates.
import {createArrestQuick} from './human-arrest-quick-admin.mjs?v=19';
import {composeFullR19,donorWeightAt} from './human-arrest-full-r19-admin.mjs?v=19';
import {aimFixedBone} from './human-dance-fixed-limb-depth-v2-admin.mjs';
import {stabilizePalmTrack} from './human-arrest-source-lock-r18-admin.mjs';
import {anatomy} from './master-motion-v2-admin.js?v=1';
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
// R35: reject isolated weak-confidence joint excursions only when both
// adjacent samples agree. No camera-cut/donor smoothing; no claim of new inference.
export function r35IsolatedJoint(a,r,z,j){
 const f=r.frame*3;
 if(r.frame<=1||r.frame>=410||Math.abs(f-350)<7||f>=768&&f<=891)return null;
 if(r.flags[j]===0&&r.confidence[j]>=.7)return null;
 if(a.flags[j]!==0||z.flags[j]!==0||Math.min(a.confidence[j],z.confidence[j])<.70)return null;
 const mid=(x,y)=>x.map((v,k)=>(v+y[k])/2),dist=(x,y)=>Math.hypot(x[0]-y[0],x[1]-y[1]);
 const hip=q=>mid(q.points[23],q.points[24]),shoulder=q=>mid(q.points[11],q.points[12]);
 const scale=(dist(hip(a),shoulder(a))+dist(hip(z),shoulder(z)))/2;
 if(scale<20)return null;
 const p=mid(a.points[j],z.points[j]),span=dist(a.points[j],z.points[j]),err=dist(r.points[j],p);
 if(span>scale*.28||err<Math.max(13,scale*.23)||err<span*1.8)return null;
 // Do not suppress coherent whole-body motion or a genuine fast jump.
 if(dist(hip(a),hip(z))>scale*.22||dist(hip(r),mid(hip(a),hip(z)))>scale*.20)return null;
 return p;
}
// R37: original video visually reviewed at F897/900/903, F924/927/930,
// F996/999/1002 and F1071/1074/1077. No matching large body excursion.
// High confidence does not establish correct joint identity. Explicit repairs
// only for the reviewed joints; interpolate adjacent candidates, not measured
// 3D. Keep the original source and donor windows unchanged.
const R37_SOURCE_REPAIRS=Object.freeze({900:[11,12,23,24,25,27],927:[23,24,25,26,27,28],999:[11,12,23,24,25,26],1074:[11,12,14,23,24,25,26,27,28]});
export function r37RepairSourceRow(a,r,z){
 const ids=R37_SOURCE_REPAIRS[r.frame*3];
 if(!ids)return r;
 if(a.frame!==r.frame-1||z.frame!==r.frame+1)throw Error('R37 requires adjacent samples');
 const selected=new Set(ids),points=r.points.map((p,j)=>selected.has(j)?a.points[j].map((x,k)=>(x+z.points[j][k])/2):p.slice());
 return {...r,points,flags:r.flags.map((v,j)=>selected.has(j)?1:v),confidence:r.confidence.map((v,j)=>selected.has(j)?Math.min(v,.59):v),r37RepairedJoints:ids.slice(),r37Provenance:'reviewed_source_spike_interpolation'};
}
// R43: reject isolated identity excursions of the upper-body cluster.
// F906 is the remaining large R42 root/torso spike. The source candidates
// show both shoulders moving together far away from two agreeing neighbors.
// This gate uses geometry, not detector confidence, and does not assert
// that the replacement is newly measured or the performer identity proven.
export function r43ClusterRepair(a,r,z){
 const f=r.frame*3;
 if(f<445||f>=768&&f<=891||r.frame<=1||r.frame>=410)return r;
 const mid=(p,q)=>p.map((x,k)=>(x+q[k])/2),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
 const sh=x=>mid(x.points[11],x.points[12]),hip=x=>mid(x.points[23],x.points[24]);
 const scale=(dist(sh(a),hip(a))+dist(sh(z),hip(z)))/2;
 if(scale<25||dist(sh(a),sh(z))>.20*scale||dist(hip(a),hip(z))>.23*scale)return r;
 const err=dist(sh(r),mid(sh(a),sh(z)));
 if(err<.60*scale)return r;
 const ds=[11,12].map(j=>dist(r.points[j],mid(a.points[j],z.points[j])));
 if(ds.some(x=>x<.5*scale))return r;
 const ids=[];
 for(const j of [...Array.from({length:23},(_,i)=>i),23,24,25,26]){
  const p=mid(a.points[j],z.points[j]),span=dist(a.points[j],z.points[j]),e=dist(r.points[j],p);
  if(span<=.45*scale&&e>=.22*scale&&e>=span*1.5)ids.push(j);
 }
 if(!ids.includes(11)||!ids.includes(12))return r;
 const selected=new Set(ids);
 return {...r,points:r.points.map((p,j)=>selected.has(j)?mid(a.points[j],z.points[j]):p),flags:r.flags.map((v,j)=>selected.has(j)?1:v),confidence:r.confidence.map((v,j)=>selected.has(j)?Math.min(v,.59):v),r43RepairedJoints:ids,r43Provenance:'isolated_cluster_geometry_interpolation'};
}
export function stabilizeReference(d){
 const rows=validateReference(d),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 return rows.map((r,i)=>{
  if(i===0||i===116||i===117||i===411)return r;
  const a=rows[i-1],z=rows[i+1],points=r.points.map((p,j)=>{
   const isolated=r35IsolatedJoint(a,r,z,j);if(isolated)return isolated;
   const p0=a.points[j],p1=z.points[j],motion=dist(p0,p1),err=dist(p,[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2]);
   // Preserve high-speed changes and strong measured peaks; damp small stationary jitter.
   const stationary=motion<=8&&err<=12,weak=r.flags[j]!==0||r.confidence[j]<.7;
   const strength=stationary?(weak?.58:.32):(weak&&motion<=20&&err>12?.28:0);
   const maxShift=stationary?4:5;
   const dx=((p0[0]+p1[0])/2-p[0])*strength,dy=((p0[1]+p1[1])/2-p[1])*strength,k=Math.min(1,maxShift/Math.max(.001,Math.hypot(dx,dy)));
   return [p[0]+dx*k,p[1]+dy*k];
  });
  return r43ClusterRepair(a,r37RepairSourceRow(a,{...r,points},z),z);
 });
}

// R21: user-marked screenshot review, NOT fresh model inference.
// Points are approximate screen-space annotations in anatomical chain order.
// Normalize by the marked shoulder/hip distance; preserve the source shot origin.
const R21_MARKS=[
 [0,[[337,158],[307,196],[335,207],[382,158],[408,196],[385,207],[343,235],[326,283],[310,350],[375,235],[389,283],[405,350]]],
 [185,[[337,158],[307,196],[335,207],[382,158],[408,196],[385,207],[343,235],[326,283],[310,350],[375,235],[389,283],[405,350]]],
 [197,[[328,166],[321,212],[337,245],[374,167],[389,217],[402,253],[337,242],[323,294],[306,367],[370,242],[385,294],[399,367]]],
 [210,[[330,151],[350,179],[391,164],[375,151],[367,201],[381,210],[340,226],[330,275],[310,347],[370,226],[388,275],[399,347]]],
 [222,[[330,148],[352,175],[405,175],[375,150],[366,207],[347,181],[342,229],[329,280],[311,359],[373,229],[389,280],[404,359]]],
 [271,[[335,145],[322,161],[295,160],[380,145],[359,206],[340,182],[344,229],[330,280],[309,357],[373,229],[390,280],[402,357]]],
 [284,[[335,145],[320,161],[290,158],[380,145],[359,204],[339,180],[344,229],[330,280],[309,357],[373,229],[390,280],[402,357]]],
 [296,[[330,154],[307,189],[332,204],[375,154],[403,189],[378,204],[338,233],[321,282],[305,349],[370,233],[386,282],[402,349]]],
 [309,[[330,154],[304,191],[331,205],[375,154],[405,191],[379,205],[338,233],[320,283],[305,350],[369,233],[377,283],[402,350]]],
 [349,[[330,154],[304,191],[331,205],[375,154],[405,191],[379,205],[338,233],[320,283],[305,350],[369,233],[377,283],[402,350]]],
 [350,[[126,147],[101,180],[127,205],[166,147],[192,178],[168,205],[127,230],[127,279],[70,365],[163,230],[194,278],[204,359]]],
 [358,[[126,147],[101,180],[127,205],[166,147],[192,178],[168,205],[127,230],[127,279],[70,365],[163,230],[194,278],[204,359]]],
 [383,[[131,160],[113,192],[125,226],[158,160],[168,190],[155,223],[126,246],[123,289],[104,350],[154,246],[191,286],[176,351]]],
 [395,[[133,177],[114,206],[129,241],[158,177],[169,208],[156,241],[127,256],[122,300],[104,365],[155,256],[191,296],[176,365]]],
 [407,[[131,126],[93,157],[131,195],[176,126],[207,135],[207,86],[138,224],[134,274],[101,285],[161,224],[161,277],[159,349]]],
 [432,[[135,141],[108,181],[135,209],[178,141],[182,162],[118,153],[141,238],[143,287],[141,317],[164,238],[165,289],[166,365]]]
];
const r21Mix=(a,b,t)=>a+(b-a)*t;
const r21Smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const r21Mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
function r21Norm(p){
 const h=r21Mid(p[6],p[9]),s=r21Mid(p[0],p[3]),n=Math.max(1,Math.hypot(s[0]-h[0],s[1]-h[1]));
 return p.map(q=>q.map((v,k)=>(v-h[k])/n));
}
export function applyR21Annotations(data){
 const marks=R21_MARKS.map(([f,p])=>[f,r21Norm(p)]);
 const shotScale=[false,true].map(after=>{
  const a=data.frames.filter(r=>(r.frame>=350)===after&&r.frame<450).map(r=>{
   const h=r21Mid(r.points[6],r.points[9]),s=r21Mid(r.points[0],r.points[3]);
   return Math.hypot(h[0]-s[0],h[1]-s[1]);
  }).filter(x=>x>10).sort((a,b)=>a-b);
  return a[Math.floor(a.length/2)]??80;
 });
 const firstHip=r21Mid(data.frames[0].points[6],data.frames[0].points[9]);
 return {...data,frames:data.frames.map((r,f)=>{
  if(f>444)return r;
  const shot=marks.filter(m=>(m[0]>=350)===(f>=350));
  let i=0;while(i+1<shot.length&&shot[i+1][0]<=f)i++;
  const [a,p]=shot[i],[z,q]=shot[Math.min(i+1,shot.length-1)],u=z===a?0:r21Smooth((f-a)/(z-a));
  const w=f<=432?1:1-r21Smooth((f-432)/12),n=shotScale[f>=350?1:0];
  const sourceHip=r21Mid(r.points[6],r.points[9]),hold=1-r21Smooth((f-185)/12);
  const hip=firstHip.map((v,k)=>r21Mix(sourceHip[k],v,hold));
  const local=p.map((v,j)=>v.map((x,k)=>r21Mix(x,q[j][k],u)));
  // The user describes the repeated isolated left-knee accent, but no
  // frame-by-frame video evidence is present. This timing is an estimate.
  if(f>=309&&f<=349){const t=(f-309)/40,beat=Math.sin(3*Math.PI*t)**2;
   local[10][0]-=.11*beat;local[10][1]-=.035*beat;local[11][1]-=.025*beat;}
  const points=r.points.map((v,j)=>v.map((x,k)=>r21Mix(x,clamp(hip[k]+local[j][k]*n,-250,k===0?1500:950),w)));
  return {...r,points,flags:r.flags.map(v=>w>0?(w===1?1:Math.max(1,v)):v),provenance:'user_screenshot_pose_estimate',reviewWeight:w};
 })};
}
// R22: reference recording 34.019s, visible index MCP->tip and thumb MCP->tip.
 // 55.16 degrees is a 2D projection, not a measured 3D joint angle.
 // Use it only as a gesture shape prior at the existing user-reviewed R21 timing.
 export function r22GunShape(name,segment){
  if(!Number.isInteger(segment)||segment<0||segment>2)throw Error('invalid finger segment');
  const a=55.160585*Math.PI/180;
  if(name==='index')return [0,1,0];
  // Palm basis X points toward index/ thumb, Y toward middle finger.
  if(name==='thumb')return [Math.sin(a),Math.cos(a),0];
  if(!['middle','ring','pinky'].includes(name))throw Error('invalid finger');
  const t=[.68,1.2,1.55][segment];
  return [0,Math.cos(t),-Math.sin(t)];
 }
 // Replace the old instantaneous direction reversal with a short inferred arc.
 // This is an interpolation of existing R21 timing, not new source alignment.
 export function r22GunBearing(frame){
  const u=r21Smooth((frame-244)/8),a=Math.PI*u;
  const lift=.18*r21Smooth((frame-279)/2)*r21Smooth((289-frame)/2);
  const x=Math.cos(a),y=Math.sin(a)+lift,n=Math.hypot(x,y);
  return [x/n,y/n,0];
 }
 // R23: blend overlapping estimates continuously; do not override donor hands.
 export function r23GestureWeights(frame,s,reviewWeight=1,primaryWeight=1){
  if(!Number.isFinite(frame)||!['L','R'].includes(s)||![reviewWeight,primaryWeight].every(Number.isFinite))throw Error('invalid gesture input');
  const ramp=(f,a,z)=>r21Smooth((f-a)/3)*r21Smooth((z-f)/3);
  const waist=Math.max(1-r21Smooth((frame-185)/12),ramp(frame,293,405),s==='L'?ramp(frame,399,436):0);
  const gun=s==='L'?ramp(frame,216,293):0,pinky=s==='R'?ramp(frame,399,435):0;
  const w=clamp(reviewWeight,0,1)*clamp(primaryWeight,0,1);
  return {waist:waist*(1-Math.max(gun,pinky))*w,gun:gun*w,pinky:pinky*w};
 }
 // R24: use the same palm-orientation rejection for the finger candidates.
 // A 180-degree outlier may have valid 21 landmarks but must not distort the
 // finger shape by averaging with its opposite-facing neighbours.
 export function r24HandCandidateWeight(error,dt,rejectedFlip=false){
  if(rejectedFlip||!Number.isFinite(error)||error<0||error>24||!Number.isFinite(dt)||dt<0||dt>=1.5)return 0;
  return (1-dt/1.5)*clamp(1-error/48,.5,1);
 }
 export function r24CoherentHands(candidates){
  const valid=candidates.filter(c=>Number.isFinite(c.w)&&c.w>0&&finite(c.q,4)&&Math.abs(Math.hypot(...c.q)-1)<.002);
  if(!valid.length)return [];
  // Prefer the closest reliable sample; no dependence on playback direction.
  const center=valid.reduce((a,b)=>b.w>a.w?b:a);
  return valid.flatMap(c=>{
   const dot=Math.abs(c.q.reduce((v,x,i)=>v+x*center.q[i],0));
   const angle=2*Math.acos(clamp(dot,0,1)),limit=105*Math.PI/180;
   // Continuous taper, rather than switching from full strength to zero.
   const w=c.w*(1-r21Smooth((angle-45*Math.PI/180)/(limit-45*Math.PI/180)));
   return w>1e-8?[{...c,w}]:[];
  });
 }
 // R25: average finger segment directions in each candidate's own palm frame.
 // This separates wrist turns from finger shape and keeps missing segments unmeasured.
 export function r25LocalFingerDirections(candidates){
  const result=new Map();
  for(let f=0;f<5;f++)for(let k=0;k<3;k++){
   const i=1+4*f+k,rows=[];
   for(const a of candidates){
    if(!finite(a.q,4)||!Number.isFinite(a.w)||a.w<=0||!finite(a.p?.[i],3)||!finite(a.p?.[i+1],3))continue;
    const p=a.p[i],z=a.p[i+1],v=[z[0]-p[0],p[1]-z[1],(z[2]-p[2])*.25],n=Math.hypot(...v);
    if(n<.025||n>1.2)continue;
    // Apply inverse unit quaternion to the normalized segment.
    const q=a.q,qn=Math.hypot(...q);if(Math.abs(qn-1)>.002)continue;
    const x=-q[0]/qn,y=-q[1]/qn,zq=-q[2]/qn,w=q[3]/qn;
    const [vx,vy,vz]=v.map(t=>t/n),tx=2*(y*vz-zq*vy),ty=2*(zq*vx-x*vz),tz=2*(x*vy-y*vx);
    rows.push({w:a.w,v:[vx+w*tx+y*tz-zq*ty,vy+w*ty+zq*tx-x*tz,vz+w*tz+x*ty-y*tx]});
   }
   const total=rows.reduce((s,a)=>s+a.w,0);if(total<1e-8)continue;
   const sum=[0,1,2].map(k=>rows.reduce((s,a)=>s+a.w*a.v[k],0)/total),n=Math.hypot(...sum);
   // A near-cancelled segment is ambiguous, not a valid anatomical direction.
   if(n<.55)continue;
   result.set(i,{direction:sum.map(t=>t/n),coherence:n,support:total});
  }
  return result;
 }
 // R26: use the existing rig's authored anatomical limits in local rest space.
 // These are animation safety limits, not clinical anatomy or collision detection.
 export function r26ConstrainFinger(name,offset){
  if(!/^(thumb|index|middle|ring|pinky)[123][LR]$/.test(name)||!finite(offset,4)||Math.hypot(...offset)<1e-8)throw Error('invalid finger rotation');
  return anatomy.constrain(name,offset).q;
 }
 // R27: finite segment distance, including parallel/degenerate cases.
 // Capsules are rig-space proxies, not actual skinned-surface intersections.
 export function r27SegmentDistance(a,b,c,d){
  const sub=(p,q)=>p.map((x,i)=>x-q[i]),dot=(p,q)=>p.reduce((s,x,i)=>s+x*q[i],0),u=sub(b,a),v=sub(d,c),w=sub(a,c);
  const A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w),den=A*C-B*B;
  const dist=(s,t)=>Math.hypot(...w.map((x,i)=>x+s*u[i]-t*v[i]));
  const bound=x=>clamp(x,0,1),tests=[dist(0,C>1e-14?bound(E/C):0),dist(1,C>1e-14?bound((E+B)/C):0),dist(A>1e-14?bound(-D/A):0,0),dist(A>1e-14?bound((B-D)/A):0,1)];
  if(den>1e-20){const s=(B*E-C*D)/den,t=(A*E-B*D)/den;if(s>=0&&s<=1&&t>=0&&t<=1)tests.push(dist(s,t));}
  return Math.min(...tests);
 }
 export function r27CapsuleMetric(segments){
  let cost=0,pairs=0,maxDepth=0;
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++){
   const a=segments[i],b=segments[j];if(a.finger===b.finger)continue;
   // Do not penalize intentional fingertip contact; detect deep overlap only.
   const clearance=(a.distal&&b.distal ? .65 : 1)*(a.radius+b.radius);
   const depth=Math.max(0,clearance-r27SegmentDistance(a.a,a.b,b.a,b.b));
   if(depth>1e-6){cost+=depth*depth;pairs++;maxDepth=Math.max(maxDepth,depth);}
  }
  return {cost,pairs,maxDepth};
 }
 // R32: synchronized new reference #521 at 14.003867s corresponds to
 // original frame 1172 (39.07s), verified visually against original 1163-1178.
 // Shape prior only. Use the original rig's raised wrist, never screen-side
 // identity, and leave ambiguous digits, the wrist and the whole arm unchanged.
 export function r32RaisedShape(frame,leftHeight,rightHeight,donor=0){
  if(![frame,leftHeight,rightHeight,donor].every(Number.isFinite)||donor!==0)return null;
  const time=r21Smooth((frame-1163)/5)*r21Smooth((1178-frame)/4);
  if(time<=0)return null;
  const gap=Math.abs(leftHeight-rightHeight),height=Math.max(leftHeight,rightHeight);
  const confidence=r21Smooth((height-.025)/.10)*r21Smooth((gap-.12)/.15);
  const weight=.35*time*confidence;
  return weight>1e-6?{side:leftHeight>rightHeight?'L':'R',weight}:null;
 }
 // R33: matching source/reference pose at source F1052,1067,1082.
 // Original screen-left hand is raised; opposite hand supports waist.
 // The reference F371 forward point differs from original F1022: never copy it.
 // Authored flex targets are weak shape priors, not measured 3D angles.
 export function r33CupWeight(frame,raised,otherHeight,donor=0){
  if(![frame,raised,otherHeight,donor].every(Number.isFinite)||donor!==0)return 0;
  return .40*r21Smooth((frame-1048)/5)*r21Smooth((1088-frame)/5)*
   r21Smooth((raised-.01)/.065)*r21Smooth((otherHeight-.015)/.065);
 }
 export function r33CupFlex(finger,segment){
  if(!Number.isInteger(segment)||segment<0||segment>2)throw Error('invalid segment');
  const angles={thumb:[12,18,15],index:[10,27,20],middle:[15,36,28],ring:[19,42,34],pinky:[23,46,38]};
  if(!Object.hasOwn(angles,finger))throw Error('invalid finger');
  return angles[finger][segment];
 }
 // R34: user explicitly chose NEW reference for the 34s gesture.
 // Local artist-authored direction candidates from synchronized visible poses,
 // not triangulated 3D. +Z faces administrator front camera.
 export function r34ReachPose(frame,donor=0){
  if(!Number.isFinite(frame)||donor!==0||frame<=998||frame>=1050)return null;
  const weight=r21Smooth((frame-998)/6)*r21Smooth((1050-frame)/5);
  // Ref 8.405,8.705,8.960,9.270,9.503,9.738s +25.067s.
  const keys=[
   [1004,[.72,-.25,.65],[.66,-.04,.75],[.28,.94,.18],0],
   [1013,[.55,-.28,.79],[.48,-.03,.88],[.15,.98,.12],0],
   [1021,[.37,-.22,.90],[.34,.08,.94],[.10,.99,.03],0],
   [1030,[.08,-.15,.99],[-.10,.13,.99],[-.12,.98,.12],.65],
   [1037,[-.14,-.15,.98],[-.18,.22,.96],[-.21,.96,.18],1],
   [1044,[-.23,-.57,.79],[-.36,-.48,.80],[-.48,.22,.85],1]
  ];
  let i=0;while(i+1<keys.length&&keys[i+1][0]<=frame)i++;
  const a=keys[i],b=keys[Math.min(i+1,keys.length-1)],t=a[0]===b[0]?0:r21Smooth(clamp((frame-a[0])/(b[0]-a[0]),0,1));
  const norm=v=>{const n=Math.hypot(...v);return v.map(x=>x/n);};
  const mix=(x,y)=>norm(x.map((v,k)=>v+(y[k]-v)*t));
  return {weight,upper:mix(a[1],b[1]),lower:mix(a[2],b[2]),palm:mix(a[3],b[3]),open:a[4]+(b[4]-a[4])*t};
 }
 // R39: source F1029..1062, reviewed 12 crops (every third frame).
 // At least one boot stays near stage floor; no airborne jump observed.
 // Ground clearance is a legacy skinned-mesh proxy, not new 3D foot tracking.
 export function r39SupportWeight(frame,donor=0){
  if(!Number.isFinite(frame)||donor!==0||frame<=1029||frame>=1062)return 0;
  return r21Smooth((frame-1029)/5)*r21Smooth((1062-frame)/5);
 }
 export function r39GroundCorrection(frame,clearance,donor=0){
  if(!Number.isFinite(clearance)||clearance<=0)return 0;
  return Math.min(clearance,.40)*r39SupportWeight(frame,donor);
 }
 function r21Head(f){
 const keys=[[0,0,0,0],[61,0,0,0],[185,0,0,-.28],[197,0,0,-.13],[222,0,.1,0],[271,0,-.23,0],[284,-.17,-.23,0],[296,0,0,0],[309,0,0,0],[349,0,0,0],[350,0,0,-.18],[358,0,0,-.26],[383,0,-.13,-.27],[395,0,-.15,-.22],[407,0,0,0],[432,0,-.48,.05]];
 let i=0;while(i+1<keys.length&&keys[i+1][0]<=f)i++;
 const a=keys[i],z=keys[Math.min(i+1,keys.length-1)],u=a[0]===z[0]?0:r21Smooth((f-a[0])/(z[0]-a[0]));
 return a.slice(1).map((v,k)=>r21Mix(v,z[k+1],u));
}

// R40: six approximate visible M3 pose annotations from original video,
// cropped stage [0,222,1212,908] -> 864x480; crop origin [370,65].
// Key points are crop-local, not newly inferred landmarks. The former
// track in this interval occupies another performer; keep the existing
// root anchor only for continuity until full M3 identity re-extraction.
const R40_M3_KEYS=[
 [1053,[[80,78],[76,113],[59,64],[148,82],[146,134],[85,126],[106,190],[106,258],[102,361],[139,190],[136,258],[125,365]]],
 [1059,[[78,82],[77,119],[65,68],[153,84],[151,137],[88,130],[108,193],[106,262],[100,366],[141,194],[140,267],[125,371]]],
 [1065,[[80,82],[76,120],[64,67],[151,87],[145,136],[85,128],[106,195],[104,268],[99,368],[140,197],[130,270],[124,369]]],
 [1071,[[80,80],[78,117],[65,73],[146,88],[144,143],[83,132],[105,198],[99,270],[82,369],[140,198],[130,266],[125,370]]],
 [1077,[[79,81],[80,122],[67,72],[148,87],[145,143],[87,133],[108,199],[101,274],[80,370],[142,198],[131,266],[122,370]]],
 [1083,[[80,83],[80,125],[65,72],[150,89],[146,146],[85,136],[109,200],[104,274],[86,373],[140,201],[130,268],[123,371]]]
];
export function r40M3Pose(frame){
 if(!Number.isFinite(frame)||frame<=1049||frame>=1090)return null;
 const keys=R40_M3_KEYS;let i=0;while(i+1<keys.length&&keys[i+1][0]<=frame)i++;
 const [a,p]=keys[i],[z,q]=keys[Math.min(i+1,keys.length-1)];
 const t=a===z?0:r21Smooth(clamp((frame-a)/(z-a),0,1));
 const A=r21Norm(p),Z=r21Norm(q);
 return {weight:r21Smooth((frame-1049)/5)*r21Smooth((1090-frame)/6),points:A.map((v,j)=>v.map((x,k)=>r21Mix(x,Z[j][k],t)))};
}
export function applyR40M3LocalPose(data){
 const scaleSamples=data.frames.filter(r=>r.frame>=950&&r.frame<=1110&&r.flags[0]!==2&&r.flags[3]!==2&&r.flags[6]!==2&&r.flags[9]!==2).map(r=>{
  const h=r21Mid(r.points[6],r.points[9]),s=r21Mid(r.points[0],r.points[3]);return Math.hypot(s[0]-h[0],s[1]-h[1]);
 }).filter(x=>x>25&&x<150).sort((a,b)=>a-b);
 const scale=scaleSamples[Math.floor(scaleSamples.length/2)]??80;
 return {...data,frames:data.frames.map(r=>{
  const pose=r40M3Pose(r.frame);if(!pose)return r;
  const hip=r21Mid(r.points[6],r.points[9]),w=pose.weight;
  return {...r,points:r.points.map((p,j)=>p.map((x,k)=>r21Mix(x,hip[k]+pose.points[j][k]*scale,w))),flags:r.flags.map(v=>Math.max(1,v)),provenance:'manual_M3_local_pose_root_unverified'};
 })};
}
// R44: new audio-aligned reference, manually reviewed 240x514 thumbnails
// (source seconds = reference PTS +25.07). Approximate 2D arm anchors.
// Reference is mirrored relative to original M3 for these raised-hand accents.
// Preserve original hips, shoulders, legs, root, and source torso orientation.
// Only elbow/wrist offsets are transferred in torso-local coordinates.
const R44_REF_ARMS=[
 [903,[[98,236],[75,227],[96,218],[145,228],[162,215],[142,197],[120,288]]],
 [915,[[101,222],[76,205],[100,180],[143,220],[159,204],[146,169],[121,278]]],
 [927,[[98,222],[81,209],[103,198],[142,225],[155,219],[137,207],[121,280]]],
 [939,[[99,222],[82,207],[102,198],[141,229],[150,223],[131,212],[121,280]]],
 [948,[[97,227],[77,247],[66,243],[136,224],[153,202],[135,176],[116,282]]],
 [954,[[94,225],[73,215],[91,186],[139,233],[158,248],[143,236],[117,282]]],
 [963,[[92,225],[72,213],[83,182],[136,234],[154,256],[119,252],[115,286]]],
 [975,[[92,228],[73,215],[84,184],[136,236],[153,258],[119,255],[116,288]]]
];
function r44LocalArm(p,side){
 const sh=[(p[0][0]+p[3][0])/2,(p[0][1]+p[3][1])/2],hip=p[6],up=[sh[0]-hip[0],sh[1]-hip[1]],n=Math.hypot(...up);
 const U=[-up[0]/n,up[1]/n],R=[-U[1],U[0]];
 const j=side===0?3:0; // mirrored reference: exchange sides and horizontal axis
 return [1,2].map(k=>{const d=[-(p[j+k][0]-p[j][0]),p[j+k][1]-p[j][1]];return [(d[0]*R[0]+d[1]*R[1])/n,(d[0]*U[0]+d[1]*U[1])/n];});
}
export function r44ReferenceArmOffsets(f){
 if(!Number.isFinite(f)||f<=900||f>=979)return null;
 const K=R44_REF_ARMS;let i=0;while(i+1<K.length&&K[i+1][0]<=f)i++;
 const [a,p]=K[i],[z,q]=K[Math.min(i+1,K.length-1)],u=a===z?0:r21Smooth(clamp((f-a)/(z-a),0,1));
 const arms=[0,1].map(s=>{const P=r44LocalArm(p,s),Q=r44LocalArm(q,s);return P.map((v,j)=>v.map((x,k)=>r21Mix(x,Q[j][k],u)));});
 return {arms,weight:r21Smooth((f-900)/5)*r21Smooth((979-f)/5)};
}
export function applyR44ReferenceArms(data){
 return {...data,frames:data.frames.map(r=>{
  const pose=r44ReferenceArmOffsets(r.frame);if(!pose)return r;
  const p=r.points,sh=r21Mid(p[0],p[3]),hip=r21Mid(p[6],p[9]),d=[sh[0]-hip[0],sh[1]-hip[1]],scale=Math.hypot(...d);
  if(scale<20||!Number.isFinite(scale))return r;
  const U=d.map(x=>x/scale),R=[-U[1],U[0]],points=p.map(v=>v.slice()),flags=r.flags.slice();
  for(const s of [0,1])for(const k of [1,2]){
   const j=s*3+k,[x,y]=pose.arms[s][k-1],shoulder=p[s*3];
   const target=shoulder.map((v,i)=>v+scale*(x*R[i]+y*U[i]));
   points[j]=p[j].map((v,i)=>r21Mix(v,clamp(target[i],-250,i===0?1500:950),pose.weight));
   flags[j]=Math.max(1,flags[j]);
  }
  return {...r,points,flags,provenance:'audio_aligned_reference_arm_estimate_source_torso_preserved'};
 })};
}
export function createArrestReference(T,d,{fullPositionLock=false,userReviewR21=fullPositionLock}={}){
 const rows=validateReference(d),filtered=stabilizeReference(d),adapted=adaptReference({...d,frames:filtered}),bodyData=fullPositionLock?(userReviewR21?applyR44ReferenceArms(applyR40M3LocalPose(applyR21Annotations(composeFullR19(adapted)))):composeFullR19(adapted)):adapted,base=createArrestQuick(T,bodyData,{connected:true,sourcePositionLock:fullPositionLock,fullSourceLock:fullPositionLock}),target=base.target,b=target.rig.bones,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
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
 function constrainFinger(j){
  const q=j.bone.quaternion.clone().normalize(),relative=j.rest.clone().invert().multiply(q).normalize();
  const limited=j.rest.clone().multiply(Q().fromArray(r26ConstrainFinger(j.bone.name,relative.toArray()))).normalize();
  const change=q.angleTo(limited);
  j.bone.quaternion.copy(limited);
  return change;
 }
 // Capsule proxies use actual posed bone endpoints. Only the distal tip is
 // approximated using the existing hand mesh's nominal .022m outgoing axis.
 function collisionMetric(s){
  const segments=handRest[s].joints.map(j=>{
   const finger=fingers[Math.floor((j.index-1)/4)],seg=(j.index-1)%4;
   const a=j.bone.getWorldPosition(V());
   const end=seg<2?b[finger+(seg+2)+s].getWorldPosition(V()):a.clone().add(j.offset.clone().multiplyScalar(.022).applyQuaternion(j.bone.getWorldQuaternion(Q())));
   return {finger,distal:seg===2,a:a.toArray(),b:end.toArray(),radius:[.0075,.0075,.0065][seg]};
  });
  return r27CapsuleMetric(segments);
 }
 function reduceFingerOverlap(s){
  const before=collisionMetric(s);let best=before,corrected=0;
  if(before.cost<1e-9)return {before,after:best,corrected};
  // Bounded deterministic search. No wrist/arm motion, no scaling, no history.
  // Keep the reference pose unless a small local correction reduces overlap.
  for(const j of handRest[s].joints){
   const old=j.bone.quaternion.clone(),angle=old.angleTo(j.rest);
   if(angle<1e-5)continue;
   j.bone.quaternion.slerp(j.rest,Math.min(.20,(8*Math.PI/180)/angle)).normalize();
   constrainFinger(j);j.bone.updateMatrixWorld(true);
   const next=collisionMetric(s);
   if(next.cost<best.cost-1e-9&&next.maxDepth<=best.maxDepth+1e-6&&old.angleTo(j.bone.quaternion)<=8*Math.PI/180+1e-6){best=next;corrected++;}
   else {j.bone.quaternion.copy(old);j.bone.updateMatrixWorld(true);}
   if(best.cost<1e-9)break;
  }
  return {before,after:best,corrected};
 }
 const skeletonRest=target.rig.skeleton.bones.map(n=>({n,parent:n.parent,p:n.position.clone(),s:n.scale.clone()}));
 const restHead=b.head.quaternion.clone(),restNeck=b.neck?.quaternion.clone();
 const r42ChestRestWorld=b.chest.getWorldQuaternion(Q()).clone();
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
  const result=base.apply(frame),{x,lo,hi,u,r}=sample(frame);let active=0,palmProxies=0,feet=0,palmFrames=0,fingerJoints=0,palmEstimated=0,handOrientationFiltered=0,ambiguousFingerJoints=0,fingerLimitCorrections=0,maxFingerLimitCorrection=0;
  const posedFingerSides=new Set();
  const donorWeight=fullPositionLock?donorWeightAt(frame):0,primaryWeight=1-donorWeight;
  const h0=heads[lo],h1=heads[hi],ang=h0.map((v,k)=>v+(h1[k]-v)*u),w=ang[3]*primaryWeight;
  b.head.quaternion.copy(restHead).multiply(Q().setFromEuler(new T.Euler(ang[0]*w*.8,ang[1]*w*.8,ang[2]*w*.8,'YXZ'))).normalize();
  if(restNeck)b.neck.quaternion.copy(restNeck).multiply(Q().setFromEuler(new T.Euler(ang[0]*w*.2,ang[1]*w*.2,ang[2]*w*.2,'YXZ'))).normalize();
  const reviewW=userReviewR21?(bodyData.frames[Math.min(1235,Math.round(frame))]?.reviewWeight??0):0;
  if(reviewW){
   const h=r21Head(frame);
   b.head.quaternion.slerp(restHead.clone().multiply(Q().setFromEuler(new T.Euler(h[0]*.8,h[1]*.8,h[2]*.8,'YXZ'))),reviewW).normalize();
   if(restNeck)b.neck.quaternion.slerp(restNeck.clone().multiply(Q().setFromEuler(new T.Euler(h[0]*.2,h[1]*.2,h[2]*.2,'YXZ'))),reviewW).normalize();
  }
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
    const w=r24HandCandidateWeight(error,dt,!!palms[side][i]?.rejectedFlip)*(h?1:.35);
    if(w<=0)continue;
    const relative=cp.map(p=>p.map((v,k)=>(v-origin[k])/size));
    const v=k=>V().set(relative[k][0],-relative[k][1],relative[k][2]*.25);
    const forward=v(9).sub(v(0)),across=v(5).sub(v(17));
    if(across.length()<forward.length()*.13)continue;
    const orientation=basis(forward,across);
    if(!orientation)continue;
    near.push({p:relative,w,direct:!!h,q:orientation.toArray()});
   }
   const coherent=r24CoherentHands(near);handOrientationFiltered+=near.length-coherent.length;
   const total=coherent.reduce((a,c)=>a+c.w,0),node=b['hand'+s],axis=handAxes[s];
   let p=null,blend=0,dir=null;
   if(total>1e-5){
    p=Array.from({length:21},(_,j)=>Array.from({length:3},(_,k)=>coherent.reduce((a,c)=>a+c.p[j][k]*c.w,0)/total));
    // Opposite-facing hand candidates can cancel; do not drive the wrist with a near-zero blended axis.
    blend=Math.min(.82,total*.82);dir=V().set(p[9][0]-p[0][0],p[0][1]-p[9][1],(p[9][2]-p[0][2])*.25);
    if(dir.length()<.45){dir=null;blend=0;}else{if(coherent.some(n=>n.direct))active++;else palmProxies++;}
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
    if(coherent.length){
     const local=r25LocalFingerDirections(coherent);
     const palmToWorld=node.getWorldQuaternion(Q()).multiply(rest.basis);
     for(const j of rest.joints){
      const segment=local.get(j.index);if(!segment){ambiguousFingerJoints++;continue;}
      const v=V().fromArray(segment.direction).applyQuaternion(palmToWorld).applyQuaternion(j.bone.parent.getWorldQuaternion(Q()).invert()).normalize();
      const restDir=j.offset.clone().applyQuaternion(j.rest),swing=Q().setFromUnitVectors(restDir,v);
      const angle=Q().angleTo(swing),goal=Q().slerp(swing,Math.min(1,j.limit/Math.max(1e-6,angle))).multiply(j.rest).normalize();
      const fingerWeight=Math.min(blend,segment.support*.82)*segment.coherence;
      j.bone.quaternion.slerpQuaternions(j.rest,goal,fingerWeight).normalize();
      const correction=constrainFinger(j);if(correction>1e-6)fingerLimitCorrections++;maxFingerLimitCorrection=Math.max(maxFingerLimitCorrection,correction);
      j.bone.updateMatrixWorld(true);fingerJoints++;posedFingerSides.add(s);
     }
    }
   }
   // Heel/toe image-plane direction informs limited shoe roll, not measured depth or foot contact.
   const j=side===0?29:30,foot=b['foot'+s],shoeAngle=i=>{const row=filtered[i],shoe=row.shoe_orientation?.find(h=>h.side===side);if(shoe&&finite(shoe.direction_xy,2)&&shoe.source!=='unresolved'){const [x,y]=shoe.direction_xy;return clamp(Math.atan2(x,Math.max(.15,Math.abs(y))),-.42,.42);}const a=row.points[j],c=row.points[j+2];if(weight(row,j)<.55||weight(row,j+2)<.55||Math.hypot(c[0]-a[0],c[1]-a[1])<5)return null;return clamp(Math.atan2(c[0]-a[0],Math.max(4,Math.abs(c[1]-a[1]))),-.42,.42);};
   const a=shoeAngle(lo),c=shoeAngle(hi);foot.quaternion.copy(restFeet[s]);
   if(a!==null&&c!==null){foot.quaternion.multiply(Q().setFromEuler(new T.Euler(0,0,(a+(c-a)*u)*.55*primaryWeight))).normalize();feet++;}
   target.group.updateMatrixWorld(true);
  }
  // R23: continuous blending of existing user-reviewed estimated gestures.
  // Reference supplies shape only; full timeline synchronization remains unresolved.
  let referenceGestureHands=0,gestureBlendHands=0;
  if(reviewW&&primaryWeight>0){
   for(const s of ['L','R']){
    const weights=r23GestureWeights(frame,s,reviewW,primaryWeight);
    const modes=Object.entries(weights).filter(([,v])=>v>1e-7);
    const amount=modes.reduce((n,[,w])=>n+w,0);if(amount<=1e-7)continue;
    const hand=b['hand'+s],rest=handRest[s];
    const average=goals=>{
     let q=null,total=0;
     for(const [g,w] of goals){if(!g||w<=0)continue;if(q)q.slerp(g,w/(total+w));else q=g.clone();total+=w;}
     return q?.normalize()??null;
    };
    const parentInv=hand.parent.getWorldQuaternion(Q()).invert();
    const wristGoal=average(modes.map(([mode,w])=>{
     const forward=mode==='gun'?V().fromArray(r22GunBearing(frame)):mode==='pinky'?V().set(0,1,0):V().set(s==='L'?1:-1,-.12,0).normalize();
     const world=basis(forward,forward.clone().cross(V().set(0,0,1)));
     return [world?parentInv.clone().multiply(world).multiply(rest.basis.clone().invert()).normalize():null,w];
    }));
    if(wristGoal){hand.quaternion.slerp(wristGoal,Math.min(1,amount)*.85).normalize();target.group.updateMatrixWorld(true);}
    posedFingerSides.add(s);
    if(weights.gun>0)referenceGestureHands++;
    if(modes.length>1)gestureBlendHands++;
    const palmWorld=hand.getWorldQuaternion(Q()).multiply(rest.basis);
    for(const j of rest.joints){
     const name=fingers[Math.floor((j.index-1)/4)],seg=(j.index-1)%4;
     const inv=j.bone.parent.getWorldQuaternion(Q()).invert();
     const goal=average(modes.map(([mode,w])=>{
      if(mode==='waist'||mode==='pinky'&&name==='pinky')return [j.rest,w];
      const angle=[.68,1.2,1.55][seg]??1.2;
      const direction=(mode==='gun'?V().fromArray(r22GunShape(name,seg)):V().set(0,Math.cos(angle),-Math.sin(angle))).applyQuaternion(palmWorld).applyQuaternion(inv).normalize();
      const from=j.offset.clone().applyQuaternion(j.rest);
      const swing=Q().setFromUnitVectors(from,direction);
      return [Q().slerp(swing,Math.min(1,j.limit/Math.max(1e-6,Q().angleTo(swing)))).multiply(j.rest).normalize(),w];
     }));
     if(goal)j.bone.quaternion.slerp(goal,Math.min(1,amount)).normalize();
     const correction=constrainFinger(j);if(correction>1e-6)fingerLimitCorrections++;maxFingerLimitCorrection=Math.max(maxFingerLimitCorrection,correction);
     j.bone.updateMatrixWorld(true);
    }
   }
   target.group.updateMatrixWorld(true);
  }
  // Apply only on original-confirmed ending gesture, after existing finger
  // retargeting and before collision regression. No new observation claimed.
  let syncedReferenceShapeJoints=0;
  if(fullPositionLock&&userReviewR21&&donorWeight===0&&frame>1163&&frame<1178){
   const headY=b.head.getWorldPosition(V()).y;
   const prior=r32RaisedShape(frame,b.handL.getWorldPosition(V()).y-headY,b.handR.getWorldPosition(V()).y-headY,donorWeight);
   if(prior){
    const s=prior.side;
    for(const j of handRest[s].joints){
     const finger=fingers[Math.floor((j.index-1)/4)];
     if(finger!=='index'&&finger!=='middle')continue;
     j.bone.quaternion.slerp(j.rest,prior.weight).normalize();
     const correction=constrainFinger(j);if(correction>1e-6)fingerLimitCorrections++;
     maxFingerLimitCorrection=Math.max(maxFingerLimitCorrection,correction);
     j.bone.updateMatrixWorld(true);syncedReferenceShapeJoints++;
    }
    posedFingerSides.add(s);
   }
  }
  // R33: source-screen-left is rig L under the established mirrored convention.
  // Require the posed arm to agree with the visible raised-vs-waist configuration.
  // Do not change palm orientation until palmar normal and depth are verified.
  let syncedCupJoints=0;
  if(fullPositionLock&&userReviewR21&&donorWeight===0&&frame>1048&&frame<1088){
   const wrist=b.handL.getWorldPosition(V()),elbow=b.forearmL.getWorldPosition(V()),other=b.handR.getWorldPosition(V());
   const strength=r33CupWeight(frame,wrist.y-elbow.y,wrist.y-other.y,donorWeight);
   if(strength>1e-6){
    for(const j of handRest.L.joints){
     const finger=fingers[Math.floor((j.index-1)/4)],seg=(j.index-1)%4;
     const rule=anatomy.rules[j.bone.name];
     const goal=j.rest.clone().multiply(Q().fromArray(anatomy.angleAxis(rule.v,r33CupFlex(finger,seg)))).normalize();
     j.bone.quaternion.slerp(goal,strength).normalize();
     const correction=constrainFinger(j);if(correction>1e-6)fingerLimitCorrections++;
     maxFingerLimitCorrection=Math.max(maxFingerLimitCorrection,correction);j.bone.updateMatrixWorld(true);
     syncedCupJoints++;
    }
    posedFingerSides.add('L');
   }
  }
  // R34 user-approved replacement of the free arm only. The mic-side
  // arm, torso, legs and all other frames retain the existing source solution.
  let syncedReachJoints=0,referenceArmOverride=false,referenceDirectionPreserved=false,referenceTorsoDeltaDegrees=0;
  const reach=fullPositionLock&&userReviewR21?r34ReachPose(frame,donorWeight):null;
  if(reach){
   const s='R',hand=b.handR,upper=b.upperArmR,lower=b.forearmR;
   // R42: user chose new choreography, original continuing orientation.
   // R34 keys are front-facing gesture estimates, not world-space motion.
   // Transport them with the existing source chest orientation relative to
   // its rest orientation. Do not rotate or translate the source torso/root.
   const chestBefore=b.chest.getWorldQuaternion(Q()).clone();
   const rootBefore=target.group.quaternion.clone(),positionBefore=target.group.position.clone();
   const directionFrame=chestBefore.clone().multiply(r42ChestRestWorld.clone().invert()).normalize();
   const direction=arr=>V().fromArray(arr).applyQuaternion(directionFrame).normalize();
   referenceTorsoDeltaDegrees=Q().angleTo(directionFrame)*180/Math.PI;

   const aim=(node,child,dir)=>{
    const current=child.getWorldPosition(V()).sub(node.getWorldPosition(V())).normalize();
    const desired=direction(dir),parent=node.parent.getWorldQuaternion(Q());
    const worldDelta=Q().setFromUnitVectors(current,desired);
    const localDelta=parent.clone().invert().multiply(worldDelta).multiply(parent);
    const goal=localDelta.multiply(node.quaternion.clone()).normalize();
    node.quaternion.slerp(goal,reach.weight).normalize();target.group.updateMatrixWorld(true);
   };
   aim(upper,lower,reach.upper);aim(lower,hand,reach.lower);
   const palmGoal=basis(direction(reach.palm),direction([1,0,0]));
   if(palmGoal){
    const local=hand.parent.getWorldQuaternion(Q()).invert().multiply(palmGoal).multiply(handRest.R.basis.clone().invert()).normalize();
    hand.quaternion.slerp(local,reach.weight*.82).normalize();target.group.updateMatrixWorld(true);
   }
   const palm=hand.getWorldQuaternion(Q()).multiply(handRest.R.basis);
   for(const j of handRest.R.joints){
    const finger=fingers[Math.floor((j.index-1)/4)],seg=(j.index-1)%4;
    const gun=V().fromArray(r22GunShape(finger,seg));
    const spread=seg===0?({thumb:.40,index:.09,middle:0,ring:-.06,pinky:-.13}[finger]):0;
    const opened=V().set(spread,1,-.07).normalize();
    const direction=gun.lerp(opened,reach.open).normalize().applyQuaternion(palm).applyQuaternion(j.bone.parent.getWorldQuaternion(Q()).invert());
    const swing=Q().setFromUnitVectors(j.offset.clone().applyQuaternion(j.rest),direction.normalize());
    const goal=Q().slerp(swing,Math.min(1,j.limit/Math.max(1e-6,Q().angleTo(swing)))).multiply(j.rest).normalize();
    j.bone.quaternion.slerp(goal,reach.weight*.88).normalize();
    const correction=constrainFinger(j);if(correction>1e-6)fingerLimitCorrections++;
    maxFingerLimitCorrection=Math.max(maxFingerLimitCorrection,correction);j.bone.updateMatrixWorld(true);syncedReachJoints++;
   }
   posedFingerSides.add(s);referenceArmOverride=true;
   referenceDirectionPreserved=rootBefore.angleTo(target.group.quaternion)<1e-6&&positionBefore.distanceTo(target.group.position)<1e-8&&chestBefore.angleTo(b.chest.getWorldQuaternion(Q()))<1e-6;
   if(!referenceDirectionPreserved)throw Error('R42 new gesture changed source body orientation');

   // Explicitly distinguish the original lock solution from final rendered arm.
   // Record real final projection error rather than pretending source lock holds.
   const stat=result.lockStats?.find(x=>x.chain===1);
   if(stat){
    const A=upper.getWorldPosition(V()),B=lower.getWorldPosition(V()).sub(A),C=hand.getWorldPosition(V()).sub(A);
    stat.originalActualEndError=stat.actualEndError;stat.originalActualJointError=stat.actualJointError;
    stat.actualEndError=Math.hypot(C.x-stat.targetEnd[0],C.y-stat.targetEnd[1]);
    stat.actualJointError=Math.hypot(B.x-stat.targetJoint[0],B.y-stat.targetJoint[1]);
    stat.userApprovedReferenceOverride=true;
   }
   if(result.bendDegrees?.length>1)result.bendDegrees[1]=lower.getWorldPosition(V()).sub(upper.getWorldPosition(V())).angleTo(hand.getWorldPosition(V()).sub(lower.getWorldPosition(V())))*180/Math.PI;
   if(result.bearingErrorDegrees?.length>3){result.bearingErrorDegrees[2]=null;result.bearingErrorDegrees[3]=null;}
  }
  let fingerOverlapBefore=0,fingerOverlapAfter=0,fingerOverlapCorrections=0,fingerOverlapPairs=0,fingerOverlapPairsAfter=0;
  if(donorWeight===0)for(const s of posedFingerSides){const m=reduceFingerOverlap(s);fingerOverlapBefore+=m.before.cost;fingerOverlapAfter+=m.after.cost;fingerOverlapCorrections+=m.corrected;fingerOverlapPairs+=m.before.pairs;fingerOverlapPairsAfter+=m.after.pairs;}
  target.rig.skeleton.update();
  const supportWeight=fullPositionLock&&userReviewR21?r39SupportWeight(frame,donorWeight):0;
  let groundCorrection=0,groundClearanceBefore=null,groundClearanceAfter=null;
  if(feet||supportWeight>0){
   const mesh=target.mesh,pos=mesh.geometry.attributes.position,v=V();let low=Infinity;
   for(let i=0;i<pos.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(pos,i)).applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}
   if(Number.isFinite(low)){
    groundClearanceBefore=low;
    groundCorrection=supportWeight>0?r39GroundCorrection(frame,low,donorWeight):0;
    const dy=(fullPositionLock?Math.max(0,-low):-low)-groundCorrection;
    target.group.position.y+=dy;
    target.group.updateMatrixWorld(true);target.rig.skeleton.update();
    groundClearanceAfter=low+dy;
   }
  }
  const rigError=Math.max(...skeletonRest.map(({n,p,s,parent})=>n.parent!==parent||!n.scale.equals(s)?Infinity:n.position.distanceTo(p)));
  const finiteRig=target.rig.skeleton.boneMatrices.every(Number.isFinite);
  if(!finiteRig||rigError>1e-6||result.lengthError>1e-6)throw Error('R9 skeleton invariant failed');
  return {...result,rigError,finiteRig,referenceDirectionPreserved,referenceTorsoDeltaDegrees,supportWeight,groundCorrection,groundClearanceBefore,groundClearanceAfter,syncedReachJoints,referenceArmOverride,syncedReachProvenance:referenceArmOverride?'user_approved_audio_aligned_manual_shape_depth_estimate':null,syncedCupJoints,syncedCupProvenance:syncedCupJoints?'audio_aligned_manual_2d_cup_prior':null,syncedReferenceShapeJoints,syncedReferenceShapeProvenance:syncedReferenceShapeJoints?'audio_aligned_manual_2d_shape_prior':null,referenceGestureHands,gestureBlendHands,handOrientationFiltered,ambiguousFingerJoints,fingerLimitCorrections,fingerOverlapBefore,fingerOverlapAfter,fingerOverlapCorrections,fingerOverlapPairs,fingerOverlapPairsAfter,maxFingerLimitCorrectionDegrees:maxFingerLimitCorrection*180/Math.PI,referenceGestureProvenance:referenceGestureHands?'reference_2d_shape_prior_existing_r21_timing':null,activeHands:active,activeFeet:feet,palmProxies,palmFrames,palmEstimated,fingerJoints,headProxy:w>0,referenceAI:donorWeight===0,fullR19:fullPositionLock,donorWeight,bodyProvenance:fullPositionLock?bodyData.frames[Math.min(1235,Math.round(frame))].provenance:'legacy_10hz_candidate',uncertain:fullPositionLock?result.uncertain:core.filter(j=>r.flags[j]!==0).length,shortGap:donorWeight>0?0:core.filter(j=>r.flags[j]===1).length,longGap:donorWeight>0?0:core.filter(j=>r.flags[j]===2).length};
 }
 // R31: targeted local-wrist temporal smoothing, based on R30 actual render
 // discontinuities. No new reference measurements or timing changes.
 // Cache raw integer poses only; never filter across camera cut or donor blend.
 const wristSpikes={L:[218,248,295,435,744,745,995,999,1131],R:[401,402,403,422,450,452,453,454,465,469,579,580,583,695,701,899]};
 const wristCache=new Map();
 const eligible=f=>f>=0&&f<1236&&donorWeightAt(f)===0;
 const sameRegion=(a,z)=>eligible(a)&&eligible(z)&&(a<350)===(z<350);
 function rawWrist(f){
  if(!wristCache.has(f)){apply(f);wristCache.set(f,{L:b.handL.quaternion.clone(),R:b.handR.quaternion.clone()});}
  return wristCache.get(f);
 }
 // R36: actual R34 browser regression found 175.81 degrees at F1002.
 // Rebuild local wrist rotation over the user-approved replacement with
 // deterministic shortest-arc keys, including the unmodified boundary poses.
 // This is a continuity repair, not new measured palm orientation.
 function r36ReachWrist(frame){
  if(frame<=998||frame>=1050)return null;
  const keys=[998,1006,1014,1022,1030,1038,1044,1050];
  let i=0;while(i+1<keys.length&&keys[i+1]<=frame)i++;
  const a=keys[i],z=keys[i+1],u=(frame-a)/(z-a);
  if(!sameRegion(a,z))return null;
  return rawWrist(a).R.clone().slerp(rawWrist(z).R,u).normalize();
 }
 function applyR31(frame){
  if(!fullPositionLock||!userReviewR21||!eligible(frame))return apply(frame);
  const center=Math.round(frame),goals={};
  for(const s of ['L','R']){
   const distance=Math.min(...wristSpikes[s].map(f=>Math.abs(frame-(f-.5))));
   if(distance>=4.5)continue;
   const samples=[];
   for(let i=-3;i<=3;i++){const f=center+i;if(sameRegion(center,f)&&sameRegion(frame,f))samples.push([rawWrist(f)[s],Math.max(0,4-Math.abs(f-frame))]);}
   let q=null,total=0;
   for(const [v,w] of samples){if(w<=0)continue;if(q)q.slerp(v,w/(total+w));else q=v.clone();total+=w;}
   if(q)goals[s]={q:q.normalize(),weight:Math.min(1,(4.5-distance)/2)};
  }
  // R41: interpolate the previously reported F402 right-wrist discontinuity.
  // Estimated continuity only; preserve donor boundaries and body pose.
  let wrist402=null;
  if(frame>398&&frame<407&&sameRegion(398,407)&&sameRegion(frame,398)){
   const u=(frame-398)/9;
   wrist402=rawWrist(398).R.clone().slerp(rawWrist(407).R,u).normalize();
  }
  const reachWrist=r36ReachWrist(frame);
  const result=apply(frame);
  for(const [s,g] of Object.entries(goals))b['hand'+s].quaternion.slerp(g.q,g.weight).normalize();
  if(wrist402)b.handR.quaternion.copy(wrist402);
  if(reachWrist)b.handR.quaternion.copy(reachWrist);
  if(wrist402||reachWrist||Object.keys(goals).length){target.group.updateMatrixWorld(true);target.rig.skeleton.update();}
  return result;
 }
 return {...base,apply:applyR31};
}
