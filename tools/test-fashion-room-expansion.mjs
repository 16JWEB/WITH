import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as T from 'three';
const src=await fs.readFile(new URL('../world/with-fashion-room-admin.js',import.meta.url),'utf8');
const {FASHION_ROOM:r,FASHION_AREA_SCALE,FIXTURES,FASHION_NPC,nearFashionClerk,fashionCameraLimit,buildFashionRoom}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
globalThis.document={createElement(){return {width:0,height:0,getContext(){return null;}};}};
assert.equal(FASHION_AREA_SCALE,2);
assert.ok(Math.abs((r.half*2)**2-1152)<1e-8);
assert.equal(r.height,7.8);assert.ok(r.spawn.z<r.limit);assert.ok(r.door.front.z<r.limit);
assert.ok(nearFashionClerk(FASHION_NPC));
for(const f of FIXTURES){assert.ok(Math.abs(f.x)+f.w/2<r.half, f.id+' x');assert.ok(Math.abs(f.z)+f.d/2<r.half,f.id+' z');}
for(const d of [-1,1])assert.ok(Math.abs(fashionCameraLimit({x:0,y:4.5,z:0},d,0,0,100)-r.cameraHalf)<1e-8);
for(const compact of [false,true]){
 const room=buildFashionRoom(T,{compact});
 assert.equal(room.limit,r.limit);assert.equal(room.shellHalf,r.cameraHalf);assert.deepEqual(room.spawn,r.spawn);
 assert.equal(room.door.z,r.door.z);assert.ok(room.walkableSurfaces[0].d>10.1);
 const box=new T.Box3().setFromObject(room.root);assert.ok(box.max.x>=r.half&&box.min.x<=-r.half&&box.max.z>=r.half&&box.min.z<=-r.half);
 for(const o of room.obstacles)assert.ok(Number.isFinite(o.x)&&Number.isFinite(o.z)&&o.h>0);
 const clear=(x,z)=>room.obstacles.every(o=>(o.x-x)**2+(o.z-z)**2>(o.r+.55)**2);
 for(let z=r.spawn.z;z>=FASHION_NPC.z+3;z-=.25)assert.ok(clear(0,z),'central aisle '+z);
 assert.equal(room.root.children.filter(x=>x.isPointLight).length,3);
}
const index=await fs.readFile(new URL('../world/index.html',import.meta.url),'utf8');
assert.ok(index.includes('room.shellHalf,room.shellCeiling'));assert.equal(index.split('with-fashion-room-admin.js?v=area200-1').length,3);
console.log('Fashion 200% floor, camera, fixtures, central aisle, lights and compact/full build passed');
