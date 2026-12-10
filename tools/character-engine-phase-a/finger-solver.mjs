// A02c: synthetic capsule proxies and bounded 3D finger coordinate descent. No mesh guarantees.
export function handGeometryMath(){
 const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]),scale=(a,s)=>a.map(v=>v*s),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),length=v=>Math.hypot(...v),clamp=x=>Math.max(0,Math.min(1,x));
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 function segmentDistance(a,b,c,d){
  if(![a,b,c,d].every(finite))throw Error("invalid segment");
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w);
  // Minimum of a convex quadratic on a square: four boundary candidates and interior if nonsingular.
  const pairs=[[0,C?clamp(E/C):0],[1,C?clamp((E+B)/C):0],[A?clamp(-D/A):0,0],[A?clamp((B-D)/A):0,1]];
  const den=A*C-B*B;
  if(den>1e-12*A*C){const s=(B*E-C*D)/den,t=(A*E-B*D)/den;if(s>=0&&s<=1&&t>=0&&t<=1)pairs.push([s,t]);}
  return Math.min(...pairs.map(([s,t])=>length(sub(add(w,scale(u,s)),scale(v,t)))));
 }
 function rotate(q,p){
  if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||!finite(p))throw Error("invalid rotation");
  const l=Math.hypot(...q);if(!Number.isFinite(l)||l<1e-12)throw Error("invalid rotation norm");
  const [x,y,z,w]=q.map(v=>v/l),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],u=[x,y,z],t=scale(cross(u,p),2);
  return add(p,add(scale(t,w),cross(u,t)));
 }
 return {sub,add,scale,length,finite,segmentDistance,rotate};
}
export function createFingerSolver(def,skeleton,controls,math){
 const F=["thumb","index","middle","ring","pinky"],{sub,add,scale,length,finite,segmentDistance,rotate}=math;
 const digit=def?.proportions?.digit;
 if(!Number.isFinite(digit)||digit<=0||!["male","female","usagi"].includes(def.profile))throw Error("invalid profile");
 const defs=new Map(def.joints.map(j=>[j.id,j]));
 const radii=F.map((f,i)=>digit*(def.profile==="usagi"?.25:.20)*[1.05,1,1,.94,.82][i]);
 const copy=x=>JSON.parse(JSON.stringify(x));
 function geometry(side,pose={},root=[0,0,0]){
  if(!["L","R"].includes(side))throw Error("invalid side");
  const d=side==="L"?1:-1,w=skeleton.forward(pose,root),segments={},tips={};
  for(let i=0;i<F.length;i++){
   const f=F[i],chain=[1,2,3].map(k=>w[f+k+side]),last=defs.get(f+"3"+side);
   if(!last||chain.some(x=>!x))throw Error("missing digit chain");
   // Distal endpoint is a proxy, not a mesh surface: extrapolate 80% of previous phalanx length.
   const tip=add(chain[2].position,rotate(chain[2].rotation,[d*length(last.offset)*.8,0,0]));
   const points=[...chain.map(x=>x.position),tip];
   segments[f]=[0,1,2].map(k=>({a:points[k],b:points[k+1],radius:radii[i]*[1,.88,.78][k]}));
   tips[f]=tip;
  }
  return {segments,tips};
 }
 function metrics(g,targets={},contacts=[]){
  let targetError=0,contactError=0,penetration=0,maxPenetration=0,pairs=0;
  const residuals={},contactResiduals=[];
  for(const [f,v] of Object.entries(targets)){const e=length(sub(g.tips[f],v));residuals[f]=e;targetError+=e*e;}
  for(const [a,b] of contacts){const gap=length(sub(g.tips[a],g.tips[b]))-g.segments[a][2].radius-g.segments[b][2].radius;contactResiduals.push({digits:[a,b],gap});contactError+=gap*gap;}
  for(let i=0;i<F.length;i++)for(let j=i+1;j<F.length;j++)for(const a of g.segments[F[i]])for(const b of g.segments[F[j]]){
   const overlap=Math.max(0,a.radius+b.radius-segmentDistance(a.a,a.b,b.a,b.b));
   if(overlap>1e-9){pairs++;penetration+=overlap*overlap;maxPenetration=Math.max(maxPenetration,overlap);}
  }
  return {targetError,contactError,penetration,maxPenetration,pairs,residuals,contactResiduals};
 }
 function solve(side,{targets={},contacts=[],initial={},basePose={},root=[0,0,0],iterations=12,collisionWeight=4,active=null}={}){
  if(!["L","R"].includes(side)||!finite(root)||!Number.isInteger(iterations)||iterations<1||iterations>40||!Number.isFinite(collisionWeight)||collisionWeight<0)throw Error("invalid solve settings");
  if(!targets||typeof targets!=="object"||Array.isArray(targets)||Object.entries(targets).some(([f,p])=>!F.includes(f)||!finite(p)))throw Error("invalid target");
  if(!Array.isArray(contacts)||contacts.some(p=>!Array.isArray(p)||p.length!==2||p[0]===p[1]||p.some(f=>!F.includes(f))))throw Error("invalid contacts");
  if(!initial||typeof initial!=="object"||Array.isArray(initial)||Object.keys(initial).some(f=>!F.includes(f)))throw Error("invalid initial");
  if(!basePose||typeof basePose!=="object"||Array.isArray(basePose)||Object.keys(basePose).some(n=>F.some(f=>[1,2,3].some(k=>n===f+k+side))))throw Error("base pose owns same-side digit");
  const requested=new Set([...Object.keys(targets),...contacts.flat()]);
  const vars=active??(requested.size?[...requested]:F);
  if(!Array.isArray(vars)||new Set(vars).size!==vars.length||vars.some(f=>!F.includes(f))||[...requested].some(f=>!vars.includes(f)))throw Error("invalid active digits");
  const init=controls.pose(side,{digits:initial}),angles=Object.fromEntries(F.map(f=>[f,[1,2,3].map(k=>[...(init.limits[f+k+side]??[0,0,0])])]));
  const reference=copy(angles);
  function evalPose(){
   const joints=controls.pose(side,{digits:angles}).joints,g=geometry(side,{...basePose,...joints},root),m=metrics(g,targets,contacts);
   let prior=0;for(const f of vars)for(let k=0;k<3;k++)for(let a=0;a<3;a++)prior+=((angles[f][k][a]-reference[f][k][a])/180)**2;
   return {joints,g,m,cost:(m.targetError+2*m.contactError+collisionWeight*m.penetration)/(digit*digit)+1e-5*prior};
  }
  let best=evalPose();const before=best.m,initialCost=best.cost;
  for(let pass=0;pass<iterations;pass++){
   const step=Math.max(.5,18*Math.pow(.76,pass));
   for(const f of vars)for(let k=0;k<3;k++)for(let a=0;a<3;a++){
    const old=angles[f][k][a],range=controls.ranges(f,k+1)[a];let chosen=old;
    for(const sign of [-1,1]){
     angles[f][k][a]=Math.max(range[0],Math.min(range[1],old+sign*step));
     const cand=evalPose();if(cand.cost<best.cost-1e-12){best=cand;chosen=angles[f][k][a];}
    }
    angles[f][k][a]=chosen;
   }
  }
  best=evalPose();
  const tolerance=digit*.12;
  return {joints:best.joints,angles:copy(angles),before,after:best.m,tips:best.g.tips,initialCost,cost:best.cost,tolerance,
   targetReached:Object.values(best.m.residuals).every(e=>e<=tolerance)&&best.m.contactResiduals.every(c=>Math.abs(c.gap)<=tolerance),
   proxyCollisionFree:best.m.maxPenetration<=1e-6,meshCollisionVerified:false};
 }
 return {geometry,metrics,solve};
}
