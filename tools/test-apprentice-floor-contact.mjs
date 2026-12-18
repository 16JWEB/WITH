import assert from 'node:assert/strict';
import {avatarContactProfile,createUsagiContactShadow,floorContactMode,projectContactSample} from '../world/usagi-contact-shadow.mjs';
import {withApprenticeGroundBind} from '../world/apprentice-ground-bind.mjs';
const idle=avatarContactProfile(0,{apprentice:true,hovering:true});
const dance=avatarContactProfile(0,{apprentice:true,hovering:false});
assert.ok(idle.width>dance.width&&idle.depth>dance.depth&&idle.opacity<dance.opacity);
assert.equal(avatarContactProfile(2).opacity,0);
const rig={position:{y:.206},userData:{apprenticeGroundY:.19},updateWorldMatrix(){assert.ok(Number.isFinite(this.position.y));}};
assert.equal(withApprenticeGroundBind(rig,()=>rig.position.y),.19);
assert.equal(rig.position.y,.206);
assert.throws(()=>withApprenticeGroundBind(rig,()=>{assert.equal(rig.position.y,.19);throw Error('bind test');}),/bind test/);
assert.equal(rig.position.y,.206);
const garment={isMesh:true,castShadow:true};
const avatarRig={traverse:fn=>fn(garment)};
const positions=[],opacity=[];
let maskEdge=false;
const T={
 Float32BufferAttribute:class{setUsage(){}setW(i,v){opacity[i]=v;}},
 PlaneGeometry:class{setAttribute(){};attributes={position:{setUsage(){},setXYZ(i,...p){positions[i]=p;}},uv:{count:2,getX:i=>i,getY:i=>i}};},
 DataTexture:class{},MeshBasicMaterial:class{constructor(x){Object.assign(this,x);}},
 Mesh:class{castShadow=false;receiveShadow=false;constructor(geometry,material){Object.assign(this,{material,geometry});}},
 Vector3:class{}
};
const player={position:{x:3,y:2,z:7},scale:{x:1}};
const heightAt=(x,z)=>maskEdge&&x>4.5?NaN:2+(x-3)*.05+(z-7)*.02;
const contacts=[{children:[{getWorldPosition(v){return Object.assign(v,{x:3,y:2.01,z:7});}}]}];
let mesh;
const effect=createUsagiContactShadow(T,{scene:{add(v){mesh=v;}},player,rig:avatarRig,contacts,heightAt});
assert.equal(effect.update(true,{apprentice:true,hovering:true,gap:0}),false);
assert.equal(mesh.visible,true);
assert.equal(mesh.castShadow,false);
assert.equal(mesh.material.depthWrite,false);
assert.deepEqual(positions.map(([x,y,z])=>y==heightAt(x,z)+.019),[true,true]);
assert.ok(positions[0][0]<3&&positions[1][0]>3&&positions[0][2]>7&&positions[1][2]<7);
effect.suppressSunCasters();assert.equal(garment.castShadow,true);
assert.equal(effect.update(true,{gap:2}),false);assert.equal(mesh.visible,false);
assert.equal(effect.update(true),true);
effect.suppressSunCasters();assert.equal(garment.castShadow,false);
effect.restoreSunCasters();assert.equal(garment.castShadow,true);
assert.equal(effect.update(false),true);assert.equal(mesh.visible,false);
console.log('Apprentice dance bind baseline/idle restoration, slope projection, hover and jump footprint, and sun-isolation passed');


const ground={visible:true,rigVisible:true,towerMode:'ground',rideState:null,rockActive:false};
for(const map of ['meadow','christmas','cottage','game-house','motion-academy','fashion','rink']){
 for(const selected of [null,'leni','felix','apprentice']){
  assert.equal(floorContactMode({...ground,selected,map,rendererShadowEnabled:false}),selected==='apprentice'?'apprentice':selected?'humanoid':'usagi');
 }
}
for(const override of [{visible:false},{rigVisible:false},{rockActive:true},{towerMode:'top'},{rideState:{id:'wheel'}},{rideState:{id:'carousel'}}]){
 assert.equal(floorContactMode({...ground,...override}),null);
}
assert.equal(projectContactSample(NaN,2).alpha,0);
assert.equal(projectContactSample(2.12,2).alpha,1);
assert.equal(projectContactSample(1.40,2).alpha,0);
assert.ok(projectContactSample(2.28,2).alpha>.4&&projectContactSample(2.28,2).alpha<.6);
maskEdge=true;player.position.x=4.3;
effect.update(true,{gap:0});
assert.equal(mesh.visible,true);
assert.ok(positions.every(v=>v.every(Number.isFinite)));
assert.deepEqual(opacity,[1,0]);
player.position.x=-52;player.position.y=heightAt(-52,player.position.z);effect.update(true,{gap:0});
assert.ok(positions.every(v=>Math.abs(v[0]+52)<1), 'large relocation must snap the footprint immediately');
assert.deepEqual(opacity,[1,1]);
console.log('All-map avatar routing, ride/hidden exclusions, finite terrain projection and no teleport smear passed');
const support={y:2.76,contains:x=>x<1.3};
player.position.x=1.15;player.position.z=0;player.position.y=2.76;
effect.update(true,{jump:0},support);
assert.ok(mesh.visible&&mesh.material.opacity>.31);
assert.ok(Math.abs(positions[0][1]-2.779)<1e-8);
assert.deepEqual(opacity,[1,0]);
effect.update(true,{jump:.45},support);
assert.ok(mesh.visible&&mesh.material.opacity<.32);
effect.update(true,{jump:0});
assert.ok(positions[0][1]<2.3,'fallback still follows the real floor elevation rather than an arbitrary object top');
console.log('Supported-board footprint and real jump fade passed');
