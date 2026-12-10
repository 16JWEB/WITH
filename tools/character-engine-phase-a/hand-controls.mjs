// A02a: 3D independent hand channels. No mesh or production runtime dependency.
export function createHandControls(profile){
 if(!["male","female","usagi"].includes(profile))throw Error("unknown profile");
 const fingers=["thumb","index","middle","ring","pinky"],sides=["L","R"],D=Math.PI/180;
 const finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
 const unit=q=>{if(!finite(q,4))throw Error("invalid quaternion");const l=Math.hypot(...q);if(!Number.isFinite(l)||l<1e-12)throw Error("invalid quaternion norm");return q.map(v=>v/l);};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const aa=(a,d)=>[...a.map(x=>x*Math.sin(d*D/2)),Math.cos(d*D/2)];
 const rotate=(q,p)=>mul(mul(q,[...p,0]),[-q[0],-q[1],-q[2],q[3]]).slice(0,3);
 const side=s=>{if(!sides.includes(s))throw Error("invalid side");return s==="L"?1:-1;};
 // Illustrative rig targets, adapted from existing hand engine; not clinical or mesh-calibrated limits.
 function ranges(f,k){
  if(!fingers.includes(f)||![1,2,3].includes(k))throw Error("invalid finger");
  if(f==="thumb")return [[-8,[45,60,75][k-1]],k===1?[-35,35]:[-7,7],k===1?[-35,35]:[-5,5]];
  return [[-8,[85,100,75][k-1]],k===1?[-30,30]:[-5,5],k===1?[-15,15]:[-5,5]];
 }
 function bounded(a,r){
  if(!finite(a,3))throw Error("expected [flex,spread,axial] in degrees");
  const values=a.map((v,i)=>Math.max(r[i][0],Math.min(r[i][1],v)));
  return {values,clamped:values.some((v,i)=>v!==a[i])};
 }
 // Canonical T-pose: L shaft +X, R shaft -X, palm normal -Y.
 // Axial rotation is a mirrored pseudovector: X sign stays the same under reflection.
 function compose(d,a){
  return unit(mul(aa([0,-d,0],a[1]),mul(aa([0,0,-d],a[0]),aa([1,0,0],a[2]))));
 }
 function pose(s,input={}){
  const d=side(s);
  if(!input||typeof input!=="object"||Array.isArray(input))throw Error("invalid hand input");
  for(const k of Object.keys(input))if(!["digits","wrist","forearm"].includes(k))throw Error("unknown control "+k);
  const joints=Object.create(null),limits=Object.create(null),clamped=[];
  const assign=(name,a,r)=>{const b=bounded(a,r);joints[name]=compose(d,b.values);limits[name]=b.values;if(b.clamped)clamped.push(name);};
  if(Object.hasOwn(input,"digits")){
   const ds=input.digits;
   if(!ds||typeof ds!=="object"||Array.isArray(ds))throw Error("invalid digits");
   for(const [f,chain] of Object.entries(ds)){
    if(!fingers.includes(f)||!Array.isArray(chain)||chain.length!==3)throw Error("invalid digit chain");
    for(let k=1;k<=3;k++)if(chain[k-1]!==null)assign(f+k+s,chain[k-1],ranges(f,k));
   }
  }
  if(Object.hasOwn(input,"wrist"))assign("hand"+s,input.wrist,[[-75,80],[-25,40],[-8,8]]);
  if(Object.hasOwn(input,"forearm")){
   // [elbow flexion, pronation/supination]. Replaces the authored forearm delta; never additive by accident.
   const a=input.forearm;if(!finite(a,2))throw Error("expected [elbowFlex,pronation]");
   const b=[Math.max(-5,Math.min(150,a[0])),Math.max(-85,Math.min(85,a[1]))];
   const n="forearm"+s;joints[n]=unit(mul(aa([0,-d,0],b[0]),aa([1,0,0],b[1])));limits[n]=b;if(b.some((v,i)=>v!==a[i]))clamped.push(n);
  }
  return {profile,side:s,joints,limits,clamped};
 }
 function palmFrame(s,worldQ){
  const d=side(s),q=unit(worldQ);
  return {longitudinal:rotate(q,[d,0,0]),normal:rotate(q,[0,-1,0]),across:rotate(q,[0,0,1])};
 }
 return {pose,palmFrame,ranges};
}
