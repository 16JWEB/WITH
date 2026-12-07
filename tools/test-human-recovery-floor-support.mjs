import * as T from 'three';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {createBakedPlayback} from '../world/human-recovery-baked-admin.js';
import {angularMetrics} from '../world/human-recovery-floor-contact-admin.js';
import {buildFloorSupport} from '../world/human-recovery-floor-support-admin.js';
const dir='artifacts/human-recovery-floor-support',src='artifacts/human-recovery-floor-contact/v4floor-repaired';await mkdir(dir,{recursive:true});
const rf=async p=>{const b=await readFile(p);return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));};
const raw={...JSON.parse(await readFile(src+'.json','utf8')),poses:await rf(src+'.bin'),floor:await rf(src+'-floor.bin')};
const p=createShellDance(T).createPair(),target=p.target,rig=target.rig,mesh=target.mesh,g=mesh.geometry,attr=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight,v=new T.Vector3(),palm={L:[],R:[]},all=Array.from({length:attr.count},(_,i)=>i);
for(const s of ['L','R']){const k=rig.skeleton.bones.indexOf(rig.bones['hand'+s]);for(let i=0;i<attr.count;i++){let w=0;for(let j=0;j<4;j++)if(si.getComponent(i,j)===k)w+=sw.getComponent(i,j);if(w>.75)palm[s].push(i);}assert(palm[s].length>0);}
const scan=ids=>{let y=Infinity;for(const i of ids){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.y));y=Math.min(y,v.y);}return y;};
const surface=()=>scan(all),palmHeight=s=>scan(palm[s]),pos=n=>rig.bones[n].getWorldPosition(new T.Vector3());
const sample=()=>({surface:surface(),palm:['L','R'].map(palmHeight),span:pos('handL').distanceTo(pos('handR'))});
const before=createBakedPlayback(T,target,raw),names=['L','R'].flatMap(s=>['upperArm','forearm','hand'].map(n=>n+s));
const base=names.map(n=>angularMetrics(T,raw,n,13.40,14.38));before.apply(13.85);const cue=sample(),trials=[];
let best=null;
try{
 for(const spread of [.025,.05,.075,.10])for(const drop of [.035,.065,.09]){
  const c=buildFloorSupport(T,target,raw,before.apply,surface,palmHeight,{spread,drop}),after=createBakedPlayback(T,target,c);
  const metrics=names.map((n,i)=>({name:n,before:base[i],after:angularMetrics(T,c,n,13.40,14.38)}));
  // Unrelated body, head, fingers, root and translation must be bit-exact.
  const allowed=new Set(names.map(n=>raw.names.indexOf(n)));
  for(let i=0;i<raw.count;i++)for(let k=0;k<raw.names.length;k++){const at=i*raw.stride+k*10,ok=allowed.has(k)&&i/raw.rate>13.48&&i/raw.rate<14.30;for(let j=0;j<10;j++)if(!ok||j<3||j>6)assert.equal(c.poses[at+j],raw.poses[at+j]);}
  let minY=Infinity,maxRegression=0;
  for(let i=Math.floor(13.40*raw.rate);i<=Math.ceil(14.38*raw.rate);i++)for(const u of [0,.5]){
   const t=(i+u)/raw.rate;before.apply(t);const a=surface();after.apply(t);const b=surface();minY=Math.min(minY,b);maxRegression=Math.max(maxRegression,a-b);if(u===0)c.floor[i*3]=b;
  }
  after.apply(13.85);const result=sample(),spanGain=result.span-cue.span,palmGain=cue.palm.map((y,i)=>y-result.palm[i]);
  const accepted=spanGain>.015&&palmGain.every(x=>x>.01)&&minY>=-.003&&maxRegression<=.001&&metrics.every(m=>m.after.step<=Math.max(m.before.step+.5,8)&&m.after.acc<=Math.max(m.before.acc+.5,6));
  const report={spread,drop,accepted,cue,result,spanGain,palmGain,minY,maxRegression,metrics};trials.push(report);
  const score=spanGain+palmGain.reduce((a,b)=>a+b,0);
  if(accepted&&(!best||score>best.score))best={c,report,score};
 }
 const report={accepted:!!best,selected:best?.report??null,trials,limitations:'Authored support-shape experiment, not original motion capture or measured contact force.'};
 await writeFile(dir+'/support-summary.json',JSON.stringify(report,null,2));console.log('SUPPORT '+JSON.stringify({accepted:report.accepted,selected:report.selected,trials:trials.map(t=>({spread:t.spread,drop:t.drop,accepted:t.accepted,spanGain:t.spanGain,palmGain:t.palmGain,minY:t.minY,maxRegression:t.maxRegression}))}));
 const save=async(base,c)=>{const {poses,floor,...m}=c;await writeFile(base+'.json',JSON.stringify(m));await writeFile(base+'.bin',Buffer.from(poses.buffer));await writeFile(base+'-floor.bin',Buffer.from(floor.buffer));};
 await save(dir+'/v4floor',raw);await save(dir+'/v4floor-repaired',best?.c??raw);assert(best,'No support candidate meets constraints; retain prior floor pose');
}finally{p.dispose();}
