// Right-leg swing only. Keep the original beat and apex, and leave the
// supporting leg and the first planted frame untouched.
export const FIRESTARTER_KICK_TRANSITIONS=[[731,741],[755,767]];
const stride=210;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const scale=(a,w)=>a.map(x=>x*w);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const len=a=>Math.hypot(...a);
const norm=a=>scale(a,1/Math.max(1e-8,len(a)));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const perpendicular=a=>norm(cross(a,Math.abs(a[0])<.75?[1,0,0]:[0,0,1]));
function arc(a,b,t){
 const x=norm(a),y=norm(b),d=clamp(dot(x,y),-1,1);
 if(d>.9999)return norm(add(scale(x,1-t),scale(y,t)));
 const angle=Math.acos(d)*t,pole=d<-.9999?perpendicular(x):norm(sub(y,scale(x,d)));
 return add(scale(x,Math.cos(angle)),scale(pole,Math.sin(angle)));
}
function swing(v,from,to){
 const a=norm(from),b=norm(to),d=clamp(dot(a,b),-1,1),c=cross(a,b);
 if(d>.99999)return v;
 const axis=len(c)>1e-7?norm(c):perpendicular(a);
 return add(add(scale(v,d),scale(cross(axis,v),Math.sqrt(Math.max(0,1-d*d)))),scale(axis,dot(axis,v)*(1-d)));
}
export function smoothFirestarterLateKick(clip){
 if(clip.adminR2!==true||clip.fps!==60||clip.count!==962||clip.positions?.length!==stride*clip.count||clip.support?.length!==3*clip.count)return clip;
 const raw=clip.positions,positions=new Int16Array(raw);
 const read=(f,j)=>Array.from(raw.subarray(f*stride+j*3,f*stride+j*3+3));
 const vec=(f,j,k)=>sub(read(f,k),read(f,j));
 const put=(f,j,v)=>v.forEach((x,k)=>positions[f*stride+j*3+k]=clamp(Math.round(x),-32768,32767));
 for(const [start,end] of FIRESTARTER_KICK_TRANSITIONS){
  const dirs=[[10,12],[12,14],[14,18]].map(([j,k])=>[vec(start,j,k),vec(end,j,k)]);
  for(let f=start+1;f<end;f++){
   if(clip.support[f*3+1]!==0||clip.support[f*3+2]!==0)continue;
   const t=(f-start)/(end-start),u=.55*t+.45*t*t*(3-2*t);
   const [thigh,shin,foot]=dirs.map(([a,b])=>arc(a,b,u));
   const H=read(f,10),K=add(H,scale(thigh,len(vec(f,10,12)))),A=add(K,scale(shin,len(vec(f,12,14))));
   put(f,12,K);put(f,14,A);
   for(const j of [18,19,20])put(f,j,add(A,swing(vec(f,14,j),vec(f,14,18),foot)));
  }
 }
 return {...clip,positions};
}
