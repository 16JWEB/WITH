import * as T from 'three';
import assert from 'node:assert/strict';
import {createBeatRebuildV4} from '../world/beat-rebuild-v4-admin.js';
import {createReferenceLower,sampleLower} from '../world/human-reference-lower-v4-admin.js';
const pair=createBeatRebuildV4(T).createPair(),r=pair.b,lower=createReferenceLower(T);
const pos=n=>r.bones[n].getWorldPosition(new T.Vector3());
let accepted=0,drift=0,drop=0;
try{
 for(let i=0;i<=360;i++){
  const t=7.4+i/120;pair.apply(t,'next');
  const before=['L','R'].map(s=>pos('foot'+s)),root=r.group.position.clone();
  const a=lower.apply(r,t);
  assert(r.skeleton.boneMatrices.every(Number.isFinite));
  if(a.applied){accepted++;drift=Math.max(drift,...before.map((p,j)=>p.distanceTo(pos('foot'+['L','R'][j]))));drop=Math.max(drop,root.y-r.group.position.y);}
  else assert(root.distanceTo(r.group.position)<1e-8);
 }
 assert(accepted>30,'meaningful accepted corrections');assert(drift<.001);assert(drop>.012);
 assert.deepEqual(sampleLower(0),[0,0,0]);assert.deepEqual(sampleLower(16),[0,0,0]);
 const capture=()=>r.skeleton.bones.flatMap(b=>b.quaternion.toArray()).concat(r.group.position.toArray());
 pair.apply(9,'next');lower.apply(r,9);const a=capture();pair.apply(16,'next');lower.apply(r,16);pair.apply(9,'next');lower.apply(r,9);assert.deepEqual(capture(),a);
 console.log(JSON.stringify({accepted,samples:361,drift,drop,deterministic:true}));
}finally{pair.dispose();}
