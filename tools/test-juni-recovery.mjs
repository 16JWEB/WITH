import * as T from 'three';
import {digitProximity,humanHandChains} from '../world/ai-motion-continuity-admin.js';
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
 // Reuse AI MOTION LAB proximity diagnostics on the actual existing dance.
 // Measure candidate deltas and preserve every non-cue frame, rather than
 // blending new estimates across the full motion.
 const snapshot=()=>({group:pair.target.group.position.toArray(),q:sk.bones.map(b=>b.quaternion.toArray())});
 let untouched=0,nearBase=0,nearCandidate=0,maxAsymmetry=0,maxNewStep=0,worst=null,prev=null;
 const wrist=side=>pair.target.rig.bones['hand'+side].getWorldPosition(new T.Vector3());
 const proximity=()=>['L','R'].reduce((sum,s)=>sum+digitProximity(T,humanHandChains(T,pair.target.rig,s),.012).hits.length,0);
 for(let f=0;f<=525;f++){
  const t=f/30;r.apply(t,'recovery');const base=snapshot(),x=proximity(),baseL=wrist('L'),baseR=wrist('R');
  const state=r.apply(t,'palmturn'),candidate=snapshot(),y=proximity();
  if(!state.palm&&!state.turn){assert.deepEqual(candidate,base,'non-cue frame preserved '+f);untouched++;}
  if(state.palm>0||state.turn>0){nearBase+=x;nearCandidate+=y;maxAsymmetry=Math.max(maxAsymmetry,wrist('L').distanceTo(baseL),wrist('R').distanceTo(baseR));}
  if(prev){for(let j=0;j<candidate.q.length;j++){const delta=new T.Quaternion().fromArray(prev.q[j]).angleTo(new T.Quaternion().fromArray(candidate.q[j]))*180/Math.PI;if(delta>maxNewStep){maxNewStep=delta;worst={frame:f,bone:sk.bones[j].name};}}}
  prev=candidate;
 }
 assert(untouched>400,'preserve unaffected choreography');
 assert(maxAsymmetry>.01,'cue changes actual wrist positions');
 // Intermediate floor poses: independent actual surface evaluation.
 let floorMidpoints=0,minFloor=Infinity;
 for(let i=1501;i<2100;i+=2){const state=r.apply(i/120,'palmturn');assert(state.low>=-1e-6);minFloor=Math.min(minFloor,state.low);floorMidpoints++;}
 stats.integration={untouched,nearBase,nearCandidate,maxCueWristDisplacement:maxAsymmetry,maxNewStep,worst,floorMidpoints,minFloor,scope:'centerline proximity is diagnostic; no original video comparison'};
 console.log(JSON.stringify(stats,null,2));
}finally{pair.dispose();}
