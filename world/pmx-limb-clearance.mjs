// Conservative limb clearance. Native joint positions and lengths remain unchanged.
// Proxies measure bone-center proximity, not full skin or clothing intersections.
import {arrest2HandCue} from './arrest2-quick-fix.mjs?v=hands1821-roll2';
import {capsulePenetration} from './pmx-body-clearance.mjs?v=2';

export function createPmxLimbClearance(T,rig,{sides,aimArm,protectFinger=(side,seconds)=>!!arrest2HandCue(seconds,side.index===0?'left':'right')?.weight,allowLegCorrection=true}){
 if(sides.length!==2)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 // The pose caller has updated world matrices; use one inverse per apply rather
 // than traversing each bone's ancestors and inverting the rig for every sample.
 const inverse=new T.Matrix4();
 const refresh=()=>{rig.updateWorldMatrix(true,true);inverse.copy(rig.matrixWorld).invert();};
 const p=b=>V().setFromMatrixPosition(b.matrixWorld).applyMatrix4(inverse);
 refresh();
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
   if(rest>1e-6&&len>1e-6)fingerPairs.push({side,u:u[2],v:v[2],pivot:v[1],limit:Math.min(rest*.35,len*.35)});
  }
 }
 const stats={frames:0,legFrames:0,legAttempts:0,legCorrected:0,legResidual:0,fingerFrames:0,maxLegBefore:0,maxLegAfter:0,maxFingerProximity:0,maxFingerAfter:0,fingerCorrected:0,fingerProtected:0};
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
 function fingerScore(side){
  let depth=0;
  for(const pair of fingerPairs){if(pair.side!==side)continue;const {u,v,limit}=pair;const d=Math.max(0,limit-p(u).distanceTo(p(v)))/limit;depth=Math.max(depth,d);}
  return depth;
 }
 function fixFinger(side,seconds){
  const before=fingerScore(side);
  if(!before)return 0;
  // Authored hand signs and intentional grips take priority over the proxy.
  if(protectFinger(side,seconds)){stats.fingerProtected++;return before;}
  const pairs=fingerPairs.filter(pair=>pair.side===side);
  const worst=pairs.reduce((a,b)=>{const depth=x=>Math.max(0,x.limit-p(x.u).distanceTo(p(x.v)))/x.limit;return depth(b)>depth(a)?b:a;});
  const {u,v,pivot}=worst,origin=p(pivot),old=p(v).sub(origin),away=p(v).sub(p(u));
  if(old.lengthSq()<1e-10||away.lengthSq()<1e-10)return before;
  const desired=old.clone().addScaledVector(away.normalize(),Math.min(worst.limit*.25,old.length()*.04));
  const worldOrigin=rig.localToWorld(origin.clone()),current=rig.localToWorld(origin.clone().add(old)).sub(worldOrigin).normalize(),target=rig.localToWorld(origin.clone().add(desired)).sub(worldOrigin).normalize();
  const delta=Q().rotateTowards(Q().setFromUnitVectors(current,target),2*Math.PI/180);
  const saved=pivot.quaternion.clone(),world=pivot.getWorldQuaternion(Q());
  pivot.quaternion.copy(pivot.parent.getWorldQuaternion(Q()).invert().multiply(delta.multiply(world))).normalize();
  pivot.updateWorldMatrix(false,true);
  const after=fingerScore(side);
  if(Number.isFinite(after)&&after<before-1e-7){stats.fingerCorrected++;return after;}
  pivot.quaternion.copy(saved);pivot.updateWorldMatrix(false,true);return before;
 }
 function apply(seconds){
  stats.frames++;refresh();
  const fingerDepth=Math.max(...sides.map(fingerScore));
  if(fingerDepth>0)stats.fingerFrames++;
  stats.maxFingerProximity=Math.max(stats.maxFingerProximity,fingerDepth);
  stats.maxFingerAfter=Math.max(stats.maxFingerAfter,...sides.map(side=>fixFinger(side,seconds)));
  const moving=sides.find(s=>!s.lastContact),fixed=sides.find(s=>s.lastContact);
  // Do not alter a planted foot, a two-foot stance, or a two-foot airborne move.
  const hit0=legHit(sides[0],sides[1]),hit1=legHit(sides[1],sides[0]);
  const before=Math.max(hit0?.depth??0,hit1?.depth??0);
  if(!before)return;
  stats.legFrames++;stats.maxLegBefore=Math.max(stats.maxLegBefore,before/width);
  let after=before;
  if(allowLegCorrection&&moving&&fixed){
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
