import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {SHARED_DANCE_MASTERS} from '../world/shared-dance-masters.mjs';
import {DANCE_MASTER_INTEGRITY} from '../world/dance-master-integrity.mjs';
import {ARREST2_SOURCE} from '../world/arrest2-source-metadata.mjs';
import {decodeSharedDance} from '../world/shared-dance-retarget.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const manifestPath=path.join(root,'world/dance-master-integrity.mjs');
const metadata=path.join(root,'world/arrest2-source-metadata.mjs');
const resolveAsset=asset=>fileURLToPath(new URL(asset,new URL('../world/',import.meta.url)));
const hash=data=>createHash('sha256').update(data).digest('hex');
const bufferView=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const stride=210, feet=[[13,15,16,17],[14,18,19,20]];
const legs=[9,10,11,12,...feet.flat()];
const torso=[0,1,2,3,4,5,6,9,10];
const arms=[5,6,7,8,...Array.from({length:42},(_,i)=>21+i)];
const face=[0,1,2,3,4,63,64,65,66,67,68,69];
// Frame-anchored study corrections are deliberately not transported to a different timing.
const rules={
 arrest2:[
  {id:'Arrest independent authored head track',secs:[0,41.3],joints:face},
  {id:'Arrest V005 native+shared byte overlay / V006 support',secs:[4.35,6.35],joints:legs},
  {id:'Arrest V005 native+shared byte overlay',secs:[9.90,12.80]},
  ...ARREST2_SOURCE.authored.flatMap((ranges,side)=>ranges.map(([a,b])=>({id:'Arrest authored step/sole '+(side?'R':'L'),secs:[(a-3)/60,(b+3)/60],joints:feet[side]}))),
  {id:'Arrest authored rebound',secs:[16.8,18.6],joints:[...legs,...torso]},
  {id:'Arrest authored hand/waist/clearance',secs:[0,26],joints:arms},
  {id:'Arrest overhead and held hand',secs:[26,39.7],joints:arms},
 ],
 firestarter:[
  {id:'Firestarter protected kick/support',secs:[6.20,6.90],joints:legs},
  {id:'Firestarter protected kicks/standing/lower-to-ground',secs:[10,13.8],joints:[...legs,...torso]},
  {id:'Firestarter final palm repair',secs:[14.85,17],joints:arms},
 ],
 'duet-a':[],
 'duet-b':[{id:'Neon B retreat support',secs:[8.15,9.75],joints:[...legs,...torso]}],
};
const limits=(v,min,max)=>Math.max(min,Math.min(max,v));
function point(p,f,j){const i=f*stride+j*3;return [p[i],p[i+1],p[i+2]].map(x=>x*.0001);}
function sole(p,f,s){
 const pts=feet[s].slice(1).map(j=>point(p,f,j));
 return [(pts[0][0]+pts[1][0]+pts[2][0])/3,Math.min(...pts.map(q=>q[1])),(pts[0][2]+pts[1][2]+pts[2][2])/3];
}
function median(a){return a.sort((x,y)=>x-y)[Math.floor(a.length/2)];}
function intervals(flags){
 const out=[]; for(let a=0;a<flags.length;){if(!flags[a]){a++;continue;}let b=a+1;while(flags[b])b++;out.push([a,b]);a=b;}
 return out;
}
export function analyzeEdit(id,old,next){
 if(old.fps!==next.fps||old.count!==next.count)throw Error('Timeline changes require reauthoring audio, cuts, and source-bound cue windows. No bytes changed.');
 const touched=Array.from({length:old.count},()=>new Set()), conflict=new Map();
 for(let f=0;f<old.count;f++)for(let j=0;j<70;j++){
  let same=true;for(let k=0;k<3;k++)if(old.positions[f*stride+j*3+k]!==next.positions[f*stride+j*3+k])same=false;
  if(!same)touched[f].add(j);
 }
 for(let f=0;f<touched.length;f++)if(touched[f].size){
  const t=f/old.fps;
  for(const r of rules[id])if(t>=r.secs[0]&&t<r.secs[1]&&(!r.joints||r.joints.some(j=>touched[f].has(j)))){
   if(!conflict.has(r.id))conflict.set(r.id,Array(old.count).fill(false));conflict.get(r.id)[f]=true;
  }
 }
 return {touched, changed:intervals(touched.map(s=>s.size>0)), conflicts:[...conflict].map(([id,flags])=>({id,frames:intervals(flags)}))};
}
export function refreshSupport(id,old,next,oldWeights,touched){
 const out=Buffer.from(oldWeights), changed=Array(next.count).fill(false), radius=Math.max(2,Math.round(next.fps*.07));
 const sides=[0,1].map(side=>Array(next.count).fill(false));
 for(let f=0;f<next.count;f++)for(let s=0;s<2;s++)if(feet[s].some(j=>touched[f].has(j))){
  for(let k=Math.max(0,f-radius);k<=Math.min(next.count-1,f+radius);k++)sides[s][k]=true;
 }
 const track=[0,1].map(s=>Array.from({length:next.count},(_,f)=>sole(next.positions,f,s)));
 const previous=[0,1].map(s=>Array.from({length:old.count},(_,f)=>sole(old.positions,f,s)));
 // Floor in the source coordinate system is inferred only from prior support over a
 // local window; preserve the old contact when no reliable floor can be estimated.
 for(let f=0;f<next.count;f++)for(let s=0;s<2;s++)if(sides[s][f]){
  const local=[];
  for(let k=Math.max(0,f-12);k<=Math.min(next.count-1,f+12);k++)for(let side=0;side<2;side++)
   if(oldWeights[k*3+side]>=160&&!oldWeights[k*3+2])local.push(sole(old.positions,k,side)[1]);
  if(local.length<3)continue;
  const a=Math.max(0,f-2),b=Math.min(next.count-1,f+2),floor=median(local);
  const estimate=track=>{
   const h=track[s][f][1]-floor;
   const v=b===a?0:Math.hypot(track[s][b][0]-track[s][a][0],track[s][b][2]-track[s][a][2])*next.fps/(b-a);
   return (1-limits((Math.abs(h)-.035)/.04,0,1))*(1-limits((v-.28)/.35,0,1));
  };
  const oldVal=oldWeights[f*3+s], oldEstimate=estimate(previous), newEstimate=estimate(track);
  // Compare against the old pose, not an idealized capture-quality target.
  // Preserve baseline weight at unchanged/repaired positions. A fully
  // contradicted old plant is attenuated; body-floor contact is untouched.
  if(!oldWeights[f*3+2]&&newEstimate<oldEstimate){
   out[f*3+s]=Math.round(oldVal*(newEstimate/Math.max(.001,oldEstimate)));
  }
  changed[f]=changed[f]||out[f*3+s]!==oldWeights[f*3+s];
 }
 return {weights:out, intervals:intervals(changed)};
}
function arrestWeights(clip){
 const w=Buffer.alloc(clip.count*3);
 for(const [s,ranges] of ARREST2_SOURCE.contact.entries())for(const [a,b] of ranges)for(let i=a;i<b;i++)w[i*3+s]=Math.max(w[i*3+s],Math.round(255*Math.min(1,(i-a+1)/4,(b-i)/4)));
 return w;
}
function describe(data,support,clip,entry,contact=null){
 return {
  motionSHA256:hash(data), supportSHA256:support?hash(support):null,
  frames:clip.count,fps:clip.fps,seconds:entry.duration, rules:entry.rules,
  ...(contact?{contact}:{}),
 };
}
function format(revisions){
 return '// Generated by tools/sync-dance-masters.mjs. Run --verify after changes.\nexport const DANCE_MASTER_INTEGRITY=Object.freeze('+JSON.stringify(revisions,null,2)+');\n';
}
async function writeAtomic(file,data){
 const tmp=file+'.sync-'+process.pid;await fs.writeFile(tmp,data,{flag:'wx'});await fs.rename(tmp,file);
}
export async function readMaster(id){
 const entry=SHARED_DANCE_MASTERS[id];
 if(!Object.hasOwn(SHARED_DANCE_MASTERS,id))throw Error('Unknown dance: '+id);
 const motionPath=resolveAsset(entry.motion),supportPath=entry.support?resolveAsset(entry.support):null;
 const data=await fs.readFile(motionPath),support=supportPath?await fs.readFile(supportPath):null;
 const clip=decodeSharedDance(bufferView(data));
 if(Math.abs(clip.count/clip.fps-entry.duration)>1/clip.fps)throw Error(id+': source timing differs from catalog');
 if(support&&(support.length!==8+clip.count*3||support.toString('ascii',0,4)!=='WFS1'||support.readUInt32LE(4)!==clip.count))throw Error(id+': invalid support header or frames');
 return {entry,motionPath,supportPath,data,support,clip};
}
export async function run(args){
 const flags=new Set(args);
 if(flags.has('--bootstrap')||flags.has('--verify')){
  const fresh={};
  for(const id of Object.keys(SHARED_DANCE_MASTERS)){
   const m=await readMaster(id);
   fresh[id]=describe(m.data,m.support,m.clip,m.entry,id==='arrest2'?ARREST2_SOURCE.contact:null);
  }
  if(flags.has('--bootstrap')){
   if(Object.keys(DANCE_MASTER_INTEGRITY).length)throw Error('Integrity baseline already exists');
   await writeAtomic(manifestPath,format(fresh));
  }else if(JSON.stringify(fresh)!==JSON.stringify(DANCE_MASTER_INTEGRITY))throw Error('Untracked master/support/contact edit; use --candidate and review its conflict report before integration.');
  return {status:flags.has('--verify')?'verified':'bootstrapped',dances:fresh};
 }
 const id=args[args.indexOf('--id')+1], loc=args[args.indexOf('--candidate')+1];
 if(!args.includes('--id')||!args.includes('--candidate')||!loc)throw Error('Use --verify or --id <arrest2|firestarter|duet-a|duet-b> --candidate path [--apply]. Dry-run by default.');
 await run(['--verify']);
 const m=await readMaster(id), newBytes=await fs.readFile(path.resolve(loc)), next=decodeSharedDance(bufferView(newBytes));
 const scan=analyzeEdit(id,m.clip,next);
 if(scan.conflicts.length){
  const e=Error('Authored cue conflict: retain the current master and review the listed frames before reauthoring those rules.');
  e.report={id,changed:scan.changed,conflicts:scan.conflicts};throw e;
 }
 const oldWeights=m.support?m.support.subarray(8):arrestWeights(m.clip);
 const refreshed=refreshSupport(id,m.clip,next,oldWeights,scan.touched);
 // Arrest hard-contact readers use half-open intervals as before. Re-evaluate
 // only touched support slots, and leave the estimated source values elsewhere.
 let contact=null,support=m.support;
 if(m.support){support=Buffer.concat([m.support.subarray(0,8),refreshed.weights]);}
 else{
  contact=[0,1].map(s=>intervals(Array.from({length:next.count},(_,i)=>refreshed.weights[i*3+s]>0&&(
   oldWeights[i*3+s]===refreshed.weights[i*3+s]||refreshed.weights[i*3+s]>=64))));
 }
 const rev=describe(newBytes,support,next,m.entry,contact);
 if(flags.has('--apply')&&scan.changed.length){
  if(contact&&JSON.stringify(contact)!==JSON.stringify(ARREST2_SOURCE.contact)){
   const text=await fs.readFile(metadata,'utf8');
   const rewritten=text.replace(/(contact:\[)[\s\S]+?(\],\r?\n authored:)/,(_all,a,b)=>a+'\n '+contact.map(a=>JSON.stringify(a)).join(',\n ')+'\n '+b);
   if(rewritten===text)throw Error('Cannot locate Arrest contact data');
   await writeAtomic(metadata,rewritten);
  }
  if(m.supportPath&&hash(support)!==hash(m.support))await writeAtomic(m.supportPath,support);
  await writeAtomic(m.motionPath,newBytes);
  // Manifest last. Interrupted or mixed releases are excluded by verify/runtime.
  await writeAtomic(manifestPath,format({...DANCE_MASTER_INTEGRITY,[id]:rev}));
 }
 return {id, status:flags.has('--apply')?'applied-local':'dry-run', changed:scan.changed, refreshed:refreshed.intervals, conflictRules:scan.conflicts, revision:rev};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 run(process.argv.slice(2)).then(out=>console.log(JSON.stringify(out))).catch(error=>{console.error(JSON.stringify({error:error.message,report:error.report}));process.exitCode=1;});
}
