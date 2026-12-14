import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import * as T from 'three';
import {validateArrestUpperBody,bindArrestUpperBody,loadArrestUpperBody} from '../world/arrest2-upper-body-review.mjs';
const dir='world/assets/motion/';
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(dir+p)).digest('hex');
assert.equal(await loadArrestUpperBody('leni'),null,'Public runtime must not load review data');
const candidate='arrest-v006-upper-body-candidate.json',original='arrest-v005-upper-body-original.json';
if(!fs.existsSync(dir+candidate)){
 console.log('Upper-body asset not uploaded: only runtime-only V006 is available; integration gate not evaluated');
}else{
 assert.equal(sha(candidate),'0fb9d2a2785e1026fec66bd1bdd46cfe632f0ef5e2d08e0ff6298c5829c19044');
 assert.equal(sha(original),'5f2a5fe414de0e3aa796fc3c863ca1b1875df86daa90e8cd522e0d9073ca0bce');
 const p=validateArrestUpperBody(JSON.parse(fs.readFileSync(dir+candidate,'utf8')));
 for(const id of ['leni','usagi']){
  const rig=new T.Group(),limbs=[],bones=[];
  for(const side of ['右','左']){
   const arm={bones:['腕','ひじ','手首'].map(name=>{const b=new T.Bone();b.name=side+name;bones.push(b);return b;})};
   limbs.push({arm});rig.add(arm.bones[0]);arm.bones[0].add(arm.bones[1]);arm.bones[1].add(arm.bones[2]);
  }
  rig.skeleton={bones,update(){}};
  const correction=bindArrestUpperBody(T,rig,limbs,id,p);
  for(let f=0;f<2472;f++){
   correction.apply(f/60);
   const after=bones.map(b=>b.quaternion.clone());
   correction.apply(f/60);
   bones.forEach((b,i)=>assert(b.quaternion.angleTo(after[i])<1e-6,'Repeated pose drift'));
   correction.clear();bones.forEach(b=>assert(b.quaternion.angleTo(new T.Quaternion())<1e-6,'Baseline not restored'));
  }
 }
 console.log('Upper-body asset hashes, both arm maps, 2472-frame replay/reset and public isolation passed');
}
