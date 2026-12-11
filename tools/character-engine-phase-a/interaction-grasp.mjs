import {freezeGraspEvidence} from './grasp-evidence.mjs';
// A09c1: reach-gated independent digit grasp candidates on a shared rigid object capsule.
export function createInteractionGrasp({reach,grip,frames,skeleton,m,interHand=null}){
 const digits=["thumb","index","middle","ring","pinky"];
 function solve({pose={},root=[0,0,0],object,requests,stance=[],reachOptions={},gripIterations=8,contactRefinementPasses=0,coupledRefinement=false,positionTolerance=.005,rotationToleranceDeg=3}={}){
  if(!object||!Array.isArray(requests)||!requests.length||requests.length>2||new Set(requests.map(r=>r?.side)).size!==requests.length||requests.some(r=>!r||!["L","R"].includes(r.side)||!r.anchor)||!Number.isInteger(gripIterations)||gripIterations<1||gripIterations>30||typeof coupledRefinement!=="boolean"||!Number.isInteger(contactRefinementPasses)||contactRefinementPasses<0||contactRefinementPasses>30||![positionTolerance,rotationToleranceDeg].every(x=>Number.isFinite(x)&&x>=0))throw Error("invalid grasp request");
  const local=object.capsule;
  if(!local||!m.finite(local.a,3)||!m.finite(local.b,3)||!Number.isFinite(local.radius)||local.radius<=0)throw Error("invalid object shape");
  const graspEvidence=freezeGraspEvidence(local,Object.fromEntries(requests.map(q=>[q.side,q.contactDigits??digits])));
  const transform={position:object.position,rotation:object.rotation};
  const capsule={a:frames.compose(transform,{position:local.a,rotation:[0,0,0,1]}).position,b:frames.compose(transform,{position:local.b,rotation:[0,0,0,1]}).position,radius:local.radius};
  const goals=requests.map(r=>({side:r.side,object:transform,anchor:r.anchor,effectorOffset:r.effectorOffset,pole:r.pole,stage:"contact"}));
  const r=reach.solve({...reachOptions,pose,root,requests:goals,stance,positionTolerance,rotationToleranceDeg});
  let out={...r.pose};const reports={};
  for(const req of requests){
   const side=req.side,offset=req.effectorOffset??{position:[0,0,0],rotation:[0,0,0,1]},target=frames.resolve({object:transform,anchor:req.anchor,effectorOffset:offset}).contact;
   const residual=frames.measure(skeleton.forward(out,r.root)["hand"+side],offset,target);
   if(residual.positionM>positionTolerance||residual.rotationDeg>rotationToleranceDeg||!r.stanceWithinTolerance){
    reports[side]={status:"reach-unmet",residual,graspReady:false};continue;
   }
   const owned=new Set(digits.flatMap(f=>[1,2,3].map(k=>f+k+side)));
   const seed=Object.fromEntries(Object.entries(out).filter(([j])=>!owned.has(j)));
   const g=grip.solve(side,{object:capsule,basePose:seed,root:r.root,curl:req.curl??.65,thumb:req.thumb??.7,spread:req.spread??0,contactDigits:req.contactDigits??digits,iterations:gripIterations,contactRefinementPasses,coupledRefinement});
   if(Object.keys(g.joints).some(j=>!owned.has(j)))throw Error("grip solver exceeded ownership");
   const ready=g.fingerContactReached&&g.palmContactReached&&g.proxyCollisionWithinTolerance;
   out={...out,...g.joints};
   reports[side]={status:ready?"proxy-ready":"grip-unmet",residual,graspReady:ready,fingerContactReached:g.fingerContactReached,palmContactReached:g.palmContactReached,proxyCollisionWithinTolerance:g.proxyCollisionWithinTolerance,gaps:g.after.gaps,segmentOverlap:g.after.segmentOverlap??null,maxObjectOverlap:g.after.maxObjectOverlap,maxSelfPenetration:g.after.maxSelfPenetration,palmPenetration:g.palm?.penetration??0,palmGap:g.palm?.surfaceGap??null,palmNormalAlignment:g.palm?.normalAlignment??null,contactRefinement:g.contactRefinement??null};
  }
  const mutual=interHand?.audit({pose:out,root:r.root})??null;
  return {pose:out,root:[...r.root],reach:r,reports,capsule,graspEvidence,objectFrame:frames.compose(transform,{position:[0,0,0],rotation:[0,0,0,1]}),mutual,allProxyGraspsReady:requests.every(q=>reports[q.side].graspReady)&&(mutual?mutual.withinTolerance:requests.length===1),attachmentAuthorized:false,interHandCollisionVerified:false,forceVerified:false,meshVerified:false};
 }
 return {solve};
}
