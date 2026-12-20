import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {loadDuetMotion,createDuetPose} from '../world/duet-motion-admin.mjs';
import {bridgeNeonWalkoff,NEON_WALKOFF_BRIDGE as q} from '../world/neon-walkoff-bridge.mjs';
import {T,make} from './neon-palm-meet-fixture.mjs';
globalThis.fetch=async path=>{const u=new URL(path);u.search='';try{return new Response(await fs.readFile(u));}catch{return new Response(null,{status:404});}};
const maxAccel=a=>Math.max(...a.slice(2).map((p,i)=>Math.abs(p-2*a[i+1]+a[i])));
for(const id of ['duet-a','duet-b']){
 const a=await loadDuetMotion(id),b=bridgeNeonWalkoff(id,a);
 assert.equal(a.support,b.support);
 const path=v=>Array.from({length:33},(_,i)=>(v.positions[(q.start+i)*210+27]+v.positions[(q.start+i)*210+30])/2);
 const [x,y]=[a,b].map(path),sign=Math.sign(y.at(-1)-y[0]);
 assert(y.every((p,i)=>!i||sign*(p-y[i-1])>0),'exit has a pause/reversal');
 assert(maxAccel(y)<maxAccel(x)*.6,'position splice is still abrupt');
 for(let i=0;i<a.count;i++)for(let j=0;j<70;j++){
  const k=i*210+j*3;
  assert.equal(a.positions[k+1],b.positions[k+1]);
  if(i<=q.start||i>=q.end)assert.deepEqual(a.positions.subarray(k,k+3),b.positions.subarray(k,k+3));
  const side=j>=13&&j<=20?([13,15,16,17].includes(j)?0:1):null;
  if(side!==null&&a.support[i*3+side]>=194)assert.deepEqual(a.positions.subarray(k,k+3),b.positions.subarray(k,k+3));
 }
 console.log(JSON.stringify({id,rootAccelerationMmPerFrame2:[maxAccel(x)/10,maxAccel(y)/10],manualHoldsRemoved:true}));
 for(const c of ['felix','leni','apprentice']){
  const rs=await Promise.all([make(id,c),make(id,c)]);
  const ctl=await Promise.all(rs.map((r,i)=>createDuetPose(T,{id,characterId:c,original:r.original,groundHeightAt:()=>0,neonPolish:true,walkoffBridge:i===1})));
  const out=[];
  const sample=(j,f)=>{ctl[j].apply(f/60);return ['pelvis','footL','footR'].map(k=>rs[j].m[k].getWorldPosition(new T.Vector3()));};
  for(let f=q.start-6;f<=q.end+8;f++)out.push([sample(0,f),sample(1,f)]);
  const jerk=j=>Math.max(...out.slice(2).map((p,i)=>p[j][0].clone().addScaledVector(out[i+1][j][0],-2).add(out[i][j][0]).setY(0).length()));
  let maxSoleY=0;for(const [s,t] of out)for(let j=1;j<3;j++)maxSoleY=Math.max(maxSoleY,Math.abs(s[j].y-t[j].y));
  console.log(JSON.stringify({diag:id,c,old:jerk(0),new:jerk(1),maxSoleY}));
  assert(jerk(1)<jerk(0)*.30,'Visible lateral jolt not reduced '+c);
  assert(maxSoleY<.03,'Raised an ankle more than 30 mm '+c);
  console.log(JSON.stringify({id,c,rigPelvisAccelMm:[jerk(0)*1000,jerk(1)*1000],maximumAnkleHeightDifferenceMm:maxSoleY*1000}));
  ctl.forEach(x=>x.dispose());
 }
}
