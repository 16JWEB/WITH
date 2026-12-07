import * as T from 'three';import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {createShellDance} from '../world/human-shell-dance-v1-admin.js';import {bakeClip,createBakedPlayback} from '../world/human-recovery-baked-admin.js';
const p=createShellDance(T).createPair(),mesh=p.target.mesh,attr=mesh.geometry.attributes.position,v=new T.Vector3(),ns=[p.target.group,...p.target.rig.skeleton.bones];
const sample=(fn,times)=>{const ms=[];for(const t of times){const begin=performance.now();fn(t);ms.push(performance.now()-begin);}ms.sort((a,b)=>a-b);return {count:ms.length,p50:ms[Math.floor((ms.length-1)*.5)],p95:ms[Math.floor((ms.length-1)*.95)],p99:ms[Math.floor((ms.length-1)*.99)],max:ms.at(-1)};};
const times=duration=>Array.from({length:Math.floor(duration*60)+1},(_,i)=>i/60);
const floor=()=>{let low=Infinity;for(let i=0;i<attr.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);low=Math.min(low,v.y);}return low;};
const snap=()=>ns.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}));
const report={baseline:{},baked:{}};
try{
 await mkdir('artifacts/human-recovery',{recursive:true});
 for(const [mode,duration] of [['v2',16],['v3',16],['next',16],['v4floor',17.5],['v5stable',17.5]]){
  p.apply(0,mode);report.baseline[mode]=sample(t=>p.apply(t,mode),times(duration));console.log('BASELINE '+mode+' '+JSON.stringify(report.baseline[mode]));
 }
 for(const mode of ['v2','v3','next','v4floor','v5stable']){
  const duration=['v2','v3','next'].includes(mode)?16:17.5,start=performance.now(),clip=bakeClip(p,mode,{duration}),bakeMs=performance.now()-start,play=createBakedPlayback(T,p.target,clip);
  const perf=sample(play.apply,times(duration));let maxAngle=0,maxPosition=0,maxScale=0,minY=Infinity;
  // Grid fidelity; fractional time independently verifies visible surface.
  for(const t of [0,1.65,5.25,6.55,6.87,7.18,7.53,7.79,8.01,9.2,10.6,12.45,13.85,14.65,16,17.35].filter(t=>t<=duration)){
   const q=Math.round(t*120)/120;p.apply(q,mode);const a=snap();play.apply(q);ns.forEach((n,i)=>{maxAngle=Math.max(maxAngle,n.quaternion.angleTo(a[i].q));maxPosition=Math.max(maxPosition,n.position.distanceTo(a[i].p));maxScale=Math.max(maxScale,n.scale.distanceTo(a[i].s));});
  }
  for(let f=0;f<clip.count-1;f+=2){play.apply((f+.5)/120);minY=Math.min(minY,floor());}
  assert(maxAngle<.001&&maxPosition<1e-5&&maxScale<1e-5,'grid pose fidelity');
  const a=report.baked[mode]={bakeMs,bytes:clip.poses.byteLength+clip.floor.byteLength,perf,maxAngle,maxPosition,maxScale,minInterpolatedSurfaceY:minY};
  console.log('BAKED '+mode+' '+JSON.stringify(a));
  assert(perf.p95<report.baseline[mode].p95*.5,'playback must be substantially cheaper');
  const {poses,floor:metrics,...meta}=clip;
  await writeFile('artifacts/human-recovery/'+mode+'.json',JSON.stringify(meta));
  await writeFile('artifacts/human-recovery/'+mode+'.bin',Buffer.from(poses.buffer));
  await writeFile('artifacts/human-recovery/'+mode+'-floor.bin',Buffer.from(metrics.buffer));
 }
 console.log('RECOVERY PERF '+JSON.stringify(report));await writeFile('artifacts/human-recovery/report.json',JSON.stringify(report,null,2));
}finally{p.dispose();}
