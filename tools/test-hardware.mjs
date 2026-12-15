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
