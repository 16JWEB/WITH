// Full rig 120Hz candidate: interpolated positions and normalized SLERP.
// Samples are generated from validated V4 floor track, not recovered mocap.
// Bounded cache avoids 2101 full frames resident in mobile memory.
export const FULL_HZ=120,FULL_DURATION=17.5;
export const FULL_SAMPLE_COUNT=Math.round(FULL_DURATION*FULL_HZ)+1;
export function createStableTrack(T,source,{cacheSize=256}={}){
 const cache=new Map(),repaired=new Map(),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();const MAX_STEP=12*Math.PI/180,LOOKBACK=32;
 function sample(i){
  if(cache.has(i)){const a=cache.get(i);cache.delete(i);cache.set(i,a);return a;}
  const info=source.apply(i/FULL_HZ,'v5base'),r=source.b;
  const a={info,p:r.group.position.toArray(),q:r.group.quaternion.toArray(),s:r.group.scale.toArray(),bones:r.skeleton.bones.map(b=>({n:b.name,p:b.position.toArray(),q:b.quaternion.toArray(),s:b.scale.toArray()}))};
  cache.set(i,a);if(cache.size>cacheSize)cache.delete(cache.keys().next().value);return a;
 }
 function repair(i){
  if(repaired.has(i))return repaired.get(i);const raw=sample(i),start=Math.max(0,i-LOOKBACK),first=sample(start),prev=first.bones.map(b=>Q().fromArray(b.q));
  for(let j=start+1;j<=i;j++){const a=sample(j);for(let k=0;k<prev.length;k++){const target=Q().fromArray(a.bones[k].q),angle=prev[k].angleTo(target);prev[k].slerp(target,Math.min(1,MAX_STEP/Math.max(angle,1e-9))).normalize();}}
  const out={...raw,bones:raw.bones.map((b,k)=>({...b,q:prev[k].toArray()}))};repaired.set(i,out);if(repaired.size>cacheSize)repaired.delete(repaired.keys().next().value);return out;
 }
 function apply(t){
  if(!Number.isFinite(t))throw Error('Invalid full track time');
  const f=Math.max(0,Math.min(FULL_SAMPLE_COUNT-1,t*FULL_HZ)),i=Math.floor(f),u=f-i,j=Math.min(FULL_SAMPLE_COUNT-1,i+1);
  const a=repair(i),b=u>1e-8?repair(j):a;
  // Restore source's active rig even when both cached samples are reused
  // after comparison with an older mode.
  const r=source.activateFull();
  const vec=(v,x,y)=>v.fromArray(x).lerp(V().fromArray(y),u);
  const quat=(q,x,y)=>q.fromArray(x).slerp(Q().fromArray(y),u).normalize();
  vec(r.group.position,a.p,b.p);quat(r.group.quaternion,a.q,b.q);vec(r.group.scale,a.s,b.s);
  for(let k=0;k<a.bones.length;k++){const x=a.bones[k],y=b.bones[k],n=r.skeleton.bones[k];if(n.name!==x.n)throw Error('Full track rig mismatch');vec(n.position,x.p,y.p);quat(n.quaternion,x.q,y.q);vec(n.scale,x.s,y.s);}
  r.group.updateMatrixWorld(true);r.skeleton.update();
  const info=u<.5?a.info:b.info;return {...info,frame:f,phase:'stable-120Hz · '+info.phase,fullFrame:f};
 }
 return {apply,cacheCount:()=>cache.size};
}
