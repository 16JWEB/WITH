// A02b: independent 3D swing/twist limits and optional shoulder coupling. Synthetic canonical rig only.
export function createBodyControls(profile){
 if(!["male","female","usagi"].includes(profile))throw Error("unknown profile");
 const I=[0,0,0,1],D=Math.PI/180,X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),scale=(a,k)=>a.map(v=>v*k),clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
 const unit=q=>{if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))throw Error("invalid quaternion");const n=Math.hypot(...q);if(!Number.isFinite(n)||n<1e-12)throw Error("invalid quaternion norm");return scale(q,1/n);};
 const canonical=(q,r)=>{q=unit(q);const k=[q[3],... [r.axis,r.u,r.v].map(a=>dot(a,q.slice(0,3)))].find(x=>Math.abs(x)>1e-12);return k<0?scale(q,-1):q;};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const inv=q=>[-q[0],-q[1],-q[2],q[3]],aa=(a,d)=>[...scale(a,Math.sin(d*D/2)),Math.cos(d*D/2)];
 const rotate=(q,v)=>mul(mul(q,[...v,0]),inv(q)).slice(0,3);
 const rules=Object.create(null);
 // Provisional authored limits adapted from MASTER MOTION V2; not clinical ranges.
 const add=(id,axis,u,v,ur,vr,tr)=>{rules[id]={axis,u,v,ur,vr,tr};};
 for(const [n,ur,vr,tr] of [["pelvis",[-35,40],[-25,25],[-45,45]],["spine",[-20,25],[-15,15],[-15,15]],["spine2",[-20,25],[-15,15],[-15,15]],["chest",[-20,25],[-18,18],[-22,22]],["upperChest",[-15,20],[-15,15],[-18,18]],["neck",[-45,50],[-35,35],[-60,60]],["head",[-25,30],[-20,20],[-30,30]]])add(n,Y,X,Z,ur,vr,tr);
 for(const [s,d] of [["L",1],["R",-1]]){
  const a=X,b=scale(Y,-d),c=scale(Z,d);
  add("clavicle"+s,a,b,c,[-20,30],[-25,25],[-20,20]);
  add("scapula"+s,a,b,c,[-20,25],[-15,35],[-15,15]);
  add("upperArm"+s,a,b,c,[-100,125],[-95,175],[-95,95]);
  add("thigh"+s,scale(Y,-d),X,scale(Z,d),[-135,35],[-30,65],[-50,55]);
  add("shin"+s,scale(Y,-d),X,scale(Z,d),[-3,155],[-5,5],[-15,15]);
  add("foot"+s,scale(Z,d),X,scale(Y,d),[-25,55],[-20,20],[-25,25]);
  add("toe"+s,scale(Z,d),X,scale(Y,d),[-75,35],[-8,8],[-8,8]);
 }
 function constrain(id,input){
  const r=rules[id];if(!r)throw Error("unsupported body joint "+id);
  const q=canonical(input,r),p=dot(q.slice(0,3),r.axis),l=Math.hypot(p,q[3]),t=l<1e-10?I:canonical([...scale(r.axis,p/l),q[3]/l],r);
  const sw=canonical(mul(q,inv(t)),r),m=Math.hypot(...sw.slice(0,3)),angle=2*Math.atan2(m,sw[3])/D;
  const vec=m<1e-10?[0,0,0]:scale(sw.slice(0,3),angle/m);
  let u=clamp(dot(vec,r.u),...r.ur),v=clamp(dot(vec,r.v),...r.vr),tw=clamp(2*Math.atan2(dot(t.slice(0,3),r.axis),t[3])/D,...r.tr);
  const ellipse=Math.hypot(u/(u<0?-r.ur[0]:r.ur[1]),v/(v<0?-r.vr[0]:r.vr[1]));
  if(ellipse>1){u/=ellipse;v/=ellipse;}
  if(id.startsWith("shin")){const max=3+12*clamp(u/35,0,1);tw=clamp(tw,-max,max);}
  const k=Math.hypot(u,v),a=k<1e-10?I:aa(r.u.map((x,i)=>(x*u+r.v[i]*v)/k),k);
  const out=canonical(mul(a,aa(r.axis,tw)),r);
  return {q:out,swing:[u,v],twist:tw,errorDeg:2*Math.acos(clamp(Math.abs(dot(q,out)),0,1))/D,singularTwist:l<1e-10};
 }
 function pose(input={},options={}){
  if(!input||typeof input!=="object"||Array.isArray(input))throw Error("invalid pose");
  if(!options||typeof options!=="object"||Array.isArray(options)||Object.keys(options).some(k=>k!=="autoShoulder")||(Object.hasOwn(options,"autoShoulder")&&typeof options.autoShoulder!=="boolean"))throw Error("invalid options");
  const joints=Object.create(null),diagnostics=Object.create(null),shoulder=Object.create(null);
  for(const [n,q] of Object.entries(input)){const p=constrain(n,q);joints[n]=p.q;diagnostics[n]=p;}
  if(options.autoShoulder)for(const [s,d] of [["L",1],["R",-1]]){
   const arm="upperArm"+s,clav="clavicle"+s,scap="scapula"+s;
   if(!Object.hasOwn(joints,arm))continue;
   if(Object.hasOwn(input,clav)||Object.hasOwn(input,scap))throw Error("auto shoulder conflicts with explicit shoulder channels");
   const goal=joints[arm],elevation=Math.asin(clamp(rotate(goal,[d,0,0])[1],-1,1))/D,lift=clamp((elevation-20)/70,0,1);
   const cq=constrain(clav,aa([0,0,d],10*lift)),sq=constrain(scap,aa([0,0,d],28*lift)),girdle=mul(cq.q,sq.q),comp=constrain(arm,mul(inv(girdle),goal));
   joints[clav]=cq.q;joints[scap]=sq.q;joints[arm]=comp.q;diagnostics[clav]=cq;diagnostics[scap]=sq;diagnostics[arm]=comp;
   shoulder[s]={elevation,clavicleLift:10*lift,scapulaLift:28*lift,orientationErrorDeg:2*Math.acos(clamp(Math.abs(dot(unit(mul(girdle,comp.q)),goal)),0,1))/D};
  }
  return {profile,joints,diagnostics,shoulder};
 }
 return {constrain,pose,rules:JSON.parse(JSON.stringify(rules))};
}
