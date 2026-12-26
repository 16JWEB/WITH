import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import * as prior from '../world/retarget-test/itsme-rotation-final-475.mjs';
import * as final from '../world/retarget-test/itsme-rotation-final-478.mjs';
import {decodeRotationMaster} from '../world/retarget-test/rotation-master.mjs';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const root=new URL('../world/assets/motion/',import.meta.url),sha=b=>createHash('sha256').update(Buffer.from(b)).digest('hex'),buf=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),read=async f=>buf(await fs.readFile(new URL(f,root)));
globalThis.fetch=async url=>{const u=new URL(url);u.search='';return new Response(await fs.readFile(fileURLToPath(u)));};
assert.deepEqual(WORLD_VERSION,{admin:'4.78',release:'2.90'});assert.equal(final.variants.length,1);assert.equal(final.variants[0].rowId,'itsme-hands');assert.equal(final.variants[0].title,'\uC787\uCE20\uBBF8');
const jump=JSON.parse(await fs.readFile(new URL('itsme-test-474/jump-air-sparse-f32.json',root)));
for(const r of 'ABCDE'){
 let base=await read('itsme-connected/'+r+'.rotation');
 for(const ver of [471,472,473]){const d=await read('itsme-test-'+ver+'/'+r+'.qdelta');base=prior.applyCanonicalDelta(base,d,new DataView(d).getUint32(8,true));}
 base=prior.applyJumpScalarPatch(base,r,jump);const delta=await read('itsme-final-475/'+r+'.qdelta');base=prior.applyCanonicalDelta(base,delta,new DataView(delta).getUint32(8,true));
 const baseSha=sha(base),q=await read('itsme-final-478/'+r+'.qdelta'),s=await read('itsme-final-478/'+r+'.sdelta'),dq=new DataView(q),ds=new DataView(s),qc=dq.getUint32(8,true),sc=ds.getUint32(8,true),inter=final.applyCanonicalDelta(base,q,qc),out=final.applyApprovedScalarDelta(inter,s,r,sc);
 assert.equal(sha(base),baseSha);
 const allowed=new Set(),frames=new Set(),qframes=new Set(),offset=[416,420,424,428,432,433];
 for(let i=0;i<qc;i++){const f=dq.getUint16(12+i*11,true),j=dq.getUint8(14+i*11),pos=848+442*f+8*j;assert(f>=3839&&f<=3917&&j<52);frames.add(f);qframes.add(f);for(let k=0;k<8;k++)allowed.add(pos+k);}
 for(let i=0;i<sc;i++){const f=ds.getUint16(12+i*7,true),field=ds.getUint8(14+i*7),pos=848+442*f+offset[field];frames.add(f);for(let k=0;k<(field>=4?1:4);k++)allowed.add(pos+k);}
 const a=new Uint8Array(base),b=new Uint8Array(out);for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.ok(allowed.has(i),r+' changed protected byte '+i);
 const old=await prior.motion('itsme-hands-'+r),x=await final.motion('itsme-hands-'+r),alias=await final.motion('itsme-new-'+r),expected=decodeRotationMaster(out);
 assert.equal(x.n,4182);assert.equal(x.fps,30);assert.equal(x.n/x.fps,139.4);assert.deepEqual(x.clavicle,old.clavicle);
 for(let f=0;f<4182;f++){const o=old.sample(f),v=x.sample(f),w=alias.sample(f);assert.deepEqual(v,w);assert.deepEqual(v,expected.sample(f));if(!frames.has(f))assert.deepEqual(o,v);if(!qframes.has(f))assert.deepEqual(o.q,v.q);}
 assert.throws(()=>final.applyApprovedScalarDelta(base,s,r,sc+1));console.log(r,qc,'q',sc,'scalar',sha(out),'all 4182 exact');
}
console.log('PASS exact final all roles, approved only byte domains and aliases / 139.4s');
