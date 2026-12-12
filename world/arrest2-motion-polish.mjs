// Arrest2 master timeline edit. One policy for all motion formats; no character-specific tuning.
 // The archived capture and baked assets remain immutable. Never smooth finger joints.
export const ARREST2_POLISH=Object.freeze({fps:60,cut:700,observed:2462,
 root:{start:39.25,full:39.55,radius:9,sigma:3.5},
 head:{start:36.85,full:37.15,radius:7,sigma:2.7,step:16},
 wrist:{start:0,full:0,radius:8,sigma:3.0,step:18}});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function weight(i,p){if(p.full===p.start)return 1;const u=clamp((i/60-p.start)/(p.full-p.start),0,1);return u*u*(3-2*u);}
function bounds(i,n){return [i<700?0:700,Math.min(n-1,i<700?699:2461)];}
function kernel(i,n,p,fn){
 const [lo,hi]=bounds(i,n);let total=0;
 for(let j=-p.radius;j<=p.radius;j++){const k=clamp(i+j,lo,hi),w=Math.exp(-j*j/(2*p.sigma*p.sigma));fn(k,w);total+=w;}
 return total;
}
export function polishScalars(values,n,width,kind,axes=null){
 const p=ARREST2_POLISH[kind],out=new Float32Array(values);
 for(let i=0;i<Math.min(n,2462);i++){const blend=weight(i,p);if(!blend)continue;
  for(let c=0;c<width;c++){if(axes&&!axes.includes(c))continue;let sum=0;
   const total=kernel(i,n,p,(k,w)=>sum+=values[k*width+c]*w);
   out[i*width+c]=values[i*width+c]+(sum/total-values[i*width+c])*blend;
  }
 }
 for(let i=2462;i<n;i++)for(let c=0;c<width;c++)out[i*width+c]=out[2461*width+c];
 return out;
}
export function polishQuaternions(T,values,n,kind){
 const p=ARREST2_POLISH[kind],out=new Float32Array(values),raw=new T.Quaternion(),q=new T.Quaternion(),avg=new T.Quaternion(),prev=new T.Quaternion();
 const read=(arr,i,target)=>target.fromArray(arr,4*i).normalize();
 for(let i=0;i<Math.min(n,2462);i++){
  const blend=weight(i,p);if(!blend)continue;read(values,i,raw);let x=0,y=0,z=0,w=0;
  kernel(i,n,p,(k,kw)=>{read(values,k,q);const sign=raw.dot(q)<0?-kw:kw;x+=q.x*sign;y+=q.y*sign;z+=q.z*sign;w+=q.w*sign;});
  avg.set(x,y,z,w).normalize();raw.slerp(avg,blend).toArray(out,i*4);
 }
 // Two directional passes reduce angular spikes without a playback-time lag.
 // Both passes stop at shot boundaries, and only the selected joint channels change.
 const limit=p.step*Math.PI/180;
 const forward=new Float32Array(out),backward=new Float32Array(out);
 for(const [lo,hi] of [[0,Math.min(699,n-1)],[700,Math.min(2461,n-1)]]){
  if(lo>hi)continue;
  read(forward,lo,prev);for(let i=lo+1;i<=hi;i++){read(out,i,q);if(weight(i,p)>0)prev.rotateTowards(q,limit);else prev.copy(q);prev.toArray(forward,i*4);}
  read(backward,hi,prev);for(let i=hi-1;i>=lo;i--){read(out,i,q);if(weight(i,p)>0)prev.rotateTowards(q,limit);else prev.copy(q);prev.toArray(backward,i*4);}
 }
 for(let i=0;i<Math.min(n,2462);i++)if(weight(i,p)>0){read(forward,i,q);read(backward,i,avg);q.slerp(avg,.5).toArray(out,i*4);}
 for(let i=2462;i<n;i++)out.set(out.subarray(2461*4,2462*4),i*4);
 return out;
}
export function polishMasterPositions(T,positions,n){
 if(n!==2472||positions.length!==n*210)throw Error('Invalid master positions for Arrest2 polish');
 const out=new Float32Array(positions),root=new Float32Array(n*3),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const p=(i,k)=>V().fromArray(positions,i*210+k*3);
 for(let i=0;i<n;i++)p(i,9).lerp(p(i,10),.5).toArray(root,i*3);
 const corrected=polishScalars(root,n,3,'root',[0,2]);
 // Move the complete pose together so limb lengths and hand shape are untouched.
 for(let i=0;i<n;i++){const dx=corrected[i*3]-root[i*3],dz=corrected[i*3+2]-root[i*3+2];
  for(let k=0;k<70;k++){out[i*210+k*3]+=dx;out[i*210+k*3+2]+=dz;}
 }
 const basis=(z,x,head=false)=>{
  if(head){const y=z.normalize();z=x.cross(y).normalize();x=y.clone().cross(z).normalize();if(Math.min(x.lengthSq(),y.lengthSq(),z.lengthSq())<.9)return null;return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));}
  z.normalize();x.addScaledVector(z,-x.dot(z)).normalize();const y=z.clone().cross(x).normalize();
  if(Math.min(x.lengthSq(),y.lengthSq(),z.lengthSq())<.9)return null;
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 };
 function rigid(kind,pivot,ids,orientation){
  const raw=new Float32Array(n*4);let last=Q();
  for(let i=0;i<n;i++){if(i===700)last.identity();const q=orientation(i);if(q)last.copy(q);last.toArray(raw,i*4);}
  const smooth=polishQuaternions(T,raw,n,kind);
  for(let i=0;i<n;i++){if(!weight(i,ARREST2_POLISH[kind]))continue;
   const delta=Q().fromArray(smooth,i*4).normalize().multiply(Q().fromArray(raw,i*4).normalize().invert());
   const center=V().fromArray(out,i*210+pivot*3);
   for(const k of ids){const at=i*210+k*3;V().fromArray(out,at).sub(center).applyQuaternion(delta).add(center).toArray(out,at);}
  }
 }
 rigid('head',69,[0,1,2,3,4],i=>basis(p(i,1).lerp(p(i,2),.5).sub(p(i,69)),p(i,1).sub(p(i,2)),true));
 for(const wrist of [41,62]){
  const start=wrist-20,middle=start+11,index=start+7,pinky=start+19;
  rigid('wrist',wrist,Array.from({length:20},(_,j)=>start+j),i=>basis(p(i,middle).sub(p(i,wrist)),p(i,index).sub(p(i,pinky))));
 }
 return out;
}
// Existing Usagi baked channel map. Same shared policy, only decoding differs.
const usagiCache=new WeakMap();
export function polishUsagiClip(T,clip,n){
 if(usagiCache.has(clip))return usagiCache.get(clip);
 if(n!==2472||clip.length!==n*219)throw Error('Invalid baked Arrest2 clip');
 const out=new Float32Array(clip),stride=219;
 function edit(offset,width,kind,quaternion=false,axes=null){
  const data=new Float32Array(n*width);
  for(let i=0;i<n;i++)for(let j=0;j<width;j++)data[i*width+j]=clip[i*stride+offset+j]/8192;
  const result=quaternion?polishQuaternions(T,data,n,kind):polishScalars(data,n,width,kind,axes);
  for(let i=0;i<n;i++)for(let j=0;j<width;j++)out[i*stride+offset+j]=result[i*width+j]*8192;
 }
 edit(0,3,'root',false,[0,2]);edit(7,3,'head');edit(28,4,'wrist',true);edit(70,4,'wrist',true);
 usagiCache.set(clip,out);return out;
}
