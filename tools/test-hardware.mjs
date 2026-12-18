import assert from 'node:assert/strict';
import * as T from 'three';
import {addStyledFanTassel} from '../world/royal-fan-tassel-styled.mjs';
import {createRoyalFanMesh,sampleRoyalFan} from '../world/royal-fan-prototype.mjs';
const gradient={addColorStop(){}};
const ctxt=new Proxy({}, {get:(_o,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getTransform'?()=>({}):k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):()=>{}});
globalThis.document={createElement:()=>{const canvas={width:0,height:0,getContext:()=>new Proxy({canvas},{get:(o,k)=>o[k]??ctxt[k]})};return canvas;}};
const {ROYAL_FAN_DESIGNS}=await import('../world/royal-fan-designs.mjs');
for(const [key,design] of Object.entries(ROYAL_FAN_DESIGNS)){
 const {root,setOpen,stepTassel}=createRoyalFanMesh(T,{compact:true,design});
 let maxTouch=0,maxFixed=0;
 const ring=root.getObjectByName('Fixed solid gold jump ring'),link=root.getObjectByName('Gold swivel link under fixed ring');
 const barrel=root.getObjectByName('Engraved gold ferrule'),fibers=root.getObjectByName('Full wine-red flared silk tassel');
 const mounting=root.getObjectByName('Gold eyelet soldered to handle');
 assert(ring&&link&&barrel&&fibers&&mounting);assert(!root.getObjectByName('Royal fan anchored red cord'));
 const local=new T.Vector3(),sample=new T.Vector3();
 for(let k=0;k<201;k++){
  const t=5.15*k/200,p=sampleRoyalFan(t);
  root.position.set(-.30*p.raise,.36*p.raise,.07*p.wave);
  root.rotation.set(p.raise*.56,p.wave*.85,(p.wave-.5)*.70-p.opposite*.92);
  setOpen(p.open);stepTassel(1/60);root.updateMatrixWorld(true);
  ring.getWorldPosition(local);root.worldToLocal(local);
  maxFixed=Math.max(maxFixed,local.distanceTo(new T.Vector3(0,-.0406,0)));
  let d=Infinity;
  for(let i=0;i<96;i++){
   const a=i*Math.PI/48;
   sample.set(Math.cos(a)*.0041,Math.sin(a)*.0041,0);
   link.localToWorld(sample);ring.worldToLocal(sample);
   d=Math.min(d,Math.hypot(Math.hypot(sample.x,sample.y)-.013,sample.z));
  }
  maxTouch=Math.max(maxTouch,d);
 }
 assert(maxFixed<1e-7,key+' fixed ring moved');
 assert(maxTouch<.00405,key+' ring link separated by '+maxTouch);
 const bounds=fibers.geometry.computeBoundingBox()??fibers.geometry.boundingBox;
 assert(bounds.max.y>=barrel.position.y-.017/2&&bounds.min.y<-.125,key+' silk does not reach gold barrel or sufficient length');
 assert(bounds.max.x-bounds.min.x>.034,key+' skirt collapsed');
 console.log(key, {samples:201,maxRingLinkCenterLineGapMM:maxTouch*1e3,maxFixedRingDriftMM:maxFixed*1e3,widthMM:(bounds.max.x-bounds.min.x)*1e3,thinRedCord:false});
}

// Layer correction must follow the exact silk mesh rather than moving the
// artwork, ribbons, gold ribs or any geometry elsewhere on the fan.
for(const compact of [false,true]){
 for(const [key,design] of Object.entries(ROYAL_FAN_DESIGNS)){
  const fan=createRoyalFanMesh(T,{compact,design});
  const layer=fan.root.getObjectByName('Front silk motif above gold ribs');
  const cloth=fan.root.getObjectByName('Continuous accordion silk leaf · shared seams');
  assert(layer&&cloth,key);
  assert.equal(layer.geometry,cloth.geometry);
  assert.equal(layer.material.side,T.FrontSide);
  assert.equal(layer.material.depthTest,true);
  assert.equal(layer.material.depthWrite,false);
  assert(layer.position.z>.00135&&layer.position.z<.003);
  assert(layer.material.map!==cloth.material.map);
  assert.equal(layer.visible,false);
  fan.setOpen(.25);assert(layer.visible&&layer.material.opacity>0&&layer.material.opacity<1);
  fan.setOpen(.5);assert.equal(layer.material.opacity,1);
  fan.setOpen(1);assert.equal(layer.material.opacity,1);
  fan.setOpen(0);assert.equal(layer.visible,false);
 }
}
assert(!createRoyalFanMesh(T).root.getObjectByName('Front silk motif above gold ribs'));

// Gold must be reflective across all ribs, at both detail levels, and not
// replace the textures responsible for the silk, motif, and nacre.
const allGoldProbes=new Set();
for(const compact of [false,true])for(const [style,design] of Object.entries(ROYAL_FAN_DESIGNS)){
 const {root}=createRoyalFanMesh(T,{compact,design});
 const ribs=[],guards=[];
 root.traverse(o=>{
  if(o.name==='Continuous gold rib root and shaft')ribs.push(o);
  if(o.name==='Continuous gold outer guard and grip')guards.push(o);
 });
 assert.equal(ribs.length,compact?17:21,style);
 assert.equal(guards.length,2,style);
 for(const o of [...ribs,...guards]){
  assert(o.material.metalness>=.90);
  assert(o.material.roughness>=.23&&o.material.roughness<=.29);
  assert.equal(o.material.envMap.mapping,T.EquirectangularReflectionMapping);
  assert.doesNotMatch(o.material.customProgramCacheKey(),/crowned|fanGoldAcross/, 'Rib faces must shade flat, not round');
  allGoldProbes.add(o.material.envMap);
 }
 const motif=root.getObjectByName('Front silk motif above gold ribs');
 assert.match(motif.material.customProgramCacheKey(),/^royal-satin-foil-/);
 assert.equal(Boolean(motif.material.iridescenceMap),style==='jade_nacre');
}
assert.equal(allGoldProbes.size,1,'One shared reflection probe across variants and detail levels');
assert.equal(createRoyalFanMesh(T).root.getObjectByName('Continuous gold rib root and shaft').material.envMap,null);

// The visibly separated root tangs must match each actual moving rib and
// remain ordered on the pin without moving either gem plate.
for(const compact of [false,true])for(const design of Object.values(ROYAL_FAN_DESIGNS)){
 const {root,setOpen}=createRoyalFanMesh(T,{compact,design});
 const stack=root.getObjectByName('Layered root tangs of the actual fan ribs');
 const axle=root.getObjectByName('Single rivet through the fan rib stack');
 const ribs=[],plates=[],bushings=[];
 root.traverse(o=>{
  if(o.name==='Continuous gold rib root and shaft'||o.name==='Continuous gold outer guard and grip')ribs.push(o.parent);
  if(o.name==='Relief-engraved gold rosette')plates.push(o);
  if(o.name==='Axle bushing behind the gem plate')bushings.push(o);
  assert.notEqual(o.geometry?.type==='SphereGeometry'&&o.geometry.parameters.radius===.030,true,'Old sphere must not mask the rib stack');
 });
 assert(stack?.isInstancedMesh);
 assert.equal(stack.count,ribs.length);
 assert.equal(plates.length,2);assert.equal(bushings.length,2);
 assert(axle?.geometry.parameters.radiusTop<.00715);
 const m=new T.Matrix4(),p=new T.Vector3(),a=new T.Vector3(0,1,0),b=a.clone();
 for(let j=0;j<=200;j++){
  setOpen(j/200);
  let z=-Infinity;
  for(let i=0;i<ribs.length;i++){
   stack.getMatrixAt(i,m);p.setFromMatrixPosition(m);
   assert(Math.abs(p.z-ribs[i].position.z)<2e-8);
   assert(p.z-z>.00191,'Layer separation must remain greater than plate thickness');
   a.set(0,1,0).transformDirection(m);
   b.set(0,1,0).applyEuler(ribs[i].rotation);
   assert(a.distanceTo(b)<1e-7,'A root must turn with its actual rib');
   z=p.z;
  }
  assert.deepEqual(plates.map(o=>o.position.z),[-.030,.030]);
  for(const collar of bushings){
   assert(collar.scale.y>0);
   assert(Math.abs(Math.abs(collar.position.z)+collar.scale.y/2-.0302)<1e-10);
  }
 }
}
assert(!createRoyalFanMesh(T).root.getObjectByName('Layered root tangs of the actual fan ribs'));

for(const compact of [false,true])for(const [style,design] of Object.entries({classic:null,...ROYAL_FAN_DESIGNS})){
 const {root,setOpen}=createRoyalFanMesh(T,{compact,design});
 const front=root.getObjectByName('Front silk motif above gold ribs'),rear=root.getObjectByName('Rear silk motif above gold ribs');
 if(!design){assert.equal(front,undefined);assert.equal(rear,undefined);continue;}
 assert(front&&rear,style);
 assert.equal(front.geometry,rear.geometry);
 assert.equal(front.material.side,T.FrontSide);
 assert.equal(rear.material.side,T.BackSide);
 assert.equal(front.material.map,rear.material.map);
 assert.equal(front.material.onBeforeCompile,rear.material.onBeforeCompile);
 assert.equal(front.material.customProgramCacheKey(),rear.material.customProgramCacheKey());
 assert.equal(front.position.z,-rear.position.z);
 assert(rear.position.z<-.00186);
 for(const open of [0,.16,.2,.28,.4,.62,1,.5,.28,.1,0]){
  setOpen(open);
  assert.equal(rear.visible,open>.16);
  assert.equal(rear.visible,front.visible);
  assert.equal(rear.material.opacity,front.material.opacity);
  assert.equal(rear.material.opacity===1,open>=.4);
 }
}
console.log('A/B motif above front and rear ribs, same geometry/texture/foil and fold fade; classic unchanged');
