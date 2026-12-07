import * as T from 'three';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createBakedPlayback} from '../world/human-recovery-baked-admin.js';
import {angularMetrics} from '../world/human-recovery-floor-contact-admin.js';
const dir='artifacts/human-recovery-integrated';await mkdir(dir,{recursive:true});
const readFloat=async p=>{const b=await readFile(p);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const read=async base=>({...JSON.parse(await readFile(base+'.json','utf8')),poses:await readFloat(base+'.bin'),floor:await readFloat(base+'-floor.bin')});
const save=async(base,c)=>{const {poses,floor,...m}=c;await writeFile(base+'.json',JSON.stringify(m));await writeFile(base+'.bin',Buffer.from(poses.buffer));await writeFile(base+'-floor.bin',Buffer.from(floor.buffer));};
const raw=await read('artifacts/human-recovery-continuity/v4floor-repaired');
const original=await read('artifacts/human-recovery-continuity/v4floor');
const wrist=await read('artifacts/human-recovery-wrist-local/v4floor-repaired');
const floor=await read('artifacts/human-recovery-floor-contact/v4floor-repaired');
const wr=JSON.parse(await readFile('artifacts/human-recovery-wrist-local/wrist-local-summary.json','utf8'));
const fr=JSON.parse(await readFile('artifacts/human-recovery-floor-contact/floor-summary.json','utf8'));
assert(wr.v4floor.accepted&&fr.accepted,'both independent V4 candidates must pass');
const {rate,stride,count,names}=raw;
const c={...raw,mode:'v4floor-integrated-evidence',poses:raw.poses.slice(),floor:raw.floor.slice()};
const q=new T.Quaternion(),r=new T.Quaternion();let maxUnrelated=0,changes=0;
for(const clip of [original,wrist,floor]){
 assert.equal(clip.rate,rate);assert.equal(clip.count,count);assert.equal(clip.stride,stride);assert.deepEqual(clip.names,names);
}
for(let i=0;i<count;i++)for(let k=0;k<names.length;k++){
 const t=i/rate,at=i*stride+k*10,n=names[k];
 const early=t>=7.35&&t<=8.54&&['handL','forearmR'].includes(n),late=Math.abs(t-13.85)<=.105&&['handL','handR'].includes(n);
 assert(!(early&&late));
 const source=early?wrist:late?floor:raw;
 for(let j=0;j<10;j++){
  if(j<3||j>6)assert.equal(source.poses[at+j],raw.poses[at+j],'unexpected position/scale edit');
  c.poses[at+j]=source.poses[at+j];
 }
 const d=q.fromArray(c.poses,at+3).normalize().angleTo(r.fromArray(raw.poses,at+3).normalize());
 if(!early&&!late)maxUnrelated=Math.max(maxUnrelated,d);
 if(d>1e-6)changes++;
}
assert(maxUnrelated<1e-6&&changes>0);
const p=createShellDance(T).createPair(),target=p.target,rig=target.rig,mesh=target.mesh,g=mesh.geometry,attr=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,v=new T.Vector3(),palm={L:[],R:[]};
for(const s of ['L','R']){const k=rig.skeleton.bones.indexOf(rig.bones['hand'+s]);for(let i=0;i<attr.count;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===k)w+=sw.getComponent(i,j);if(w>.75)palm[s].push(i);}assert(palm[s].length>0);}
const all=Array.from({length:attr.count},(_,i)=>i),before=createBakedPlayback(T,target,raw),after=createBakedPlayback(T,target,c);
function scan(ids){let y=Infinity;for(const i of ids){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.y));y=Math.min(y,v.y);}return y;}
const sample=()=>({surface:scan(all),palms:['L','R'].map(s=>scan(palm[s])),hands:['L','R'].map(s=>rig.bones['hand'+s].getWorldPosition(new T.Vector3()))});
let minSurface=Infinity,maxFloorRegression=0,maxWristShift=0,maxFloorPalmChange=0;
try{
 // Full clip, including the silent tail; exact and midpoint samples.
 for(let i=0;i<count;i++)for(const u of i===count-1?[0]:[0,.5]){
  const t=(i+u)/rate;before.apply(t);const a=sample();after.apply(t);const b=sample();
  minSurface=Math.min(minSurface,b.surface);maxFloorRegression=Math.max(maxFloorRegression,a.surface-b.surface);
  for(let s=0;s<2;s++){maxWristShift=Math.max(maxWristShift,a.hands[s].distanceTo(b.hands[s]));if(t>=13.65&&t<=14.05)maxFloorPalmChange=Math.max(maxFloorPalmChange,Math.abs(a.palms[s]-b.palms[s]));}
  if(u===0)c.floor[i*3]=b.surface;
 }
 const windows=[['handL',7.35,8],['forearmR',8.3,8.54],['handL',13.65,14.05],['handR',13.65,14.05]];
 const metrics=windows.map(([name,from,to])=>({name,from,to,before:angularMetrics(T,raw,name,from,to),after:angularMetrics(T,c,name,from,to)}));
 const report={changes,maxUnrelated,minSurface,maxFloorRegression,maxWristShift,maxFloorPalmChange,metrics,sourceWrist:wr.v4floor.selected,sourceFloor:fr.selected};
 console.log('INTEGRATED '+JSON.stringify(report));await writeFile(dir+'/integrated-summary.json',JSON.stringify(report,null,2));
 assert(minSurface>=-.003&&maxFloorRegression<=.001&&maxWristShift<=.025&&maxFloorPalmChange<=.015,'integrated surface or wrist regression');
 assert(metrics.every(x=>x.after.step<=x.before.step+.05&&x.after.acc<=x.before.acc+.05),'local continuity regression');
 await save(dir+'/v4floor',original);await save(dir+'/v4floor-repaired',c);
}finally{p.dispose();}
