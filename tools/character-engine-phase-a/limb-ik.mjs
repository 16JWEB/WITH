// A03a: analytical world-space two-link IK, explicit pole and reach diagnostics; unconstrained candidate.
export function ikMath(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),scale=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const unit=a=>{const l=len(a);if(!Number.isFinite(l)||l<1e-12)throw Error("degenerate direction");return scale(a,1/l);};
 const qnorm=q=>{if(!finite(q,4))throw Error("invalid quaternion");return unit(q);};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const inv=q=>[-q[0],-q[1],-q[2],q[3]],rotate=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
 const perpendicular=a=>{const candidates=[[1,0,0],[0,1,0],[0,0,1]].sort((x,y)=>Math.abs(dot(x,a))-Math.abs(dot(y,a)));return unit(sub(candidates[0],scale(a,dot(candidates[0],a))));};
 function aim(from,to,fallback){
  const a=unit(from),b=unit(to),d=Math.max(-1,Math.min(1,dot(a,b)));
  if(d>1-1e-14)return [0,0,0,1];
  if(d< -1+1e-14){const p=fallback?sub(fallback,scale(a,dot(a,fallback))):[0,0,0];return [...(len(p)>1e-10?unit(p):perpendicular(a)),0];}
  return qnorm([...cross(a,b),1+d]);
 }
 function solveTwoLink({origin,target,pole,lengths,previousMid=null,previousEnd=null}){
  if(![origin,target,pole].every(v=>finite(v,3))||!finite(lengths,2)||lengths.some(v=>v<1e-8||v>1e4)||[previousMid,previousEnd].some(v=>v!==null&&!finite(v,3)))throw Error("invalid IK inputs");
  const [a,b]=lengths,delta=sub(target,origin),requested=len(delta),lo=Math.abs(a-b),hi=a+b;
  if(!Number.isFinite(requested))throw Error("invalid target distance");
  const prev=previousEnd?sub(previousEnd,origin):[0,0,0],p=sub(pole,origin);
  const dir=requested>1e-10?unit(delta):len(prev)>1e-10?unit(prev):len(p)>1e-10?perpendicular(unit(p)):[1,0,0];
  const project=v=>sub(v,scale(dir,dot(v,dir)));
  let plane=project(p),poleFallback=false;
  if(len(plane)<1e-10){poleFallback=true;plane=previousMid?project(sub(previousMid,origin)):[0,0,0];if(len(plane)<1e-10)plane=perpendicular(dir);}
  const bend=unit(plane),d=Math.max(lo,Math.min(hi,requested));
  // Equal-length exact fold: target equals origin; select a pole-directed midpoint.
  const x=d>1e-12?(a*a-b*b+d*d)/(2*d):0,h=Math.sqrt(Math.max(0,a*a-x*x));
  const mid=add(origin,add(scale(dir,x),scale(bend,h))),end=add(origin,scale(dir,d));
  const residual=len(sub(end,target));
  return {mid,end,residual,reachable:requested>=lo-1e-9&&requested<=hi+1e-9,poleFallback,singular:h<1e-8||requested<1e-10,bendDirection:bend};
 }
 return {finite,add,sub,scale,dot,len,cross,unit,qnorm,mul,inv,rotate,aim,solveTwoLink};
}
export function createLimbIK(def,skeleton,math){
 const {finite,sub,len,qnorm,mul,inv,aim,solveTwoLink}=math,defs=new Map(def.joints.map(j=>[j.id,j]));
 function solve({side,limb,target,pole,pose={},root=[0,0,0],endRotation=null}){
  if(!["L","R"].includes(side)||!["arm","leg"].includes(limb)||!finite(root,3))throw Error("invalid limb request");
  const ids=(limb==="arm"?["upperArm","forearm","hand"]:["thigh","shin","foot"]).map(n=>n+side),[a,b,c]=ids;
  if(defs.get(b)?.parent!==a||defs.get(c)?.parent!==b)throw Error("unsupported limb hierarchy");
  const input=skeleton.forward(pose,root),lengths=[len(defs.get(b).offset),len(defs.get(c).offset)];
  const plan=solveTwoLink({origin:input[a].position,target,pole,lengths,previousMid:input[b].position,previousEnd:input[c].position});
  const out={...pose},identity=[0,0,0,1];
  function setWorld(id,worldQ,state){
   const j=defs.get(id),parent=j.parent===null?identity:state[j.parent].rotation,rest=qnorm(j.rest??identity);
   out[id]=qnorm(mul(inv(rest),mul(inv(parent),worldQ)));
  }
  const upper=aim(sub(input[b].position,input[a].position),sub(plan.mid,input[a].position),math.cross(plan.bendDirection,sub(plan.end,input[a].position)));
  setWorld(a,qnorm(mul(upper,input[a].rotation)),input);
  const stage=skeleton.forward(out,root),lower=aim(sub(stage[c].position,stage[b].position),sub(plan.end,plan.mid),math.cross(plan.bendDirection,sub(plan.end,input[a].position)));
  setWorld(b,qnorm(mul(lower,stage[b].rotation)),stage);
  if(endRotation!==null)setWorld(c,qnorm(endRotation),skeleton.forward(out,root));
  const final=skeleton.forward(out,root);
  return {pose:out,chain:ids,mid:final[b].position,end:final[c].position,targetResidual:len(sub(final[c].position,target)),geometricResidual:len(sub(final[c].position,plan.end)),reachable:plan.reachable,singular:plan.singular,poleFallback:plan.poleFallback,limitsApplied:false,meshVerified:false};
 }
 return {solve};
}
