import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {makeCourseSampler,SLED_HALF_WIDTH,SLED_FINISH} from '../world/winter-sled-course.mjs';
const T=await import(process.env.THREE_PATH?pathToFileURL(path.join(process.env.THREE_PATH,'build','three.module.js')).href:'three');
const c=makeCourseSampler(T);let minRadius=Infinity,minClearance=Infinity,last=Infinity;
for(let i=1;i<300;i++){
 const t=i/10,a=c.sample(t-.1),b=c.sample(t+.1),p=c.sample(t),ang=Math.abs(Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading)));
 minRadius=Math.min(minRadius,Math.hypot(a.x-b.x,a.z-b.z)/ang);
 assert.ok(p.y<=last+.0001,'The downhill course must not rise');last=p.y;
 for(const lane of [-1.27,0,1.27]){
  const q=c.sample(t,lane),u=(q.x+72)/34+.5,v=(q.z+105)/48;
  const existingHill=u>=0&&u<=1&&v>=0&&v<=1?8.5*Math.pow(1-v,1.35)*Math.pow(Math.sin(Math.PI*u),.45)*Math.min(1,v*9):0;
  minClearance=Math.min(minClearance,q.y-existingHill);assert.ok(q.y>=existingHill-.01,'Rider lane must stay above the existing hill');
 }
}
assert.ok(c.length>65);assert.ok(minRadius>SLED_HALF_WIDTH*1.75,'No folding or overlap at the outside bank');
assert.ok(c.sample(0).y>12&&c.sample(30).y<.10);assert.ok(Math.hypot(c.sample(30).x-SLED_FINISH.x,c.sample(30).z-SLED_FINISH.z)<.01);
console.log(JSON.stringify({length:c.length,minRadius,minClearance,finish:c.sample(30)}));

const {sledWalkGuards,SLED_WALK_EXIT,SLED_STATION}=await import('../world/winter-sled-layout.mjs');
const guards=sledWalkGuards(),blocked=(x,z)=>guards.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.43);
for(let i=0;i<=360;i++)for(const lane of [-1.75,-1,0,1,1.75]){const p=c.sample(i/12,lane);assert.ok(blocked(p.x,p.z),'All slope / skirt coordinates reject normal walking');}
assert.ok(!blocked(SLED_WALK_EXIT.x,SLED_WALK_EXIT.z));assert.ok(!blocked(SLED_STATION.x,SLED_STATION.z));assert.ok(guards.every(o=>o.vaultable===false));
console.log('Slope footprint and summit underside blocked, gondola/exit clear, no jumping through.');
