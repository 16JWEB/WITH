import * as T from 'three';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createBakedPlayback} from '../world/human-recovery-baked-admin.js';
import {floorWristCandidate,angularMetrics} from '../world/human-recovery-floor-contact-admin.js';
const dir='artifacts/human-recovery-floor-contact',source='artifacts/human-recovery-continuity/v4floor-repaired';
await mkdir(dir,{recursive:true});
const readFloat=async p=>{const b=await readFile(p);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const raw={...JSON.parse(await readFile(source+'.json','utf8')),poses:await readFloat(source+'.bin'),floor:await readFloat(source+'-floor.bin')};
async function save(base,c){const {poses,floor,...m}=c;await writeFile(base+'.json',JSON.stringify(m));await writeFile(base+'.bin',Buffer.from(poses.buffer));await writeFile(base+'-floor.bin',Buffer.from(floor.buffer));}
const p=createShellDance(T).createPair(),target=p.target,r=target.rig,mesh=target.mesh,g=mesh.geometry,attr=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,v=new T.Vector3(),palm={L:[],R:[]};
for(const s of ['L','R']){const k=r.skeleton.bones.indexOf(r.bones['hand'+s]);for(let i=0;i<attr.count;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===k)w+=sw.getComponent(i,j);if(w>.75)palm[s].push(i);}assert(palm[s].length>0);}
function scan(ids){let min=Infinity;for(const i of ids){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.y));min=Math.min(min,v.y);}return min;}
const all=Array.from({length:attr.count},(_,i)=>i),pos=n=>r.bones[n].getWorldPosition(new T.Vector3()),ori=n=>r.bones[n].getWorldQuaternion(new T.Quaternion()),before=createBakedPlayback(T,target,raw),sides=['L','R'],names=sides.map(s=>'hand'+s);
function sample(){return {surface:scan(all),palm:sides.map(s=>scan(palm[s])),wrist:sides.map(s=>pos('hand'+s).toArray())};}
const base=names.map(n=>angularMetrics(T,raw,n,13.65,14.05)),trials=[],{rate,stride,count}=raw,center=Math.round(13.85*rate);
let best=null;
try{
 for(const radius of [4,6,8,10,12]){
  const c=floorWristCandidate(T,raw,radius),after=createBakedPlayback(T,target,c),metrics=names.map((n,i)=>({bone:n,before:base[i],after:angularMetrics(T,c,n,13.65,14.05)}));
  let maxDeviation=0,minY=Infinity,maxFloorRegression=0,maxPalmRegression=0,maxWristShift=0;
  const allowed=new Set(names.map(n=>raw.names.indexOf(n)));
  for(let i=0;i<count;i++)for(let k=0;k<raw.names.length;k++){
   const at=i*stride+k*10,change=allowed.has(k)&&i>center-radius&&i<center+radius&&i!==center;
   for(let j=0;j<10;j++)if(!change||j<3||j>6)assert.equal(c.poses[at+j],raw.poses[at+j],'protected transform changed');
   if(change)maxDeviation=Math.max(maxDeviation,new T.Quaternion().fromArray(raw.poses,at+3).normalize().angleTo(new T.Quaternion().fromArray(c.poses,at+3).normalize())*180/Math.PI);
  }
  for(let i=center-radius-1;i<=center+radius+1;i++)for(const u of [0,.5]){
   const t=(i+u)/rate;before.apply(t);const x=sample();after.apply(t);const y=sample();
   minY=Math.min(minY,y.surface);maxFloorRegression=Math.max(maxFloorRegression,x.surface-y.surface);
   for(let s=0;s<2;s++){maxPalmRegression=Math.max(maxPalmRegression,Math.abs(y.palm[s]-x.palm[s]));maxWristShift=Math.max(maxWristShift,new T.Vector3(...x.wrist[s]).distanceTo(new T.Vector3(...y.wrist[s])));}
   if(u===0)c.floor[i*3]=y.surface;
  }
  const accepted=metrics.every(m=>m.after.step<m.before.step*.85&&m.after.acc<m.before.acc*.85)&&maxDeviation<=28&&minY>=-.003&&maxFloorRegression<=.001&&maxPalmRegression<=.015&&maxWristShift<=.001;
  const score=metrics.reduce((s,m)=>s+m.after.step+m.after.acc,0);
  const report={radius,accepted,score,metrics,maxDeviation,minY,maxFloorRegression,maxPalmRegression,maxWristShift};trials.push(report);
  if(accepted&&(!best||score<best.report.score))best={c,report};
 }
 const selected=best?.c??raw;
 // Record, do not invent, existing finger shapes and head/gaze/weight-transfer cues.
 const play=createBakedPlayback(T,target,selected),cues=[];
 for(const t of [1.65,5.25,6.45,6.87,7.18,7.53,7.79,8.01,9.2,10.6,12.45,13.45,13.85,14.35,14.65,16,17.5]){
  play.apply(t);const hips=pos('pelvis'),foot=sides.map(s=>pos('foot'+s)),mid=foot[0].clone().lerp(foot[1],.5);
  const hands=sides.map(s=>pos('hand'+s));const fingers=Object.fromEntries(raw.names.filter(n=>/^(thumb|index|middle|ring|pinky)/.test(n)).map(n=>[n,r.bones[n].quaternion.toArray()]));
  cues.push({t,pelvis:hips.toArray(),feet:foot.map(v=>v.toArray()),pelvisOffsetFromFootMidpoint:hips.clone().sub(mid).toArray(),handSpan:hands[0].distanceTo(hands[1]),hands:hands.map(v=>v.toArray()),palmY:sides.map(s=>scan(palm[s])),headForwardProxy:new T.Vector3(0,0,1).applyQuaternion(ori('head')).toArray(),eyeLocal:sides.map(s=>r.bones['eye'+s].quaternion.toArray()),fingers});
 }
 const report={accepted:!!best,selected:best?.report??null,trials,cues,limitations:'Head forward is an axis proxy, not measured gaze; pelvis midpoint is not COM or measured load. Fingers are existing authored pose, not reference capture.'};
 console.log('FLOOR WRIST '+JSON.stringify({...report,cues:undefined}));await writeFile(dir+'/floor-summary.json',JSON.stringify(report,null,2));
 await save(dir+'/v4floor',raw);await save(dir+'/v4floor-repaired',selected);
 assert(best,'No floor repair meets surface and gesture constraints; keep prior candidate');
}finally{p.dispose();}
