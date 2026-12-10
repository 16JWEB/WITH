// A05c: ordered synthetic ring area correction and frustum volume proxy, not mesh volume.
export function sectionMath(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),scale=(a,k)=>a.map(x=>x*k),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function measure(points,axis){
  if(!Array.isArray(points)||points.length<3||!points.every(v=>finite(v,3))||!finite(axis,3)||len(axis)<1e-10)throw Error("invalid ordered section");
  const n=scale(axis,1/len(axis)),center=points.reduce((a,p)=>add(a,scale(p,1/points.length)),[0,0,0]),vectors=points.map(p=>sub(p,center));
  const signedArea=vectors.reduce((s,v,i)=>s+dot(cross(v,vectors[(i+1)%vectors.length]),n),0)/2;
  const area=Math.abs(signedArea),axialRms=Math.hypot(...vectors.map(v=>dot(v,n)))/Math.sqrt(points.length);
  return {center,axis:n,area,signedArea,axialRms,degenerate:area<1e-12};
 }
 function correct(points,axis,targetArea,{strength=1,minScale=.75,maxScale=1.5}={}){
  if(!Number.isFinite(targetArea)||targetArea<=1e-12||![strength,minScale,maxScale].every(Number.isFinite)||strength<0||strength>1||minScale<=0||minScale>1||maxScale<1||maxScale>4)throw Error("invalid correction bounds");
  const before=measure(points,axis);
  if(before.degenerate)return {points:points.map(p=>[...p]),before,after:before,scale:1,unresolved:true,reason:"degenerate-section"};
  const ideal=Math.sqrt(targetArea/before.area),bounded=Math.max(minScale,Math.min(maxScale,ideal)),k=1+(bounded-1)*strength;
  const result=points.map(p=>{const v=sub(p,before.center),a=scale(before.axis,dot(v,before.axis)),r=sub(v,a);return add(before.center,add(a,scale(r,k)));});
  const after=measure(result,axis);
  return {points:result,before,after,scale:k,unresolved:Math.abs(after.area/targetArea-1)>1e-6,reason:ideal<minScale||ideal>maxScale?"scale-capped":strength<1?"partial-strength":null};
 }
 function volumeProxy(sections){
  if(!Array.isArray(sections)||sections.length<2||sections.some(s=>!s||!finite(s.center,3)||!Number.isFinite(s.area)||s.area<0))throw Error("invalid section sequence");
  let volume=0;for(let i=1;i<sections.length;i++){const a=sections[i-1],b=sections[i],h=len(sub(b.center,a.center));volume+=h*(a.area+Math.sqrt(a.area*b.area)+b.area)/3;}
  return volume;
 }
 return {measure,correct,volumeProxy};
}
export function createJointSectionCorrector(def,skeleton,m,geo){
 const joints=new Map(def.joints.map(j=>[j.id,j]));
 function solve({joint,bindPoints,deformedPoints,pose={},root=[0,0,0],bindPose={},bindRoot=[0,0,0],strength=1,minScale=.75,maxScale=1.5}){
  const child=joint?.startsWith("forearm")?"hand"+joint.at(-1):joint?.startsWith("shin")?"foot"+joint.at(-1):null;
  if(!child||joints.get(child)?.parent!==joint||!Array.isArray(bindPoints)||!Array.isArray(deformedPoints)||bindPoints.length!==deformedPoints.length)throw Error("unsupported section joint or mismatched ring");
  const a=skeleton.forward(bindPose,bindRoot),b=skeleton.forward(pose,root),axis=(w)=>m.sub(w[child].position,w[joint].position);
  const reference=geo.measure(bindPoints,axis(a));
  if(reference.degenerate)throw Error("degenerate bind section");
  const result=geo.correct(deformedPoints,axis(b),reference.area,{strength,minScale,maxScale});
  return {...result,reference,joint,relativeAreaBefore:result.before.area/reference.area,relativeAreaAfter:result.after.area/reference.area,meshVerified:false,volumeVerified:false,normalsRecomputed:false};
 }
 return {solve};
}
