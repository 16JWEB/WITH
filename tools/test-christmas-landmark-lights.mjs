import assert from 'node:assert/strict';
import * as T from 'three';
import {buildCrystalTower,buildGoldenCarousel,buildGoldenFerrisWheel,carouselMastGoldStrips,TOWER_SPEC,WINTER_LAND,winterLandmarkGlow} from '../world/christmas-layout-admin.js';
import {CANALS} from '../world/starlight-canal.mjs';
const photo=CANALS[0].photo;
for(const anchor of [WINTER_LAND.wheel,TOWER_SPEC]){
 assert.equal(winterLandmarkGlow(null,anchor,true),0);
 assert.equal(winterLandmarkGlow(anchor,anchor,true),0);
 assert.equal(winterLandmarkGlow({x:anchor.x+39,z:anchor.z},anchor,true),0);
 assert.equal(winterLandmarkGlow({x:anchor.x+300,z:anchor.z},anchor,true),0);
 assert(winterLandmarkGlow(photo,anchor,true)>.95);
 assert(winterLandmarkGlow(photo,anchor,false)<.50);
}
const dummyContext=new Proxy({},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>dummyContext})};
const lights=root=>{const a=[];root.traverse(o=>{if(o.isLight)a.push(o);});return a;};
const strips=carouselMastGoldStrips();
assert.equal(strips.length,5);
for(const {points:[a,b]} of strips){
 assert.equal(a[0],b[0]);assert.equal(a[2],b[2]);
 assert(Math.abs(Math.hypot(a[0],a[2])-.622)<1e-9);
 assert(a[1]>1.25&&b[1]<=4.70);
}
for(const compact of [false,true]){
 const cr=new T.Group(),car=buildGoldenCarousel(T,cr,WINTER_LAND.carousel,{compact});
 assert.equal(car.stats.mastGoldStrips,5);assert.equal(lights(cr).length,1);
 const glow=cr.getObjectByName('Carousel · rotating deck and mast golden halos');
 const p=glow.geometry.attributes.position;
 for(const {points} of strips)for(const a of points)
  assert(Array.from({length:p.count},(_,i)=>i).some(i=>Math.hypot(p.getX(i)-a[0],p.getY(i)-a[1],p.getZ(i)-a[2])<1e-5));
 const wr=new T.Group(),wheel=buildGoldenFerrisWheel(T,wr,WINTER_LAND.wheel,{compact});
 const ring=wr.getObjectByName('Ferris · rotating golden rings and spokes');
 assert.equal(lights(wr).length,0);assert.equal(wheel.stats.cabins,12);
 wheel.update(1,true,true,WINTER_LAND.wheel);
 assert.equal(ring.material.uniforms.reach.value,0);
 assert.equal(ring.material.uniforms.strength.value,.94);
 const angle=wheel.rotor.rotation.z, matrices=wheel.cabinMeshes.map(o=>Array.from(o.instanceMatrix.array));
 wheel.update(1,true,true,photo);
 assert(ring.material.uniforms.strength.value>=1.3);
 assert.equal(wheel.rotor.rotation.z,angle);
 assert.deepEqual(wheel.cabinMeshes.map(o=>Array.from(o.instanceMatrix.array)),matrices);
 globalThis.matchMedia=()=>({matches:compact});
 const tower=buildCrystalTower(T),halo=tower.root.getObjectByName('Continuous tower shaft gold light haze');
 const lamp=tower.root.getObjectByName('Aurora gift-gold landing light');
 tower.updateLighting(1,'night',{...tower.spec,y:0},true);
 assert.equal(halo.material.uniforms.reach.value,0);assert(lamp.intensity>30);
 assert.equal(lights(tower.root).length,compact?2:3);
 const cabinBefore=tower.root.getObjectByName('Premium panoramic crystal lift cabin').position.y;
 tower.updateLighting(1,'night',{...photo,y:0},true);
 assert(halo.material.uniforms.reach.value>.95);assert(lamp.intensity===0);
 assert.equal(tower.root.getObjectByName('Premium panoramic crystal lift cabin').position.y,cabinBefore);
 console.log({compact,carouselStrips:strips.length,wheelFar:ring.material.uniforms.strength.value,towerFar:halo.material.uniforms.strength.value,wheelLights:lights(wr).length,towerLights:lights(tower.root).length});
}
