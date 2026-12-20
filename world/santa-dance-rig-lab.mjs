// Admin review only, with separate measured profiles for V4 and fresh Santa.
import {hasDanceRigProfile,registerMeasuredDanceRigProfile,requireDanceRigProfile} from './dance-rig-profiles.mjs';
export function prepareSantaMeasuredRig(T,scene,mesh,id){
 if(id!=='santa'&&id!=='santa-fresh')throw Error('Invalid Santa review variant');
 const b=mesh.skeleton.bones;
 const keys=['pelvis','chest','neck','head','upperArmL','lowerArmL','handL','thighL','shinL','footL','toeL','upperArmR','lowerArmR','handR','thighR','shinR','footR','toeR'];
 const indices=[1,4,5,6,8,9,10,11,12,13,14,16,17,18,19,20,21,22];
 const mapping=Object.fromEntries(keys.map((k,i)=>[k,b[indices[i]].name]));
 const named=new Set(b.map(bone=>bone.name));
 for(const side of ['L','R'])for(const finger of ['Thumb','Index','Middle','Ring','Pinky'])for(let j=1;j<=3;j++){
  const name=finger+j+side;if(!named.has(name))throw Error('Santa lab joint missing: '+name);mapping[name]=name;
 }
 const visible=scene.parent.visible;
 try {
  scene.parent.visible=true;
  if(!hasDanceRigProfile(id))return registerMeasuredDanceRigProfile(T,id,scene,{mapping}).profile;
  const previous=requireDanceRigProfile(id);
  if(Object.entries(mapping).some(([k,v])=>previous.mapping[k]!==v))throw Error('Santa lab rig revision must match first registration');
  return previous;
 } finally{scene.parent.visible=visible;}
}
