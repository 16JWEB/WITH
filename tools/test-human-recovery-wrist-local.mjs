import * as T from 'three';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createBakedPlayback} from '../world/human-recovery-baked-admin.js';
import {LANDMARKS,ACCENTS} from '../world/human-recovery-continuity-admin.js';
import {repairWristResiduals,WINDOWS} from '../world/human-recovery-wrist-local-admin.js';
const source='artifacts/human-recovery-continuity',dir='artifacts/human-recovery-wrist-local';
await mkdir(dir,{recursive:true});
const read=async base=>{const m=JSON.parse(await readFile(base+'.json','utf8')),readFloat=async p=>{const b=await readFile(p);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};return {...m,poses:await readFloat(base+'.bin'),floor:await readFloat(base+'-floor.bin')};};
async function save(base,c){const {poses,floor,edits,unresolved,...m}=c;await writeFile(base+'.json',JSON.stringify(m));await writeFile(base+'.bin',Buffer.from(poses.buffer));await writeFile(base+'-floor.bin',Buffer.from(floor.buffer));}
const p=createShellDance(T).createPair(),target=p.target,r=target.rig,mesh=target.mesh,attr=mesh.geometry.attributes.position,v=new T.Vector3(),a=new T.Quaternion(),b=new T.Quaternion(),report={};
const low=()=>{let y=Infinity;for(let i=0;i<attr.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.y));y=Math.min(y,v.y);}return y;};
const points=()=>['handL','handR'].map(n=>r.bones[n].getWorldPosition(new T.Vector3()));
try{for(const mode of ['next','v4floor']){
 const raw=await read(source+'/'+mode+'-repaired'),proposal=repairWristResiduals(T,raw),{rate,count,stride,names}=raw,anchors=new Set([...LANDMARKS,...ACCENTS].map(t=>Math.round(t*rate)));
 const before=createBakedPlayback(T,target,raw);
 const localMetrics=(clip,w)=>{
  const k=names.indexOf(w.bone);let step=0,acc=0,prior=null;
  for(let i=Math.max(1,Math.floor(w.from*rate)-1);i<=Math.min(count-1,Math.ceil(w.to*rate)+1);i++){
   const at=i*stride+k*10+3,q=a.fromArray(clip.poses,at-stride).normalize().invert().multiply(b.fromArray(clip.poses,at).normalize());
   if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);const n=Math.hypot(q.x,q.y,q.z),v=new T.Vector3(q.x,q.y,q.z).multiplyScalar(n>1e-10?2*Math.atan2(n,q.w)/n:2);
   step=Math.max(step,v.length());if(prior)acc=Math.max(acc,v.distanceTo(prior));prior=v;
  }return {step:step*180/Math.PI,acc:acc*180/Math.PI};
 };
 const base=WINDOWS.map(w=>localMetrics(raw,w)),trials=[];
 let best=null;
 for(const forearmGain of [1,.5,.25,.18,.12,.06,0]){
 const c={...proposal,poses:proposal.poses.slice(),floor:raw.floor.slice()};
 const k=names.indexOf('forearmR');
 for(let i=0;i<count;i++){const at=i*stride+k*10+3;a.fromArray(raw.poses,at).normalize().slerp(b.fromArray(proposal.poses,at).normalize(),forearmGain).normalize().toArray(c.poses,at);}
 // Keep any independently successful wrist repair even if forearm correction is rejected.
 const after=createBakedPlayback(T,target,c);
 let maxAnchor=0,maxOther=0,maxHandTravel=0,minY=Infinity,maxFloorRegression=0;
 const affected=new Set(WINDOWS.map(w=>w.bone));
 for(let i=0;i<count;i++)for(let k=0;k<names.length;k++){
  const at=i*stride+k*10;for(const j of [0,1,2,7,8,9])assert.equal(c.poses[at+j],raw.poses[at+j],'translation or scale changed');
  const angle=a.fromArray(raw.poses,at+3).normalize().angleTo(b.fromArray(c.poses,at+3).normalize());
  if(anchors.has(i))maxAnchor=Math.max(maxAnchor,angle);
  if(!affected.has(names[k])||!WINDOWS.some(w=>w.bone===names[k]&&i/rate>=w.from&&i/rate<=w.to))maxOther=Math.max(maxOther,angle);
 }
 assert(maxAnchor<1e-6&&maxOther<1e-6,'cue or unrelated pose changed');
 // Check both exact and midpoint skinned surfaces, plus wrist position.
 // Rejection leaves the previous candidate untouched.
 for(let i=Math.floor(7.34*rate);i<=Math.ceil(8.55*rate);i++)for(const u of [0,.5]){
  const t=(i+u)/rate;before.apply(t);const y0=low(),x0=points();after.apply(t);const y1=low(),x1=points();
  minY=Math.min(minY,y1);maxFloorRegression=Math.max(maxFloorRegression,y0-y1);for(let s=0;s<2;s++)maxHandTravel=Math.max(maxHandTravel,x0[s].distanceTo(x1[s]));
  if(u===0)c.floor[i*3]=y1;
 }
 const metrics=WINDOWS.map((w,i)=>({bone:w.bone,before:base[i],after:localMetrics(c,w)}));
 const improved=metrics.filter(x=>x.after.step<x.before.step-.05&&x.after.acc<=x.before.acc+.05);
 const noRegression=metrics.every(x=>x.after.step<=x.before.step+.05&&x.after.acc<=x.before.acc+.05);
 const accepted=improved.length>0&&noRegression&&maxHandTravel<=.025&&maxFloorRegression<=.001&&minY>=-.003;
 const score=improved.reduce((s,x)=>s+x.before.step-x.after.step+.5*(x.before.acc-x.after.acc),0);
 const result={accepted,forearmGain,metrics,score,maxAnchor,maxOther,maxHandTravel,minY,maxFloorRegression};trials.push(result);
 if(accepted&&(!best||score>best.result.score))best={c,result};
 }
 report[mode]={accepted:!!best,selected:best?.result??null,trials,proposedEdits:proposal.edits,unresolved:proposal.unresolved};
 console.log('WRIST LOCAL '+JSON.stringify({mode,...report[mode]}));
 await save(dir+'/'+mode,raw);await save(dir+'/'+mode+'-repaired',best?.c??raw);
}}finally{p.dispose();await writeFile(dir+'/wrist-local-summary.json',JSON.stringify(report,null,2));}
assert(Object.values(report).some(x=>x.accepted),'No targeted candidate passed; retain prior poses and review evidence');
