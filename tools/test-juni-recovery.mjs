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
 // Compare all 120Hz source samples around the isolated repair, including boundary steps.
 const hand=pair.target.rig.bones.handL,angle=(a,b)=>a.angleTo(b)*180/Math.PI;
 let beforeStep=0,afterStep=0,changed=0,nearOld=0,nearNew=0,extraLift=0,previous=null;
 for(let i=930;i<=966;i++){
  const t=i/120,baseState=r.apply(t,'palmturn'),baseQ=hand.quaternion.clone(),base=snapshot(),oldNear=proximity();
  const state=r.apply(t,'wristturn'),q=hand.quaternion.clone(),now=snapshot(),newNear=proximity();
  for(let j=0;j<sk.bones.length;j++)if(sk.bones[j].name!=='handL')assert.deepEqual(now.q[j],base.q[j],'unrelated bone '+sk.bones[j].name);
  assert(state.low>=-1e-6);assert.equal(state.palm,baseState.palm);assert.equal(state.turn,baseState.turn);
  if(t<=7.80||t>=8.00){assert.deepEqual(now,base,'outside interval unchanged');}
  else {if(angle(q,baseQ)>.001)changed++;nearOld+=oldNear;nearNew+=newNear;extraLift=Math.max(extraLift,Math.abs(state.juniClearance-baseState.juniClearance));}
  if(previous){beforeStep=Math.max(beforeStep,angle(previous.a,baseQ));afterStep=Math.max(afterStep,angle(previous.b,q));}
  previous={a:baseQ,b:q};
 }
 let before30=0,after30=0,prev30=null;
 for(let f=232;f<=242;f++){r.apply(f/30,'palmturn');const a=hand.quaternion.clone();r.apply(f/30,'wristturn');const b=hand.quaternion.clone();if(prev30){before30=Math.max(before30,angle(prev30.a,a));after30=Math.max(after30,angle(prev30.b,b));}prev30={a,b};}
 assert(changed>0&&after30<before30*.65&&after30<=35,'target wrist transition must improve');assert(nearNew<=nearOld,'no increased distal finger proximity');assert(extraLift<.02,'floor preservation');
 for(const t of [0,5.25,7.18,8.01,13.85,17.5]){r.apply(t,'palmturn');const old=snapshot();r.apply(t,'wristturn');assert.deepEqual(snapshot(),old);}
 stats.wristRepair={beforeStep,afterStep,before30,after30,changed,nearOld,nearNew,extraLift,scope:'local authored wrist transition, original motion not available'};
 // New opt-in profile retarget must preserve baseline outside the shared cue.
 let profileFrames=0,maxLift=0,previousProfile=null,maxProfileStep=0,maxFootStep=0,worstFoot=null;
 const profileSnapshot=()=>({pose:snapshot(),rotation:pair.target.group.quaternion.toArray()});
 for(let f=0;f<=525;f++){
  const t=f/30;r.apply(t,'wristturn');const baseline=profileSnapshot();
  const a=r.apply(t,'profileturn'),now=profileSnapshot();
  if(f<=205||f>=335)assert.deepEqual(now,baseline,'outside shared cue '+f);
  else {assert(a.profileWeight>0);profileFrames++;assert(Number.isFinite(a.pelvisYaw+a.headYaw));}
  assert(a.low>=-1e-6);maxLift=Math.max(maxLift,a.juniClearance);
  const poses=[pair.target.group.quaternion.clone(),...sk.bones.map(b=>b.quaternion.clone())],feet=['footL','footR'].map(n=>pair.target.rig.bones[n].getWorldPosition(new T.Vector3()));
  if(previousProfile&&f>=205&&f<=335){poses.forEach((q,i)=>maxProfileStep=Math.max(maxProfileStep,angle(q,previousProfile.poses[i])));feet.forEach((v,i)=>{const step=v.distanceTo(previousProfile.feet[i]);if(step>maxFootStep){maxFootStep=step;worstFoot={frame:f,side:i===0?'L':'R',step};}});}
  previousProfile={poses,feet};
 }
 console.log(JSON.stringify({profileFrames,maxLift,maxProfileStep,maxFootStep,worstFoot,stage:'profile pre-assert'}));
 assert.equal(profileFrames,129);assert(maxLift<.15,'profile clearance bounded');assert(maxProfileStep<90,'profile no large per-frame turn');assert(maxFootStep<.25,'profile foot movement bounded');
 for(const t of [7.5,8,8.5,9,10]){const a=r.apply(t,'profileturn');assert(a.pelvisYaw<0,'corrected side');}
 stats.profile={profileFrames,maxLift,maxProfileStep,maxFootStep,scope:'same-second authored candidate, original video alignment unverified'};
 console.log(JSON.stringify(stats,null,2));
}finally{pair.dispose();}
