// Offline-only floor transition candidate. Keep the exact 13.85s cue and
// all non-wrist transforms, finger local rotations and root path unchanged.
export function floorWristCandidate(T,raw,radius){
 const {rate,count,stride,names}=raw,poses=raw.poses.slice(),center=Math.round(13.85*rate),lo=center-radius,hi=center+radius;
 if(!Number.isInteger(radius)||radius<2||radius>12||lo<1||hi>=count-1)throw Error('invalid radius');
 const q=(i,k)=>new T.Quaternion().fromArray(raw.poses,i*stride+k*10+3).normalize();
 for(const n of ['handL','handR']){
  const k=names.indexOf(n);if(k<0)throw Error('missing '+n);
  for(let i=lo+1;i<hi;i++){if(i===center)continue;
   const a=i<center?lo:center,b=i<center?center:hi,u=(i-a)/(b-a),w=u*u*(3-2*u);
   q(a,k).slerp(q(b,k),w).normalize().toArray(poses,i*stride+k*10+3);
  }
 }
 return {...raw,mode:raw.mode+'-floor-wrist-'+radius,poses,floor:raw.floor.slice()};
}
export function angularMetrics(T,clip,name,from,to){
 const {rate,stride,count,names,poses}=clip,k=names.indexOf(name);if(k<0)throw Error('missing '+name);
 let step=0,acc=0,prev=null;
 for(let i=Math.max(1,Math.ceil(from*rate));i<=Math.min(count-1,Math.floor(to*rate));i++){
  const at=i*stride+k*10+3,q=new T.Quaternion().fromArray(poses,at-stride).normalize().invert().multiply(new T.Quaternion().fromArray(poses,at).normalize());
  if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);const n=Math.hypot(q.x,q.y,q.z),v=new T.Vector3(q.x,q.y,q.z).multiplyScalar(n>1e-10?2*Math.atan2(n,q.w)/n:2);
  step=Math.max(step,v.length());if(prev)acc=Math.max(acc,v.distanceTo(prev));prev=v;
 }
 return {step:step*180/Math.PI,acc:acc*180/Math.PI};
}
