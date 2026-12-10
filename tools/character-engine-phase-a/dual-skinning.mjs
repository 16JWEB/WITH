// A05b: original rigid dual-quaternion reference, deterministic hemisphere selection, explicit half-turn ambiguity.
export function dualQuaternionMath(){
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),scale=(a,k)=>a.map(x=>x*k),add=(a,b)=>a.map((x,i)=>x+b[i]),conj=q=>[-q[0],-q[1],-q[2],q[3]];
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 function normalize(dq){
  if(!dq||!finite(dq.real,4)||!finite(dq.dual,4))throw Error("invalid dual quaternion");
  const n=Math.hypot(...dq.real);if(!Number.isFinite(n)||n<1e-12)throw Error("degenerate real quaternion");
  const real=scale(dq.real,1/n),d=scale(dq.dual,1/n),dual=add(d,scale(real,-dot(real,d)));
  if(!finite(dual,4))throw Error("dual overflow");return {real,dual};
 }
 function fromRigid(q,t){
  if(!finite(t,3)||!finite(q,4))throw Error("invalid rigid transform");
  const real=normalize({real:q,dual:[0,0,0,0]}).real;
  return normalize({real,dual:scale(mul([...t,0],real),.5)});
 }
 function compose(a,b){
  a=normalize(a);b=normalize(b);
  return normalize({real:mul(a.real,b.real),dual:add(mul(a.real,b.dual),mul(a.dual,b.real))});
 }
 function inverse(a){
  a=normalize(a);const real=conj(a.real);return normalize({real,dual:scale(mul(mul(real,a.dual),real),-1)});
 }
 function transform(a,p,direction=false){
  if(!finite(p,3))throw Error("invalid point");
  a=normalize(a);const inv=conj(a.real),rot=mul(mul(a.real,[...p,0]),inv).slice(0,3),t=scale(mul(a.dual,inv).slice(0,3),2);
  const result=direction?rot:add(rot,t);if(!finite(result,3))throw Error("transform overflow");return result;
 }
 function blend(influences,palette){
  if(!Array.isArray(influences)||!influences.length)throw Error("missing influences");
  const list=influences.map(v=>{
   if(!v||typeof v.joint!=="string"||!Object.hasOwn(palette,v.joint)||!Number.isFinite(v.weight)||v.weight<0)throw Error("invalid influence");
   return {joint:v.joint,weight:v.weight,dq:normalize(palette[v.joint])};
  }).filter(v=>v.weight>0).sort((a,b)=>b.weight-a.weight||(a.joint<b.joint?-1:a.joint>b.joint?1:0));
  const sum=list.reduce((s,v)=>s+v.weight,0);if(!list.length||Math.abs(sum-1)>1e-8)throw Error("unnormalized influences");
  const canonical=dq=>{
   const k=[dq.real[3],...dq.real.slice(0,3)].find(x=>Math.abs(x)>1e-12);
   return k<0?{real:scale(dq.real,-1),dual:scale(dq.dual,-1)}:dq;
  };
  const ref=canonical(list[0].dq).real;let real=[0,0,0,0],dual=[0,0,0,0],ambiguous=false;
  for(const v of list){
   let dq=canonical(v.dq),d=dot(ref,dq.real);
   if(Math.abs(d)<1e-10)ambiguous=true;
   const k=d< -1e-10?-v.weight:v.weight;
   real=add(real,scale(dq.real,k));dual=add(dual,scale(dq.dual,k));
  }
  return {...normalize({real,dual}),ambiguousHemisphere:ambiguous};
 }
 return {finite,dot,normalize,fromRigid,compose,inverse,transform,blend};
}
export function createDualSkinBinding(skeleton,skin,dq,{bindPose={},bindRoot=[0,0,0],maxInfluences=4}={}){
 const ids=new Set(skeleton.order),w=skeleton.forward(bindPose,bindRoot),inverse=Object.fromEntries(skeleton.order.map(id=>[id,dq.inverse(dq.fromRigid(w[id].rotation,w[id].position))]));
 if(!Number.isInteger(maxInfluences)||maxInfluences<1||maxInfluences>8)throw Error("invalid influence budget");
 function palette(pose={},root=[0,0,0]){
  const f=skeleton.forward(pose,root);
  return Object.fromEntries(skeleton.order.map(id=>[id,dq.compose(dq.fromRigid(f[id].rotation,f[id].position),inverse[id])]));
 }
 function bindPoint({position,influences,normal=null}){
  if(!skin.finite(position,3)||normal!==null&&(!skin.finite(normal,3)||Math.hypot(...normal)<1e-12))throw Error("invalid point or normal");
  return {position:[...position],normal:normal===null?null:normal.map(x=>x/Math.hypot(...normal)),...skin.weights(influences,ids,maxInfluences)};
 }
 function deform(points,pose={},root=[0,0,0]){
  if(!Array.isArray(points))throw Error("invalid points");const p=palette(pose,root);
  return points.map(v=>{
   const q=dq.blend(v.influences,p);
   return {position:dq.transform(q,v.position),normal:v.normal==null?null:dq.transform(q,v.normal,true),ambiguousHemisphere:q.ambiguousHemisphere};
  });
 }
 return {schema:"WITH_DQ_SKIN_V1",units:"m",palette,bindPoint,deform,maxInfluences,meshVerified:false};
}
