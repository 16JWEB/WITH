import assert from 'node:assert/strict';
import * as T from 'three';
import * as test from '../world/christmas-layout-admin.js';
import * as live from '../world/christmas-layout-release.js';
assert.deepEqual(live.WINTER_LAND.wheel,test.WINTER_LAND.wheel);
assert.equal(live.createWinterRideController().specs.wheel.fullCabin,true);
const summarize=group=>{
 group.updateMatrixWorld(true);const objects=[];
 group.traverse(o=>{if(o.isMesh)objects.push([o.name,o.geometry.attributes.position.count,o.matrixWorld.elements.map(x=>+x.toFixed(7)),o.count??null]);});
 return objects;
};
for(const compact of [false,true]){
 const gr=[new T.Group(),new T.Group()];
 const builds=[test,live].map((m,i)=>m.buildGoldenFerrisWheel(T,gr[i],m.WINTER_LAND.wheel,{compact}));
 for(const t of [0,7,23,54,79])for(const night of [false,true]){
  builds.forEach(b=>b.update(t,night,true));
  assert.deepEqual(summarize(gr[0]),summarize(gr[1]));
 }
}
const ctrl=[test,live].map(m=>m.createWinterRideController());
assert.deepEqual(ctrl[0].specs.wheel.entry,ctrl[1].specs.wheel.entry);
for(const c of ctrl)assert(c.requestDock('wheel'));
for(let i=0;i<=950;i++){
 const t=i*.08;ctrl.forEach(c=>c.advance(t));
 if(ctrl.every(c=>c.docked('wheel')))break;
}
assert(ctrl.every(c=>c.docked('wheel')));
assert.equal(ctrl[0].index('wheel'),ctrl[1].index('wheel'));
for(const c of ctrl)c.release('wheel');
for(let t=76;t<158;t+=.08){
 ctrl.forEach(c=>c.advance(t));
 for(const i of [0,2,7,10]){
  const [a,b]=ctrl.map(c=>c.sample('wheel',i));
  assert.deepEqual(a,b);assert.equal(b.scale,1);
  assert.deepEqual(...ctrl.map(c=>c.cabinView(i,1.7,.19,.25)));
 }
}
for(const c of ctrl)assert(c.requestDock('wheel',2));
for(let t=158;t<245;t+=.08){
 ctrl.forEach(c=>c.advance(t));
 if(ctrl.every(c=>c.docked('wheel')))break;
}
assert(ctrl.every(c=>c.docked('wheel')));
console.log('Ferris production/test geometry parity, full-sized seats, cabin camera, docking and re-docking passed.');
