// Source 023, aligned by audio. After heart/outward hit the inner hands
// extend toward each other, palms vertical. They never snap together.
// Authored once in shared landmarks, before all character rig adaptations.
const xyz=210,up=[0,1,0];
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const scale=(v,k)=>v.map(x=>x*k),mix=(a,b,k)=>add(scale(a,1-k),scale(b,k));
const len=v=>Math.hypot(...v),unit=v=>scale(v,1/Math.max(1e-8,len(v)));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const ease=(t,a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*x*(10+x*(-15+6*x));};
// A's first sustained tilt starts just after 1.60 s on the common audio clock.
export const NEON_FIRST_LEAN_SECONDS=1.60;
export const neonSameOpeningWeight=t=>1-ease(t,NEON_FIRST_LEAN_SECONDS,1.75);
export const neonPlantedOpeningWeight=t=>1-ease(t,1.71,1.94);
export const neonOpenReachWeight=t=>ease(t,15.76,15.885)*(1-ease(t,15.955,16.11));
export function withNeonOpeningAndPalms(id,clip,aClip){
 const b=id==='duet-b';
 if(!b&&id!=='duet-a')return clip;
 if(b&&(!aClip||aClip.count!==clip.count||aClip.fps!==clip.fps))throw Error('NEON A/B source mismatch');
 const src=clip.positions,out=src.slice(),support=b?clip.support.slice():clip.support;
 const s=b?6:5,e=b?8:7,w=b?41:62, hand=w-20, direction=b?1:-1;
 const targetRay=unit([direction,-.19,.05]),palmNormal=[direction,0,0];
 const palmY=unit([direction*.13,1,.045]);
 const across=unit(cross(palmY,scale(palmNormal,b?-1:1))); // points pinky -> index
 const get=(arr,i,j)=>Array.from(arr.slice(i*xyz+j*3,i*xyz+j*3+3));
 const set=(i,j,v)=>out.set(v.map(Math.round),i*xyz+j*3);
 for(let f=0;f<clip.count;f++){
  const t=f/clip.fps;
  if(b&&t<1.94){
   // Hold the actual first pose, not A's frame-by-frame waiting motion.
   // Upper body moves on A's first accent. The legs wait for B's own step;
   // B's authored pelvis centre and A/B stage slots are never replaced.
   const gain=neonSameOpeningWeight(t),legs=neonPlantedOpeningWeight(t);
   const off=sub(mix(get(src,f,9),get(src,f,10),.5),mix(get(aClip.positions,0,9),get(aClip.positions,0,10),.5));
   for(let j=0;j<70;j++)set(f,j,mix(get(src,f,j),add(get(aClip.positions,0,j),off),j>=9&&j<=20?legs:gain));
   for(let j=0;j<3;j++)support[f*3+j]=Math.round(clip.support[f*3+j]+(aClip.support[j]-clip.support[f*3+j])*legs);
  }
  const k=neonOpenReachWeight(t);
  if(!k)continue;
  const shoulder=get(src,f,s),elbow=get(src,f,e),wrist=get(src,f,w);
  const upper=sub(elbow,shoulder),lower=sub(wrist,elbow),l0=len(upper),l1=len(lower);
  const bend=[0,-1,0],d0=unit(add(targetRay,scale(bend,.09))),d1=unit(add(targetRay,scale(bend,-.12)));
  const e2=add(shoulder,scale(unit(mix(unit(upper),d0,k)),l0));
  const w2=add(e2,scale(unit(mix(unit(lower),d1,k)),l1));
  set(f,e,e2);set(f,w,w2);
  const mid=len(sub(get(src,f,hand+11),wrist));
  for(let d=0;d<5;d++){
   const base=hand+d*4+3,root=get(src,f,base);
   const spread=[.73,.35,.02,-.31,-.57][d];
   const lead=[.42,.94,1,.95,.79][d];
   const palm=add(scale(palmY,mid*lead),scale(across,mid*spread));
   let at=add(w2,mix(sub(root,wrist),palm,k));
   set(f,base,at);
   for(let j=1;j<=3;j++){
    const seg=sub(get(src,f,base-j),get(src,f,base-j+1));
    const opened=unit(add(palmY,scale(across,[.79,.13,0,-.12,-.25][d])));
    at=add(at,scale(unit(mix(unit(seg),opened,k)),len(seg)));
    set(f,base-j,at);
   }
  }
 }
 return {...clip,positions:out,support,...(b?{neonUneditedOpening:src.slice(0,xyz),neonSameOpeningWeight}:{} )};
}
