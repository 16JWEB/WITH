// Admin V4 stage 2: bounded knee/hip accents from 0.5x human video.
// Estimates: slow recording time ~9.8+2*audio time; no measured 3D data.
// Each correction preserves the baseline ankle world positions and orientations.
// This does not claim to remove baseline inter-frame foot drift.
export const LOWER_KEYS=[
 [7.40,0,0,0],[7.60,-.018,-.008,-1.5],[7.80,-.026,.008,1.5],
 [8.00,-.015,-.006,-1],[8.20,-.027,.006,1.5],[8.40,-.016,-.008,-1.5],
 [8.60,-.026,.008,1.5],[8.80,-.014,0,0],[9.00,-.032,-.010,-2],
 [9.20,-.020,.007,1.5],[9.40,-.028,-.006,-1],[9.60,-.020,.008,1.5],
 [9.80,-.030,-.006,-1],[10.00,-.034,0,0],[10.20,-.018,.005,1],
 [10.40,0,0,0]
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sampleLower(t){
 if(!Number.isFinite(t))throw Error('Invalid lower time');
 if(t<=LOWER_KEYS[0][0]||t>=LOWER_KEYS.at(-1)[0])return [0,0,0];
 let i=0;while(t>LOWER_KEYS[i+1][0])i++;
 const a=LOWER_KEYS[i],b=LOWER_KEYS[i+1],x=(t-a[0])/(b[0]-a[0]),u=x*x*(3-2*x);
 return a.slice(1).map((v,k)=>v+(b[k+1]-v)*u);
}
export function createReferenceLower(T){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),D=Math.PI/180,S=['L','R'];
 const pos=b=>b.getWorldPosition(V()),ori=b=>b.getWorldQuaternion(Q());
 const setQ=(b,q)=>{b.quaternion.copy(ori(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 function apply(r,t){
  const [dy,dx,roll]=sampleLower(t);if(!dy&&!dx&&!roll)return {applied:false,drift:0,drop:0};
  const b=r.bones,group=r.group,update=()=>{group.updateMatrixWorld(true);r.skeleton.update();};
  update();const root=group.position.clone(),spineQ=ori(b.spine);
  const affected=[b.pelvis,b.spine,...S.flatMap(s=>['thigh','shin','foot','toe'].map(n=>b[n+s]))];
  const saved=affected.map(n=>n.quaternion.clone());
  const ankles=S.map(s=>{const h=b['thigh'+s],k=b['shin'+s],f=b['foot'+s],toe=b['toe'+s];return {h,k,f,toe,target:pos(f),pole:pos(k).sub(pos(h)),footQ:ori(f),toeQ:ori(toe),l1:k.position.length(),l2:f.position.length()};});
  const rollback=()=>{group.position.copy(root);affected.forEach((n,i)=>n.quaternion.copy(saved[i]));update();return {applied:false,drift:0,drop:0};};
  group.position.y+=dy;group.position.x+=dx;b.pelvis.quaternion.multiply(Q().setFromAxisAngle(new T.Vector3(0,0,1),roll*D)).normalize();update();
  setQ(b.spine,spineQ);
  for(const a of ankles){
   const origin=pos(a.h),dir=a.target.clone().sub(origin),d=dir.length();
   if(d<=Math.abs(a.l1-a.l2)+.0001||d>=a.l1+a.l2-.0001)return rollback();
   dir.divideScalar(d);const pole=a.pole.clone().addScaledVector(dir,-a.pole.dot(dir));if(pole.lengthSq()<1e-8)return rollback();pole.normalize();
   const along=(a.l1*a.l1-a.l2*a.l2+d*d)/(2*d);
   const mid=origin.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a.l1*a.l1-along*along)));
   const align=(bone,child,target)=>{const u=pos(child).sub(pos(bone)).normalize(),v=target.clone().sub(pos(bone)).normalize();setQ(bone,Q().setFromUnitVectors(u,v).multiply(ori(bone)));};
   align(a.h,a.k,mid);align(a.k,a.f,a.target);setQ(a.f,a.footQ);setQ(a.toe,a.toeQ);
  }
  update();const drift=Math.max(...ankles.map(a=>pos(a.f).distanceTo(a.target))),maxAngle=Math.max(...affected.map((n,i)=>n.quaternion.angleTo(saved[i])));
  if(!Number.isFinite(drift)||drift>.001||maxAngle>24*D)return rollback();
  return {applied:true,drift,drop:-dy,maxAngle};
 }
 return {apply};
}
