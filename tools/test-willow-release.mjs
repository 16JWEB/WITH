// Run: node --experimental-default-type=module tools/test-willow-release.mjs
import assert from 'node:assert/strict';
import {lakeNatureLayout,willowSkeletonData,willowFoliageRows,willowLeafSprigData,willowWoodObstacles,willowWindAt,willowSprayWind,willowLod,willowLeafCoverage,willowLightWeights,installWillowGroundLight} from '../world/lake-nature-release.js';
import {lakeSpec,lakeNorm,lakePoint,lakeBedHeight,lakeObstacles,createLakeBoundary} from '../world/lake-landscape-release.js';
import {lakeWalkPaths,lakePathDistance,bridgeSpec,bridgeObstacles} from '../world/lake-bridge-release.js';
import {meadowReleasedLayout} from '../world/meadow-layout-release.js';
import {normalizeSettings} from '../world/weather-time.js';
const L=lakeSpec(),paths=lakeWalkPaths(),roads=meadowReleasedLayout().roads,obs=[...lakeObstacles(L,{customBridge:true}),...bridgeObstacles(bridgeSpec(L))];
const layout=lakeNatureLayout(L,{norm:lakeNorm,point:lakePoint,bed:lakeBedHeight,paths,pathDistance:lakePathDistance,roads,obstacles:obs});
assert.equal(layout.trees.length,4);
const stats={trees:layout.trees.length,geometry:0,leafVertices:0,walkAndDash:0,wind:0,lod:0,fade:0,lighting:0,presets:0,shaderHooks:0};
const boundary=createLakeBoundary(L);
const distToSegment=(o,a,b)=>{const x=b.x-a.x,z=b.z-a.z,k=Math.max(0,Math.min(1,((o.x-a.x)*x+(o.z-a.z)*z)/(x*x+z*z||1)));return Math.hypot(a.x+x*k-o.x,a.z+z*k-o.z);};
for(const tree of layout.trees)for(const compact of [false,true]){
 const s=willowSkeletonData(tree,compact),rows=willowFoliageRows(tree,s.rows,s.curves[0].end),wood=willowWoodObstacles(tree);
 assert.equal(s.positions.length,s.colors.length);assert.equal(s.uv.length*3,s.positions.length*2);
 assert(s.positions.every(Number.isFinite));assert(s.indices.every(i=>Number.isInteger(i)&&i>=0&&i<s.positions.length/3));
 assert.equal(s.curves.filter(c=>c.kind==='root').length,3);
 assert.equal(wood.length,7);assert(wood[0].cameraProtectInside);assert(wood.slice(1).every(o=>o.vaultable&&o.h>0&&o.h<.5));
 for(let kind=0;kind<3;kind++)for(let detail=0;detail<3;detail++){
  const g=willowLeafSprigData(kind,detail);
  assert(g.positions.every(Number.isFinite));assert.equal(g.positions.length,g.colors.length);assert(g.indices.every(i=>i>=0&&i<g.positions.length/3));
  for(const row of rows.filter(r=>r.kind===kind))for(let i=1;i<g.positions.length;i+=3){
   assert(row.transform[1]+row.transform[4]*g.positions[i]>.65,'leaf ground clearance');stats.leafVertices++;
  }
 }
 stats.geometry++;
 for(let j=0;j<36;j++){
  const a=j*Math.PI/18,p=r=>({x:tree.x+r*Math.cos(a),z:tree.z+r*Math.sin(a)});
  assert(wood.every(o=>distToSegment(o,p(4),p(2))>=o.r+.43),'entry');
  assert(!wood.every(o=>distToSegment(o,p(4),p(0))>=o.r+.43),'trunk');
  assert(boundary.clear(p(2),p(1.8),.43),'shore');stats.walkAndDash++;
 }
 for(let j=0;j<=100;j++){
  const t=j*.37,base=willowWindAt(tree.x,1,tree.z,tree,t),leaf=willowSprayWind(tree.x+4,6,tree.z,tree,t,[.2,-2,.5],2);
  assert(Math.abs(base.x)<1e-9&&Math.abs(base.z)<1e-9);assert(Math.hypot(leaf.x,leaf.z)<.55);stats.wind++;
 }
}
for(const compact of [false,true]){
 const thresholds=compact?[24,58,125]:[42,83,180];
 for(let previous=0;previous<4;previous++)for(let d=0;d<=220;d++){
  const lod=willowLod(d,previous,compact);
  assert(lod>=0&&lod<=3);
  if(lod<3)assert(d<thresholds[lod]+3);
  if(lod>0)assert(d>=thresholds[lod-1]-3);
  assert.equal(willowLod(d,lod,compact),lod);stats.lod++;
 }
 assert.equal(willowLod(thresholds[0]-1,3,compact),1);
 assert.equal(willowLod(0,3,compact),0);assert.equal(willowLod(250,0,compact),3);
}
const tree={x:0,z:0},eye={x:0,y:2,z:8},focus={x:0,y:2,z:0};
assert(willowLeafCoverage(eye,focus,{x:0,y:2,z:4},tree)<.25);
assert.equal(willowLeafCoverage(eye,focus,{x:3,y:2,z:4},tree),1);
assert.equal(willowLeafCoverage(eye,focus,{x:0,y:2,z:-5},tree),1);
assert.equal(willowLeafCoverage(eye,focus,eye,tree),0);
for(let j=0;j<=240;j++){let v=willowLeafCoverage(eye,focus,{x:j*.025,y:2,z:4},tree);assert(v>=0&&v<=1);stats.fade++;}
for(let j=0;j<=125;j++){const v=willowLightWeights(1.15+j*.01);assert(v.day>=0&&v.day<=1&&v.night>=0&&v.night<=1);stats.lighting++;}
assert.equal(willowLightWeights(1.15).night,1);assert.equal(willowLightWeights(2.4).day,1);
for(const time of ['morning','day','sunset','night','invalid',null])for(const mode of ['admin','release','winter']){
 const got=normalizeSettings({time},mode==='winter',mode==='admin');assert.equal(got.time,mode==='winter'?'night':mode==='release'?'day':['morning','day','sunset','night'].includes(time)?time:'day');stats.presets++;
}
for(const compact of [false,true])for(const count of [1,4]){
 const material={onBeforeCompile(s){s.uniforms.previous={value:1}},customProgramCacheKey(){return 'base'}},T={Vector3:class{constructor(...v){this.value=v}}};
 const light=Object.fromEntries(['day','night','tint','sun','time'].map(k=>[k,{value:0}]));
 installWillowGroundLight(T,material,layout.trees.slice(0,count),light,compact);
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <emissivemap_fragment>'};
 material.onBeforeCompile(shader);
 assert(shader.uniforms.previous&&shader.uniforms.withWillowCenters.value.length===count);
 assert(shader.vertexShader.includes('vWithWillowGround=')&&shader.fragmentShader.includes('totalEmissiveRadiance+='));
 assert(shader.fragmentShader.includes('withWillowDay>.001'));assert.equal(shader.fragmentShader.includes('projected*3.4'),!compact);stats.shaderHooks++;
}
console.log(JSON.stringify(stats));

// Verify the promoted helpers stay identical to the approved admin snapshot.
import * as admin from '../world/lake-nature-admin.js';
import * as release from '../world/lake-nature-release.js';
for(const t of layout.trees)for(const compact of [false,true]){
 const a=admin.willowSkeletonData(t,compact),b=release.willowSkeletonData(t,compact);
 assert.deepEqual(a,b);assert.deepEqual(admin.willowFoliageRows(t,a.rows,a.curves[0].end),release.willowFoliageRows(t,b.rows,b.curves[0].end));assert.deepEqual(admin.willowWoodObstacles(t),release.willowWoodObstacles(t));
}
console.log('Admin/release willow parity passed');
