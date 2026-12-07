import * as T from 'three';import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {createShellDance} from '../world/human-shell-dance-v1-admin.js';import {bakeClip,createBakedPlayback} from '../world/human-recovery-baked-admin.js';import {repairTransitions,widenFloorArms,LANDMARKS,ACCENTS} from '../world/human-recovery-continuity-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig,mesh=p.target.mesh,g=mesh.geometry,attr=g.attributes.position,v=new T.Vector3(),a=new T.Quaternion(),b=new T.Quaternion(),dir='artifacts/human-recovery-continuity';
const ns=[p.target.group,...r.skeleton.bones],palm={L:[],R:[]},si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
for(const s of ['L','R']){const id=r.skeleton.bones.indexOf(r.bones['hand'+s]);for(let i=0;i<attr.count;i++){let weight=0;for(let k=0;k<4;k++)if(si.getComponent(i,k)===id)weight+=sw.getComponent(i,k);if(weight>.75)palm[s].push(i);}assert(palm[s].length>0);}
const scan=ids=>{let low=Infinity;for(const i of ids){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.x+v.y+v.z));low=Math.min(low,v.y);}return low;};
const all=Array.from({length:attr.count},(_,i)=>i);
const angle=(x,y,ix)=>a.fromArray(x,ix).normalize().angleTo(b.fromArray(y,ix).normalize())*180/Math.PI;
function metrics(clip){const play=createBakedPlayback(T,p.target,clip);let step=0,transition=0,over30=0;for(let i=1;i<clip.count;i++)for(let k=0;k<clip.names.length;k++){const at=i*clip.stride+k*10+3,deg=a.fromArray(clip.poses,at-clip.stride).normalize().angleTo(b.fromArray(clip.poses,at).normalize())*180/Math.PI;step=Math.max(step,deg);if(deg>30)over30++;if(!ACCENTS.some(t=>Math.abs(i/clip.rate-t)<.09))transition=Math.max(transition,deg);}
 const cues=[];for(const t of [...LANDMARKS,13.85].filter(t=>t<=clip.duration)){play.apply(t);const pos=n=>r.bones[n].getWorldPosition(new T.Vector3()),L=pos('handL'),R=pos('handR'),pelvis=pos('pelvis');cues.push({t,handSpan:Math.hypot(L.x-R.x,L.z-R.z),handY:[L.y,R.y],palmY:[scan(palm.L),scan(palm.R)],kick:[pos('footR').y-pelvis.y,pos('footL').y-pelvis.y],pelvisY:pelvis.y});}return {step,transition,over30,cues};}
const report={};
try{await mkdir(dir,{recursive:true});
for(const [mode,duration] of [['next',16],['v4floor',17.5],['v5stable',17.5]]){
 const raw=bakeClip(p,mode,{duration}),source=mode==='v4floor'?widenFloorArms(T,p,raw):raw,c=repairTransitions(T,source),before=metrics(raw),afterBeforeFloor=metrics(c),play=createBakedPlayback(T,p.target,c);
 // Resolve ground clearance once, offline. Use a short conservative envelope
 // so a single required lift cannot become a one-frame vertical teleport.
 const need=new Float32Array(c.count),lift=new Float32Array(c.count);
 for(let i=0;i<c.count;i++){play.apply(i/c.rate);need[i]=Math.max(0,-scan(all));}
 for(let i=0;i<c.count;i++){let y=need[i];for(let j=Math.max(0,i-8);j<=Math.min(c.count-1,i+8);j++)y=Math.max(y,need[j]*(1-Math.abs(i-j)/9));lift[i]=y;c.poses[i*c.stride+1]+=y;c.floor[i*3+2]+=y;}
 let minY=Infinity,midY=Infinity,maxExtra=0;
 for(let i=0;i<c.count;i++){play.apply(i/c.rate);const low=scan(all),sole=scan([...p.target.shoes.L,...p.target.shoes.R]);c.floor[i*3]=low;c.floor[i*3+1]=sole;minY=Math.min(minY,low);maxExtra=Math.max(maxExtra,lift[i]);if(i<c.count-1&&i%2===0){play.apply((i+.5)/c.rate);midY=Math.min(midY,scan(all));}}
 const after=metrics(c);let protectedError=0;
 for(const t of LANDMARKS.filter(t=>t<=duration)){const i=Math.round(t*c.rate);for(let k=0;k<c.names.length;k++){const at=i*c.stride+k*10+3;protectedError=Math.max(protectedError,angle(source.poses,c.poses,at));}}
 assert(protectedError<.02,'protected rotation landmarks');assert(minY>=-1e-5,'grid floor clearance');assert(c.poses.every(Number.isFinite));
 const diagnostics={mode,edits:c.edits,unresolved:c.unresolved,before,afterBeforeFloor,after,protectedError,minY,midY,maxExtra,
  technicalCandidate:after.transition<before.transition&&midY>=-.003&&maxExtra<=.04};
 report[mode]=diagnostics;
 console.log('RECOVERY CONTINUITY '+JSON.stringify({mode,edits:c.edits.length,unresolved:c.unresolved.length,unresolvedDetails:c.unresolved,beforeStep:before.step,afterStep:after.step,beforeTransition:before.transition,afterTransition:after.transition,beforeOver30:before.over30,afterOver30:after.over30,protectedError,minY,midY,maxExtra,technicalCandidate:diagnostics.technicalCandidate}));
 const {poses,floor,edits,unresolved,...meta}=c;await writeFile(dir+'/'+mode+'-repaired.json',JSON.stringify(meta));await writeFile(dir+'/'+mode+'-repaired.bin',Buffer.from(poses.buffer));await writeFile(dir+'/'+mode+'-repaired-floor.bin',Buffer.from(floor.buffer));await writeFile(dir+'/'+mode+'-diagnostics.json',JSON.stringify(diagnostics,null,2));
 // Source is also available for true A/B comparison.
 const {poses:rawPos,floor:rawFloor,...rawMeta}=raw;await writeFile(dir+'/'+mode+'.json',JSON.stringify(rawMeta));await writeFile(dir+'/'+mode+'.bin',Buffer.from(rawPos.buffer));await writeFile(dir+'/'+mode+'-floor.bin',Buffer.from(rawFloor.buffer));
}
await writeFile(dir+'/summary.json',JSON.stringify(report,null,2));console.log('No automatic best-version choice: human video/continuous playback review required.');
}finally{p.dispose();}
