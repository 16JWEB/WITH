import * as T from 'three';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createConnectedShell} from '../world/juni-shell-connected-v2-admin.js';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createJuniRecovery} from '../world/juni-recovery-admin.js';
const base=new URL('../world/assets/firestarter/recovery-integrated/v4floor-repaired',import.meta.url).href;
const meta=JSON.parse(await readFile(new URL(base+'.json'),'utf8'));
const floats=async ext=>{const b=await readFile(new URL(base+ext));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const clip={...meta,poses:await floats('.bin'),floor:await floats('-floor.bin')};
assert.equal(clip.count,2101);assert.equal(clip.rate,120);
const pair=createShellDance(T,{shellFactory:createConnectedShell,modelTitle:'JUNI V2'}).createPair();
try{
 const r=createJuniRecovery(T,pair.target,clip),sk=pair.target.rig.skeleton;
 assert.equal(sk.bones.length,67);
 const stats={};
 for(const mode of ['recovery','palmturn']){
  let maxExtra=0,maxStep=0,prev=null;const cpu=[];
  for(let f=0;f<=525;f++){
   const start=performance.now(),a=r.apply(f/30,mode);cpu.push(performance.now()-start);
   assert(Math.abs(a.frame-f*4)<1e-6);assert(a.low>=-1e-6);
   maxExtra=Math.max(maxExtra,a.juniClearance);
   const q=sk.bones.map(b=>b.quaternion.clone());
   assert(q.every(b=>Number.isFinite(b.length())&&Math.abs(b.length()-1)<1e-5));
   if(prev)for(let i=0;i<q.length;i++)maxStep=Math.max(maxStep,q[i].angleTo(prev[i])*180/Math.PI);
   prev=q;
  }
  cpu.sort((a,b)=>a-b);const p95=cpu[Math.floor(cpu.length*.95)];
  assert(maxExtra<.15,'new shell clearance is bounded');assert(p95<100,'CPU budget');
  stats[mode]={frames:526,maxExtra,maxStep,p95};
 }
 const palm=r.apply(5.25,'palmturn');assert(palm.palm>.95);
 for(const t of [7.18,7.53,7.79,8.01]){const a=r.apply(t,'palmturn');assert(Math.abs(a.pelvisYaw+64)<2);assert(Math.abs(a.chestYaw-a.pelvisYaw)<15);}
 console.log(JSON.stringify(stats,null,2));
}finally{pair.dispose();}
