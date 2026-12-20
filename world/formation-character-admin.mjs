import {applyPmxHeadProportion} from './pmx-head-proportion.mjs?v=head80-review1';
import {adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
// Independent PMX member adapter. Each member owns its skeleton and pose drivers.
// ZIP bytes may be shared within a formation, but mutable meshes and bones never are.
import {loadOriginalPmx,readOriginalPmxZip} from './original-pmx-local-admin.mjs?v=neon-planted-389';
import {createLeniLocomotion} from './leni-locomotion-admin.mjs?v=10';
import {createFelixLocomotion} from './felix-locomotion-admin.mjs?v=felix-aerial-continuity-409';
import {createPmxSeat} from './pmx-seat-admin.mjs?v=3';
import {createPmxSkate} from './pmx-skate-admin.mjs?v=1';
import {createLeniFirestarter,preloadLeniFirestarter} from './leni-firestarter-retarget-admin.mjs?v=neon-planted-389';
import {createPmxArrestSampler} from './pmx-arrest-retarget-admin.mjs?v=1';
export function createFormationAssetPool(canAccess){
 const files=new Map();
 return {get(id){if(!canAccess())return Promise.reject(Error('Access denied'));if(!files.has(id)){const pending=readOriginalPmxZip(id,canAccess).catch(e=>{files.delete(id);throw e;});files.set(id,pending);}return files.get(id);},clear(){files.clear();}};
}
export function resolveFormationCharacter(choice,main){return ['usagi','leni','felix','apprentice'].includes(choice)?choice:main;}
function disposeMesh(mesh){if(!mesh)return;const textures=new Set();for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){if(!m)continue;for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}for(const t of textures)t.dispose();mesh.geometry?.dispose();mesh.skeleton?.dispose();}
// The approved Apprentice has its own model loader and a humanoid motion profile.
async function createIndependentApprentice(T,{root,playerScale,canAccess}){
 const group=new T.Group();group.name='Independent apprentice';group.scale.setScalar(1/Math.max(.001,playerScale));root.add(group);
 let visual,disposed=false,time=0;
 function dispose(){
  if(disposed)return;
  disposed=true;
  const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  group.traverse(node=>{
   if(node.isMesh){
    geometries.add(node.geometry);
    for(const material of Array.isArray(node.material)?node.material:[node.material])materials.add(material);
   }
   if(node.isSkinnedMesh)skeletons.add(node.skeleton);
  });
  for(const material of materials){
   for(const value of Object.values(material??{}))if(value?.isTexture)textures.add(value);
   material?.dispose();
  }
  for(const geometry of geometries)geometry?.dispose();
  for(const texture of textures)texture.dispose();
  for(const skeleton of skeletons)skeleton.dispose();
  group.removeFromParent();
 }
 try{
  const {buildApprenticeVisual}=await import('./academy-apprentice-visual.mjs?v=grounded-mages1');
  if(!canAccess())throw Error('Formation cancelled');
  visual=buildApprenticeVisual(T,{room:{root:group},x:0,z:0,loadApprovedModel:true,dancePlayer:true,walkerPreview:true});
  if(!await visual.ready||!canAccess())throw Error('Apprentice formation model unavailable');
  visual.root.rotation.y=0;group.updateWorldMatrix(true,true);
  return {id:'apprentice',group,mesh:visual.danceRig,dispose,stopDance(){visual.update(time);},setDancing(t){visual.update(t,{dancing:true});},update(dt){time+=dt;visual.update(time);}};
 }catch(e){dispose();throw e;}
}
export async function createIndependentPmxMember(T,{id,root,playerScale,assets,canAccess}){
 if(id==='apprentice')return createIndependentApprentice(T,{root,playerScale,canAccess});
 if(!['leni','felix'].includes(id))throw Error('Unknown PMX character');
 let mesh=null,group=null,locomotion=null,skate=null,seatPose=null,disposed=false,mode='',danceDriver=null,danceClip=null,dancePending=null,danceError=null,bindPose=null,groupPose=null,danceKey=null,arrestDriver=null,arrestError=null;
 function restoreBind(){if(!bindPose)return;for(const p of bindPose){p.b.position.copy(p.p);p.b.quaternion.copy(p.q);p.b.scale.copy(p.s);}group.position.copy(groupPose.p);group.quaternion.copy(groupPose.q);mesh.position.copy(groupPose.mp);mesh.quaternion.copy(groupPose.mq);group.updateMatrixWorld(true);}
 function leaveDance(){if(mode==='dance'||mode==='arrest'){if(mode==='arrest')arrestDriver?.restore();else danceDriver?.restore();restoreBind();locomotion?.reset();mode='';danceKey=null;}}
 function dispose(){if(disposed)return;disposed=true;try{danceDriver?.dispose();arrestDriver?.dispose();skate?.dispose();}finally{try{locomotion?.dispose();}finally{group?.removeFromParent();disposeMesh(mesh);}}}
 try{
  const file=await assets.get(id);if(!canAccess())throw Error('Formation cancelled');
  mesh=await loadOriginalPmx(T,file);if(!canAccess())throw Error('Formation cancelled');
  mesh.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(mesh,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<.001)throw Error('Invalid character bounds');
  if(adminArrestV005Enabled())applyPmxHeadProportion(T,mesh,.8);
  group=new T.Group();group.name='Independent '+id;group.scale.setScalar((id==='leni'?2.5:2.7)/(size.y*Math.max(.001,playerScale)));
  mesh.position.set(-center.x,-bounds.min.y,-center.z);mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=false;
  for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){m.color?.multiplyScalar(.88);if(Number.isFinite(m.emissiveIntensity))m.emissiveIntensity*=.82;}
  group.add(mesh);root.add(group);root.updateMatrixWorld(true);
  bindPose=mesh.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));groupPose={p:group.position.clone(),q:group.quaternion.clone(),mp:mesh.position.clone(),mq:mesh.quaternion.clone()};
  locomotion=(id==='leni'?createLeniLocomotion:createFelixLocomotion)(T,{mesh,group});
  try{skate=createPmxSkate(T,{mesh,group});}catch(e){console.warn('Formation skate unavailable',id,e);}
  try{seatPose=createPmxSeat(T,{mesh,group});}catch(e){console.warn('Formation seat unavailable',id,e);}
  return {id,group,mesh,dispose,async prepareFirestarter(){
   if(disposed||!canAccess())return false;
   if(danceClip&&!danceError)return true;
   if(!dancePending)dancePending=preloadLeniFirestarter().then(clip=>{
    if(disposed||!canAccess())return false;
    danceError=null;danceClip=clip;return true;
   }).catch(e=>{if(!disposed)danceError=e?.message||String(e);return false;}).finally(()=>{dancePending=null;});
   return dancePending;
  },stopDance(){if(disposed)return;leaveDance();danceKey=null;group.updateWorldMatrix(true,true);mesh.skeleton.update();},get danceError(){return danceError;},get arrestError(){return arrestError;},get danceReady(){return !!danceClip&&!danceError;},get mappedDanceBones(){return danceDriver?.mappedBones??0;},get sourceStats(){return danceDriver?.sourceStats??null;},get motionMode(){return mode;},update(dt,motion={}){
   if(disposed)return;
   const frame=motion.danceFrame;
   if(frame?.id==='arrest'&&frame.ready&&frame.phase==='playing'&&motion.arrestPose&&!arrestError){try{if(mode!=='arrest'){leaveDance();if(mode==='skate')skate?.reset();locomotion.reset();restoreBind();arrestDriver??=createPmxArrestSampler(T,{mesh,group});mode='arrest';}if(!arrestDriver.sample(motion.arrestPose))throw Error('ARREST pose missing');return;}catch(e){arrestError=e?.message||String(e);leaveDance();console.warn('Formation ARREST unavailable',id,e);}}
   const playing=frame?.id==='firestarter'&&frame.ready&&(frame.phase==='playing'||frame.phase==='recovery');
   if(playing&&danceClip&&!danceError){try{if(mode!=='dance'){leaveDance();if(mode==='skate')skate?.reset();locomotion.reset();restoreBind();danceDriver??=createLeniFirestarter(T,{mesh,group,clip:danceClip,characterId:id,externalClock:true,rootTravel:false,canAccess:()=>!disposed&&canAccess()});mode='dance';}const key=frame.serial+':'+frame.cycle+':'+frame.frame;if(key!==danceKey){if(!danceDriver.sampleAt(frame.time))throw Error('Shared clock sample rejected');danceKey=key;}root.updateMatrixWorld(true);mesh.skeleton.update();return;}catch(e){danceError=e?.message||String(e);leaveDance();console.warn('Formation PMX dance unavailable',id,e);}}
   leaveDance();const next=motion.seat&&seatPose?'seat':motion.skate&&skate&&!motion.blocked?'skate':'locomotion';
   if(mode!==next){if(mode==='skate')skate.reset();locomotion.reset();mode=next;}
   const input={...motion,gaitPhase:motion.gaitPhases?.[id]??null};
   root.updateWorldMatrix(true,true);
   if(next==='seat')seatPose.apply(motion.seat.progress,motion.seat.height);
   else if(next==='skate')skate.update(dt,motion);
   else locomotion.update(dt,input);
   root.updateMatrixWorld(true);mesh.skeleton.update();
  }};
 }catch(e){dispose();throw e;}
}
