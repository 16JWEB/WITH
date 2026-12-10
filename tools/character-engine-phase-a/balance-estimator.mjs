// A04b: authored mass proxies and static ground support; no dynamic balance claim.
export function balanceMath(){
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 function hull(points){
  if(!Array.isArray(points)||!points.every(v=>finite(v,2)))throw Error("invalid support points");
  const p=[...new Map(points.map(v=>[v.join(","),[...v]])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(p.length<3)return p;
  const half=xs=>{const h=[];for(const x of xs){while(h.length>=2&&cross(h[h.length-2],h[h.length-1],x)<=1e-12)h.pop();h.push(x);}return h;};
  return [...half(p).slice(0,-1),...half([...p].reverse()).slice(0,-1)];
 }
 function nearestSegment(p,a,b){
  const v=b.map((x,i)=>x-a[i]),w=p.map((x,i)=>x-a[i]),den=v.reduce((s,x)=>s+x*x,0);
  const t=den?Math.max(0,Math.min(1,v.reduce((s,x,i)=>s+x*w[i],0)/den)):0;
  return a.map((x,i)=>x+t*v[i]);
 }
 function support(points,p){
  if(!finite(p,2))throw Error("invalid projected COM");
  const poly=hull(points),dist=q=>Math.hypot(q[0]-p[0],q[1]-p[1]);
  if(!poly.length)return {hull:poly,status:"unsupported",signedMarginM:null,nearest:null,areaM2:0};
  const edges=poly.map((v,i)=>[v,poly[(i+1)%poly.length]]);
  const near=edges.map(([a,b])=>nearestSegment(p,a,b)).sort((a,b)=>dist(a)-dist(b))[0],d=dist(near);
  const area=Math.abs(edges.reduce((s,[a,b])=>s+a[0]*b[1]-a[1]*b[0],0))/2;
  if(poly.length<3||area<1e-12)return {hull:poly,status:"degenerate",signedMarginM:-d,nearest:near,areaM2:area};
  const inside=edges.every(([a,b])=>cross(a,b,p)>=-1e-12);
  return {hull:poly,status:d<1e-9?"boundary":inside?"inside":"outside",signedMarginM:inside?d:-d,nearest:inside?[...p]:near,areaM2:area};
 }
 function weightedCenter(samples){
  if(!Array.isArray(samples)||!samples.length||samples.some(s=>!s||!finite(s.position,3)||!Number.isFinite(s.mass)||s.mass<=0))throw Error("invalid mass samples");
  const total=samples.reduce((a,s)=>a+s.mass,0);if(!Number.isFinite(total))throw Error("mass overflow");
  const position=[0,1,2].map(i=>samples.reduce((a,s)=>a+s.position[i]*(s.mass/total),0));
  if(!finite(position,3))throw Error("center overflow");
  return {position,totalMass:total};
 }
 return {finite,hull,support,weightedCenter};
}
export function createBalanceEstimator(def,skeleton,m,geo){
 const profile=def.profile,p=def.proportions;
 if(!["male","female","usagi"].includes(profile)||!p||![p.foot,p.ankle,p.head,p.palm].every(v=>Number.isFinite(v)&&v>0))throw Error("invalid profile");
 // Authored normalized relative segment masses, NOT measured human anthropometry or mesh density.
 const humanoid={pelvis:15,torso:34,head:8,neck:2,upperArm:3,forearm:2,hand:1,thigh:10,shin:5,foot:1.5};
 const mascot={pelvis:12,torso:23,head:29,neck:1,upperArm:2.5,forearm:1.5,hand:1.5,thigh:5,shin:3,foot:2,ear:2,tail:1};
 const defaults=profile==="usagi"?mascot:humanoid;
 const mid=(a,b,t=.5)=>m.add(a,m.scale(m.sub(b,a),t));
 function evaluate({pose={},root=[0,0,0],contacts={},floorY=0,groundTolerance=.015,massWeights={}}={}){
  if(!m.finite(root,3)||!Number.isFinite(floorY)||!Number.isFinite(groundTolerance)||groundTolerance<0||!contacts||typeof contacts!=="object"||Array.isArray(contacts)||Object.entries(contacts).some(([k,v])=>!["L","R"].includes(k)||typeof v!=="boolean")||!massWeights||typeof massWeights!=="object"||Array.isArray(massWeights)||Object.entries(massWeights).some(([k,v])=>!Object.hasOwn(defaults,k)||!Number.isFinite(v)||v<=0))throw Error("invalid balance request");
  const weights={...defaults,...massWeights},w=skeleton.forward(pose,root),samples=[];
  const pos=n=>w[n].position,local=(n,v)=>m.add(pos(n),m.rotate(w[n].rotation,v));
  const add=(group,position,scale=1)=>samples.push({group,position,mass:weights[group]*scale});
  add("pelvis",pos("pelvis"));add("torso",mid(pos("pelvis"),pos("upperChest"),.55));
  add("neck",mid(pos("upperChest"),pos("neck")));
  add("head",local("head",[0,p.head*.35,0]));
  for(const [side,d] of [["L",1],["R",-1]]){
   add("upperArm",mid(pos("upperArm"+side),pos("forearm"+side),.43));
   add("forearm",mid(pos("forearm"+side),pos("hand"+side),.43));
   add("hand",local("hand"+side,[d*p.palm*.7,0,0]));
   add("thigh",mid(pos("thigh"+side),pos("shin"+side),.43));
   add("shin",mid(pos("shin"+side),pos("foot"+side),.43));
   add("foot",local("foot"+side,[0,-p.ankle*.4,p.foot*.4]));
   if(profile==="usagi")add("ear",mid(pos("ear1"+side),pos("ear3"+side)));
  }
  if(profile==="usagi")add("tail",mid(pos("tail1"),pos("tail2")));
  const center=geo.weightedCenter(samples).position,points=[],feet={};
  for(const side of ["L","R"]){
   const halfWidth=p.foot*(profile==="usagi"?.42:.25),corners=[];
   for(const x of [-halfWidth,halfWidth])for(const z of [-p.foot*.25,p.foot])corners.push(local("foot"+side,[x,-p.ankle,z]));
   // Explicit contact flag plus solved corner proximity; no invented contact merely because of a lock.
   const near=corners.filter(v=>Math.abs(v[1]-floorY)<=groundTolerance);
   if(contacts[side]===true)points.push(...near.map(v=>[v[0],v[2]]));
   feet[side]={requested:contacts[side]===true,validCorners:contacts[side]===true?near.length:0,penetrationM:Math.max(0,floorY-Math.min(...corners.map(v=>v[1])))};
  }
  const support=geo.support(points,[center[0],center[2]]);
  return {centerOfMass:center,projectedCOM:[center[0],floorY,center[2]],support,feet,staticWithinSupport:support.status==="inside"||support.status==="boundary",massSource:"authored-relative-proxy",normalizedMasses:samples.map(s=>({group:s.group,fraction:s.mass/samples.reduce((a,t)=>a+t.mass,0)})),dynamicBalanceVerified:false,meshVerified:false};
 }
 return {evaluate};
}
