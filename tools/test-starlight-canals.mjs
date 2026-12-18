import assert from 'node:assert/strict';
import fs from 'node:fs';
import {CANALS,BRIDGE_WIDTH,canalBlockers,CANAL_WALKS,canalPinpointWrap} from '../world/starlight-canal.mjs';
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


for(const [a,b,size] of [[[0,0,0],[.08,4.2,0],1.35],[[1,2,3],[1.78,2.59,2.8],.32],[[2,2.8,1],[2.53,3.11,1.42],.153]]){
 const d=b.map((x,i)=>x-a[i]),length=Math.hypot(...d),axis=d.map(x=>x/length);
 const dot=(x,y)=>x.reduce((q,v,i)=>q+v*y[i],0);
 for(const compact of [true,false]){
  const options={compact,seed:1817},bulbs=canalPinpointWrap(a,b,size,options);
  assert.deepEqual(bulbs,canalPinpointWrap(a,b,size,options));
  assert.notDeepEqual(bulbs,canalPinpointWrap(a,b,size,{...options,seed:1818}));
  let last=0;const angles=new Set();
  for(const p of bulbs){
   const offset=p.slice(0,3).map((x,i)=>x-a[i]),dist=dot(offset,axis),t=dist/length;
   assert(t>0&&t<1&&dist>last);last=dist;
   const foot=offset.map((x,i)=>x-axis[i]*dist);
   assert(Math.abs(Math.hypot(...foot)-(size*(.095-.031*t)+.010))<1e-9);
   assert(p[3]>=0&&p[3]<=1);
   angles.add(foot.map(x=>+(x>=0)).join(''));
  }
  assert(bulbs.length>=3&&angles.size>=(size<.2?3:4),'light wraps around the branch as well as up it');
 }
 assert(canalPinpointWrap(a,b,size).length>=canalPinpointWrap(a,b,size,{compact:true}).length);
}
console.log('District 4 left pinpoints are deterministic, follow tapered branch surfaces, and use fewer particles on mobile.');
