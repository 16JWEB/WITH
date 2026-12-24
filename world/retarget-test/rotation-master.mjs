import {resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-421';
import {bindArticulatedSkeleton} from './articulated-dance-binding.mjs?v=retarget-421';
import {attachLiveUsagiHand} from '../arrest2-dynamic-hand.js?v=usagi-hand-rounded-v2';

// A source rotation master: 22 body and 30 articulated finger joints,
// in canonical Y-up, +Z forward, metres; no landmark IK or prior dance rules.
export function decodeRotationMaster(buffer,expectedFrames=4182){
 const d=new DataView(buffer),n=d.getUint32(4,true),fps=d.getUint16(8,true),k=d.getUint16(10,true);
 if(d.getUint32(0)!==0x57515233||n!==expectedFrames||n<2||n>36000||fps!==30||k!==52)throw Error('Invalid rotation master');
 const header=12+52*3*4+52*4+4,stride=52*4*2+3*4+4+2+8;
 if(buffer.byteLength!==header+n*stride)throw Error('Invalid rotation master length');
 return {n,fps,rest:Array.from({length:52},(_,i)=>[0,1,2].map(j=>d.getFloat32(12+12*i+4*j,true))),
  parents:Array.from({length:52},(_,i)=>d.getInt32(12+52*12+i*4,true)),
  leg:d.getFloat32(header-4,true),
  sample(i){const p=header+i*stride;return {q:Array.from({length:52},(_,j)=>[0,1,2,3].map(k=>d.getInt16(p+8*j+2*k,true)/32767)),
   root:[0,1,2].map(j=>d.getFloat32(p+416+4*j,true)),air:d.getFloat32(p+428,true),
   flat:[d.getUint8(p+432)/255,d.getUint8(p+433)/255],face:Array.from({length:8},(_,j)=>d.getUint8(p+434+j)/255)};}
 };
}
const digits=['Index','Middle','Pinky','Ring','Thumb'];
const sourceIndex={pelvis:0,thighL:1,thighR:2,spine:3,shinL:4,shinR:5,spine2:6,footL:7,footR:8,chest:9,toeL:10,toeR:11,neck:12,shoulderL:13,shoulderR:14,head:15,upperArmL:16,upperArmR:17,lowerArmL:18,lowerArmR:19,handL:20,handR:21};
for(const [side,base] of [['L',22],['R',37]])for(let d=0;d<5;d++)for(let j=1;j<=3;j++)sourceIndex[digits[d]+j+side]=base+d*3+j-1;
const boneChild={1:4,2:5,3:6,4:7,5:8,6:9,7:10,8:11,9:12,12:15,13:16,14:17,16:18,17:19,18:20,19:21};
const deep=o=>{let n=0;for(;o;o=o.parent)n++;return n;};
export function bindRotationMaster(T,{original:rig,floorRoot=rig.parent,rootTravel=true,groundHeightAt=()=>0,profile,clip,limbs,body}){
 let compact=null,parts=null;
 if(profile.family==='compact'){
  if(limbs?.length!==2)throw Error('Live Usagi limbs missing');
  parts=[{side:'L',sign:1},{side:'R',sign:-1}].map(s=>{
   const limb=limbs.find(l=>l.side===s.sign);if(!limb)throw Error('Usagi handedness missing');
   return {s,arm:limb.arm,leg:limb.leg,hand:attachLiveUsagiHand(T,limb.arm,s.sign)};
  });
  compact=bindArticulatedSkeleton(T,rig,parts,body??rig.getObjectByName('Sculpted seamless head and body'));
  floorRoot=rig;
 }
 const {mapping:m,compatible}=resolveDanceSkeleton(rig,profile.mapping);
 if(!compatible)throw Error('Rotation master requires a valid articulated binding');
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),pos=b=>b.getWorldPosition(V());
 rig.updateWorldMatrix(true,true);
 const base=rig.getWorldQuaternion(Q()), invBase=base.clone().invert();
 const forward=V();
 for(const side of ['L','R'])if(m['toe'+side])forward.add(pos(m['toe'+side]).sub(pos(m['foot'+side])).applyQuaternion(invBase));
 const yaw=Math.atan2(forward.x,forward.z), axis=Q().setFromAxisAngle(V().set(0,1,0),Number.isFinite(yaw)?yaw:0);
 const initFrame=base.clone().multiply(axis), invFrame=initFrame.clone().invert();
 // Expose actual intermediate spine and shoulder bones rather than collapsing the torso into a single swing.
 const ancestors=[];for(let b=m.chest?.parent;b&&b!==m.pelvis;b=b.parent)if(b.isBone)ancestors.unshift(b);
 if(ancestors.length){m.spine=ancestors[0];if(ancestors.length>1)m.spine2=ancestors[ancestors.length-1];}
 for(const s of ['L','R']){
  const b=m['upperArm'+s]?.parent;
  if(b?.isBone&&b!==m.chest&&!Object.values(m).includes(b))m['shoulder'+s]=b;
 }
 // Some rigs map the shoulder to a coincident arm socket. Retain the real clavicle for source-canonical swing.
 const clavicle=m.shoulderL&&m.upperArmL&&pos(m.shoulderL).distanceTo(pos(m.upperArmL))<.005&&m.shoulderL.parent?.isBone?m.shoulderL.parent:null;
 const extraClavicle=clip.clavicle&&clavicle&&!Object.values(m).includes(clavicle)?{b:clavicle,rest:clavicle.quaternion.clone()}:null;
 const byIndex=new Map(Object.entries(sourceIndex).filter(([k])=>m[k]).map(([k,i])=>[i,m[k]]));
 const uniq=new Set(),entries=[];
 const rdir=(a,b)=>V().fromArray(clip.rest[b]).sub(V().fromArray(clip.rest[a])).normalize();
 const restQ=b=>b.getWorldQuaternion(Q()).premultiply(invFrame);
 const tdir=(a,b)=>pos(b).sub(pos(a)).applyQuaternion(invFrame).normalize();
 function basis(up,across){
  const y=up.clone().normalize(),z=across.clone().cross(y).normalize(),x=y.clone().cross(z).normalize();
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 }
 for(const [k,i] of Object.entries(sourceIndex)){
  const b=m[k];if(!b||uniq.has(b))continue;uniq.add(b);
  const corr=Q();
  let child=boneChild[i];
  if(i>=22&&((i-22)%3)!==2)child=i+1;
  const tchild=byIndex.get(child);
  // Feet use the real target shoe's neutral orientation; source flat-contact
  // evidence will calibrate heel/forefoot separately below.
  if(i!==7&&i!==8&&i!==10&&i!==11&&child!=null&&tchild) {
   const a=tdir(b,tchild),c=rdir(i,child);if(a.lengthSq()>.9&&c.lengthSq()>.9)corr.setFromUnitVectors(a,c);
  }
  if(compact&&(i===7||i===8)){const p=byIndex.get(i===7?4:5);if(p)corr.setFromUnitVectors(tdir(p,b),rdir(i===7?4:5,i));}
  if(i>=22&&((i-22)%3)===2){
   const prev=byIndex.get(i-1);if(prev)corr.setFromUnitVectors(tdir(prev,b),rdir(i-1,i));
  }
  if(i===20||i===21){
   const side=i===20?'L':'R',start=i===20?22:37;
   const index=m['Index1'+side],middle=m['Middle1'+side],little=m['Pinky1'+side];
   if(index&&middle&&little){
    const target=basis(tdir(b,middle),pos(index).sub(pos(little)).applyQuaternion(invFrame));
    const src=basis(rdir(i,start+3),V().fromArray(clip.rest[start]).sub(V().fromArray(clip.rest[start+6])));
    corr.copy(src).multiply(target.invert());
   }
  }
  entries.push({i,b,rest:b.quaternion.clone(),offset:corr.multiply(restQ(b)),p:b.position.clone()});
 }
 entries.sort((a,b)=>deep(a.b)-deep(b.b));
 const leg=['L','R'].reduce((sum,s)=>sum+pos(m['thigh'+s]).distanceTo(pos(m['shin'+s]))+pos(m['shin'+s]).distanceTo(pos(m['foot'+s])),0)/2;
 const scale=leg/clip.leg,stageScale=1.55;
 const carrier=floorRoot??rig,saveP=carrier.position.clone();
 const rigRest=rig.quaternion.clone(),origin=clip.sample(0).root;
 const feet=['L','R'].map(s=>({ankle:m['foot'+s],toe:m['toe'+s]}));
 const sole=compact?i=>{const leg=parts[i].leg;if(typeof leg.minY==='function')return leg.minY();const skin=leg.skin,g=skin.geometry.attributes.position,p=V();skin.updateMatrixWorld(true);let low=Infinity;for(let k=0;k<g.count;k++){skin.getVertexPosition(k,p).applyMatrix4(skin.matrixWorld);low=Math.min(low,p.y);}return low;}:createStandingSoleSampler(T,rig,feet,{syncAttachedBind:true,includeEdges:true,includeSoleSections:true});
 if(!sole)throw Error('Actual skinned soles unavailable');
 // The floor-work source can support torso, hand or knee rather than shoes.
 // Sample actual deformed body geometry, not joint estimates or clamped hips.
 const bodyMeshes=[];
 if(clip.bodyContact){
  const shell=body??rig.getObjectByName('Sculpted seamless head and body');
  rig.traverseVisible(mesh=>{
   if(!mesh.geometry?.attributes.position||(!mesh.isSkinnedMesh&&mesh!==shell))return;
   for(let n=mesh;n&&n!==rig;n=n.parent)if(n.userData?.danceAttachment)return;
   const count=mesh.geometry.attributes.position.count,stride=Math.max(1,Math.floor(count/2400));
   bodyMeshes.push({mesh,count,stride});
  });
 }
 function bodyFloorHeight(){
  compact?.updateSkin();rig.updateWorldMatrix(true,true);let low=Infinity;
  const p=V();
  for(const {mesh,count,stride} of bodyMeshes){
   if(!mesh.visible)continue;
   if(mesh.isSkinnedMesh&&mesh.bindMode===T.AttachedBindMode)mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert();
   for(let i=0;i<count;i+=stride){mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);low=Math.min(low,p.y-groundHeightAt(p.x,p.z));}
   if(count>1){mesh.getVertexPosition(count-1,p).applyMatrix4(mesh.matrixWorld);low=Math.min(low,p.y-groundHeightAt(p.x,p.z));}
  }
  return low;
 }
 const eyes=[],morphs=[];
 const faceKeys=[['jawOpen','mouthOpen','Fcl_MTH_A','あ'],['mouthPucker','Fcl_MTH_U','う'],['mouthSmileLeft','Fcl_MTH_Fun','にやり'],['mouthSmileRight'],['eyeBlinkLeft','Fcl_EYE_Close_L','Fcl_EYE_Close','まばたき'],['eyeBlinkRight','Fcl_EYE_Close_R']];
 rig.traverse(o=>{
  if(o.isBone&&/^(左目|右目|J_Adj_[LR]_FaceEye|LeftEye|RightEye)$/i.test(o.name))eyes.push([o,o.quaternion.clone()]);
  if(o.morphTargetDictionary&&o.morphTargetInfluences)faceKeys.forEach((keys,c)=>{const k=keys.find(k=>Object.hasOwn(o.morphTargetDictionary,k));if(k){const j=o.morphTargetDictionary[k];morphs.push([o.morphTargetInfluences,j,c,o.morphTargetInfluences[j],k]);}});
 });
 const globals=Array.from({length:52},Q),local=Q(),desired=Q(),frame=Q(),point=V(),q0=Q(),q1=Q();
 function restore(){compact?.reset();carrier.position.copy(saveP);rig.quaternion.copy(rigRest);if(extraClavicle)extraClavicle.b.quaternion.copy(extraClavicle.rest);for(const e of entries){e.b.quaternion.copy(e.rest);e.b.position.copy(e.p);}rig.updateWorldMatrix(true,true);}
 function shiftWorld(v){point.copy(carrier.getWorldPosition(V())).add(v);if(carrier.parent)carrier.position.copy(carrier.parent.worldToLocal(point));else carrier.position.copy(point);carrier.updateWorldMatrix(true,true);}
 function setWorld(b,q){b.quaternion.copy(b.parent?b.parent.getWorldQuaternion(Q()).invert().multiply(q):q);b.updateWorldMatrix(false,true);}
 function apply(t){
  restore();const f=Math.max(0,Math.min(clip.n-1,t*clip.fps)),i=Math.floor(f),mix=f-i,a=clip.sample(i),b=clip.sample(Math.min(clip.n-1,i+1));
  frame.copy(rig.getWorldQuaternion(Q())).multiply(axis);
  for(let j=0;j<52;j++){
   local.copy(q0.fromArray(a.q[j]).normalize()).slerp(q1.fromArray(b.q[j]).normalize(),mix);
   globals[j].copy(clip.parents[j]<0?local:globals[clip.parents[j]]).multiply(clip.parents[j]<0?Q():local);
  }
  for(const e of entries){desired.copy(frame).multiply(globals[e.i]).multiply(e.offset);setWorld(e.b,desired);}
  if(extraClavicle){
   const swing=Q().fromArray(clip.clavicle[i]??[0,0,0,1]).slerp(Q().fromArray(clip.clavicle[Math.min(clip.n-1,i+1)]??[0,0,0,1]),mix).normalize();
   if(1-Math.abs(swing.w)>1e-10){
    const cb=extraClavicle.b;setWorld(cb,frame.clone().multiply(swing).multiply(frame.clone().invert()).multiply(cb.getWorldQuaternion(Q())));
    for(const e of entries){let p=e.b.parent;while(p&&p!==cb)p=p.parent;if(p===cb){desired.copy(frame).multiply(globals[e.i]).multiply(e.offset);setWorld(e.b,desired);}}
   }
  }
  if(compact)for(const part of parts){const qs=part.hand.digits.flatMap(d=>d.bones.map(b=>b.quaternion.toArray()));part.hand.applyJointQuaternions(.94,qs);}
  if(rootTravel){const d=V().fromArray(a.root).lerp(V().fromArray(b.root),mix).sub(V().fromArray(origin));d.y=0;d.multiplyScalar(stageScale).applyQuaternion(frame);shiftWorld(d);}
  rig.updateWorldMatrix(true,true);
  // Heel and forefoot in the actual target shoe must be level when the source
  // says both are supported; adjust ankle pitch only, never the knee or pelvis angle.
  for(let s=0;s<2;s++){
   const flat=a.flat[s]*(1-mix)+b.flat[s]*mix;if(flat<.5||!feet[s].toe)continue;
   const e=sole.edges?.(s);if(!e||!Number.isFinite(e.heel+e.toe)||e.span<.015)continue;
   const axis=pos(feet[s].toe).sub(pos(feet[s].ankle)).setY(0).normalize();
   const lateral=V().set(0,1,0).cross(axis).normalize();
   const pitch=Math.max(-.32,Math.min(.32,Math.atan2(e.toe-e.heel,e.span)))*flat;
   setWorld(feet[s].ankle,Q().setFromAxisAngle(lateral,pitch).multiply(feet[s].ankle.getWorldQuaternion(Q())));
   rig.updateWorldMatrix(true,true);
  }
  let lower=Infinity;
  for(let s=0;s<2;s++){const at=pos(feet[s].ankle);lower=Math.min(lower,sole(s)-groundHeightAt(at.x,at.z));}
  if(clip.bodyContact)lower=Math.min(lower,bodyFloorHeight());
  if(!Number.isFinite(lower))throw Error('Invalid skinned contact height');
  const target=(a.air*(1-mix)+b.air*mix)*scale;
  shiftWorld(V().set(0,target-lower,0));
  const face=a.face.map((v,j)=>v*(1-mix)+b.face[j]*mix);
  for(const [m,j,c,base,k] of morphs){const v=k==='まばたき'||k==='Fcl_EYE_Close'?(face[4]+face[5])*.5:k==='にやり'||k==='Fcl_MTH_Fun'?(face[2]+face[3])*.5:face[c];m[j]=base+(1-base)*v;}
  const look=Q().setFromEuler(new T.Euler(-(face[7]-.5)*.7,(face[6]-.5)*.7,0));
  for(const [eye,neutral] of eyes)eye.quaternion.copy(neutral).multiply(look);
  rig.updateWorldMatrix(true,true);compact?.sync();
 }
 return {duration:clip.n/clip.fps,apply,dispose(){restore();for(const [a,j,,v] of morphs)a[j]=v;for(const [eye,q] of eyes)eye.quaternion.copy(q);if(compact){compact.dispose();for(const part of parts)part.hand.detach();}},mapping:m,sole,leg,scale};
}
