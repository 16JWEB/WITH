import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
import * as official from '../world/retarget-test/itsme-rotation-admin.mjs';
import * as prior from '../world/retarget-test/itsme-rotation-test-473.mjs';
import * as test from '../world/retarget-test/itsme-rotation-test-474.mjs';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const root=new URL('../world/assets/motion/',import.meta.url),sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
let request=[];globalThis.fetch=async url=>{const u=new URL(url);u.search='';request.push(u.pathname);return new Response(await fs.readFile(fileURLToPath(u)));};
assert.equal(WORLD_VERSION.admin,'4.74');assert.equal(WORLD_VERSION.release,'2.86');assert.deepEqual(test.tracks,official.tracks);assert.deepEqual(test.shopPlans,official.shopPlans);
const patchBytes=await fs.readFile(new URL('itsme-test-474/jump-air-sparse-f32.json',root));assert.equal(sha(patchBytes),'ef9c22d04d0c0aad7350db1ad243113ac605e157f21e958743b0b7db1b50da49');const patch=JSON.parse(patchBytes);test.validateJumpScalarPatch(patch);
for(const mutate of [x=>{x.F={}},x=>{x.A['3483'].air_f32=.9},x=>{x.A['3483'].root_y_f32=Infinity},x=>{x.A['3483'].flat_u8=[0,256]},x=>{x.A['3483'].q=[]},x=>{x.A['03483']=x.A['3483'];delete x.A['3483']}]){const v=structuredClone(patch);mutate(v);assert.throws(()=>test.validateJumpScalarPatch(v));}
for(const r of 'ABCDE'){
 const raw=buf(await fs.readFile(new URL('itsme-connected/'+r+'.rotation',root)));let base=raw;
 for(const ver of [471,472,473]){const d=buf(await fs.readFile(new URL('itsme-test-'+ver+'/'+r+'.qdelta',root)));base=prior.applyCanonicalDelta(base,d,new DataView(d).getUint32(8,true));}
 const baseSha=sha(base),out=test.applyJumpScalarPatch(base,r,patch);assert.equal(sha(base),baseSha);assert.equal(out.byteLength,base.byteLength);assert.notEqual(sha(out),baseSha);
 const a=new Uint8Array(base),b=new Uint8Array(out);assert.deepEqual(a.subarray(0,848),b.subarray(0,848));const frames=new Set(Object.keys(patch[r]).map(Number));let changed=0;
 for(let f=0;f<4182;f++){
  const p=848+442*f;if(!frames.has(f)){assert.deepEqual(a.subarray(p,p+442),b.subarray(p,p+442));continue;}
  assert.deepEqual(a.subarray(p,p+420),b.subarray(p,p+420));assert.deepEqual(a.subarray(p+424,p+428),b.subarray(p+424,p+428));assert.deepEqual(a.subarray(p+434,p+442),b.subarray(p+434,p+442));
  const v=new DataView(out),x=patch[r][f];assert.equal(v.getFloat32(p+420,true),x.root_y_f32);assert.equal(v.getFloat32(p+428,true),x.air_f32);assert.deepEqual([v.getUint8(p+432),v.getUint8(p+433)],x.flat_u8);changed++;
 }
 assert.equal(changed,frames.size);
 request=[];const old=await prior.motion('itsme-hands-'+r);assert.ok(!request.some(x=>x.includes('itsme-test-474')));const clip=await test.motion('itsme-hands-'+r);assert.equal(clip.n,4182);assert.equal(clip.fps,30);assert.equal(clip.n/clip.fps,139.4);assert.deepEqual(clip.clavicle,old.clavicle);
 for(let f=0;f<4182;f++){const x=old.sample(f),y=clip.sample(f);assert.deepEqual(x.q,y.q);assert.equal(x.root[0],y.root[0]);assert.equal(x.root[2],y.root[2]);assert.deepEqual(x.face,y.face);if(!frames.has(f))assert.deepEqual(x,y);}
 console.log(r,'source scalar records',changed,'combined SHA',sha(out),'all q, root XZ, face and unrelated bytes protected');
}
assert.equal(test.approvedTestRevision,'4.74');console.log('Exact source jump scalar validation, prior ILY q intact, official catalog isolation, 139.4s validated.');
