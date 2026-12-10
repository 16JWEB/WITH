// A04e: 3D synthetic floor contact proxies, independent state and bounded anchor correction.
export function contactGeometry(){
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 function floorPoint(center,radius,floorY=0){
  if(!finite(center)||!Number.isFinite(radius)||radius<0||!Number.isFinite(floorY))throw Error("invalid contact geometry");
  const point=[center[0],center[1]-radius,center[2]],height=point[1]-floorY;
  return {point,height,penetration:Math.max(0,-height),projected:[point[0],floorY,point[2]]};
 }
 function anchorError(points,anchors){
  if(!Array.isArray(points)||!Array.isArray(anchors)||!points.length||points.length!==anchors.length||![...points,...anchors].every(finite))throw Error("invalid contact markers");
  const errors=points.map((p,i)=>Math.hypot(...p.map((v,k)=>v-anchors[i][k])));
  return {max:Math.max(...errors),rms:Math.hypot(...errors)/Math.sqrt(errors.length)};
 }
 return {floorPoint,anchorError};
}
export function createBodyContact(def,skeleton,m,geo,trackerFactory,projectJoint){
 const p=def.proportions;
 if(!["male","female","usagi"].includes(def.profile)||![p?.palm,p?.foot,p?.ankle,p?.thigh,p?.torso,p?.hip,p?.upperArm,p?.head].every(x=>Number.isFinite(x)&&x>0))throw Error("invalid profile");
 const I=[0,0,0,1],D=Math.PI/180,ids=["footL","footR","palmL","palmR","kneeL","kneeR","elbowL","elbowR","seat","back","head"];
 const {add,sub,scale,len,dot,mul,qnorm,rotate,finite}=m;
 const aa=(a,d)=>[...a.map(v=>v*Math.sin(d*D/2)),Math.cos(d*D/2)];
 const jointGroups={footL:["thighL","shinL","footL"],footR:["thighR","shinR","footR"],palmL:["clavicleL","scapulaL","upperArmL","forearmL","handL"],palmR:["clavicleR","scapulaR","upperArmR","forearmR","handR"],kneeL:["thighL"],kneeR:["thighR"],elbowL:["upperArmL"],elbowR:["upperArmR"],seat:["pelvis"],back:["pelvis","spine","spine2","chest"],head:["pelvis","spine","spine2","chest","upperChest","neck","head"]};
 function sample({pose={},root=[0,0,0],floorY=0}={}){
  if(!finite(root,3)||!Number.isFinite(floorY))throw Error("invalid body contact frame");
  const w=skeleton.forward(pose,root),out={};
  const local=(n,v)=>add(w[n].position,rotate(w[n].rotation,v));
  const set=(id,joint,points)=>{
   const height=Math.min(...points.map(v=>v[1]-floorY));
   out[id]={joint,points,rotation:w[joint].rotation,height,penetration:Math.max(0,-height)};
  };
  const sphere=(id,joint,offset,r)=>{const pt=geo.floorPoint(local(joint,offset),r,floorY).point;set(id,joint,[pt,[...pt]]);};
  for(const [s,d] of [["L",1],["R",-1]]){
   set("foot"+s,"foot"+s,[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>local("foot"+s,v)));
   const depth=p.palm*(def.profile==="usagi"?.30:.22);
   set("palm"+s,"hand"+s,[[d*p.palm*.20,-depth,0],[d*p.palm*.76,-depth,0]].map(v=>local("hand"+s,v)));
   sphere("knee"+s,"shin"+s,[0,0,p.thigh*.065],p.thigh*.12);
   sphere("elbow"+s,"forearm"+s,[0,0,0],p.upperArm*.12);
  }
  sphere("seat","pelvis",[0,-p.hip*.45,-p.hip*.60],p.hip*.70);
  sphere("back","chest",[0,0,-p.hip*.65],p.hip*.75);
  sphere("head","head",[0,p.head*.35,0],p.head*.7);
  return out;
 }
 function createTracker(options={}){
  const trackers=Object.fromEntries(ids.map(id=>[id,trackerFactory(options)]));let last=null;
  return {reset(){for(const t of Object.values(trackers))t.reset();last=null;},step({time,pose={},root=[0,0,0],floorY=0,confidence={}}){
   if(!Number.isFinite(time)||last!==null&&time<=last||!confidence||typeof confidence!=="object"||Array.isArray(confidence)||Object.entries(confidence).some(([k,v])=>!ids.includes(k)||v!==null&&(!Number.isFinite(v)||v<0||v>1)))throw Error("invalid body contact time/confidence");
   const samples=sample({pose,root,floorY}),contacts={},locks={};
   for(const id of ids){
    const g=samples[id],c=trackers[id].step({time,ankle:g.points[0],rotation:g.rotation,sole:g.points,floorY,confidence:confidence[id]??null});
    contacts[id]=c;if(c.locked)locks[id]=c.lock.sole;
   }
   last=time;return {contacts,locks,samples,source:"synthetic-contact-proxy"};
  }};
 }
 function solve({pose={},root=[0,0,0],floorY=0,locks={},maxRootShift=.12,iterations=10,tolerance=.005,footTolerance=.005}={}){
  if(!finite(root,3)||!Number.isFinite(floorY)||![maxRootShift,tolerance,footTolerance].every(x=>Number.isFinite(x)&&x>=0)||maxRootShift>2||!Number.isInteger(iterations)||iterations<1||iterations>30||!locks||typeof locks!=="object"||Array.isArray(locks)||Object.entries(locks).some(([k,v])=>!ids.includes(k)||!Array.isArray(v)||v.length!==2||!v.every(x=>finite(x,3))))throw Error("invalid body contact solve");
  const keys=ids.filter(k=>Object.hasOwn(locks,k)),origin=[...root],owned=[...new Set(keys.flatMap(k=>jointGroups[k]))],prior={...pose};
  const norm=Math.max(.05,p.thigh+p.torso);
  const bounded=r=>{const d=sub(r,origin),l=len(d);return l>maxRootShift?add(origin,scale(d,maxRootShift/l)):[...r];};
  function evaluate(q,r){
   const samples=sample({pose:q,root:r,floorY}),residuals={},penetration=Math.max(...ids.map(k=>samples[k].penetration));
   let cost=0;for(const k of keys){const e=geo.anchorError(samples[k].points,locks[k]);residuals[k]=e.max;cost+=(k.startsWith("foot")?4:1)*(e.rms/norm)**2;}
   cost+=2*(penetration/norm)**2;
   return {pose:q,root:r,samples,residuals,penetration,cost};
  }
  const initial=evaluate(prior,origin);let best=initial;
  const caps=Object.fromEntries(keys.filter(k=>k.startsWith("foot")).map(k=>[k,Math.max(initial.residuals[k],footTolerance)]));
  const floorCap=Math.max(initial.penetration,tolerance),trace=[best.cost];
  function accept(v){
   if(Object.entries(caps).some(([k,c])=>v.residuals[k]>c+1e-10)||v.penetration>floorCap+1e-10)return;
   if(v.cost<best.cost-1e-13)best=v;
  }
  if(keys.length){
   for(let pass=0;pass<iterations;pass++){
    let delta=[0,0,0],weight=0;
    for(const k of keys){const w=k.startsWith("foot")?4:1;for(let i=0;i<2;i++){delta=add(delta,scale(sub(locks[k][i],best.samples[k].points[i]),w));weight+=w;}}
    accept(evaluate(best.pose,bounded(add(best.root,scale(delta,1/weight)))));
    const rs=maxRootShift*.4*Math.pow(.7,pass);
    for(const a of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1])accept(evaluate(best.pose,bounded(add(best.root,scale(a,rs*sign)))));
    const step=Math.max(.3,18*Math.pow(.72,pass));
    for(const n of owned)for(const a of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1]){
     const q=projectJoint(n,mul(best.pose[n]??I,aa(a,sign*step)));
     accept(evaluate({...best.pose,[n]:q},best.root));
    }
    trace.push(best.cost);
   }
  }
  return {pose:best.pose,root:best.root,before:initial.residuals,after:best.residuals,initialPenetrationM:initial.penetration,penetrationM:best.penetration,initialCost:initial.cost,cost:best.cost,costTrace:trace,rootShift:len(sub(best.root,origin)),allContactsReached:keys.length>0&&keys.every(k=>best.residuals[k]<=tolerance),footCaps:caps,limitScope:owned,meshVerified:false,forceVerified:false};
 }
 return {sample,createTracker,solve,ids:[...ids]};
}
