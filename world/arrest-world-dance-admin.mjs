// Live inventory dance: retarget the existing reviewed M3 candidate onto the equipped world rig.
// No replacement avatar, second renderer, movement of the physical player, or save-data changes.
import {createArrestReference} from './human-arrest-reference-v2-admin.mjs?v=19';
import {createUsagiMotionV2} from './usagi-motion-v2-admin.js';
import {captureArrestSource} from './pmx-arrest-retarget-admin.mjs?v=1';
const D=180/Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),DURATION=41.2;
export function createArrestWorldDance(T,{rig,limbs,heightAt,onError=()=>{}}){
 const motion=createUsagiMotionV2(limbs),audio=new Audio();
 const audioURL=new URL('./assets/motion/arrest-41s.m4a',import.meta.url).href;audio.preload='none';
 let trial=null,pending=null,rest=null,serial=0,ready=false,capture=null,poseFrame=null;
 const Q=()=>new T.Quaternion(),V=()=>new T.Vector3(),down=new T.Vector3(0,-1,0),tmp=V();
 function prepare(){
  if(trial)return Promise.resolve();
  if(!pending)pending=fetch(new URL('./assets/motion/arrest-reference-10hz-v2.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('안무 파일 HTTP '+r.status);return r.json();}).then(data=>{trial=createArrestReference(T,data,{fullPositionLock:true});capture=captureArrestSource(T,trial.target);}).finally(()=>{pending=null;});
  return pending;
 }
 function limb(a,b,kind){
  if(a.lengthSq()<1e-8||b.lengthSq()<1e-8)return {};
  a.normalize();b.normalize();
  const y=a.clone().negate(),z=b.clone().addScaledVector(a,-a.dot(b));let q=Q().setFromUnitVectors(down,a);
  if(z.lengthSq()>1e-5){z.normalize().multiplyScalar(kind==='arm'?1:-1);q.setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z).normalize(),y,z));}
  const e=new T.Euler().setFromQuaternion(q,'ZXY'),bend=a.angleTo(b)*D;
  return {length:1,pitch:clamp(e.x*D,-125,125),yaw:clamp(e.y*D,-65,65),spread:clamp(e.z*D,-150,150),flex:kind==='arm'?-clamp(bend,0,125):clamp(bend,0,135)};
 }
 const bones=limbs.flatMap(l=>[...l.arm.bones,...l.leg.bones]);
 function stop(){
  if(!rest)return false;
  serial++;ready=false;poseFrame=null;audio.pause();try{audio.currentTime=0;}catch{}
  rig.position.copy(rest.p);rig.quaternion.copy(rest.q);
  bones.forEach((b,i)=>{b.position.copy(rest.b[i].p);b.quaternion.copy(rest.b[i].q);});
  rest=null;rig.updateMatrixWorld(true);return true;
 }
 function fail(token,e){if(token!==serial||!rest)return;stop();onError(e.message||String(e));}
 function start(){
  if(rest)return false;
  rest={p:rig.position.clone(),q:rig.quaternion.clone(),b:bones.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}))};
  const token=++serial;ready=false;poseFrame=null;
  try{audio.currentTime=0;}catch{}
  // Resolve the original soundtrack on the trusted play click, not world entry.
  if(audio.src!==audioURL){audio.preload='auto';audio.src=audioURL;}
  const activation=audio.play();
  Promise.all([prepare(),activation]).then(()=>{if(token!==serial||!rest)return;audio.currentTime=0;ready=true;}).catch(e=>fail(token,e));
  return true;
 }
 function tick(){
  if(!rest)return false;
  if(!ready)return true;
  if(audio.ended||audio.currentTime>=DURATION){stop();return false;}
  try{
   trial.apply(Math.min(1235,Math.max(0,audio.currentTime*30)));poseFrame=capture();
   const human=trial.target,b=human.rig.bones;human.group.updateMatrixWorld(true);
   const q=b.chest.getWorldQuaternion(Q()),body=Q().slerp(q,Math.min(1,.55/Math.max(1e-8,Q().angleTo(q)))),inv=body.clone().invert(),pose={};
   const point=name=>b[name].getWorldPosition(V());
   for(const l of limbs){const side=l.side<0?'L':'R',dirs=names=>names.slice(1).map((name,j)=>point(name).sub(point(names[j])).applyQuaternion(inv));
    const a=dirs(['upperArm'+side,'forearm'+side,'hand'+side]),v=dirs(['thigh'+side,'shin'+side,'foot'+side]);
    pose[l.side<0?'left':'right']={arm:limb(a[0],a[1],'arm'),leg:limb(v[0],v[1],'leg')};
   }
   rig.position.copy(rest.p);rig.quaternion.copy(rest.q).multiply(body);motion.apply(pose);
   rig.parent?.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);
   let low=Infinity;
   for(const l of limbs){const skin=l.leg.skin,n=skin.geometry.attributes.position.count;for(let j=0;j<n;j+=5){skin.getVertexPosition(j,tmp);tmp.applyMatrix4(skin.matrixWorld);low=Math.min(low,tmp.y-heightAt(tmp.x,tmp.z));}}
   if(Number.isFinite(low)){rig.position.y+=clamp(.012-low,-.36,.32);rig.updateMatrixWorld(true);}
   return true;
  }catch(e){fail(serial,e);return false;}
 }
 audio.addEventListener('error',()=>{if(rest)fail(serial,Error('음원 연결 실패'));});
 return {get active(){return !!rest;},get sampleTime(){return ready?Math.min(DURATION,Math.max(0,audio.currentTime)):0;},get ready(){return ready;},get poseFrame(){return poseFrame;},get costumesUpdated(){return false;},get motion(){return null;},start,stop,tick,prepare,dispose(){stop();trial?.dispose();trial=null;audio.removeAttribute('src');audio.load();}};
}
