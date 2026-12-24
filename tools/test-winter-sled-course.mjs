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

const {sledWalkGuards,SLED_WALK_EXIT,SLED_STATION,SLED_PLATFORM,SLED_TERRACE,sledCabinClearance,sledBoardPoint,canSledSummitWalk}=await import('../world/winter-sled-layout.mjs');
const guards=sledWalkGuards(),blocked=(x,z)=>guards.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.43);
for(let i=0;i<=360;i++)for(const lane of [-1.75,-1,0,1,1.75]){const p=c.sample(i/12,lane);assert.ok(blocked(p.x,p.z),'All slope / skirt coordinates reject normal walking');}
assert.ok(!blocked(SLED_WALK_EXIT.x,SLED_WALK_EXIT.z));assert.ok(blocked(SLED_STATION.x,SLED_STATION.z));assert.ok(!blocked(SLED_STATION.x+2.5,SLED_STATION.z));assert.ok(guards.every(o=>o.vaultable===false));
console.log('Slope footprint and summit underside blocked, cabin shell blocked, deck/exit clear, no jumping through.');

// Both physical platforms use the exact same festive facade geometry with
// mirrored orientation. Measure the actual swept cabin AABB against every
// fixed mesh plus the true slalom surface triangles.
const {buildSledStation}=await import('../world/winter-sled-admin.mjs');
const station=buildSledStation(T,0,{festive:true});station.updateMatrixWorld(true);
const [base,top]=station.userData.platforms,cabin=station.userData.cabin;
const meshCount=o=>{let n=0;o.traverse(m=>{if(m.isMesh)n++;});return n;};
assert.equal(meshCount(base),meshCount(top));assert.ok(base.userData.staticBatch.sourceMeshes>100&&meshCount(base)<30);assert.equal(base.userData.staticBatch.sourceTriangles,base.userData.staticBatch.batchTriangles);assert.equal(base.rotation.y,Math.PI/2);assert.equal(top.rotation.y,-Math.PI/2);
const terrain=station.getObjectByName('Snowy summit landing terrace');const terraBox=new T.Box3().setFromObject(terrain);
assert.ok(Math.abs(terraBox.max.x-(SLED_STATION.landingX+SLED_TERRACE.baseEast))<1e-5);
assert.ok(sledCabinClearance()>1.65);
const fixed=[];station.traverse(o=>{if(!o.isMesh)return;for(let n=o;n;n=n.parent)if(n===cabin)return;fixed.push({name:o.name||o.parent?.name,box:new T.Box3().setFromObject(o)});});
let minGap=Infinity;
for(let i=0;i<=180;i++){
 const p=i/180;station.userData.setProgress(p);station.updateMatrixWorld(true);const sweep=new T.Box3().setFromObject(cabin);
 minGap=Math.min(minGap,sweep.min.x-terraBox.max.x);for(const m of fixed)assert.ok(!sweep.intersectsBox(m.box),'Cabin intersects fixed station mesh '+m.name+' at '+p);
 // Actual slalom snow bank never reaches the cabin's swept corridor.
 for(let j=0;j<=300;j++)for(const lane of [-1.75,-1.44,-1.27,0,1.27,1.44,1.75]){
  const q=c.sample(j/10,lane);assert.ok(!sweep.containsPoint(new T.Vector3(q.x,Math.abs(lane)>1.7?.025:q.y+(Math.abs(lane)===1.44?.22:0),q.z)),'Cabin intersects slalom bank');
 }
}
assert.ok(minGap>1.65);
const cabinStart=station.userData.setProgress(0),origin={x:SLED_STATION.x,y:0,z:SLED_STATION.z+4.5};
assert.deepEqual(sledBoardPoint(origin,cabinStart,0),[origin.x,origin.y,origin.z]);assert.deepEqual(sledBoardPoint(origin,cabinStart,1),[cabinStart.x,cabinStart.y,cabinStart.z]);
for(let i=0;i<100;i++){const [x,y,z]=sledBoardPoint(origin,cabinStart,i/100);assert.ok([x,y,z].every(Number.isFinite));if(Math.abs(z-SLED_STATION.z)<1.6)assert.ok(x>=SLED_STATION.x-1e-6);}
assert.ok(canSledSummitWalk(0,0)&&canSledSummitWalk(7.2,0));assert.ok(!canSledSummitWalk(7.3,0)&&!canSledSummitWalk(7.2,4.2)&&!canSledSummitWalk(0,4.4));
console.log('Clear corridor, identical station mesh counts, safe physical platforms and exit guard',JSON.stringify({minGap,facadeMeshes:meshCount(base),clearance:sledCabinClearance(),topX:SLED_STATION.topX,topZ:SLED_STATION.topZ}));