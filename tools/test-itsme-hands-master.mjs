import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import * as m from '../world/retarget-test/itsme-rotation-admin.mjs';

const root=new URL('../world/assets/motion/',import.meta.url);
const expected={A:'c87d7f401eeaec8b8971f4e52cf0e6438e27326101a272b231879cc75bf9dd68',B:'b83cccf91830935cb92a6546b6081ad30b71d65bbb8362bb3ce1b1347af3e7cc',C:'cb9753cf2e8e5275d80a606890d0f245bb9f6393e7407a24aa2cf3be09587ac8',D:'191bcf3a8a6420add252da9adfd9af81b7e7375b8068819834b85b6cdce643a3',E:'bcfce35734f6fecce8838cb9ca4cac5ca86f5a148bb44f2cc4d9cd49709c0a3f'};
const sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
let fetches=[],bytes=0;
globalThis.fetch=async url=>{
 const u=new URL(url);u.search='';fetches.push(u.href);
 return new Response(await fs.readFile(fileURLToPath(u)));
};
assert.equal(m.variants.length,2);
const [v2,v22]=m.variants;
assert.equal(v2.rowId,'itsme-new');assert.equal(v22.rowId,'itsme-hands');
assert.equal(Object.keys(m.tracks).length,10);
assert.deepEqual(v22.planRoles(['E','C','A']).offsets,v2.planRoles(['E','C','A']).offsets);
assert.deepEqual(v22.planRoles(['E','C','A']).roles,['itsme-hands-E','itsme-hands-C','itsme-hands-A']);
assert.equal(v22.planRoles(['A','A']),null);
assert.equal(Object.keys(v22.shopPlans).length,Object.keys(v2.shopPlans).length);
for(const role of 'ABCDE'){
 const old=buffer(await fs.readFile(new URL('itsme-new/'+role+'.rotation',root)));
 const delta=buffer(await fs.readFile(new URL('itsme-hands/'+role+'.hands',root)));
 bytes+=delta.byteLength;const n=new DataView(delta).getUint32(8,true);
 const oldHash=sha(old),combined=m.applyHandDelta(old,delta,n);
 assert.equal(sha(combined),expected[role]);assert.equal(sha(old),oldHash);
 // Entire header + 22 body rotations + root/air/flat/face fields unchanged.
 const a=new Uint8Array(old),b=new Uint8Array(combined);
 assert.deepEqual(a.subarray(0,848),b.subarray(0,848));
 for(let f=0;f<4182;f++){const p=848+f*442;assert.deepEqual(a.subarray(p,p+176),b.subarray(p,p+176));assert.deepEqual(a.subarray(p+416,p+442),b.subarray(p+416,p+442));}
 const broken=delta.slice(0);new DataView(broken).setUint8(14,2);assert.throws(()=>m.applyHandDelta(old,broken,n));
 assert.throws(()=>m.applyHandDelta(old,delta,n+1));
 assert.equal(m.tracks['itsme-new-'+role].audio,m.tracks['itsme-hands-'+role].audio);
 assert.equal(m.tracks['itsme-new-'+role].duration,m.tracks['itsme-hands-'+role].duration);
 const [first,second]=await Promise.all([m.motion('itsme-new-'+role),m.motion('itsme-hands-'+role)]);
 const candidate=buffer(await fs.readFile(new URL('itsme-connected/'+role+'.rotation',root)));
 const extra=JSON.parse(await fs.readFile(new URL('itsme-connected/'+role+'.clavicle.json',root),'utf8'));
 assert.equal(first.n,4182);assert.equal(second.n,4182);assert.equal(first.fps,30);assert.equal(second.fps,30);
 assert.equal(candidate.byteLength,combined.byteLength);
 const canon=new Uint8Array(candidate);
 const approved=await fs.readFile(new URL('itsme-connected/'+role+'.rotation',root));
 assert.deepEqual(canon.subarray(848+690*442),new Uint8Array(combined).subarray(848+690*442));
 assert.ok(Object.keys(second.clavicle).length>100);
 assert.deepEqual(second.clavicle,extra);
 for(const frame of [690,1186,2416,3479,4181]){
  const a=first.sample(frame),b=second.sample(frame);
  const p=848+frame*442;assert.deepEqual(canon.subarray(p,p+442),new Uint8Array(combined).subarray(p,p+442));
  assert.deepEqual({...a,q:null},{...b,q:null});
 }
 const prev=fetches.length;assert.equal(await m.motion('itsme-new-'+role),first);assert.equal(await m.motion('itsme-hands-'+role),second);assert.equal(fetches.length,prev);
 console.log(role,n,'delta records verified, exact QA hash preserved');
}
assert.equal(fetches.filter(s=>s.endsWith('.rotation')).length,10);
assert.equal(fetches.filter(s=>s.endsWith('.hands')).length,0);
assert.equal(fetches.filter(s=>s.endsWith('.clavicle.json')).length,5);
console.log('V2-2 verified all 5 roles, non-finger data immutable, exact shared audio, legacy delta preserved, total legacy delta bytes',bytes);
