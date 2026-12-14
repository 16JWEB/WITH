// V007: only repeated bilateral overhead phrases. Source WDC2 41eaea327385e046851c70f77581013aa5118511.
// 10Hz samples, both wrists > nose Y, smooth height gate; pelvis adds 20%
// of source hip-minus-ankle high-pass motion (0.8s centred mean), torso-normalized.
// This is a conservative accent candidate, not a new video-derived 3D solve.
import {arrestV006Enabled} from './arrest2-v006-review.mjs';
import {decodeSharedDance} from './shared-dance-retarget.mjs';
import {createPmxBodyClearance} from './pmx-body-clearance.mjs?v=arrest-v007-overhead';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=pmx-head1';
export const OVERHEAD_REVISION='v007-overhead-review1';
const keys=[[0,0,0],[0.0829,0.00103,0.00048],[1,0.00119,-0.00448],[1,-0.0078,-0.01141],[1,-0.01176,-0.012],[1,-0.01083,-0.01059],[1,0.0021,0.00161],[1,0.01032,0.00742],[1,-0.00386,0.01032],[1,-0.00579,0.0084],[1,0.00248,0.00044],[1,0.00483,-0.00417],[1,0.00719,-0.00521],[1,0.00673,-0.00368],[1,0.00565,-0.0024],[1,0.00518,-0.00028],[1,0.00469,0.00417],[0.0992,0.00024,0.00154],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0.9438,-0.012,0.012],[1,0.00613,0.012],[1,0.012,0.00102],[0.9127,0.012,-0.01106],[1,0.01174,-0.00516],[1,-0.00391,0.00317],[1,0.0024,0.00968],[0.7802,0.00647,0.00878],[1,-0.00114,0.00329],[1,-0.00631,-0.00327],[1,-0.00581,-0.00379],[1,-0.00428,-0.00171],[0.9972,-0.00323,-0.00072],[1,-0.00576,-0.0014],[1,-0.00923,-0.00228],[0.7609,-0.00885,0.00195],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0.8646,0.00066,0.00199],[1,-0.00887,-0.012],[1,-0.01027,-0.012],[0.9998,-0.01029,-0.012],[1,-0.00708,-0.00954],[1,0.00686,0.00772],[1,0.00571,0.012],[0.9791,-0.00364,0.0118],[1,0.00268,0.00022],[1,0.00628,-0.01087],[0.6623,0.00267,-0.012],[0,0,0],[0,0,0],[0,0,0]];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function overheadSample(t){
 if(!Number.isFinite(t)||t<=26.5||t>=37.8)return [0,0,0];
 const x=(t-26.5)*10,i=Math.min(keys.length-2,Math.floor(x)),u=smooth(x-i);
 return keys[i].map((v,j)=>v+(keys[i+1][j]-v)*u);
}
let sourceRequest;
export async function loadOverheadReference(){
 if(!arrestV006Enabled())return null;
 if(!sourceRequest)sourceRequest=(async()=>{const r=await fetch(new URL('./assets/motion/arrest2-shared.motion?v=arrest-support-v004',import.meta.url));if(!r.ok)throw Error('Overhead source missing');const clip=decodeSharedDance(await r.arrayBuffer());if(clip.count!==2472||clip.fps!==60)throw Error('Overhead source shape');return clip;})().catch(e=>{sourceRequest=null;throw e;});
 return sourceRequest;
}
export function bindOverheadReview(T,rig,clip){
 if(!clip||!rig?.skeleton)return null;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),named=new Map(rig.skeleton.bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>named.get(n);
 const digits=['親指','人指','中指','薬指','小指'];
 const sides=['左','右'].map((n,index)=>({index,arm:[n+'腕',n+'ひじ',n+'手首'].map(get),leg:[n+'足D',n+'ひざD',n+'足首D'].map(get),fingers:digits.map((digit,i)=>Array.from({length:3},(_,j)=>get(n+digit+(i?j+1:j))))}));
 if(sides.some(s=>[...s.arm,...s.leg,...s.fingers.flat()].some(b=>!b)))return null;
 const guard=createPmxBodyClearance(T,rig,{sides,head:get('頭'),neck:get('首'),pelvis:get('腰')??get('下半身'),aimArm:aimArrest2Arm,headOnly:true});
 if(!guard)return null;
 const saved=new Map(),p=b=>rig.worldToLocal(b.getWorldPosition(V()));
 const point=(f,k)=>V().fromArray(clip.positions,f*210+k*3);
 function clear(){if(saved.size){for(const [b,q] of saved)b.quaternion.copy(q);saved.clear();rig.updateWorldMatrix(true,true);}}
 let active=false;
 function apply(t){
  clear();const [strength]=overheadSample(t);
  if(!strength){if(active)guard.reset();active=false;return;}
  active=true;
  for(const s of sides)for(const b of s.arm)saved.set(b,b.quaternion.clone());
  const f=Math.max(0,Math.min(2471,Math.round(t*60)));
  guard.apply(t,{strength,directionScore:s=>{
   const ids=s.index===0?[5,7,62]:[6,8,41];
   return [0,1].map(i=>p(s.arm[i+1]).sub(p(s.arm[i])).angleTo(point(f,ids[i+1]).sub(point(f,ids[i])))*180/Math.PI);
  }});
 }
 return {apply,clear,stats:guard.stats,revision:OVERHEAD_REVISION};
}
