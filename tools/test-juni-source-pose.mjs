import assert from 'node:assert/strict';
import * as T from 'three';
import {readFile} from 'node:fs/promises';
import {createConnectedShell} from '../world/juni-shell-connected-v2-admin.js';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createJuniRecovery} from '../world/juni-recovery-admin.js';
import {SOURCE_KEYS,sampleSource,sourceWeight} from '../world/juni-firestarter-source-pose-admin.js';
const base=new URL('../world/assets/firestarter/recovery-integrated/v4floor-repaired',import.meta.url).href;
const meta=JSON.parse(await readFile(new URL(base+'.json'),'utf8'));
const buf=async suffix=>{const b=await readFile(new URL(base+suffix));return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const clip={...meta,poses:await buf('.bin'),floor:await buf('-floor.bin')};
const p=createShellDance(T,{shellFactory:createConnectedShell}).createPair();
try{
 const r=createJuniRecovery(T,p.target,clip),snap=()=>[p.target.group,...p.target.rig.skeleton.bones].flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray()]);
 let before=0,after=0,frames=0,maxLift=0,maxStep=0,prev=null;
 for(let f=0;f<=398;f++){
  const t=f/30,a=r.apply(t,'sourcepose'),now=snap();
  assert(now.every(Number.isFinite));assert(a.low>=-1e-6);
  if(a.sourceWeight>.9){before+=a.sourceArmErrorBefore;after+=a.sourceArmErrorAfter;frames++;}
  maxLift=Math.max(maxLift,a.juniClearance);
  const wrist=p.target.rig.bones.handR.getWorldPosition(new T.Vector3());
  if(prev)maxStep=Math.max(maxStep,wrist.distanceTo(prev));prev=wrist;
  r.apply(t,'sourcepose');assert.deepEqual(snap(),now,'deterministic seek');
 }
 assert(frames>100);assert(after<before*.65,'projected arm direction must improve vs annotated targets');
 const kick=r.apply(6.5,'sourcepose');console.log(JSON.stringify({kickHeight:kick.sourceKickHeight,kickWeight:kick.sourceKickWeight}));assert(kick.sourceKickWeight>.95);assert(kick.sourceKickHeight>.15,'right foot must rise above pelvis at live high kick');
 const second=r.apply(12.5,'sourcepose');console.log(JSON.stringify({secondKickHeight:second.sourceKickHeight,kickWeight:second.sourceKickWeight}));assert(second.sourceKickWeight>.95);assert(second.sourceKickHeight>.15,'second kick above pelvis');
 for(const t of [13.25,13.85,16,17.5]){
  r.apply(t,'profileturn');const old=snap();r.apply(t,'sourcepose');assert.deepEqual(snap(),old,'outside cue preserved');
 }
 assert.equal(SOURCE_KEYS.length,54);assert.equal(sourceWeight(13.25),0);assert(sampleSource(3.75)[1]<-130);
 console.log(JSON.stringify({frames,meanBefore:before/frames,meanAfter:after/frames,maxLift,maxWristStep:maxStep,scope:'manual screen directions, not original 3D error'}));
}finally{p.dispose();}
