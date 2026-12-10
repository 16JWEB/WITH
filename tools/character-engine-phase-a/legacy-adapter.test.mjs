import {legacyAdapter} from './legacy-adapter.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {defs} from '../../world/master-motion-admin.js';
import assert from 'node:assert/strict';
let checks=0;
const check=(v,msg)=>{assert.ok(v,msg);checks++;};
const near=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-8);
const qnear=(a,b)=>Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))>1-1e-9;
const human=createProfile('male');
const extended=Object.fromEntries(Object.entries(defs).map(([n,j])=>[n,{...j,offset:[...j.offset]}]));
for(const s of ['L','R']){
 extended['scapula'+s]={parent:'clavicle'+s,offset:[0,0,0]};
 extended['upperArm'+s].parent='scapula'+s;
}
const nonidentity=JSON.parse(JSON.stringify(extended));
nonidentity.clavicleL.rest=[.2,.3,.1,Math.sqrt(.86)];
for(const d of [defs,extended,nonidentity])for(const policy of ['preserve-geometry-swap-labels','reflect-x-preserve-labels']){
 const a=legacyAdapter(d,human,policy),mirror=policy.startsWith('reflect');
 const map=n=>!mirror&&/[LR]$/.test(n)?n.slice(0,-1)+(n.endsWith('L')?'R':'L'):n;
 const original=createSkeleton({schema:'WITH_SKELETON_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',joints:Object.entries(d).map(([id,j])=>({id,...j}))});
 const target=createSkeleton(a.definition);
 check(a.definition.joints.length===67,'core count');check(a.inserted.length===67-Object.keys(d).length,'inserted scapula');
 for(const profile of ['male','female','usagi']){
 const p=new Map(createProfile(profile).joints.map(j=>[j.id,j.parent]));
 for(const j of a.definition.joints)check(p.get(j.id)===j.parent,'semantic topology '+profile);
 }
 for(let i=0;i<36;i++){
 const t=i*Math.PI/36,axis=[1/Math.sqrt(3),1/Math.sqrt(3),1/Math.sqrt(3)],q=[...axis.map(x=>x*Math.sin(t)),Math.cos(t)],pose={root:q,upperArmL:q,forearmR:q,thighR:q,index2L:q},r=[.3,.2,-.4];
 const converted=a.toCanonicalPose(pose),roundtrip=a.toLegacyPose(converted),u=original.forward(pose,r),v=target.forward(converted,a.toCanonicalVector(r));
 for(const n of Object.keys(pose))check(qnear(pose[n],roundtrip[n]),'rotation roundtrip');
 for(const n of Object.keys(u)){check(near(a.toCanonicalVector(u[n].position),v[map(n)].position),'world position '+n);const x=u[n].rotation;check(qnear(mirror?[x[0],-x[1],-x[2],x[3]]:x,v[map(n)].rotation),'world rotation '+n);}
 }
 check(near(a.toLegacyVector(a.toCanonicalVector([1,2,3])),[1,2,3]),'vector roundtrip');
 assert.throws(()=>a.toCanonicalPose({bad:[0,0,0,1]}));checks++;
 assert.throws(()=>a.toCanonicalPose({root:[0,0,0,0]}));checks++;
}
assert.throws(()=>legacyAdapter(defs,human));checks++;
console.log('A1 3D legacy adapter assertions passed:',checks);
