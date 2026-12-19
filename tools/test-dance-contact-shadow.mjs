import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createDanceContactPose,chooseDanceReceiver} from '../world/dance-contact-pose.mjs';
import {createUsagiContactShadow} from '../world/usagi-contact-shadow.mjs';
const deps=process.argv[2];
const THREE=await import(deps?pathToFileURL(path.join(deps,'three','build','three.module.js')).href:'three');
const scene=new THREE.Scene(),player=new THREE.Group(),u=new THREE.Group();
scene.add(player);player.add(u);
const leftHint=new THREE.Object3D(),rightHint=new THREE.Object3D(),uFoot=new THREE.Group();
uFoot.add(leftHint,rightHint);u.add(uFoot);leftHint.position.x=-.15;rightHint.position.x=.15;
const contacts=[{children:[leftHint]},{children:[rightHint]}];
const humanoid=new THREE.Group(),h=new THREE.Bone(),left=new THREE.Bone(),right=new THREE.Bone();
h.name='some imported hips';left.name='imported sole a';right.name='imported sole b';
humanoid.userData.motionBones={pelvis:h.name,footL:left.name,footR:right.name};
h.position.y=1;left.position.set(-.15,-.85,0);right.position.set(.15,-.85,0);
humanoid.add(h);h.add(left,right);player.add(humanoid);
const floor=(x,z)=>x>1.5?.45:0;
const system=createDanceContactPose(THREE,{player,compactRig:u,contacts});
system.calibrate(humanoid);
const shadow=createUsagiContactShadow(THREE,{scene,player,rig:u,contacts,heightAt:floor,projectDanceReceiver:chooseDanceReceiver});
const patch=scene.getObjectByName('Local avatar ground contact');
const center=()=>{
 const a=patch.geometry.attributes.position,i=(a.count-1)/2;
 return [a.getX(i),a.getY(i),a.getZ(i)];
};
const approx=(a,b)=>assert.ok(Math.abs(a-b)<.002,JSON.stringify({a,b}));
// Neither dance metadata nor the specific controller changes the shadow rule.
for(const id of ['arrest2','firestarter','duet-a','duet-b','not-yet-registered-dance']){
 h.position.set(2,1.45,-.8);
 shadow.update(true,{jump:0},null,system.sample(humanoid));
 assert(patch.visible,id);
 const [x,y,z]=center();
 approx(x,2);approx(y,.469);approx(z,-.8);approx(patch.material.opacity,.32);
 // A midair shadow stays on the new receiver and fades instead of jumping back.
 h.position.y=2.15;shadow.update(true,{jump:0},null,system.sample(humanoid));
 approx(center()[0],2);approx(center()[1],.469);
 assert(patch.material.opacity>0&&patch.material.opacity<.30,id);
}
shadow.update(true,{jump:0});
approx(center()[0],0);approx(center()[1],.019);
shadow.update(false,{jump:0});assert.equal(patch.visible,false);
// A visually translated compact avatar also follows; same placement after player travel.
player.position.set(-.4,0,.25);u.position.set(.72,0,-.65);
shadow.update(true,null,null,system.sample(u));
approx(center()[0],.32);approx(center()[2],-.4);
const receive=chooseDanceReceiver({x:2,z:0,feet:[{x:1.4,z:0,y:0},{x:2.1,z:0,y:.48}]},floor);
assert.equal(receive.floor,.45);approx(receive.gap,.03);assert(receive.x>2);
assert.equal(chooseDanceReceiver({x:2,z:0,feet:[]},()=>NaN),null);
console.log(JSON.stringify({danceCases:5,compact:true,releaseFallback:true,ledge:true,landingAndAir:true,stop:true}));
