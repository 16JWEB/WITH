// Phase A1: pure math only; no game or mesh imports.
export function createSkeleton(def) {
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
 const qnorm=q=>{if(!finite(q,4)||Math.hypot(...q)<1e-12)throw Error("invalid quaternion");const n=Math.hypot(...q);if(!Number.isFinite(n))throw Error("quaternion overflow");return q.map(v=>v/n);};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const rotate=(q,p)=>mul(mul(q,[...p,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
 if(def?.schema!=="WITH_SKELETON_V1"||def.units!=="m"||def.axes!=="RH_Y_UP_Z_FORWARD"||!Array.isArray(def.joints)||!def.joints.length)throw Error("invalid skeleton schema");
 const joints=new Map();
 for(const j of def.joints){
  if(typeof j.id!=="string"||!j.id||joints.has(j.id)||!(j.parent===null||typeof j.parent==="string")||!finite(j.offset,3))throw Error("invalid joint");
  joints.set(j.id,{id:j.id,parent:j.parent,offset:[...j.offset],rest:qnorm(j.rest??[0,0,0,1])});
 }
 if([...joints.values()].filter(j=>j.parent===null).length!==1)throw Error("single root required");
 const order=[],visiting=new Set(),done=new Set();
 function visit(id){if(done.has(id))return;if(visiting.has(id))throw Error("cycle");const j=joints.get(id);if(!j)throw Error("unknown parent");visiting.add(id);if(j.parent!==null)visit(j.parent);visiting.delete(id);done.add(id);order.push(id);}
 for(const id of joints.keys())visit(id);
 function forward(pose={},rootTranslation=[0,0,0]){
  if(!finite(rootTranslation,3)||!pose||typeof pose!=="object"||Array.isArray(pose))throw Error("invalid pose");
  for(const id of Object.keys(pose))if(!joints.has(id))throw Error("unknown pose joint");
  const out=Object.create(null);
  for(const id of order){const j=joints.get(id),p=j.parent===null?{position:rootTranslation,rotation:[0,0,0,1]}:out[j.parent];const delta=Object.hasOwn(pose,id)?qnorm(pose[id]):[0,0,0,1];const off=rotate(p.rotation,j.offset);const position=p.position.map((v,i)=>v+off[i]);if(!finite(position,3))throw Error("position overflow");out[id]={position,rotation:qnorm(mul(p.rotation,mul(j.rest,delta)))};}
  return out;
 }
 return Object.freeze({order:Object.freeze([...order]),forward});
}
