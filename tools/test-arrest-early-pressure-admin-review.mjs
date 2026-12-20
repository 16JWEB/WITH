
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createDancePose} from '../world/common-dance-engine.mjs';
import {resolveDanceSkeleton} from '../world/shared-dance-retarget.mjs';
import {makeLocalArrestPressureFactory} from './local-arrest-pressure-playable.mjs';

const dep=process.env.WITH_TEST_DEPS??path.join(process.cwd(),'node_modules');
const vendor=path.dirname(path.dirname(createRequire(path.join(dep,'qa.cjs')).resolve('three')));
const imp=s=>import(pathToFileURL(path.join(vendor,s)).href);
const T=await imp('build/three.module.js'),{MMDLoader}=await imp('examples/jsm/loaders/MMDLoader.js'),{unzipSync}=await imp('examples/jsm/libs/fflate.module.js');
const arr=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
globalThis.fetch=async u=>{const p=new URL(u);if(p.protocol!=='file:')throw Error('Offline fixture only');p.search='';return new Response(fs.readFileSync(fileURLToPath(p)));};
const origin='https://example.invalid';
let auth=false;globalThis.window={location:{search:'?admin=1',origin},parent:{location:{origin},withWorldAccess:child=>auth&&child===globalThis.window}};
globalThis.location={hostname:'example.invalid'};
globalThis.__WITH_LOCAL_CONTACT_QA__=false;
const z=unzipSync(fs.readFileSync(new URL('../world/assets/character-test/Summer Fest_Felix.zip',import.meta.url)));
const loader=new MMDLoader(),models=loader._getParser().parsePmx(arr(z[Object.keys(z).find(x=>x.toLowerCase().endsWith('.pmx'))]),true);
loader.meshBuilder.materialBuilder.build=()=>models.materials.map(m=>new T.MeshBasicMaterial({name:m.name}));
const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),keys=['pelvis','chest','footL','footR','handL','handR'];
async function bind(adminEarlyPressureReview){
 const rig=loader.meshBuilder.build(models,''),player=new T.Group(),carrier=new T.Group();
 player.add(carrier);carrier.add(rig);player.scale.setScalar(.9);carrier.scale.setScalar(.14);player.updateMatrixWorld(true);
 const terrain={offset:0,tilt:0};
 const {mapping}=resolveDanceSkeleton(rig);
 const pose=await createDancePose(T,{id:'arrest2',characterId:'felix',original:rig,parent:player,
  groundHeightAt:(x,z)=>terrain.offset+terrain.tilt*x,adminEarlyPressureReview});
 function read(){
  player.updateMatrixWorld(true);
  return Object.fromEntries(Object.entries(mapping).map(([k,n])=>[k,{
   p:n.getWorldPosition(V()).toArray(),q:n.getWorldQuaternion(Q()).toArray(),
  }]));
 }
 function close(){pose.dispose();rig.skeleton.dispose();rig.geometry.dispose();}
 return {pose,terrain,read,close};
}

const unauthorized=await bind(true);
assert.equal(unauthorized.pose.localQaPressureStats??null,null);
unauthorized.close();auth=true;
const stock=await bind(false);assert.equal(stock.pose.localQaPressureStats??null,null);
const defaultAuthorized=await bind(false);assert.equal(defaultAuthorized.pose.localQaPressureStats??null,null);defaultAuthorized.close();
window.location.search='';const noQuery=await bind(true);assert.equal(noQuery.pose.localQaPressureStats??null,null);noQuery.close();window.location.search='?admin=1';
window.parent.location.origin='https://different.invalid';const cross=await bind(true);assert.equal(cross.pose.localQaPressureStats??null,null);cross.close();window.parent.location.origin=origin;
const candidate=await bind(true);assert(candidate.pose.localQaPressureStats,'authenticated opt-in must install candidate');
const rows=[];
let outside=0,hand=0;let worst=null;const misc=[];
for(let i=0;i<=1000;i++){
 stock.pose.apply(i/60);candidate.pose.apply(i/60);
 const a=stock.read(),b=candidate.read();
 if(i>=330&&i<=390)rows.push({i,stock:a.pelvis.p[1],candidate:b.pelvis.p[1]});
 if(i<294||i>430){let d=0;for(const k of Object.keys(a)){const m=V().fromArray(a[k].p).distanceTo(V().fromArray(b[k].p));d=Math.max(d,m);if(m>outside){outside=m;worst={i,k,m,a:a[k].p,b:b[k].p};}}if(d>1e-7)misc.push({i,d});}
 if(i>=294&&i<=430)for(const k of ['handL','handR'])hand=Math.max(hand,Q().fromArray(a[k].q).angleTo(Q().fromArray(b[k].q)));
}
const summarize=k=>{const y=rows.map(r=>r[k]);return {rangeCm:(Math.max(...y)-Math.min(...y))*100,peakS:rows[y.indexOf(Math.max(...y))].i/60};};
const output={stats:candidate.pose.localQaPressureStats,stock:summarize('stock'),candidate:summarize('candidate'),outside,hand,worst,outsideChanged:misc.length,changes:misc.slice(0,10)};
console.log(JSON.stringify(output));
assert(outside<1e-7,'outside phrase must match by playback');
assert(hand<1e-6,'hands must not change');
assert(Math.abs(output.candidate.peakS-6.10)<.016&&output.candidate.rangeCm<output.stock.rangeCm,'rhythm/gain failure');
stock.close();candidate.close();
