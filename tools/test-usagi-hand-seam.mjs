import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {createDynamicHand} from '../world/arrest2-dynamic-hand.js';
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

 const observed={};
 function audit(a,tag){
  a.root.updateMatrixWorld(true);
  for(const {side,arm} of a.limbs){
   const skin=arm.skin,g=skin.geometry;
   assert.equal(g.attributes.position.count,777);
   assert.equal(g.index.count,4464);
   const key=tag+':'+side,s=observed[key]??={max:0,row:0,checks:0};
   for(let row=1;row<=31;row++){
    const i=1+(row-1)*25,j=i+24;
    const first=skin.getVertexPosition(i,new T.Vector3()),second=skin.getVertexPosition(j,new T.Vector3());
    const gap=first.distanceTo(second);
    if(gap>s.max){s.max=gap;s.row=row;}
    s.checks++;
   }
  }
 }
 const av=avatar(new T.Vector3(.43,.28,1.18),.8);
 for(const {arm,side} of av.limbs){
  const hand=createDynamicHand(T,arm,side,{continuous:true});
  for(const pose of ['neutral','open','ok','cross','point']){
   for(let f=0;f<=20;f++){hand.blend('neutral',pose,f/20);audit(av,'pose:'+pose);}
  }
  hand.detach();
 }
 for(const id of ['arrest','fire']){
  const a=avatar(new T.Vector3(.43,.28,1.18),.8),pose=id==='arrest'?await createArrest2Pose(T,{parent:a.parent,original:a.root,limbs:a.limbs}):bindLiveUsagiFirestarter(T,a.root,a.limbs,clip);
  for(let t=0;t<pose.duration;t+=.125){pose.apply(t);audit(a,id);}
  pose.dispose();audit(a,'idle-after-'+id);
 }
 console.log(JSON.stringify(observed,null,2));
 for(const [id,{max}] of Object.entries(observed))assert(max<1e-7,id+' render seam opened to '+max);
}finally{globalThis.fetch=fetchHTTP;}
