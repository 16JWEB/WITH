import * as T from 'three';
import {createWorldRig} from '../world/world-rig-v3.js';
import assert from 'node:assert/strict';
const rig=new T.Group();
const bridge=createWorldRig(T,rig,new T.MeshBasicMaterial(),[new T.Group(),new T.Group()],[new T.Group(),new T.Group()]);
const pick=()=>bridge.limbs.map(({leg})=>{
 const root=leg.group.position.clone();
 const foot=new T.Vector3();let z=-Infinity,tip;
 for(let k=0;k<leg.skin.geometry.attributes.position.count;k++){
  if(leg.skin.geometry.attributes.position.getY(k)>-.329)continue;
  leg.skin.getVertexPosition(k,foot).applyMatrix4(leg.skin.matrixWorld);
  if(foot.z>z){z=foot.z;tip=foot.clone();}
 }
 return {root,tip};
});
bridge.sync();const neutral=pick();
bridge.sync({seat:1,seatExtend:true,ground:false});const bench=pick();
for(let i=0;i<2;i++){
 assert.ok(bench[i].tip.z>.61,'skinned paw should reach past the round belly');
 assert.ok(bench[i].tip.y<.37&&bench[i].tip.y>.12,'paw remains above seat deck');
 assert.ok(Math.abs(bench[i].tip.x)>.19,'left and right paw remain separate');
}
assert.ok(Math.abs(bench[0].tip.x+bench[1].tip.x)<.02,'paws are symmetric');
bridge.sync({seat:1,ground:false});assert.deepEqual(pick().map(x=>x.root),neutral.map(x=>x.root));
bridge.sync();assert.deepEqual(pick(),neutral);
console.log('Both real skinned feet are symmetric and reach past the belly.',JSON.stringify(bench),'Rides and standing retain original limb origins.');
