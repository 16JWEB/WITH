// A09c2: discrete mutual palm and finger capsule audit.
export function auditHandPairs(left,right,segmentDistance,tolerance=.001){
 if(!Number.isFinite(tolerance)||tolerance<0||!Array.isArray(left)||!Array.isArray(right)||!left.length||!right.length)throw Error("invalid hand audit");
 const valid=c=>c&&typeof c.id==="string"&&[c.a,c.b].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&Number.isFinite(c.radius)&&c.radius>0;
 if(![...left,...right].every(valid)||new Set(left.map(x=>x.id)).size!==left.length||new Set(right.map(x=>x.id)).size!==right.length)throw Error("invalid hand capsules");
 let maxPenetrationM=0,energy=0,minGapM=Infinity;const pairs=[];
 for(const a of left)for(const b of right){
  const distance=segmentDistance(a.a,a.b,b.a,b.b);
  if(!Number.isFinite(distance)||distance<0)throw Error("invalid segment distance");
  const gap=distance-a.radius-b.radius,penetration=Math.max(0,-gap);
  minGapM=Math.min(minGapM,gap);maxPenetrationM=Math.max(maxPenetrationM,penetration);energy+=penetration**2;
  if(penetration>tolerance+1e-12)pairs.push({left:a.id,right:b.id,penetrationM:penetration});
 }
 return {checked:left.length*right.length,pairs,maxPenetrationM,minGapM,energy,withinTolerance:maxPenetrationM<=tolerance+1e-12,meshVerified:false};
}
export function createInterHandAudit({def,skeleton,fingers,controls,geometry,m}){
 const p=def.proportions;
 function capsules(side,pose,root){
  if(!["L","R"].includes(side))throw Error("invalid hand side");
  const w=skeleton.forward(pose,root)["hand"+side],frame=controls.palmFrame(side,w.rotation),g=fingers.geometry(side,pose,root);
  const a=m.add(w.position,m.scale(frame.longitudinal,p.palm*.20)),b=m.add(w.position,m.scale(frame.longitudinal,p.palm*.76));
  return [{id:"palm",a,b,radius:p.palm*(def.profile==="usagi"?.30:.22)},...Object.entries(g.segments).flatMap(([f,segments])=>segments.map((s,i)=>({...s,id:f+(i+1)})))];
 }
 function audit({pose={},root=[0,0,0],tolerance=.001}={}){return auditHandPairs(capsules("L",pose,root),capsules("R",pose,root),geometry.segmentDistance,tolerance);}
 return {capsules,audit};
}
