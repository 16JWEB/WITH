import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
import * as prior from '../world/retarget-test/itsme-rotation-test-474.mjs';
import * as final from '../world/retarget-test/itsme-rotation-final-475.mjs';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const root=new URL('../world/assets/motion/',import.meta.url),sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
let request=[];globalThis.fetch=async url=>{const u=new URL(url);u.search='';request.push(u.pathname);return new Response(await fs.readFile(fileURLToPath(u)));};
assert.equal(WORLD_VERSION.admin,'4.75');assert.equal(WORLD_VERSION.release,'2.87');assert.equal(final.variants.length,1);assert.equal(final.variants[0].rowId,'itsme-hands');assert.equal(final.variants[0].title,'잇츠미');assert.equal(Object.keys(final.tracks).length,10);
const jump=JSON.parse(await fs.readFile(new URL('itsme-test-474/jump-air-sparse-f32.json',root)));
for(const r of 'ABCDE'){
 const raw=buf(await fs.readFile(new URL('itsme-connected/'+r+'.rotation',root)));let base=raw;
 for(const ver of [471,472,473]){const d=buf(await fs.readFile(new URL('itsme-test-'+ver+'/'+r+'.qdelta',root)));base=prior.applyCanonicalDelta(base,d,new DataView(d).getUint32(8,true));}
 base=prior.applyJumpScalarPatch(base,r,jump);const delta=buf(await fs.readFile(new URL('itsme-final-475/'+r+'.qdelta',root))),count=new DataView(delta).getUint32(8,true),baseSha=sha(base),out=final.applyCanonicalDelta(base,delta,count);
 assert.equal(sha(base),baseSha);assert.equal(out.byteLength,base.byteLength);const a=new Uint8Array(base),b=new Uint8Array(out);assert.deepEqual(a.subarray(0,848),b.subarray(0,848));const frames=new Set(),dd=new DataView(delta);for(let k=0;k<count;k++){let f=dd.getUint16(12+11*k,true),j=dd.getUint8(14+11*k);assert.ok((r==='B'&&f>=2437&&f<=2549&&j>=16)||(f>=3670&&f<4182&&j>=22));frames.add(f);}
 for(let f=0;f<4182;f++){const p=848+442*f;assert.deepEqual(a.subarray(p+416,p+442),b.subarray(p+416,p+442));if(!frames.has(f))assert.deepEqual(a.subarray(p,p+442),b.subarray(p,p+442));}
 const old=await prior.motion('itsme-hands-'+r),x=await final.motion('itsme-hands-'+r),alias=await final.motion('itsme-new-'+r);assert.equal(x.n,4182);assert.equal(x.fps,30);assert.equal(x.n/x.fps,139.4);assert.deepEqual(x.clavicle,old.clavicle);
 assert.equal(final.tracks['itsme-hands-'+r].name,'잇츠미 '+r);assert.equal(final.tracks['itsme-new-'+r].name,'잇츠미 '+r);
 for(let f=0;f<4182;f++){const o=old.sample(f),v=x.sample(f),w=alias.sample(f);assert.deepEqual(v,w);assert.deepEqual({...o,q:null},{...v,q:null});if(!frames.has(f))assert.deepEqual(o,v);}
 assert.ok(request.some(s=>s.includes('/itsme-final-475/'+r+'.qdelta')));console.log(r,'new records',count,'combined SHA',sha(out),'legacy saved ID alias same final master');
}
console.log('Single visible 잇츠미 variant, all five roles 139.4s, protected q/root/air/flat/face and prior approved changes exact.');
