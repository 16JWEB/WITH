import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {SHARED_DANCE_MASTERS} from '../world/shared-dance-masters.mjs';
import {readMaster} from './sync-dance-masters.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'with-master-sync-test-'));
const sources=['tools/sync-dance-masters.mjs','world/dance-master-integrity.mjs','world/shared-dance-masters.mjs','world/shared-dance-retarget.mjs','world/dance-motion-catalog.mjs','world/arrest2-source-metadata.mjs','world/duet-motion-catalog.mjs'];
for(const e of Object.values(SHARED_DANCE_MASTERS))for(const asset of [e.motion,e.support].filter(Boolean))sources.push('world/'+asset.replace(/^\.\//,'').split('?')[0]);
for(const file of sources){const out=path.join(temp,file);await fs.mkdir(path.dirname(out),{recursive:true});await fs.copyFile(path.join(root,file),out);}
const cli=path.join(temp,sources[0]);
const run=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,...args],{encoding:'utf8'}));
const blocked=(...args)=>{const x=spawnSync(process.execPath,[cli,...args],{encoding:'utf8'});assert.equal(x.status,1,x.stdout);return JSON.parse(x.stderr);};
const slot=(j,k,f)=>12+(210*f+3*j+k)*2;
const expected=run('--verify');
assert.deepEqual(Object.keys(expected.dances),['firestarter','arrest2','duet-a','duet-b']);
const A=await readMaster('duet-a'), input=path.join(temp,'candidate.motion');
const sample=[...Array(A.clip.count).keys()].find(f=>{if(f<50||f>A.clip.count-16)return false;for(let k=f-6;k<=f+6;k++)if(A.support[8+3*k]<160||A.support[8+3*k+2])return false;return true;});
assert(Number.isInteger(sample),'Need a baseline planted A foot');
const candidate=Buffer.from(A.data);
for(let f=sample-2;f<=sample+2;f++)for(const j of [13,15,16,17]){const i=slot(j,1,f);candidate.writeInt16LE(candidate.readInt16LE(i)+2500,i);}
await fs.writeFile(input,candidate);
const approved=run('--id','duet-a','--candidate',input);assert.equal(approved.status,'dry-run');assert(approved.refreshed.length>0);
assert.deepEqual(run('--verify'),expected,'dry run must not write');
run('--id','duet-a','--candidate',input,'--apply');
const after=run('--verify');
assert.notEqual(after.dances['duet-a'].motionSHA256,expected.dances['duet-a'].motionSHA256);
assert.notEqual(after.dances['duet-a'].supportSHA256,expected.dances['duet-a'].supportSHA256);
for(const id of ['firestarter','duet-b','arrest2'])assert.deepEqual(after.dances[id],expected.dances[id]);

// Exercise the actual shared loader against the updated fixture: all consumers
// get the same decoded bytes; deliberate cross-revision support is rejected.
const requests=[];
const repoFetch=globalThis.fetch;
globalThis.fetch=async input=>{
 const url=new URL(input);requests.push(url);
 const raw=new URL(url);raw.search='';return new Response(await fs.readFile(raw));
};
const updatedUrl=new URL('file:///'+path.join(temp,'world/shared-dance-masters.mjs').replaceAll('\\','/'));
const {loadDanceMaster}=await import(updatedUrl);
const both=await Promise.all([loadDanceMaster('duet-a'),loadDanceMaster('duet-a')]);
assert.equal(both[0],both[1]);assert.equal(requests.length,2);
assert.equal(requests[0].searchParams.get('master'),after.dances['duet-a'].motionSHA256);
assert.equal(new Uint8Array(both[0].support)[8+sample*3],0);
globalThis.fetch=async input=>{
 const raw=new URL(input);raw.search='';
 return new Response(raw.pathname.endsWith('support.bin')?A.support:await fs.readFile(raw));
};
const other=await import(updatedUrl.href+'?wrong-support=1');await assert.rejects(()=>other.loadDanceMaster('duet-a'),/revision mismatch/);
globalThis.fetch=repoFetch;

const B=await readMaster('duet-b'), conflict=Buffer.from(B.data);
const i=slot(13,1,Math.round(9.12*B.clip.fps));conflict.writeInt16LE(conflict.readInt16LE(i)+170,i);await fs.writeFile(input,conflict);
const result=blocked('--id','duet-b','--candidate',input,'--apply');
assert.match(result.error,/Authored cue conflict/);assert.equal(result.report.conflicts[0].id,'Neon B retreat support');
assert.deepEqual(run('--verify'),after,'conflict must leave files intact');
const retimed=Buffer.from(B.data);retimed.writeUInt16LE(30,8);await fs.writeFile(input,retimed);
assert.match(blocked('--id','duet-b','--candidate',input,'--apply').error,/Timeline changes/);
assert.deepEqual(run('--verify'),after);
console.log(JSON.stringify({pass:true,baselineDances:Object.keys(after.dances),editFrame:sample,contactChanged:approved.refreshed,sourceFetches:requests.length,samePromiseResult:true,guards:['cross-revision support','authored cue','retiming'],fixture:temp}));
