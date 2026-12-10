// A09c4: bounded deterministic anchor candidate selection; no physical grasp claim.
export function createAdaptiveGrasp({alignment,grasp}){
 function solve({object,hands,pose={},root=[0,0,0],stance=[],maxCandidates=9,graspOptions={}}={}){
  if(!Array.isArray(hands)||hands.length<1||hands.length>2||new Set(hands.map(h=>h.side)).size!==hands.length||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>81)throw Error("invalid adaptive request");
  const choices=hands.map(h=>{if(!Array.isArray(h.samples)||!h.samples.length||h.samples.length>9)throw Error("invalid samples");return h.samples.map(s=>({...alignment.plan({...s,side:h.side,object}).request,pole:h.pole,curl:s.curl,thumb:s.thumb,spread:s.spread,contactDigits:h.contactDigits}));});
  const combinations=choices.length===1?choices[0].map(a=>[a]):choices[0].flatMap(a=>choices[1].map(b=>[a,b]));
  function score(r){
   const reports=hands.map(h=>r.reports[h.side]);
   const reach=reports.reduce((s,h)=>s+h.residual.positionM+h.residual.rotationDeg*Math.PI/180*.05,0);
   // Only requested contact digits count toward contact accuracy; all digits still count for collision.
   const gaps=reports.flatMap((h,i)=>hands[i].contactDigits?.map(d=>h.gaps?.[d])??Object.values(h.gaps??{})).filter(x=>x!==undefined).map(Math.abs);
   const sumGap=gaps.reduce((s,x)=>s+x,0),maxGap=Math.max(0,...gaps);
   const overlap=reports.reduce((s,h)=>s+(h.maxObjectOverlap??0)+(h.maxSelfPenetration??0)+(h.palmPenetration??0),0)+(r.mutual?.maxPenetrationM??0);
   const unsafe=reports.some(h=>h.proxyCollisionWithinTolerance===false)||r.mutual?.withinTolerance===false;
   const unmet=reports.filter(h=>h.status==="reach-unmet").length;
   const missing=reports.some((h,i)=>h.status!=="reach-unmet"&&hands[i].contactDigits?.some(d=>!Number.isFinite(h.gaps?.[d])));
   // Within the solver's collision and reach tolerances, favor contact accuracy over tiny wrist residual differences.
   // For unsafe or unreachable candidates, keep collision and reach priority.
   const values=[r.allProxyGraspsReady?0:1,unsafe?1:0,unmet,missing?1:0,...(!unsafe&&!unmet&&!missing?[maxGap,sumGap,overlap,reach]:[overlap,reach,maxGap,sumGap])];
   if(!values.every(Number.isFinite))throw Error("nonfinite grasp score");return values;
  }
  const better=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]<b[i]-1e-12)return true;if(a[i]>b[i]+1e-12)return false;}return false;};
  let best=null;const diagnostics=[];
  for(const requests of combinations.slice(0,maxCandidates)){
   const result=grasp.solve({...graspOptions,object,requests,pose,root,stance}),rank=score(result);
   diagnostics.push({rank,ready:result.allProxyGraspsReady});
   if(!best||better(rank,best.rank))best={result,rank,index:diagnostics.length-1};
  }
  return {...best.result,selectedIndex:best.index,diagnostics,totalCandidates:combinations.length,truncated:combinations.length>maxCandidates,attachmentAuthorized:false,meshVerified:false,forceVerified:false};
 }
 return {solve};
}
