// Offline candidate generation only. No runtime IK, no global angular clamp.
// Preserve explicit reference landmarks and repair local discontinuities.
const D=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export const LANDMARKS=[0,1.65,3,5.25,6.45,6.87,7.18,7.53,7.79,8.01,9.2,10.6,12.45,13.85,14.65,16];
export const ACCENTS=[6.87,7.18,7.53,7.79,8.01];
export function repairTransitions(T,raw){
 const poses=raw.poses.slice(),{rate,count,stride,names}=raw,Q=()=>new T.Quaternion(),q=(a,i,k)=>Q().fromArray(a,i*stride+k*10+3).normalize();
 const put=(a,i,k,x)=>x.toArray(a,i*stride+k*10+3);
 const locked=i=>LANDMARKS.some(t=>Math.abs(i/rate-t)<=.045)||ACCENTS.some(t=>Math.abs(i/rate-t)<=.075);
 const delta=(a,b)=>{const r=a.clone().invert().multiply(b).normalize();if(r.w<0)r.set(-r.x,-r.y,-r.z,-r.w);const n=Math.hypot(r.x,r.y,r.z),s=n>1e-10?2*Math.atan2(n,r.w)/n:2;return new T.Vector3(r.x*s,r.y*s,r.z*s);};
 const pow=(a,b,n,max)=>{const v=delta(a,b).multiplyScalar(n),angle=v.length();if(angle<1e-10)return Q();return Q().setFromAxisAngle(v.divideScalar(angle),Math.min(angle,max));};
 function measure(a,k,l,r){let max=0,acc=0,prior=null;for(let i=Math.max(1,l-1);i<=Math.min(count-1,r+1);i++){const v=delta(q(a,i-1,k),q(a,i,k));max=Math.max(max,v.length());if(prior)acc=Math.max(acc,v.distanceTo(prior));prior=v;}return {max,acc};}
 const edits=[],unresolved=[];
 for(let k=0;k<names.length;k++){
  const flagged=[];for(let i=1;i<count-1;i++){const a=delta(q(raw.poses,i-1,k),q(raw.poses,i,k)),b=delta(q(raw.poses,i,k),q(raw.poses,i+1,k));if(a.length()>22*D||a.distanceTo(b)>24*D)flagged.push(i);}
  const regions=[];for(const i of flagged){if(locked(i)){unresolved.push({bone:names[k],time:i/rate,reason:'protected landmark'});continue;}let l=Math.max(1,i-10),r=Math.min(count-2,i+10);while(l<i&&locked(l+1))l++;while(r>i&&locked(r-1))r--;while(l<i&&Array.from({length:i-l-1},(_,j)=>l+j+1).some(locked))l++;while(r>i&&Array.from({length:r-i-1},(_,j)=>i+j+1).some(locked))r--;if(r-l<5){unresolved.push({bone:names[k],time:i/rate,reason:'short transition'});continue;}const prev=regions.at(-1);if(prev&&l<=prev.r){prev.r=Math.max(prev.r,r);}else regions.push({l,r});}
  for(const {l,r} of regions){
   if(Array.from({length:r-l-1},(_,i)=>l+i+1).some(locked)){unresolved.push({bone:names[k],time:(l+r)/2/rate,reason:'overlapping protected interval'});continue;}
   const before=measure(poses,k,l-1,r+1),a=q(poses,l,k),d=q(poses,r,k),n=(r-l)/3;
   const b=a.clone().multiply(pow(q(poses,l-1,k),a,n,55*D)),c=d.clone().multiply(pow(d,q(poses,r+1,k),-n,55*D)),backup=[];
   for(let i=l+1;i<r;i++){const u=(i-l)/(r-l),x=a.clone().slerp(b,u),y=b.clone().slerp(c,u),z=c.clone().slerp(d,u),out=x.slerp(y.clone(),u).slerp(y.slerp(z,u),u).normalize();backup.push(q(poses,i,k));put(poses,i,k,out);}
   const after=measure(poses,k,l-1,r+1);
   if(after.max>before.max*.95||after.acc>before.acc+1e-6){for(let i=l+1;i<r;i++)put(poses,i,k,backup[i-l-1]);unresolved.push({bone:names[k],time:(l+r)/2/rate,reason:'no objective local improvement'});}
   else edits.push({bone:names[k],from:l/rate,to:r/rate,beforeDeg:before.max/D,afterDeg:after.max/D,beforeAcceleration:before.acc/D*rate*rate,afterAcceleration:after.acc/D*rate*rate});
  }
 }
 // Hemisphere continuity after patching. Exact equivalent pose, not smoothing.
 for(let i=1;i<count;i++)for(let k=0;k<names.length;k++){const a=i*stride+k*10+3,b=a-stride;let dot=0;for(let j=0;j<4;j++)dot+=poses[a+j]*poses[b+j];if(dot<0)for(let j=0;j<4;j++)poses[a+j]*=-1;}
 return {...raw,mode:raw.mode+'-local-repair',poses,floor:raw.floor.slice(),edits,unresolved};
}
export function widenFloorArms(T,pair,raw){
 if(raw.mode!=='v4floor')throw Error('floor arm correction source must be V4 floor');
 const out={...raw,poses:raw.poses.slice(),floor:raw.floor.slice()},q=new T.Quaternion(),p=new T.Quaternion(),names=raw.names;
 // Recover the earlier broad arm descent from v4kicks rather than the
 // later narrow wrist target. No whole-body reset and no copying Usagi.
 const ids=names.map((n,i)=>({n,i})).filter(({n})=>/^(clavicle|scapula|upperArm|forearm|hand|thumb|index|middle|ring|pinky)/.test(n));
 for(let i=Math.ceil(13.40*raw.rate);i<=Math.floor(14.50*raw.rate);i++){
  const t=i/raw.rate,w=.85*ease((t-13.40)/.32)*ease((14.50-t)/.32);
  if(w<1e-8)continue;pair.apply(t,'v4kicks');
  for(const {n,i:k} of ids){const at=i*raw.stride+k*10+3;q.fromArray(out.poses,at).normalize().slerp(p.copy(pair.target.rig.bones[n].quaternion),w).normalize().toArray(out.poses,at);}
 }
 return out;
}
