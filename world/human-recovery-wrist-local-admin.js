// Isolated evidence experiment; never used by the official or admin runtime.
import {LANDMARKS,ACCENTS} from './human-recovery-continuity-admin.js';
const D=Math.PI/180;
export const WINDOWS=[{bone:'handL',from:7.35,to:7.99},{bone:'forearmR',from:8.30,to:8.54}];
export function repairWristResiduals(T,raw){
 const poses=raw.poses.slice(),{rate,stride,count,names}=raw,Q=()=>new T.Quaternion();
 const anchors=new Set([...LANDMARKS,...ACCENTS].map(t=>Math.round(t*rate)));
 const q=(arr,i,k)=>Q().fromArray(arr,i*stride+k*10+3).normalize(),put=(arr,i,k,v)=>v.toArray(arr,i*stride+k*10+3);
 const delta=(a,b)=>{const r=a.clone().invert().multiply(b).normalize();if(r.w<0)r.set(-r.x,-r.y,-r.z,-r.w);const n=Math.hypot(r.x,r.y,r.z);return new T.Vector3(r.x,r.y,r.z).multiplyScalar(n>1e-10?2*Math.atan2(n,r.w)/n:2);};
 const tangent=(a,b,n)=>{const v=delta(a,b).multiplyScalar(n),len=v.length();return len<1e-10?Q():Q().setFromAxisAngle(v.divideScalar(len),Math.min(len,50*D));};
 function metrics(arr,k,l,r){let step=0,acc=0,prev=null;
  for(let i=Math.max(1,l-1);i<=Math.min(count-1,r+1);i++){const v=delta(q(arr,i-1,k),q(arr,i,k));step=Math.max(step,v.length());if(prev)acc=Math.max(acc,v.distanceTo(prev));prev=v;}
  return {step:step/D,acc:acc/D};
 }
 const edits=[],unresolved=[];
 for(const w of WINDOWS){const k=names.indexOf(w.bone);if(k<0)throw Error('Missing '+w.bone);const lo=Math.ceil(w.from*rate),hi=Math.floor(w.to*rate);
  // Iteratively try short segments bounded by exact cue frames. Never replace
  // a cue, another bone, a finger pose, or the root. The old broad protection
  // mask is relaxed ONLY in these two explicit windows.
  for(let iteration=0;iteration<5;iteration++){
   const flagged=[];
   for(let i=lo+1;i<hi;i++){const a=delta(q(poses,i-1,k),q(poses,i,k)),b=delta(q(poses,i,k),q(poses,i+1,k));const severity=Math.max(a.length()/D,a.distanceTo(b)/D);if(severity>22)flagged.push({i,severity});}
   flagged.sort((a,b)=>b.severity-a.severity);if(!flagged.length)break;
   let chosen=null;
   for(const {i} of flagged.slice(0,12)){
    for(const radius of [4,6,8,10,12,16]){
     let l=Math.max(lo,i-radius),r=Math.min(hi,i+radius);
     const split=[l,...[...anchors].filter(a=>a>l&&a<r).sort((a,b)=>a-b),r];
     for(let s=0;s<split.length-1;s++){
      const L=split[s],R=split[s+1];if(R-L<4||i<L-1||i>R+1||L<1||R>=count-1)continue;
      const a=q(poses,L,k),d=q(poses,R,k),before=metrics(poses,k,L,R),saved=[];
      for(let j=L+1;j<R;j++)saved.push(q(poses,j,k));
      for(const gain of [0,.35,.7,1]){
       const b=a.clone().multiply(tangent(q(poses,L-1,k),a,(R-L)/3*gain)),c=d.clone().multiply(tangent(d,q(poses,R+1,k),-(R-L)/3*gain));
       let dev=0;
       for(let j=L+1;j<R;j++){const u=(j-L)/(R-L),x=a.clone().slerp(b,u),y=b.clone().slerp(c,u),z=c.clone().slerp(d,u),out=x.slerp(y.clone(),u).slerp(y.slerp(z,u),u).normalize();dev=Math.max(dev,out.angleTo(q(raw.poses,j,k))/D);put(poses,j,k,out);}
       const after=metrics(poses,k,L,R),score=(before.step-after.step)+(before.acc-after.acc)*.5;
       if(dev<=28&&after.step<=before.step*.97&&after.acc<=before.acc+1e-5&&score>0&&(!chosen||score>chosen.score)){
        chosen={L,R,score,dev,before,after,values:Array.from({length:R-L-1},(_,j)=>q(poses,L+j+1,k))};
       }
       saved.forEach((v,j)=>put(poses,L+j+1,k,v));
      }
     }
    }
   }
   if(!chosen){unresolved.push({bone:w.bone,time:flagged[0].i/rate,severity:flagged[0].severity,reason:'no improvement within cue and pose deviation constraints'});break;}
   const {L,R,values,score,dev,before,after}=chosen;values.forEach((v,j)=>put(poses,L+j+1,k,v));
   edits.push({bone:w.bone,from:L/rate,to:R/rate,before,after,maxDeviation:dev,score});
  }
 }
 // Keep quaternion representation continuous without changing physical poses.
 for(const w of WINDOWS){const k=names.indexOf(w.bone);for(let i=1;i<count;i++){const a=i*stride+k*10+3,b=a-stride;let dot=0;for(let j=0;j<4;j++)dot+=poses[a+j]*poses[b+j];if(dot<0)for(let j=0;j<4;j++)poses[a+j]*=-1;}}
 return {...raw,mode:raw.mode+'-wrist-local',poses,floor:raw.floor.slice(),edits,unresolved};
}
