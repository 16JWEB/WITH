// Runtime registry, shared by preview, world and formation playback. A profile
// declares a rig family and static body calibration; it never names a dance file.
import {LENI_REST_NODES} from './leni-motion-bind-profile.mjs';

const profiles=new Map();
export function registerDanceRigProfile(id,profile){
 if(typeof id!=='string'||!id||profiles.has(id))throw Error('Invalid or duplicate dance rig profile: '+id);
 if(!['humanoid','pmx','compact'].includes(profile.family))throw Error('Invalid dance rig family');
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
registerDanceRigProfile('usagi',{family:'compact',axes:{mode:'native-limb'},body:{mode:'native-lengths'},fingers:{mode:'round-articulated-paw'},contact:{mode:'mesh-sole'},clearance:{mode:'compact-body'}});
registerDanceRigProfile('leni',{...humanoid,family:'pmx',mapping:pmxMapping,referenceRest:LENI_REST_NODES,clearance:{...humanoid.clearance,gunGap:.65}});
registerDanceRigProfile('felix',{...humanoid,family:'pmx',mapping:pmxMapping,clearance:{...humanoid.clearance,gunGap:.30}});
registerDanceRigProfile('apprentice',{...humanoid,mapping:vroidMapping,contact:{mode:'vroid-ground-bind'}});
export const danceRigProfile=id=>profiles.get(id)??null;
export const hasDanceRigProfile=id=>profiles.has(id);
export function requireDanceRigProfile(id){const p=danceRigProfile(id);if(!p)throw Error('등록되지 않은 캐릭터 골격: '+id);return p;}
