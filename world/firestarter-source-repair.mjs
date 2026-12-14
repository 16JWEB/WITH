// FIRESTARTER R2 source repair candidate. Numeric tests are not visual approval.
export function repairFirestarterSource(clip){
 // Source-specific candidate for the 20261212 capture. Keep the binary and
 // other dances untouched. Times are AUDIO/source time, not screen recording.
 if(clip.fps!==60||clip.count!==962||clip.positions?.length!==962*210||clip.support?.length!==962*3)return clip;
 const original=clip.positions,positions=new Int16Array(original),support=new Uint8Array(clip.support);
 const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]),mul=(a,n)=>a.map(x=>x*n);
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const len=a=>Math.hypot(...a),unit=a=>len(a)>1e-8?mul(a,1/len(a)):[0,0,1];
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,w)=>a+(b-a)*w;
 const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
 const ramp=(t,a,b)=>smooth((t-a)/(b-a));
 const read=(f,j)=>Array.from(original.subarray(f*210+j*3,f*210+j*3+3),v=>v*.0001);
 const readFixed=(f,j)=>Array.from(positions.subarray(f*210+j*3,f*210+j*3+3),v=>v*.0001);
 const write=(f,j,v)=>{for(let k=0;k<3;k++)positions[f*210+j*3+k]=clamp(Math.round(v[k]*10000),-32768,32767);};
 const rotate=(v,axis,a)=>add(add(mul(v,Math.cos(a)),mul(cross(axis,v),Math.sin(a))),mul(axis,dot(axis,v)*(1-Math.cos(a))));
 const swing=(v,from,to)=>{
  const a=unit(from),b=unit(to),c=cross(a,b),d=clamp(dot(a,b),-1,1);
  if(len(c)<1e-7){if(d>0)return v;return rotate(v,unit(cross(a,Math.abs(a[0])<.8?[1,0,0]:[0,1,0])),Math.PI);}
  return rotate(v,unit(c),Math.acos(d));
 };
 const pitch=(v,degrees,w)=>{
  const h=Math.hypot(v[0],v[2]),a=Math.atan2(v[1],h),b=mix(a,degrees*Math.PI/180,w),az=h>1e-7?[v[0]/h,0,v[2]/h]:[0,0,1];
  return [az[0]*Math.cos(b),Math.sin(b),az[2]*Math.cos(b)];
 };
 // Hand-keyed projected elevations from the visible high-kick silhouettes.
 // Depth is inferred from the existing capture, not claimed as measured 3D.
 const keys=[[12.20,5,-65],[12.27,48,18],[12.35,78,73],[12.43,84,85],[12.53,84,85],[12.61,78,78],[12.67,60,50],[12.73,8,-55],[12.82,-58,-70]];
 function target(t,axis){
  for(let i=1;i<keys.length;i++)if(t<=keys[i][0]){const a=keys[i-1],b=keys[i];return mix(a[axis],b[axis],ramp(t,a[0],b[0]));}
  return keys.at(-1)[axis];
 }
 for(let f=0;f<clip.count;f++){
  const t=f/clip.fps;
  // Recover the missed right-leg high kick. Retain native segment lengths
  // and a reachable supporting left foot, with a tapered boundary.
  if(t>12.20&&t<12.82){
   const w=ramp(t,12.20,12.35)*(1-ramp(t,12.65,12.82));
   const lh=read(f,9),lk=read(f,11),la=read(f,13),rh=read(f,10),rk=read(f,12),ra=read(f,14);
   const A=len(sub(lk,lh)),B=len(sub(la,lk)),horizontal=Math.hypot(lh[0]-la[0],lh[2]-la[2]);
   const maxY=Math.sqrt(Math.max(0,(A+B-.0005)**2-horizontal**2));
   const hipY=(lh[1]+rh[1])/2;
   // The reference remains upright through the peak; remove the capture's
   // downward glitch only as far as the original support chain can reach.
   const dy=Math.min(Math.max(0,.015-hipY)*w,Math.max(0,maxY-(lh[1]-la[1])));
   const lift=[0,dy,0];
   for(let j=0;j<70;j++)if(![11,13,15,16,17].includes(j))write(f,j,add(read(f,j),lift));
   if(dy>0){
    const H=add(lh,lift),d=sub(la,H),D=len(d),axis=unit(d);
    const along=(A*A+D*D-B*B)/(2*Math.max(D,1e-8));
    const pole=sub(sub(lk,H),mul(axis,dot(sub(lk,H),axis)));
    const safePole=len(pole)>1e-7?unit(pole):unit(cross(axis,[1,0,0]));
    write(f,11,add(add(H,mul(axis,along)),mul(safePole,Math.sqrt(Math.max(0,A*A-along*along)))));
   }
   const oldThigh=sub(rk,rh),oldShin=sub(ra,rk),H=add(rh,lift);
   const thigh=mul(pitch(oldThigh,target(t,1),w),mix(len(oldThigh),.435,w));
   const shin=mul(pitch(oldShin,target(t,2),w),mix(len(oldShin),.392,w));
   const K=add(H,thigh),F=add(K,shin);
   write(f,12,K);write(f,14,F);
   // Preserve the captured distal foot shape as a rigid unit.
   for(const j of [18,19,20])write(f,j,add(F,swing(sub(read(f,j),ra),oldShin,shin)));
  }
  // Reject false contact only on the raised foot in the two known kick
  // windows. Keep both authored contacts and the entire floor section otherwise.
  if((t>=10.1&&t<=10.95)||(t>=12.1&&t<=12.85)){
   const feet=[[13,15,16,17],[14,18,19,20]].map(ids=>Math.min(...ids.map(j=>readFixed(f,j)[1])));
   for(let i=0;i<2;i++)support[3*f+i]=Math.round(support[3*f+i]*(1-smooth((feet[i]-feet[1-i]-.08)/.14)));
  }
  // The final raw palm ray flips 130+ degrees against the forearm, although
  // the reference retains a gently extended hand. Rotate all hand points as
  // a rigid unit, keeping the captured finger curl/spacing and wrist location.
  if(t>=14.90){
   const w=ramp(t,14.90,15.15),limit=30*Math.PI/180;
   for(const [wrist,elbow,start] of [[62,7,42],[41,8,21]]){
    const W=read(f,wrist),a=unit(sub(read(f,start+11),W)),b=unit(sub(W,read(f,elbow)));
    const angle=Math.acos(clamp(dot(a,b),-1,1));
    if(angle<=limit)continue;
    const axis=cross(a,b);if(len(axis)<1e-7)continue;
    for(let j=start;j<start+20;j++)write(f,j,add(W,rotate(sub(read(f,j),W),unit(axis),(angle-limit)*w)));
   }
  }
 }
 return {...clip,positions,support};
}

export function firestarterRootTravel(x,z){
 // Use equal axes; old .18 depth scale flattened the authored forward walk.
 // Provisional common world scale retains the previous lateral factor.
 return [x*.63,z*.63];
}
