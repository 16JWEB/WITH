import assert from 'node:assert/strict';
import {avatarContactProfile,createUsagiContactShadow} from '../world/usagi-contact-shadow.mjs';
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
const positions=[];
const T={
 PlaneGeometry:class{attributes={position:{setUsage(){},setXYZ(i,...p){positions[i]=p;}},uv:{count:2,getX:i=>i,getY:i=>i}};},
 DataTexture:class{},MeshBasicMaterial:class{constructor(x){Object.assign(this,x);}},
 Mesh:class{castShadow=false;receiveShadow=false;constructor(geometry,material){Object.assign(this,{material,geometry});}},
 Vector3:class{}
};
const player={position:{x:3,y:2,z:7},scale:{x:1}};
const heightAt=(x,z)=>2+(x-3)*.05+(z-7)*.02;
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
