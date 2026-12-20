import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {housingExpansionPlan,housingWindowPlan} from '../world/with-coin.js';
import {buildCottageRoom,roomDoor} from '../world/cottage-room.js';
import {buildHousingManager} from '../world/housing-home.mjs';
const deps=process.env.WITH_TEST_DEPS;
const T=deps?createRequire(deps+'/fixture.cjs')('three'):null;
const wallet={id:'wallet',balance:6500,revision:6};
const empty=Array(3).fill(undefined);
assert.deepEqual(housingExpansionPlan(wallet,empty),{ok:true,tier:100,balance:6500,revision:6});
assert.equal(housingExpansionPlan(wallet,empty,200,2000).code,'locked');
assert.equal(housingExpansionPlan(wallet,empty,150,1).code,'price-changed');
assert.equal(housingExpansionPlan({...wallet,balance:999},empty,150,1000).code,'insufficient');
const one=housingExpansionPlan(wallet,empty,150,1000);
const records=[one.receipt,undefined,undefined];
assert.equal(one.balance,5500); assert.equal(one.receipt.id,'shop:housing-expansion-v1:east-south:150');
assert.equal(housingExpansionPlan(one.next,records,150,1000).duplicate,true);
const two=housingExpansionPlan(one.next,records,200,2000);assert.equal(two.balance,3500);
records[1]=two.receipt;
const three=housingExpansionPlan(two.next,records,300,3000);assert.equal(three.balance,500);
records[2]=three.receipt;
assert.equal(housingExpansionPlan(three.next,records).tier,300);
assert.equal(housingExpansionPlan(three.next,[undefined,...records.slice(1)]).code,'corrupt');
const window=housingWindowPlan(three.next,undefined,true,500);
assert.equal(window.owned,true);assert.equal(window.balance,0);
assert.equal(housingWindowPlan(window.next,window.receipt,true,500).duplicate,true);
assert.equal(housingWindowPlan(window.next,undefined,true,500).code,'insufficient');
if(T){
 let base;
 for(const tier of [100,150,200,300]){
  const room=buildCottageRoom(T,{tier,houseId:'east-south'}),bot=buildHousingManager(T,room);
  const area=(2*(room.limit+1))**2;
  if(base===undefined)base=area;
  assert(Math.abs(area/base-tier/100)<1e-10);
  assert.equal(room.door.z,roomDoor('east-south',room.limit+1).z);
  assert(room.door.front.z<room.limit);
  assert(room.spawn.z<room.door.front.z);
  assert.equal(room.root.children.filter(o=>o.material?.emissiveIntensity===.8).length,1,'only the central lamp uses the decorative window material');
  assert.equal(bot.root.scale.x,1);assert.equal(bot.root.position.x,-10.25);
  const doorApproach=[room.spawn,room.door.front];assert(doorApproach.every(p=>Math.abs(p.x-bot.x)>.51+.45));
  assert(Math.hypot(bot.x+9.1,bot.z-9.35)>.51+.45);
  assert(bot.near({x:-9.1,z:9.35}));
  console.log(tier+'% shell area='+area.toFixed(2)+', exit z='+room.door.front.z.toFixed(2));
 }
 console.log('100% cottage elsewhere remains decorated: '+buildCottageRoom(T).root.children.filter(o=>o.material?.emissiveIntensity===.8).length);
}
console.log('Housing ledger integrity, price, sequential tiers, repeat purchases, geometry and corner clearance passed.');
