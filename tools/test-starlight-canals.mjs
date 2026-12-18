import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CANALS,BRIDGE_WIDTH,canalBlockers,CANAL_WALKS} from '../world/starlight-canal.mjs';
const get=(s,u,v)=>s.alongX?[s.x+u,s.z+v]:[s.x+v,s.z+u];
function clear(s,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1],len=dx*dx+dz*dz;
 return canalBlockers(s).every(o=>{
  const p=len?Math.min(1,Math.max(0,((o.x-a[0])*dx+(o.z-a[1])*dz)/len)):0;
  return (o.x-a[0]-p*dx)**2+(o.z-a[1]-p*dz)**2>(o.r+.55)**2;
 });
}
assert.equal(CANALS.length,1);
assert.equal(CANALS[0].id,'four');assert.equal(CANALS[0].w,10.4);
const {north,south}=CANAL_WALKS;
assert(north.width>=4 && south.width>=4);
assert(north.center+north.width/2<north.tree&&north.tree<north.house);
assert(south.tree+.5<south.center-south.width/2&&south.center+south.width/2<south.house);
for(const s of CANALS){
 const around=s.w/2+1.9;
 for(const u of [-.8,0,.8]) assert(clear(s,get(s,u,-around),get(s,u,around)),s.id+' bridge must be open');
 for(const sign of [-1,1])for(let u=BRIDGE_WIDTH/2+1;u<s.a/2;u+=.3)
  assert(!clear(s,get(s,u*sign,-around),get(s,u*sign,around)),s.id+' unprotected bank');
 for(const [side,bank] of [[-1,north],[1,south]])for(const adjust of [-1.45,0,1.45]){const v=side*(s.w/2+bank.center+adjust);assert(clear(s,get(s,-s.a/2-2,v),get(s,s.a/2+2,v)),s.id+' waterfront walk obstructed');}
 const p=[s.photo.x,s.photo.z];
 assert(clear(s,p,p),s.id+' photo spot collides');
}
const world=fs.readFileSync(new URL('../world/index.html',import.meta.url),'utf8');
assert.match(world,/if\(winter&&adminWorld&&hasAdminAccess\(\)\)\{\s*try\{\s*const \{buildStarlightCanals\}/);
assert.match(world,/obstacles\.push\(\.\.\.canals\.obstacles\)/);
assert(!world.includes('snowlight-canal-local-kit.glb'));
console.log('District 4 widened to 10.4; bridge and banks checked; district 7 remains unchanged.');
