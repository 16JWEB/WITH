import {measureDanceRig} from './dance-rig-calibration.mjs?v=common-dance-369';
import {danceRigProfile,registerDanceRigProfile,toMeasuredDanceRigProfile} from './retarget-test/dance-rig-profiles.mjs?v=retarget-421';
import {createFelixLocomotion} from './felix-locomotion-admin.mjs?v=forward-split3';
export async function prepareSantaLocalWorld(T,player){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const gltf=await new GLTFLoader().loadAsync('./assets/character-test/santa-v2-r2-test.glb?v=faac7716');
 const danceRig=gltf.scene,group=new T.Group();
 group.name='Santa V2 test';
 group.scale.setScalar(1/player.scale.y);
 group.add(danceRig);
 let mesh=null;
 danceRig.traverse(o=>{if(o.isSkinnedMesh){if(mesh)throw Error('Expected one rigged skin');mesh=o;}if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 if(!mesh||mesh.skeleton.bones.length!==53)throw Error('Santa rig must carry 53 real bones');
 const mapping=danceRig.userData.motionBones??danceRig.children[0]?.userData.motionBones;
 if(Object.keys(mapping??{}).length!==48)throw Error('Santa canonical mapping must contain 48 joints');
 const neutral=new T.Group();neutral.scale.copy(player.scale);neutral.add(group);neutral.updateMatrixWorld(true);
 const calibration=measureDanceRig(T,danceRig,{family:'humanoid',mapping,requireFingers:true});
 const profile=toMeasuredDanceRigProfile(calibration);
 const aliases={'腰':'J_Bip_C_Waist','上半身':'J_Bip_C_Spine','上半身2':'J_Bip_C_UpperChest','下半身':'J_Bip_C_Hips','首':'J_Bip_C_Neck','頭':'J_Bip_C_Head'};
 for(const [j,s] of [['左','L'],['右','R']])for(const [a,b] of Object.entries({'腕':'UpperArm','ひじ':'LowerArm','手首':'Hand','足D':'UpperLeg','ひざD':'LowerLeg','足首D':'Foot','足先EX':'Toe'}))aliases[j+a]='J_Bip_'+s+'_'+b;
 if(new Set(Object.values(aliases)).size!==Object.keys(aliases).length)throw Error('Duplicate locomotion controls');
 const locomotion=createFelixLocomotion(T,{mesh,group,boneAliases:aliases,dashAerial:'stock'});
 if(!danceRigProfile('santa-tpose-candidate'))registerDanceRigProfile('santa-tpose-candidate',profile);
 return {group,danceRig,mesh,locomotion};
}
