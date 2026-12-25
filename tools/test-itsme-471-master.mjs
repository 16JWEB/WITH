import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
import * as official from '../world/retarget-test/itsme-rotation-admin.mjs';
import * as test from '../world/retarget-test/itsme-rotation-test-471.mjs';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const root=new URL('../world/assets/motion/',import.meta.url),sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
let request=[];globalThis.fetch=async url=>{const u=new URL(url);u.search='';request.push(u.pathname);return new Response(await fs.readFile(fileURLToPath(u)));};
assert.equal(WORLD_VERSION.admin,'4.71');assert.equal(WORLD_VERSION.release,'2.86');assert.deepEqual(test.tracks,official.tracks);assert.deepEqual(test.shopPlans,official.shopPlans);
for(const r of 'ABCDE'){
 const base=buf(await fs.readFile(new URL('itsme-connected/'+r+'.rotation',root))),delta=buf(await fs.readFile(new URL('itsme-test-471/'+r+'.qdelta',root))),count=new DataView(delta).getUint32(8,true),originalSha=sha(base);
 const patched=test.applyCanonicalDelta(base,delta,count);
 assert.equal(sha(base),originalSha);assert.equal(patched.byteLength,base.byteLength);assert.notEqual(sha(patched),originalSha);
 const a=new Uint8Array(base),b=new Uint8Array(patched);assert.deepEqual(a.subarray(0,848),b.subarray(0,848));
 const frames=new Set();let n=0;const dd=new DataView(delta);for(let k=0;k<count;k++)frames.add(dd.getUint16(12+11*k,true));
 for(let f=0;f<4182;f++){let p=848+442*f;assert.deepEqual(a.subarray(p+416,p+442),b.subarray(p+416,p+442));if(!frames.has(f))assert.deepEqual(a.subarray(p,p+442),b.subarray(p,p+442));for(let j=0;j<52;j++)if(a.subarray(p+j*8,p+j*8+8).some((v,k)=>v!==b[p+j*8+k]))n++;}
 assert.equal(n,count);assert.throws(()=>test.applyCanonicalDelta(base,delta,count+1));let corrupt=delta.slice(0);new DataView(corrupt).setUint8(14,52);assert.throws(()=>test.applyCanonicalDelta(base,corrupt,count));
 request=[];const old=await official.motion('itsme-hands-'+r);assert.ok(!request.some(x=>x.includes('itsme-test-471')));const x=await test.motion('itsme-hands-'+r);assert.equal(x.n,4182);assert.equal(x.fps,30);assert.equal(x.n/x.fps,139.4);assert.deepEqual(x.clavicle,old.clavicle);
 for(const f of [0,93,179,669,1380,1898,4181])assert.deepEqual({...x.sample(f),q:null},{...old.sample(f),q:null});
 assert.deepEqual(x.sample(4181),old.sample(4181));assert.ok(request.some(s=>s.includes('/itsme-test-471/'+r+'.qdelta')));
 console.log(r,'canonical records',count,'combined SHA',sha(patched),'unchanged ancillary and protected frames');
}
console.log('Official and test catalog isolation, 139.4s timing, exact sparse canonical decoder validated.');
