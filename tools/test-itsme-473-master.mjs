import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
import * as official from '../world/retarget-test/itsme-rotation-admin.mjs';
import * as prior from '../world/retarget-test/itsme-rotation-test-471.mjs';
import * as prev472 from '../world/retarget-test/itsme-rotation-test-472.mjs';
import * as test from '../world/retarget-test/itsme-rotation-test-473.mjs';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const root=new URL('../world/assets/motion/',import.meta.url),sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
let request=[];globalThis.fetch=async url=>{const u=new URL(url);u.search='';request.push(u.pathname);return new Response(await fs.readFile(fileURLToPath(u)));};
assert.equal(WORLD_VERSION.admin,'4.73');assert.equal(WORLD_VERSION.release,'2.86');assert.deepEqual(test.tracks,official.tracks);assert.deepEqual(test.shopPlans,official.shopPlans);
for(const r of 'ABCDE'){
 const raw=buf(await fs.readFile(new URL('itsme-connected/'+r+'.rotation',root))),prevDelta=buf(await fs.readFile(new URL('itsme-test-471/'+r+'.qdelta',root))),oldCount=new DataView(prevDelta).getUint32(8,true);
 const base471=prior.applyCanonicalDelta(raw,prevDelta,oldCount),delta472=buf(await fs.readFile(new URL('itsme-test-472/'+r+'.qdelta',root))),count472=new DataView(delta472).getUint32(8,true),base=prev472.applyCanonicalDelta(base471,delta472,count472),delta=buf(await fs.readFile(new URL('itsme-test-473/'+r+'.qdelta',root))),count=new DataView(delta).getUint32(8,true),baseSha=sha(base);
 const patched=test.applyCanonicalDelta(base,delta,count);
 assert.equal(sha(base),baseSha);assert.equal(patched.byteLength,base.byteLength);assert.notEqual(sha(patched),baseSha);
 const a=new Uint8Array(base),b=new Uint8Array(patched);assert.deepEqual(a.subarray(0,848),b.subarray(0,848));
 const frames=new Set(),keys=new Set();let n=0;const dd=new DataView(delta);for(let k=0;k<count;k++){let f=dd.getUint16(12+11*k,true),j=dd.getUint8(14+11*k);assert.ok(f>=3202&&f<=3660&&j>=16);frames.add(f);keys.add(f*52+j);}
 const pd=new DataView(prevDelta);for(let i=0;i<oldCount;i++){let f=pd.getUint16(12+i*11,true),j=pd.getUint8(14+i*11);assert.ok(!keys.has(f*52+j));} const p2=new DataView(delta472);for(let i=0;i<count472;i++){let f=p2.getUint16(12+i*11,true),j=p2.getUint8(14+i*11);assert.ok(!keys.has(f*52+j));}
 for(let f=0;f<4182;f++){let p=848+442*f;assert.deepEqual(a.subarray(p+416,p+442),b.subarray(p+416,p+442));if(!frames.has(f))assert.deepEqual(a.subarray(p,p+442),b.subarray(p,p+442));for(let j=0;j<52;j++)if(a.subarray(p+j*8,p+j*8+8).some((v,k)=>v!==b[p+j*8+k]))n++;}
 assert.equal(n,count);assert.throws(()=>test.applyCanonicalDelta(base,delta,count+1));let corrupt=delta.slice(0);new DataView(corrupt).setUint8(14,52);assert.throws(()=>test.applyCanonicalDelta(base,corrupt,count));
 request=[];const old=await prev472.motion('itsme-hands-'+r);assert.ok(!request.some(x=>x.includes('itsme-test-473')));const x=await test.motion('itsme-hands-'+r);assert.equal(x.n,4182);assert.equal(x.fps,30);assert.equal(x.n/x.fps,139.4);assert.deepEqual(x.clavicle,old.clavicle);
 for(const f of [0,93,179,669,1380,1897,2262,3190,3661,4181])assert.deepEqual(x.sample(f),old.sample(f));
 assert.ok(request.some(s=>s.includes('/itsme-test-473/'+r+'.qdelta')));console.log(r,'new records',count,'full combined SHA',sha(patched),'4.71 and 4.72 preserved');
}
console.log('Official/test catalog isolation, exact 4.71+4.72 deltas, 139.4s and 4.73 extension validated.');
