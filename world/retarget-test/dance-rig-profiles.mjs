// Runtime registry, shared by preview, world and formation playback. A profile
// declares a rig family and static body calibration; it never names a dance file.
import {measureDanceRig} from '../dance-rig-calibration.mjs?v=common-dance-369';

const measuredFields=new Set(['schemaVersion','family','mapping','axes','body','fingers','contact','clearance']);
const profiles=new Map();
const inferredProfiles=new WeakSet();
export function registerDanceRigProfile(id,profile){
 if(typeof id!=='string'||!id||profiles.has(id))throw Error('Invalid or duplicate dance rig profile: '+id);
 if(!['humanoid','pmx','compact'].includes(profile.family))throw Error('Invalid dance rig family');
 if(profile.schemaVersion!==undefined){
  const issues=inspectDanceRigRegistration(profile);
  if(issues.length)throw Error('Invalid measured dance rig: '+issues.join('; '));
  const registered=freezeRecord({...profile,id});profiles.set(id,registered);return registered;
 }
 if(Object.keys(profile).some(key=>!measuredFields.has(key))||profile.clearance?.gunGap!==undefined)
  throw Error('Only skeletal and physical measurements belong in a dance profile');
 const mapping=Object.freeze({...profile.mapping}),axes=Object.freeze({...profile.axes});
 const body=Object.freeze({...profile.body}),fingers=Object.freeze({...profile.fingers}),
  contact=Object.freeze({...profile.contact}),clearance=Object.freeze({...profile.clearance});
 const registered=Object.freeze({...profile,id,mapping,axes,body,fingers,contact,clearance});
 profiles.set(id,registered);return registered;
}
const pmxMapping={pelvis:'腰',chest:'上半身3',neck:'首',head:'頭'};
const vroidMapping={pelvis:'J_Bip_C_Hips',chest:'J_Bip_C_UpperChest',neck:'J_Bip_C_Neck',head:'J_Bip_C_Head'};
for(const [side,letter] of [['L','左'],['R','右']]){
 for(const [key,pmx,vroid] of [['upperArm','腕','UpperArm'],['lowerArm','ひじ','LowerArm'],['hand','手首','Hand'],['thigh','足D','UpperLeg'],['shin','ひざD','LowerLeg'],['foot','足首D','Foot'],['toe','足先EX','ToeBase']]){pmxMapping[key+side]=letter+pmx;vroidMapping[key+side]='J_Bip_'+side+'_'+vroid;}
 for(const [digit,japanese,vroid] of [['Thumb','親指','Thumb'],['Index','人指','Index'],['Middle','中指','Middle'],['Ring','薬指','Ring'],['Pinky','小指','Little']])for(let j=1;j<=3;j++){pmxMapping[digit+j+side]=letter+japanese+(digit==='Thumb'?j-1:j);vroidMapping[digit+j+side]='J_Bip_'+side+'_'+vroid+j;}
}
const humanoid={family:'humanoid',axes:{mode:'native-bind'},body:{mode:'native-lengths'},fingers:{mode:'canonical-30'},contact:{mode:'mesh-sole'},clearance:{mode:'native-surface',enabled:true}};
const articulated={family:'compact',axes:{mode:'native-limb'},body:{mode:'native-lengths'},fingers:{mode:'round-articulated-paw'},contact:{mode:'mesh-sole'},clearance:{mode:'compact-body'}};
registerDanceRigProfile('usagi',articulated);
registerDanceRigProfile('leni',{...humanoid,family:'pmx',mapping:pmxMapping});
registerDanceRigProfile('felix',{...humanoid,family:'pmx',mapping:pmxMapping});
registerDanceRigProfile('apprentice',{...humanoid,mapping:vroidMapping,contact:{mode:'vroid-ground-bind'}});
export const danceRigProfile=id=>profiles.get(id)??null;
export const hasDanceRigProfile=id=>profiles.has(id);
export function requireDanceRigProfile(id){const p=danceRigProfile(id);if(!p)throw Error('등록되지 않은 캐릭터 골격: '+id);return p;}


// Enrollment is allowed at runtime from an already loaded rest-pose rig, or
// offline by persisting and registering the same JSON profile. No motion IDs,
// correction windows or character-specific clips are accepted in v1.

