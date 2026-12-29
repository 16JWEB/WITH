import assert from 'node:assert/strict';
import * as T from 'three';
import {createRockForm,createMysteryForm} from '../world/santa-polymorph.mjs';
const mem=new Map(),storage=()=>({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)});
const scene=new T.Group(),player=new T.Group();scene.add(player);
const rock=createRockForm(T,{player});const mystery=createMysteryForm(T,{player,rock,key:'qa',storage,random:()=>.99});
for(let i=0;i<9;i++){mystery.set(true);assert.equal(mystery.form,'rock');mystery.set(false);}
mystery.set(true);assert.equal(mystery.form,'rock');mystery.update(4.99);assert.equal(mystery.form,'rock');assert.equal(JSON.parse(mem.get('qa.mystery.v1')).unlocked,0);
mystery.update(.02);assert.equal(mystery.form,'rock-limbs');assert.equal(JSON.parse(mem.get('qa.mystery.v1')).unlocked,10);assert.equal(mystery.previewRoot.children.length,5);
const names=mystery.previewRoot.children.map(n=>n.name);
assert.deepEqual(names,['Original rough stone','Small left arm','Small left leg','Small right arm','Small right leg']);
assert.equal(mystery.previewRoot.children[0].geometry,rock.root.children[0].geometry,'original stone geometry preserved');
player.position.z+=.1;mystery.update(.1);assert.notEqual(mystery.previewRoot.children[2].rotation.x,0);
mystery.set(false);assert.equal(mystery.previewRoot.visible,false);assert.equal(rock.root.visible,false);
mystery.set(true);assert.equal(mystery.form,'rock-limbs','legacy unlock persists');
const again=createMysteryForm(T,{player,rock,key:'qa',storage,random:()=>0});again.set(true);assert.equal(again.form,'rock','original still available after unlock');
console.log('PASS 9x rock, 10th 5s reveal, persisted 10 unlock, tiny limbs move, original stone preserved, reroll original still available');
