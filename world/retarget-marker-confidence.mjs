// Reject only simultaneous forearm and palm tracking collapse bracketed by
// normal-length observations. Restore directions on the unit sphere, not
// positions or beats, because Cartesian midpoint tracking can shorten a limb.
const stride=210;
const sides=[[7,62,53],[8,41,32]]; // elbow, wrist, middle knuckle
const edge=(T,clip,frame,a,b)=>{
 const p=clip.positions,o=frame*stride;
 return new T.Vector3(p[o+3*b]-p[o+3*a],p[o+3*b+1]-p[o+3*a+1],p[o+3*b+2]-p[o+3*a+2]);
};
export function compileCollapsedHandDirections(T,clip,{bridge=false}={}){
 const corrections=[new Map(),new Map()],cuts=new Set(clip.cuts??[]);
 const half=(a,b)=>a.clone().normalize().add(b.clone().normalize()).normalize().multiplyScalar((a.length()+b.length())*.00005);
 const collapsed=(a,b,c)=>{
  const l=a.length(),r=c.length(),m=b.length();
  return Math.min(l,r)>0&&Math.min(l,r)/Math.max(l,r)>.70&&m<Math.min(l,r)*.65&&a.angleTo(c)<Math.PI*.84;
 };
 for(const [side,[e,w,m]] of sides.entries())for(let f=1;f<clip.count-1;f++){
  if(cuts.has(f)||cuts.has(f+1))continue;
  const a=[-1,0,1].map(i=>edge(T,clip,f+i,e,w)),b=[-1,0,1].map(i=>edge(T,clip,f+i,w,m));
  if(collapsed(...a)&&collapsed(...b))corrections[side].set(f,{forearm:half(a[0],a[2]),palmUp:half(b[0],b[2])});
 }
 if(bridge){
  const q=new T.Quaternion(),i=new T.Quaternion();
  const smooth=t=>t*t*(3-2*t);
  for(const [side,[elbow,wrist,middle]] of sides.entries()){
   const points=[...corrections[side].keys()].sort((a,b)=>a-b),windows=[];
   for(const center of points){
    let l=Math.max(0,center-3),r=Math.min(clip.count-1,center+3);
    for(let f=l+1;f<=center;f++)if(cuts.has(f))l=f;
    for(let f=center+1;f<=r;f++)if(cuts.has(f)){r=f-1;break;}
    const previous=windows.at(-1);
    if(previous&&l<previous[1])previous[1]=Math.max(previous[1],r);
    else if(l<center&&r>center)windows.push([l,r]);
   }
   for(const [l,r] of windows){
    const joint=(a,b,f)=>{
     const L=edge(T,clip,l,a,b),R=edge(T,clip,r,a,b),lenL=L.length(),lenR=R.length();
     if(Math.min(lenL,lenR)<1)return edge(T,clip,f,a,b).multiplyScalar(.0001);
     const t=(f-l)/(r-l),A=L.normalize(),B=R.normalize();
     if(A.dot(B)<-.93)return edge(T,clip,f,a,b).multiplyScalar(.0001);
     i.identity();q.setFromUnitVectors(A,B);
     return A.applyQuaternion(i.slerp(q,smooth(t))).multiplyScalar((lenL+(lenR-lenL)*t)*.0001);
    };
    for(let f=l+1;f<r;f++)corrections[side].set(f,{forearm:joint(elbow,wrist,f),palmUp:joint(wrist,middle,f)});
   }
  }
 }
 return corrections;
}