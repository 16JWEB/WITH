// Conservative limb clearance. Native joint positions and lengths remain unchanged.
// Proxies measure bone-center proximity, not full skin or clothing intersections.
import {capsulePenetration} from './pmx-body-clearance.mjs?v=2';

export function createPmxLimbClearance(T,rig,{sides,aimArm}){
 if(sides.length!==2)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const p=b=>rig.worldToLocal(b.getWorldPosition(V()));
 const width=p(sides[0].leg[0]).distanceTo(p(sides[1].leg[0]));
 if(!Number.isFinite(width)||width<1e-6)return null;
 const radius=width*.18;
 const fingerPairs=[];
 for(const side of sides){
  for(let a=0;a<side.fingers.length;a++)for(let b=a+1;b<side.fingers.length;b++){
   const u=side.fingers[a],v=side.fingers[b];
   if(!u.every(Boolean)||!v.every(Boolean))continue;
   const rest=p(u[2]).distanceTo(p(v[2]));
   const len=Math.min(p(u[1]).distanceTo(p(u[2])),p(v[1]).distanceTo(p(v[2])));
   if(rest>1e-6&&len>1e-6)fingerPairs.push({u:u[2],v:v[2],limit:Math.min(rest*.35,len*.35)});
  }
 }
 const stats={frames:0,legFrames:0,legAttempts:0,legCorrected:0,legResidual:0,fingerFrames:0,maxLegBefore:0,maxLegAfter:0,maxFingerProximity:0};
 function legHit(moving,fixed){
  const [h,k,a]=moving.leg.map(p),[fh,fk,fa]=fixed.leg.map(p);
  const fallback=h.clone().sub(fh).normalize();
  let hit=null;
  for(const point of [h.clone().lerp(k,.65),k,k.clone().lerp(a,.5),a]){
   for(const [start,end] of [[fh.clone().lerp(fk,.35),fk],[fk,fa]]){
    const candidate=capsulePenetration(T,point,start,end,radius,fallback);
    if(candidate&&(!hit||candidate.depth>hit.depth))hit=candidate;
   }
  }
  return hit;
 }
 function apply(){
  stats.frames++;
  let fingerDepth=0;
  for(const {u,v,limit} of fingerPairs)fingerDepth=Math.max(fingerDepth,Math.max(0,limit-p(u).distanceTo(p(v)))/limit);
  if(fingerDepth>0)stats.fingerFrames++;
  stats.maxFingerProximity=Math.max(stats.maxFingerProximity,fingerDepth);
  const moving=sides.find(s=>!s.lastContact),fixed=sides.find(s=>s.lastContact);
  // Do not alter a planted foot, a two-foot stance, or a two-foot airborne move.
  const hit0=legHit(sides[0],sides[1]),hit1=legHit(sides[1],sides[0]);
  const before=Math.max(hit0?.depth??0,hit1?.depth??0);
  if(!before)return;
  stats.legFrames++;stats.maxLegBefore=Math.max(stats.maxLegBefore,before/width);
  let after=before;
  if(moving&&fixed){
   const hit=legHit(moving,fixed);
   if(hit){
    stats.legAttempts++;
    const chains=[moving.leg,...(moving.regular?[moving.regular]:[])];
    const unique=[...new Set(chains.flat())];
    const saved=unique.map(b=>[b,b.quaternion.clone()]);
    const feet=chains.map(c=>c[2].getWorldQuaternion(Q()));
    const target=rig.localToWorld(p(moving.leg[2]).addScaledVector(hit.normal,Math.min(hit.depth*.4,width*.025)));
    for(let i=0;i<chains.length;i++){
     const [upper,knee,ankle]=chains[i];
     aimArm(T,upper,knee,ankle,target,.35);
     ankle.quaternion.copy(ankle.parent.getWorldQuaternion(Q()).invert().multiply(feet[i])).normalize();
     ankle.updateWorldMatrix(false,true);
    }
    const candidate=Math.max(legHit(sides[0],sides[1])?.depth??0,legHit(sides[1],sides[0])?.depth??0);
    if(Number.isFinite(candidate)&&candidate<before-1e-7){after=candidate;stats.legCorrected++;}
    else {for(const [bone,q] of saved)bone.quaternion.copy(q);rig.updateWorldMatrix(true,true);}
   }
  }
  if(after>1e-6)stats.legResidual++;
  stats.maxLegAfter=Math.max(stats.maxLegAfter,after/width);
 }
 return {apply,stats,fingerPairCount:fingerPairs.length};
}
