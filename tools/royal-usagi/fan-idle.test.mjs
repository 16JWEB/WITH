import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoyalFanIdle,stepRoyalFanIdle,sampleRoyalFan,ROYAL_FAN_TIMING as c} from '../../world/royal-fan-prototype.mjs';

for(const fps of [30,60,120])test('four gentle strokes at '+fps+' FPS',()=>{
 const state=createRoyalFanIdle(),strokes=new Set();let first=null,closed=false;
 for(let i=0;i<fps*(c.wait+7);i++){
  const p=stepRoyalFanIdle(state,1/fps,{equipped:true,stationary:true});
  if(p.active&&first===null)first=(i+1)/fps;
  if(p.phase==='fan'){strokes.add(p.stroke);assert.equal(p.opposite,0);assert.equal(p.open,1);}
  if(p.phase==='close'){closed=true;assert.equal(p.opposite,1);}
 }
 assert.ok(Math.abs(first-c.wait)<=1/fps);
 assert.deepEqual([...strokes],[1,2,3,4]);assert.ok(closed);
});
test('no base idle without fan',()=>{
 const state=createRoyalFanIdle();
 for(let i=0;i<300;i++)assert.equal(stepRoyalFanIdle(state,.1,{stationary:true}).active,false);
});
for(const flags of [{equipped:false,stationary:true},{equipped:true,stationary:false},{equipped:true,stationary:true,blocked:true}])test('immediate cancel '+JSON.stringify(flags),()=>{
 const state=createRoyalFanIdle();
 for(let i=0;i<Math.ceil((c.wait+2.5)*10);i++)stepRoyalFanIdle(state,.1,{equipped:true,stationary:true});
 assert.ok(state.time>=0);
 assert.equal(stepRoyalFanIdle(state,.1,flags).active,false);
 assert.equal(state.time,-1);assert.equal(state.waited,0);
});
test('each wave is gentle and continuous with exactly four peaks',()=>{
 const start=c.raise+c.open;
 for(let i=0;i<4;i++){
  assert.ok(sampleRoyalFan(start+(i+.5)*c.stroke).wave>.999);
  assert.ok(sampleRoyalFan(start+(i+.001)*c.stroke).wave<.001);
 }
});
