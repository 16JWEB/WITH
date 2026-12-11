// A09c4: bounded deterministic anchor candidate selection; no physical grasp claim.
// A09c8: bounded palm-position candidates, original independent policy.
export function expandPalmSamples(samples,digitLength){
 if(!Array.isArray(samples)||samples.length<1||samples.length>9||!Number.isFinite(digitLength)||digitLength<=0)throw Error("invalid palm sample budget");
 const out=samples.map(s=>({...s}));
 const cap=digitLength*.15;
 const seed=samples[0],clearance=seed.clearance??.0005,fraction=seed.palmFraction??.48;
 if(!Number.isFinite(clearance)||clearance<0||!Number.isFinite(fraction)||fraction<.20||fraction>.76)throw Error("invalid palm sample");
 for(const [f,c] of [[fraction,Math.max(clearance,cap*.5)],[fraction,Math.max(clearance,cap*.9)],[Math.max(.20,fraction-.14),clearance],[Math.min(.76,fraction+.14),clearance],[Math.max(.20,fraction-.14),Math.max(clearance,cap*.9)],[Math.min(.76,fraction+.14),Math.max(clearance,cap*.9)]]){
  if(out.length===9)break;
  if(!out.some(s=>(s.palmFraction??.48)===f&&(s.clearance??.0005)===c&&(s.curl??.65)===(seed.curl??.65)&&(s.axisFraction??.5)===(seed.axisFraction??.5)&&JSON.stringify(s.radial??[0,1,0])===JSON.stringify(seed.radial??[0,1,0])&&(s.thumb??.7)===(seed.thumb??.7)&&(s.spread??0)===(seed.spread??0)))out.push({...seed,palmFraction:f,clearance:c});
 }
 return out;
}
// A09c9: bounded second-stage exploration around the selected palm sample.
export function expandPalmSwivelSamples(seed){
 if(!seed||typeof seed!=="object"||Array.isArray(seed))throw Error("invalid swivel seed");
 const angle=seed.swivelDeg??0,fraction=seed.palmFraction??.48;
 if(!Number.isFinite(angle)||Math.abs(angle)>30||!Number.isFinite(fraction)||fraction<.20||fraction>.76)throw Error("invalid swivel seed");
 const out=[{...seed}];
 for(const [delta,shift] of [[-8,0],[8,0],[-16,0],[16,0],[-24,0],[24,0],[-12,.035],[12,.035]]){
  const swivelDeg=Math.max(-30,Math.min(30,angle+delta)),palmFraction=Math.max(.20,Math.min(.76,fraction+shift));
  if(!out.some(s=>(s.swivelDeg??0)===swivelDeg&&(s.palmFraction??.48)===palmFraction))out.push({...seed,swivelDeg,palmFraction});
 }
 return out;
}
// A09d6: fair bounded pair enumeration, preserve row-major default.
export function graspPairIndices(lengths,order="row-major"){
 if(!Array.isArray(lengths)||lengths.length<1||lengths.length>2||lengths.some(n=>!Number.isInteger(n)||n<1||n>9)||!["row-major","balanced"].includes(order))throw Error("invalid pair order");
 if(lengths.length===1)return Array.from({length:lengths[0]},(_,i)=>[i]);
 const out=[];
 for(let i=0;i<lengths[0];i++)for(let j=0;j<lengths[1];j++)out.push([i,j]);
 if(order==="balanced")out.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1])||Math.max(...a)-Math.max(...b)||a[0]-b[0]);
 return out;
}
export function createAdaptiveGrasp({alignment,grasp}){
 function solve({object,hands,pose={},root=[0,0,0],stance=[],maxCandidates=9,graspOptions={},pairOrder="row-major"}={}){
  if(!Array.isArray(hands)||hands.length<1||hands.length>2||new Set(hands.map(h=>h.side)).size!==hands.length||!Number.isInteger(maxCandidates)||maxCandidates<1||maxCandidates>81)throw Error("invalid adaptive request");
  const choices=hands.map(h=>{if(!Array.isArray(h.samples)||!h.samples.length||h.samples.length>9)throw Error("invalid samples");return h.samples.map(s=>({...alignment.plan({...s,side:h.side,object}).request,pole:h.pole,curl:s.curl,thumb:s.thumb,spread:s.spread,contactDigits:h.contactDigits}));});
  const combinations=graspPairIndices(choices.map(c=>c.length),pairOrder);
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
   const values=[r.allProxyGraspsReady?0:1,unmet,unsafe?1:0,missing?1:0,...(!unsafe&&!unmet&&!missing?[maxGap,sumGap,overlap,reach]:[overlap,reach,maxGap,sumGap])];
   if(!values.every(Number.isFinite))throw Error("nonfinite grasp score");return values;
  }
  const better=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]<b[i]-1e-12)return true;if(a[i]>b[i]+1e-12)return false;}return false;};
  let best=null;const diagnostics=[];
  for(const indices of combinations.slice(0,maxCandidates)){
   const requests=indices.map((index,i)=>choices[i][index]);
   const result=grasp.solve({...graspOptions,object,requests,pose,root,stance}),rank=score(result);
   diagnostics.push({indices:[...indices],rank,ready:result.allProxyGraspsReady,hands:requests.map(q=>({side:q.side,status:result.reports[q.side].status,objectOverlap:result.reports[q.side].maxObjectOverlap??null,palmGap:result.reports[q.side].palmGap??null}))});
   if(!best||better(rank,best.rank))best={result,rank,index:diagnostics.length-1};
  }
  return {...best.result,selectedIndex:best.index,selectedSampleIndices:[...diagnostics[best.index].indices],pairOrder,diagnostics,totalCandidates:combinations.length,truncated:combinations.length>maxCandidates,attachmentAuthorized:false,meshVerified:false,forceVerified:false};
 }
 return {solve};
}
