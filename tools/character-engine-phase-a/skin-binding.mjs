// A05a: rigid inverse binds and linear blend skinning reference for synthetic points. No mesh production or third-party code.
export function skinMath(){
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
 const unit=q=>{if(!finite(q,4))throw Error("invalid quaternion");const l=Math.hypot(...q);if(!Number.isFinite(l)||l<1e-12)throw Error("invalid quaternion norm");return q.map(v=>v/l);};
 function matrix(q,t){
  if(!finite(t,3))throw Error("invalid translation");
  const [x,y,z,w]=unit(q);
  // Column-major affine matrix, column vectors.
  return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,...t,1];
 }
 function mul(a,b){
  if(!finite(a,16)||!finite(b,16))throw Error("invalid matrix");
  return Array.from({length:16},(_,i)=>{const r=i%4,c=Math.floor(i/4);return [0,1,2,3].reduce((s,k)=>s+a[k*4+r]*b[c*4+k],0);});
 }
 function transform(a,p,direction=false){
  if(!finite(a,16)||!finite(p,3))throw Error("invalid transform");
  const out=[0,1,2].map(r=>a[r]*p[0]+a[4+r]*p[1]+a[8+r]*p[2]+(direction?0:a[12+r]));
  if(!finite(out,3))throw Error("transform overflow");return out;
 }
 function inverseRigid(q,t){
  const [x,y,z,w]=unit(q),a=matrix([-x,-y,-z,w],[0,0,0]);a.splice(12,3,...transform(a,t,true).map(v=>-v));return a;
 }
 function weights(input,known,maxInfluences=4){
  if(!Array.isArray(input)||!input.length||!Number.isInteger(maxInfluences)||maxInfluences<1||maxInfluences>8)throw Error("invalid weights");
  const map=new Map();
  for(const v of input){
   if(!v||typeof v.joint!=="string"||!known.has(v.joint)||!Number.isFinite(v.weight)||v.weight<0)throw Error("invalid influence");
   map.set(v.joint,(map.get(v.joint)??0)+v.weight);
  }
  const sorted=[...map].filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:a[0]>b[0]?1:0)),total=sorted.reduce((s,v)=>s+v[1],0),keep=sorted.slice(0,maxInfluences),sum=keep.reduce((s,v)=>s+v[1],0);
  if(!Number.isFinite(total)||sum<=0)throw Error("zero or invalid weight sum");
  return {influences:keep.map(([joint,weight])=>({joint,weight:weight/sum})),discardedFraction:(total-sum)/total};
 }
 function blend(p,influences,palette,direction=false){
  if(!finite(p,3)||!Array.isArray(influences)||!influences.length)throw Error("invalid skin sample");
  const out=[0,0,0];let sum=0;
  for(const {joint,weight} of influences){
   if(!Number.isFinite(weight)||weight<0||!Object.hasOwn(palette,joint))throw Error("invalid skin influence");
   const v=transform(palette[joint],p,direction);for(let i=0;i<3;i++)out[i]+=v[i]*weight;sum+=weight;
  }
  if(Math.abs(sum-1)>1e-8||!finite(out,3))throw Error("unnormalized skin sample");
  return out;
 }
 return {finite,matrix,mul,transform,inverseRigid,weights,blend};
}
export function createSkinBinding(skeleton,math,{bindPose={},bindRoot=[0,0,0],maxInfluences=4}={}){
 const ids=new Set(skeleton.order),w=skeleton.forward(bindPose,bindRoot),inv=Object.fromEntries(skeleton.order.map(id=>[id,math.inverseRigid(w[id].rotation,w[id].position)]));
 if(!Number.isInteger(maxInfluences)||maxInfluences<1||maxInfluences>8)throw Error("invalid influence budget");
 function palette(pose={},root=[0,0,0]){
  const f=skeleton.forward(pose,root);
  return Object.fromEntries(skeleton.order.map(id=>[id,math.mul(math.matrix(f[id].rotation,f[id].position),inv[id])]));
 }
 function bindPoint({position,influences}){
  if(!math.finite(position,3))throw Error("invalid bind point");
  return {position:[...position],...math.weights(influences,ids,maxInfluences)};
 }
 function deform(points,pose={},root=[0,0,0]){
  if(!Array.isArray(points))throw Error("invalid points");
  const p=palette(pose,root);
  return points.map(v=>math.blend(v.position,v.influences,p));
 }
 return {schema:"WITH_SKIN_BIND_V1",units:"m",matrixLayout:"column-major",palette,bindPoint,deform,maxInfluences,meshVerified:false};
}
