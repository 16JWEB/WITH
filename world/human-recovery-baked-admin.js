// Admin-only recovery experiment. Separate costly pose generation from playback.
// No new authored choreography: compare the same poses before/after baking.
export const RATE=120,DURATION=17.5,STRIDE=10;
const nodes=target=>[target.group,...target.rig.skeleton.bones];
const write=(n,a,k)=>{n.position.toArray(a,k);n.quaternion.toArray(a,k+3);n.scale.toArray(a,k+7);};
export function bakeClip(pair,mode,{rate=RATE,duration=DURATION}={}){
 const ns=nodes(pair.target),names=ns.map((n,i)=>i===0?'@group':n.name),count=Math.round(duration*rate)+1,stride=ns.length*STRIDE,poses=new Float32Array(count*stride),floor=new Float32Array(count*3);
 for(let i=0;i<count;i++){const t=i/rate,a=pair.apply(t,mode);if(Math.abs(a.time-t)>1e-6)throw Error('source duration mismatch '+mode);for(let j=0;j<ns.length;j++){const k=i*stride+j*STRIDE;write(ns[j],poses,k);if(i>0){let dot=0;for(let q=3;q<7;q++)dot+=poses[k+q]*poses[k-stride+q];if(dot<0)for(let q=3;q<7;q++)poses[k+q]*=-1;}}floor.set([a.low,a.sole,a.lift],i*3);}
 return {mode,rate,duration,count,names,stride,poses,floor};
}
export function createBakedPlayback(T,target,clip){
 const ns=nodes(target),{rate,duration,count,names,stride,poses,floor}=clip;
 if(ns.length!==names.length||ns.some((n,i)=>i>0&&n.name!==names[i])||stride!==ns.length*STRIDE||count!==Math.round(rate*duration)+1||poses.length!==count*stride||floor.length!==count*3||!poses.every(Number.isFinite)||!floor.every(Number.isFinite))throw Error('invalid baked clip');
 const q=new T.Quaternion(),mix=(a,b,u)=>a+(b-a)*u;
 function apply(time){
  if(!Number.isFinite(time))throw Error('invalid time');const t=Math.max(0,Math.min(duration,time)),f=t*rate,i=Math.floor(f),j=Math.min(i+1,count-1),u=f-i;
  for(let n=0;n<ns.length;n++){const a=i*stride+n*STRIDE,b=j*stride+n*STRIDE,o=ns[n];
   o.position.set(mix(poses[a],poses[b],u),mix(poses[a+1],poses[b+1],u),mix(poses[a+2],poses[b+2],u));
   o.quaternion.fromArray(poses,a+3).slerp(q.fromArray(poses,b+3),u).normalize();
   o.scale.set(mix(poses[a+7],poses[b+7],u),mix(poses[a+8],poses[b+8],u),mix(poses[a+9],poses[b+9],u));
  }
  target.group.updateMatrixWorld(true);target.rig.skeleton.update();
  // Recorded grid floor metrics are diagnostic only: interpolated surface
  // clearance must be checked independently, not inferred from these values.
  return {time:t,frame:f,phase:'baked '+clip.mode,lift:mix(floor[i*3+2],floor[j*3+2],u)};
 }
 return {apply};
}
