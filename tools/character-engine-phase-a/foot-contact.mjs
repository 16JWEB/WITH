// A04a: stateful kinematic contact estimates and foot locks. Static horizontal floor only.
export function createContactTracker({enterHeight=.025,exitHeight=.065,enterSpeed=.18,enterSeconds=.055,releaseSeconds=.045,maxGap=.25,enterConfidence=.75,exitConfidence=.35}={}){
 const params=[enterHeight,exitHeight,enterSpeed,enterSeconds,releaseSeconds,maxGap,enterConfidence,exitConfidence];
 if(!params.every(x=>Number.isFinite(x)&&x>=0)||exitHeight<=enterHeight||maxGap<=0||enterConfidence>1||exitConfidence>=enterConfidence)throw Error("invalid contact thresholds");
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 let state=null;
 function reset(){state=null;}
 function step({time,ankle,rotation,sole,floorY=0,confidence=null}){
  if(!Number.isFinite(time)||!finite(ankle,3)||!finite(rotation,4)||Math.hypot(...rotation)<1e-12||!Array.isArray(sole)||sole.length!==2||!sole.every(v=>finite(v,3))||!Number.isFinite(floorY)||confidence!==null&&(!Number.isFinite(confidence)||confidence<0||confidence>1))throw Error("invalid contact sample");
  if(state&&time<=state.time)throw Error("non-increasing time");
  const discontinuity=!!state&&(time-state.time>maxGap||Math.abs(floorY-state.floorY)>1e-8);
  if(discontinuity)reset();
  const previous=state,dt=previous?time-previous.time:0,center=sole[0].map((v,i)=>(v+sole[1][i])*.5);
  const speed=previous?dist(center,previous.center)/dt:null;
  const height=Math.min(...sole.map(v=>v[1]-floorY));
  const enter=height<=enterHeight&&height>=-exitHeight&&(confidence===null?(speed!==null&&speed<=enterSpeed):confidence>=enterConfidence);
  // Inferred horizontal movement alone cannot unlock a planted foot (may be source drift).
  const exit=height>exitHeight||height< -exitHeight||(confidence!==null&&confidence<=exitConfidence);
  let phase=previous?.phase??"airborne",since=previous?.since??time,lock=previous?.lock??null;
  if(lock){
   if(exit){if(phase!=="releasing"){phase="releasing";since=time;}if(time-since>=releaseSeconds){phase="airborne";lock=null;since=time;}}
   else{phase="planted";since=time;}
  }else if(enter){
   if(phase!=="candidate"){phase="candidate";since=time;}
   if(time-since>=enterSeconds){
    phase="planted";const n=Math.hypot(...rotation);
    lock={ankle:[ankle[0],ankle[1]-height,ankle[2]],rotation:rotation.map(v=>v/n),sole:sole.map(v=>[v[0],v[1]-height,v[2]]),time};
   }
  }else{phase="airborne";since=time;}
  state={time,floorY,center,phase,since,lock};
  return {phase,locked:!!lock,lock:lock?JSON.parse(JSON.stringify(lock)):null,height,speed,source:confidence===null?"kinematic-estimate":"provided-confidence",discontinuity};
 }
 return {step,reset};
}
export function createFootContactEngine(def,skeleton,fullIK,m,trackerOptions={}){
 const p=def.proportions;
 if(!Number.isFinite(p?.ankle)||p.ankle<=0||!Number.isFinite(p.foot)||p.foot<=0)throw Error("invalid foot dimensions");
 const trackers={L:createContactTracker(trackerOptions),R:createContactTracker(trackerOptions)};
 let lastTime=null;
 function sample(side,w){
  const foot=w["foot"+side],q=foot.rotation;
  // Heel/toe sole markers tied to foot rotation. Synthetic geometry, not a skin surface.
  const sole=[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>m.add(foot.position,m.rotate(q,v)));
  return {ankle:foot.position,rotation:q,sole};
 }
 function reset(){trackers.L.reset();trackers.R.reset();lastTime=null;}
 function step({time,pose={},root=[0,0,0],floorY=0,confidence={},maxRootShift=.05,iterations=3,limbIterations=8}){
  if(!Number.isFinite(time)||lastTime!==null&&time<=lastTime||!Number.isFinite(floorY)||!m.finite(root,3)||!Number.isFinite(maxRootShift)||maxRootShift<0||maxRootShift>10||!Number.isInteger(iterations)||iterations<1||iterations>20||!Number.isInteger(limbIterations)||limbIterations<1||limbIterations>60||!confidence||typeof confidence!=="object"||Array.isArray(confidence)||Object.entries(confidence).some(([s,c])=>!["L","R"].includes(s)||c!==null&&(!Number.isFinite(c)||c<0||c>1)))throw Error("invalid frame");
  const w=skeleton.forward(pose,root),contacts={},targets=[];
  for(const side of ["L","R"]){
   const raw=sample(side,w),c=trackers[side].step({time,...raw,floorY,confidence:confidence[side]??null});contacts[side]=c;
   if(c.locked)targets.push({side,limb:"leg",target:c.lock.ankle,endRotation:c.lock.rotation,pole:m.add(w["shin"+side].position,[0,0,p.foot]),weight:1});
  }
  lastTime=time;
  const solved=targets.length?fullIK.solve({targets,pose,root,shared:["pelvis"],maxRootShift,iterations,limbIterations,orientationWeight:.25,postureWeight:.0001}):{pose,root};
  const final=skeleton.forward(solved.pose,solved.root),diagnostics={};
  for(const side of ["L","R"]){
   const f=sample(side,final),lock=contacts[side].lock;
   const drift=lock?Math.max(...f.sole.map((v,i)=>Math.hypot(v[0]-lock.sole[i][0],v[2]-lock.sole[i][2]))):null;
   diagnostics[side]={horizontalSlipM:drift,floorPenetrationM:Math.max(0,floorY-Math.min(...f.sole.map(v=>v[1]))),soleHeightM:Math.min(...f.sole.map(v=>v[1]-floorY)),ankleResidualM:lock?m.len(m.sub(f.ankle,lock.ankle)):null};
  }
  return {pose:solved.pose,root:solved.root,contacts,diagnostics,phase:targets.length===2?"double-support":targets.length===1?"single-support":"unsupported",balanceVerified:false,meshVerified:false};
 }
 return {step,reset,sample};
}
