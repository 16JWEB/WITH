// Human 0.5x review, independent two-kick candidate. Audio offset provisional.
// Keys are anatomical estimates, not measured joint angles. Baseline left
// support ankle is retained within 1mm; no claim of measured centre of mass.
export const KICKS=[
 // time, hip pitch, outward spread, knee flex, ankle pitch, pelvis yaw, roll, weight
 [[6.05,-35,8,60,-10,0,0,0],[6.15,-62,12,85,-12,-2,1,.4],
 [6.25,-78,18,82,-12,-4,2,.85],[6.35,-119,24,35,-8,-5,3,.95],
 [6.45,-151,25,8,-9,-5,3,1],[6.55,-165,22,6,-10,-4,3,1],
 [6.65,-156,23,9,-10,-3,2,1],[6.75,-122,22,36,-7,-2,1,.95],
 [6.85,-78,14,79,-12,-1,1,.8],[6.95,-38,8,65,-10,0,0,.35],[7.05,-15,3,25,-5,0,0,0]],
 [[11.95,-20,3,30,-5,0,0,0],[12.05,-40,5,62,-8,1,1,.4],
 [12.15,-70,7,85,-10,2,1,.7],[12.25,-116,8,48,-8,3,2,.9],
 [12.35,-151,7,9,-10,3,2,1],[12.45,-166,5,6,-12,3,2,1],
 [12.55,-159,5,9,-10,2,1,1],[12.65,-118,6,50,-9,1,1,.9],
 [12.75,-72,7,88,-12,0,1,.75],[12.85,-42,4,65,-10,0,0,.4],[13.0,-12,2,25,-4,0,0,0]]
];
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sampleKick(t){
 if(!Number.isFinite(t))throw Error('Invalid kick time');
 for(let j=0;j<KICKS.length;j++){const k=KICKS[j];if(t<=k[0][0]||t>=k.at(-1)[0])continue;
 let i=0;while(t>k[i+1][0])i++;const a=k[i],b=k[i+1],x=(t-a[0])/(b[0]-a[0]),u=x*x*(3-2*x);
 return {index:j+1,values:a.slice(1).map((v,n)=>v+(b[n+1]-v)*u)};}
 return null;
}
export function createReferenceKicks(T){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),pos=b=>b.getWorldPosition(V()),ori=b=>b.getWorldQuaternion(Q());
 const rot=(x=0,y=0,z=0,order='XYZ')=>Q().setFromEuler(new T.Euler(x*D,y*D,z*D,order));
 const setQ=(b,q)=>{b.quaternion.copy(ori(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 function apply(r,t){
  const k=sampleKick(t);if(!k)return {applied:false,index:0,drift:0};
  const [hip,spread,knee,ankle,yaw,roll,w]=k.values,b=r.bones;
  const update=()=>{r.group.updateMatrixWorld(true);r.skeleton.update();};update();
  const h=b.thighL,m=b.shinL,f=b.footL,toe=b.toeL,target=pos(f),pole=pos(m).sub(pos(h)),footQ=ori(f),toeQ=ori(toe),spineQ=ori(b.spine);
  const affected=[b.pelvis,b.spine,h,m,f,toe,b.thighR,b.shinR,b.footR,b.toeR],saved=affected.map(n=>n.quaternion.clone());
  const rollback=()=>{affected.forEach((n,i)=>n.quaternion.copy(saved[i]));update();return {applied:false,index:k.index,drift:0};};
  // Change the kicking side independently; preserve upper-body orientation.
  b.pelvis.quaternion.multiply(rot(0,yaw*w,roll*w,'YXZ')).normalize();update();setQ(b.spine,spineQ);
  const a=pos(h),dir=target.clone().sub(a),distance=dir.length(),l1=m.position.length(),l2=f.position.length();
  if(distance<=Math.abs(l1-l2)+.00001||distance>=l1+l2-.00001)return rollback();
  dir.divideScalar(distance);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-9)return rollback();pole.normalize();
  const along=(l1*l1-l2*l2+distance*distance)/(2*distance),mid=a.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  const align=(bone,child,target)=>{const u=pos(child).sub(pos(bone)).normalize(),v=target.clone().sub(pos(bone)).normalize();setQ(bone,Q().setFromUnitVectors(u,v).multiply(ori(bone)));};
  align(h,m,mid);align(m,f,target);setQ(f,footQ);setQ(toe,toeQ);
  if(Math.max(...[h,m,f,toe].map((n,i)=>n.quaternion.angleTo(saved[i+2])))>18*D)return rollback();
  // Distinct diagonal and forward high-kick shapes. Use same convention
  // as original human clip: right hip negative X flex, spread in Z.
  const strength=.72*w;
  b.thighR.quaternion.slerp(rot(hip,0,spread,'ZXY'),strength).normalize();
  b.shinR.quaternion.slerp(rot(knee),strength).normalize();
  b.footR.quaternion.slerp(rot(ankle),strength).normalize();
  b.toeR.quaternion.slerp(rot(-5),strength).normalize();
  update();const drift=pos(f).distanceTo(target),height=pos(b.footR).y-pos(b.pelvis).y;
  if(!Number.isFinite(drift+height)||drift>.001)return rollback();
  return {applied:true,index:k.index,drift,height};
 }
 return {apply};
}
