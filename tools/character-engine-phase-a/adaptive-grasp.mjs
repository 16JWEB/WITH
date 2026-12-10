// A09c4: bounded deterministic anchor candidate selection; no physical grasp claim.
export function createAdaptiveGrasp({alignment,grasp}){
 function solve({object,hands,pose={},root=[0,0,0],stance=[],maxCandidates=9,graspOptions={}}={}){
  if(!Array.isArray(hands)||hands.length<1||hands.length>2||new Set(hands.map(h=>h.side)).size!==hands.length||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>81)throw Error("invalid adaptive request");
  const choices=hands.map(h=>{if(!Array.isArray(h.samples)||!h.samples.length||h.samples.length>9)throw Error("invalid samples");return h.samples.map(s=>({...alignment.plan({...s,side:h.side,object}).request,pole:h.pole,curl:s.curl,thumb:s.thumb,spread:s.spread,contactDigits:h.contactDigits}));});
  const combinations=choices.length===1?choices[0].map(a=>[a]):choices[0].flatMap(a=>choices[1].map(b=>[a,b]));
  function score(r){
   const reports=hands.map(h=>r.reports[h.side]);
   const reach=reports.reduce((s,h)=>s+h.residual.positionM+h.residual.rotationDeg*Math.PI/180*.05,0);
   const gaps=reports.reduce((s,h)=>s+Object.values(h.gaps??{}).reduce((a,b)=>a+Math.abs(b),0),0);
   const overlap=reports.reduce((s,h)=>s+(h.maxObjectOverlap??0)+(h.maxSelfPenetration??0),0)+(r.mutual?.maxPenetrationM??0);
   const unsafe=reports.some(h=>h.proxyCollisionWithinTolerance===false)||r.mutual?.withinTolerance===false;
   const values=[r.allProxyGraspsReady?0:1,unsafe?1:0,reports.filter(h=>h.status==="reach-unmet").length,overlap,reach,gaps];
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
