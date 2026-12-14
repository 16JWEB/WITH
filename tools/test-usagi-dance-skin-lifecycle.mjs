import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {createWorldRig} from '../world/world-rig-v3.js';
import {createArrest2Pose} from '../world/arrest2-world-admin.js';
import {bindLiveUsagiFirestarter,loadFirestarterMotion} from '../world/firestarter-motion.mjs?v=usagi-hand-lifecycle1';

const fetchHTTP=globalThis.fetch;
globalThis.fetch=(input,init)=>String(input).startsWith('file:')?readFile(new URL(input)).then(data=>new Response(data)):fetchHTTP(input,init);
try{
 const clip=await loadFirestarterMotion(),material=new T.MeshStandardMaterial();
 function avatar(offset,scale){
  const root=new T.Group(),parent=new T.Group(); parent.scale.setScalar(scale);parent.position.copy(offset);parent.add(root);
  const channels=(x,y)=>[-1,1].map(side=>{const o=new T.Object3D();o.position.set(side*x,y,0);return o;});
  const {sync,limbs}=createWorldRig(T,root,material,channels(.54,.72),channels(.245,.39));sync();
  const native=limbs.map(({arm})=>({arm,geometry:arm.skin.geometry,skeleton:arm.skin.skeleton,offsets:arm.bones.map(b=>b.position.clone())}));
  return {root,parent,limbs,native,scale};
 }
 function guard(a,attached){
  for(const {arm,geometry,skeleton,offsets} of a.native){
   assert.equal(arm.skin.skeleton.bones.length,attached?18:3);
   assert.equal(arm.bones[2].children.filter(b=>b.isBone).length,attached?5:0);
   assert.deepEqual(arm.skin.skeleton.boneInverses.slice(0,3).map(m=>m.elements),skeleton.boneInverses.map(m=>m.elements));
   for(const [i,b] of arm.bones.entries())assert.deepEqual(b.position.toArray(),offsets[i].toArray());
   if(!attached){assert.equal(arm.skin.geometry,geometry);assert.equal(arm.skin.skeleton,skeleton);}
  }
 }
 async function take(a,id){
  const motion=id==='arrest'?await createArrest2Pose(T,{parent:a.parent,original:a.root,limbs:a.limbs}):bindLiveUsagiFirestarter(T,a.root,a.limbs,clip);
  try{return [0,3,8,13.88,14.2].map(t=>{
   motion.apply(t);a.root.updateMatrixWorld(true);guard(a,true);
   return a.limbs.map(({arm})=>{
    const shoulder=arm.bones[0].getWorldPosition(new T.Vector3()),v=new T.Vector3(),vertices=[];
    for(let i=0;i<arm.skin.geometry.attributes.position.count;i++){
     arm.skin.getVertexPosition(i,v);arm.skin.localToWorld(v);v.sub(shoulder).divideScalar(a.scale);
     assert(v.length()<.70,id+' '+t+'s stretches shoulder→arm surface to '+v.length());
     vertices.push(...v.toArray().map(x=>Math.round(x*1e6)));
    }
    return vertices;
   });
  });}finally{motion.dispose();guard(a,false);}
 }
 for(const [offset,scale] of [[new T.Vector3(),1],[new T.Vector3(.43,.28,1.18),.8]]){
  const baseline={arrest:await take(avatar(offset,scale),'arrest'),fire:await take(avatar(offset,scale),'fire')};
  const reused=avatar(offset,scale);
  for(const id of ['arrest','fire','arrest','fire','fire','arrest'])assert.deepEqual(await take(reused,id),baseline[id],id+' must be identical to fresh playback.');
 }
 console.log('Usagi skin stable across six clip switches, both floor transforms and 3s/8s/pinky holdout; idle binding restored.');
}finally{globalThis.fetch=fetchHTTP;}
