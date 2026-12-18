import assert from 'node:assert/strict';
import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';
import {createDynamicHand} from '../world/arrest2-dynamic-hand.js';

const fur=new T.MeshStandardMaterial({name:'Usagi satin fur',color:0xf4eddb,roughness:.84});
const glove=new T.MeshStandardMaterial({name:'Accessory material'});
const torso=new T.Mesh(new T.SphereGeometry(1),fur);
const arms=[makeLimb(T,fur,{side:-1,kind:'arm'}),makeLimb(T,fur,{side:1,kind:'arm'})];
for(const [i,arm] of arms.entries()){
 const hand=createDynamicHand(T,arm,i?1:-1,{continuous:true});
 const bind=arm.skin.skeleton,original=arm.skin.geometry;
 hand.blend('neutral','open',1);
 const material=arm.skin.material;
 assert.notEqual(material,fur);assert.equal(torso.material,fur);
 assert.match(material.customProgramCacheKey(),/:with-usagi-paw-tone-v1$/);
 const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>'};
 material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/smoothstep\(\.370,\.468,-position\.y\)/);assert.match(shader.fragmentShader,/vec3\(\.84,\.79,\.73\)/);
 assert.equal(arm.skin.skeleton,bind);
 assert.deepEqual(Array.from(arm.skin.geometry.index.array),Array.from(original.index.array));
 fur.color.setHex(0xffefd2);
 hand.blend('neutral','open',1);
 assert.equal(arm.skin.material,material);assert.ok(material.color.equals(fur.color));
 hand.reset();assert.equal(arm.skin.material,fur);assert.equal(arm.skin.geometry,original);
 arm.skin.material=glove;
 hand.blend('neutral','open',1);assert.equal(arm.skin.material,glove);
 hand.detach();assert.equal(arm.skin.material,glove);
 hand.dispose();
}
console.log('Paw-only tone follows current fur; rest, neutral materials, costume overrides, and native poses preserved.');