const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
const normalized=a=>vec(a,3)&&Math.abs(Math.hypot(...a)-1)<.001;
const bodyKeys=['pelvis','chest','head',...['L','R'].flatMap(s=>['upperArm','lowerArm','hand','thigh','shin','foot'].map(k=>k+s))];
const fingerKeys=['L','R'].flatMap(s=>['Thumb','Index','Middle','Ring','Pinky'].flatMap(d=>[1,2,3].map(j=>d+j+s)));
const chainKeys=['L','R'].flatMap(s=>['upperArm','lowerArm','thigh','shin'].map(k=>k+s));
export function inspectDanceRigRegistration(profile){
 const failures=[];
 if(!record(profile)||profile.schemaVersion!==1||profile.family!=='humanoid')return ['Measured enrollment requires version 1 humanoid profile'];
 const unexpected=Object.keys(profile).filter(k=>!measuredFields.has(k));
 if(unexpected.length)failures.push('Unknown profile fields: '+unexpected.join(', '));
 const {mapping,axes,body,fingers,contact,clearance}=profile;
 if(![mapping,axes,body,fingers,contact,clearance].every(record))return [...failures,'Missing profile sections'];
 const missing=[...bodyKeys,...fingerKeys].filter(k=>!Object.hasOwn(mapping,k)||typeof mapping[k]!=='string'||!mapping[k].trim());
 if(missing.length)failures.push('Missing mapped joints: '+missing.join(', '));
 const values=Object.values(mapping);
 if(new Set(values).size!==values.length)failures.push('Multiple canonical joints reference same bone');
 for(const [key,value] of Object.entries(axes))if(key!=='mode'&&!normalized(value))failures.push('Invalid aim axis: '+key);
 if(!normalized(axes.forward)||Math.abs(axes.forward[1])>.001)failures.push('Missing measured horizontal anatomical forward');
 for(const k of chainKeys)if(!normalized(axes[k]))failures.push('Missing measured aim axis: '+k);
 for(const k of ['armL','armR','legL','legR','shoulderWidth','hipWidth'])if(!Number.isFinite(body[k])||body[k]<=0)failures.push('Invalid physical measurement: '+k);
 if(!record(body.lengths)||chainKeys.some(k=>!Number.isFinite(body.lengths[k])||body.lengths[k]<=0))failures.push('Invalid measured bone lengths');
 if(fingers.mode!=='canonical-30'||fingers.mapped!==30||!record(fingers.mapping)||fingerKeys.some(k=>!mapping[k]||fingers.mapping[k]!==mapping[k]))failures.push('Incomplete 30-joint hand mapping');
 if(contact.mode!=='mesh-sole'||contact.coordinateSystem!=='ankle-local'||!['L','R'].every(s=>{
 const a=contact.soles?.[s];return vec(a?.ankleLocal,3)&&Number.isFinite(a?.yInRig)&&Number.isInteger(a.weightedVertices)&&a.weightedVertices>0&&Array.isArray(a.supportPoints)&&a.supportPoints.length>0&&a.supportPoints.every(p=>vec(p,3));
 }))failures.push('Both ankle-local soles must be measured from real skinned vertices');
 if(clearance.mode!=='native-surface'||clearance.enabled!==true||!record(clearance.proxies)||!['head','chest','handL','handR'].every(k=>Object.hasOwn(clearance.proxies,k)))failures.push('Missing head, torso or hand collision proxies');
 if(Object.values(clearance.proxies??{}).some(x=>!record(x)||!Number.isFinite(x.radiusP85)||x.radiusP85<=0||!Number.isInteger(x.sampleCount)||x.sampleCount<5))failures.push('Invalid collision radius or insufficient samples');
 return failures;
}
function freezeRecord(value){
 if(Array.isArray(value))return Object.freeze(value.map(freezeRecord));
 if(record(value))return Object.freeze(Object.fromEntries(Object.entries(value).map(([k,v])=>[k,freezeRecord(v)])));
 return value;
}
export function toMeasuredDanceRigProfile(calibration){
 if(!calibration.compatible||calibration.family!=='humanoid')throw Error('Rig not eligible for measured generic playback: '+JSON.stringify(calibration.errors));
 const profile={
  schemaVersion:1,family:'humanoid',mapping:calibration.mapping,
  axes:{mode:'native-bind',...calibration.axes},
  body:{mode:'native-lengths',...calibration.body},
  fingers:calibration.fingers,contact:{mode:'mesh-sole',...calibration.contact},
  clearance:{mode:'native-surface',...calibration.clearance,enabled:true}
 };
 const invalid=inspectDanceRigRegistration(profile);
 if(invalid.length)throw Error('Invalid measured dance rig: '+invalid.join('; '));
 return freezeRecord(profile);
}
export function registerMeasuredDanceRigProfile(T,id,rig,options={}){
 const calibration=measureDanceRig(T,rig,{...options,family:'humanoid',requireFingers:true});
 const profile=registerDanceRigProfile(id,toMeasuredDanceRigProfile(calibration));
 return {profile,calibration};
}


// Discover the binding before any dance runs. Only scalar measurements and
// joint names are registered. The live bones remain owned by each instance.
export function ensureDanceRigProfile(T,id,rig,{mapping={},limbs}={}){
 const registered=profiles.get(id);
 if(registered)return registered;
 if(!rig?.isObject3D)throw Error('Missing dance rig');
 const underRig=bone=>{
  for(let n=bone;n;n=n.parent)if(n===rig)return true;
  return false;
 };
 const separateLimbs=limbs?.length===2&&limbs.every(l=>underRig(l.arm?.group)&&underRig(l.leg?.group));
 const native=rig.isSkinnedMesh&&rig.skeleton&&['腰','左足D','右足D','左腕','右腕'].every(key=>rig.getObjectByName(key));
 const family=separateLimbs?'compact':native?'pmx':'humanoid';
 const calibration=measureDanceRig(T,rig,{family,mapping,limbs,requireFingers:false});
 if(!calibration.compatible){
  const issues=calibration.errors.map(({code,joint})=>joint+' ('+code+')');
  throw Error('골격 연결 확인 필요: '+issues.join(', '));
 }
 const base=separateLimbs?articulated:humanoid;
 const contact=rig.getObjectByName('J_Bip_C_Hips')?{mode:'vroid-ground-bind'}:base.contact;
 const profile=registerDanceRigProfile(id,{
  ...base,family,mapping:calibration.mapping,
  axes:{...base.axes,...calibration.axes},body:{...base.body,...calibration.body},
  fingers:calibration.fingers,contact:{...contact,...calibration.contact},
  clearance:{...base.clearance,...calibration.clearance}
 });
 inferredProfiles.add(profile);
 return profile;
}

// Re-evaluate native bind axes on the live instance. The persisted measurements
// are rounded for storage and may come from another copy at a different scale.
export function explicitDanceAxes(profile){
 return inferredProfiles.has(profile)?{}:profile.axes;
}
