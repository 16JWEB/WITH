// Isolated comparison adapter. Human world-space limb directions drive the existing
// short-limb Usagi controller. Not a calibrated retarget or a released dance.
import {createAIUsagiReplay} from './ai-usagi-replay-admin.js';
import {createUsagiReferenceShell} from './ai-usagi-reference-shell-admin.js';
export function createArrestUsagi(T,{maxAnisotropy=1}={}){
 const ur=createAIUsagiReplay(T).character();
 const shell=createUsagiReferenceShell(T,ur.rig,{maxAnisotropy});
 shell.shell.scale.setScalar(.65);
 const Q=()=>new T.Quaternion(),V=()=>new T.Vector3(),down=V().set(0,-1,0),deg=180/Math.PI;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const point=(b,name)=>b[name].getWorldPosition(V());
 function limb(a,b,kind,side){
  if(a.lengthSq()<1e-8||b.lengthSq()<1e-8)return {};
  a.normalize();b.normalize();
  const y=a.clone().negate(),z=b.clone().addScaledVector(a,-a.dot(b));
  let q=Q().setFromUnitVectors(down,a);
  if(z.lengthSq()>1e-5){z.normalize().multiplyScalar(kind==='arm'?1:-1);q.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z).normalize(),y,z));}
  const e=new T.Euler().setFromQuaternion(q,'ZXY'),bend=a.angleTo(b)*deg;
  // Preserve approved controller ranges, not human limb lengths or unobserved fingers.
  return {length:1,pitch:clamp(e.x*deg,-125,125),yaw:clamp(e.y*deg,-65,65),spread:clamp(e.z*deg,-150,150),flex:kind==='arm'?-clamp(bend,0,125):clamp(bend,0,135)};
 }
 function apply(human,frame){
  const b=human.rig.bones;human.group.updateMatrixWorld(true);
  const body=b.chest.getWorldQuaternion(Q());
  const bodyQ=Q().slerp(body,Math.min(1,.55/Math.max(1e-8,Q().angleTo(body))));
  const inv=bodyQ.clone().invert(),pose={};
  for(const [i,s] of ['L','R'].entries()){
   const dirs=(names)=>names.slice(1).map((name,j)=>point(b,name).sub(point(b,names[j])).applyQuaternion(inv));
   const a=dirs(['upperArm'+s,'forearm'+s,'hand'+s]),l=dirs(['thigh'+s,'shin'+s,'foot'+s]);
   pose[i===0?'left':'right']={arm:limb(a[0],a[1],'arm',s),leg:limb(l[0],l[1],'leg',s)};
  }
  ur.rig.position.set(human.group.position.x*.55,0,human.group.position.z*.55);
  ur.rig.quaternion.copy(bodyQ);ur.motion.apply(pose);
  ur.rig.updateMatrixWorld(true);
  const low=Math.min(...ur.limbs.map(l=>l.leg.minY()));
  if(!Number.isFinite(low))throw Error('Nonfinite Usagi floor proxy');
  ur.rig.position.y=.012-low;ur.rig.updateMatrixWorld(true);
  for(const p of ur.parts)p.skin.skeleton.update();
  return {frame,sole:Math.min(...ur.limbs.map(l=>l.leg.minY())),hand:'neutral_unobserved',contact:'floor_proxy_only'};
 }
 return {group:ur.rig,apply,dispose(){shell.dispose();ur.dispose();}};
}
