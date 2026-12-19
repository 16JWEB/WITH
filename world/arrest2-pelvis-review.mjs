// A01 pelvis weight-shift candidate. 10Hz projected hip relative to ankles,
// normalized by torso length. Remove median offset, smooth [1,2,1]/4,
// apply 20% residual, bounded in X/Y. No inferred depth or pelvis rotation.
import {arrestV006Enabled} from './arrest2-v006-review.mjs';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=pmx-head1';
import {overheadSample} from './arrest2-overhead-review.mjs?v=neon-planted-389';
export const PELVIS_REVISION='v006-pelvis-review1';
const xs=[.00205,.000289,.000868,-.00286,-.007977,-.008052,-.005378,-.005028,-.010457,-.011688,-.001389,.001925,.001427,.008887,.006121,-.000289,.004144,.007988];
const ys=[.012,.012,.012,.000817,-.009099,-.010228,-.009409,-.000817,.009761,.004024,-.004182,-.004785,-.006482,-.008108,-.001124,.012,.012,.012];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function pelvisAccent(t,overhead=false){
 if(overhead&&t>26.5&&t<37.8)return overheadSample(t).slice(1);
 if(!Number.isFinite(t)||t<=4.5||t>=6.2)return [0,0];
 const x=(t-4.5)*10,i=Math.min(xs.length-2,Math.floor(x)),u=smooth(x-i),w=smooth((t-4.5)/.15)*smooth((6.2-t)/.15);
 return [xs,ys].map(a=>(a[i]+(a[i+1]-a[i])*u)*w);
}
export function bindArrestPelvisReview(T,rig,{enabled=arrestV006Enabled(),overhead=false}={}){
 if(!enabled||!rig?.skeleton)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),named=new Map(rig.skeleton.bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>named.get(n);
 const desc=(b,p)=>{for(let n=b?.parent;n;n=n.parent)if(n===p)return true;return false;};
 const chain=(n,suffix)=>{const a=[n+'足'+suffix,n+'ひざ'+suffix,n+'足首'+suffix].map(get);return a.every(Boolean)&&desc(a[1],a[0])&&desc(a[2],a[1])?a:null;};
 const primary=['左','右'].map(n=>chain(n,'D'));
 if(primary.some(a=>!a))return null;
 const chains=[...primary,...['左','右'].map(n=>chain(n,'')).filter(Boolean)].filter((a,i,all)=>all.findIndex(b=>b[0]===a[0])===i);
 const arms=['左','右'].map(n=>[n+'腕',n+'手首'].map(get)),head=get('頭');
 if(!head||arms.flat().some(b=>!b))return null;
 const root=['腰','センター','グルーブ','全ての親'].map(get).find(b=>b&&[...chains.flat(),...arms.flat(),head].every(n=>desc(n,b)));
 if(!root?.parent)return null;
 const toes=['左','右'].map(n=>get(n+'足先EX')).filter(Boolean);
 const point=b=>b.getWorldPosition(V()),world=b=>b.getWorldQuaternion(Q()),setWorld=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const flex=a=>point(a[1]).sub(point(a[0])).angleTo(point(a[2]).sub(point(a[1])))*180/Math.PI;
 const saved=new Map(),stats={attempted:0,accepted:0,rejected:0,maxShift:0,maxFootDrift:0,maxToeDrift:0,maxKneeFlexChange:0,maxPalmChange:0,maxHeadChange:0};
 let rootPos=null;
 const restore=()=>{if(rootPos)root.position.copy(rootPos);for(const [b,q] of saved)b.quaternion.copy(q);rig.updateWorldMatrix(true,true);};
 const clear=()=>{if(!rootPos)return;restore();saved.clear();rootPos=null;};
 function apply(t){
  clear();const [x,y]=pelvisAccent(t,overhead);if(!x&&!y)return;
  rig.updateWorldMatrix(true,true);stats.attempted++;
  const hips=point(primary[0][0]).lerp(point(primary[1][0]),.5),shoulders=point(arms[0][0]).lerp(point(arms[1][0]),.5),length=hips.distanceTo(shoulders);
  if(!Number.isFinite(length)||length<1e-6){stats.rejected++;return;}
  const feet=chains.map(a=>({position:point(a[2]),q:world(a[2]),flex:flex(a)}));
  const toeTargets=toes.map(point),palms=arms.map(a=>world(a[1])),headQ=world(head);
  const handOffsets=arms.map(a=>point(a[1]).sub(hips));
  rootPos=root.position.clone();const rootWorld=point(root);
  for(const b of chains.flat())saved.set(b,b.quaternion.clone());
  const wanted=V().set(x*length,y*length,0).applyQuaternion(world(rig));
  for(const weight of [1,.5,.25,.125]){
   restore();const move=wanted.clone().multiplyScalar(weight);
   root.position.copy(root.parent.worldToLocal(rootWorld.clone().add(move)));root.updateWorldMatrix(false,true);
   for(const [i,a] of chains.entries()){
    aimArrest2Arm(T,...a,feet[i].position,1);setWorld(a[2],feet[i].q);
   }
   const drift=Math.max(...chains.map((a,i)=>point(a[2]).distanceTo(feet[i].position)));
   const toeDrift=Math.max(0,...toes.map((b,i)=>point(b).distanceTo(toeTargets[i])));
   const angleDrift=Math.max(...chains.map((a,i)=>world(a[2]).angleTo(feet[i].q)));
   const knee=Math.max(...chains.map((a,i)=>Math.abs(flex(a)-feet[i].flex)));
   const palm=Math.max(...arms.map((a,i)=>world(a[1]).angleTo(palms[i])));
   const headDelta=world(head).angleTo(headQ),nextHip=point(primary[0][0]).lerp(point(primary[1][0]),.5);
   const relativeHand=Math.max(...arms.map((a,i)=>point(a[1]).sub(nextHip).distanceTo(handOffsets[i])));
   if(![drift,toeDrift,angleDrift,knee,palm,headDelta,relativeHand].every(Number.isFinite)||drift>length*1e-5||toeDrift>length*1e-5||angleDrift>1e-5||knee>3||palm>1e-5||headDelta>1e-5||relativeHand>length*1e-5)continue;
   stats.accepted++;stats.maxShift=Math.max(stats.maxShift,move.length()/length);stats.maxFootDrift=Math.max(stats.maxFootDrift,drift);stats.maxToeDrift=Math.max(stats.maxToeDrift,toeDrift);stats.maxKneeFlexChange=Math.max(stats.maxKneeFlexChange,knee);stats.maxPalmChange=Math.max(stats.maxPalmChange,palm);stats.maxHeadChange=Math.max(stats.maxHeadChange,headDelta);return;
  }
  clear();stats.rejected++;
 }
 return {apply,clear,stats,revision:PELVIS_REVISION};
}
