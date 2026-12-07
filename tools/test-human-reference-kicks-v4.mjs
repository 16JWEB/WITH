import * as T from 'three';import assert from 'node:assert/strict';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {KICKS,sampleKick} from '../world/human-reference-kicks-v4-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig;
const pos=n=>r.bones[n].getWorldPosition(new T.Vector3());
const capture=()=>r.skeleton.bones.flatMap(b=>b.quaternion.toArray());
const stats=[];
try{
 for(let j=0;j<2;j++){
 const k=KICKS[j];let changed=0,maxDrift=0,peak=-Infinity,low=Infinity,maxLift=0;
 const start=Math.ceil(k[0][0]*120),end=Math.floor(k.at(-1)[0]*120);
 for(let i=start;i<=end;i++){
 const t=i/120;p.apply(t,'v4hands');const a=pos('footL'),root=p.target.group.position.clone(),q=r.bones.thighR.quaternion.clone();
 const b=p.apply(t,'v4kicks'),z=pos('footL');z.y-=p.target.group.position.y-root.y;
 maxDrift=Math.max(maxDrift,a.distanceTo(z));peak=Math.max(peak,pos('footR').y-pos('pelvis').y);
 if(q.angleTo(r.bones.thighR.quaternion)>1e-4)changed++;
 low=Math.min(low,b.low);maxLift=Math.max(maxLift,b.lift);
 assert(r.skeleton.boneMatrices.every(Number.isFinite));
 }
 assert(changed>10,'kick '+j+' must actually change');assert(maxDrift<.0011);assert(peak>.25,'high kick retained');assert(low>=-1e-6);
 stats.push({kick:j+1,changed,maxDrift,peak,low,maxLift});
 }
 for(const t of [0,4,8,11,14,16]){assert.equal(sampleKick(t),null);p.apply(t,'v4hands');const a=capture();p.apply(t,'v4kicks');assert.deepEqual(capture(),a);}
 p.apply(6.55,'v4kicks');const a=capture();p.apply(16,'v4kicks');p.apply(6.55,'v4kicks');assert.deepEqual(capture(),a);
 assert(KICKS[0][5][2]>KICKS[1][5][2]);
 console.log(JSON.stringify(stats));
}finally{p.dispose();}
