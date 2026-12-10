// A04f: discrete capsule self-collision proxies and bounded kinematic correction. Original implementation reuses A02c geometry.
export function capsuleOverlap(a,b,segmentDistance){
 const valid=c=>c&&[c.a,c.b].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&Number.isFinite(c.radius)&&c.radius>0;
 if(!valid(a)||!valid(b))throw Error("invalid collision capsule");
 const distance=segmentDistance(a.a,a.b,b.a,b.b);
 if(!Number.isFinite(distance)||distance<0)throw Error("invalid segment distance");
 const gap=distance-a.radius-b.radius;
 return {distance,gap,penetration:Math.max(0,-gap)};
}
export function createBodyCollision(def,skeleton,m,geometry,contact,projectJoint){
 const p=def.proportions,mascot=def.profile==="usagi",I=[0,0,0,1],D=Math.PI/180;
 const {add,sub,scale,len,dot,mul,qnorm,rotate,finite}=m;
 const aa=(axis,deg)=>[...axis.map(v=>v*Math.sin(deg*D/2)),Math.cos(deg*D/2)];
 const angle=(a,b)=>2*Math.acos(Math.min(1,Math.abs(dot(qnorm(a),qnorm(b)))));
 const channels=["pelvis","spine","spine2","chest","upperChest","neck","head",...["L","R"].flatMap(s=>["clavicle","scapula","upperArm","forearm","hand","thigh","shin","foot"].map(n=>n+s))];
 function capsules({pose={},root=[0,0,0]}={}){
  const w=skeleton.forward(pose,root),out=[];
  const pos=n=>w[n].position,local=(n,v)=>add(pos(n),rotate(w[n].rotation,v)),mid=(a,b,t)=>add(a,scale(sub(b,a),t));
  const cap=(id,a,b,radius)=>out.push({id,a,b,radius});
  cap("pelvis",local("pelvis",[-p.hip*.45,0,0]),local("pelvis",[p.hip*.45,0,0]),p.hip*.64);
  cap("torso",pos("spine"),pos("upperChest"),p.shoulder*(mascot?.63:.55));
  cap("head",local("head",[0,p.head*.15,0]),local("head",[0,p.head*.65,0]),p.head*(mascot?.85:.68));
  for(const [s,d] of [["L",1],["R",-1]]){
   const link=(id,a,b,r,t=.0,u=1)=>cap(id+s,mid(pos(a+s),pos(b+s),t),mid(pos(a+s),pos(b+s),u),r);
   link("upperArm","upperArm","forearm",p.upperArm*.16,.24,1);
   link("forearm","forearm","hand",p.forearm*.14);
   cap("hand"+s,local("hand"+s,[d*p.palm*.18,0,0]),local("hand"+s,[d*p.palm*.85,0,0]),p.palm*(mascot?.36:.29));
   link("thigh","thigh","shin",p.thigh*(mascot?.30:.19),.25,1);
   link("shin","shin","foot",p.shin*(mascot?.24:.13));
   cap("foot"+s,local("foot"+s,[0,-p.ankle*.48,-p.foot*.12]),local("foot"+s,[0,-p.ankle*.48,p.foot*.74]),p.ankle*.48);
   if(mascot)cap("ear"+s,pos("ear1"+s),pos("ear3"+s),p.head*.16);
  }
  if(mascot)cap("tail",pos("tail1"),pos("tail2"),p.hip*.26);
  return out;
 }
 const group=id=>/^[LR]$/.test(id.slice(-1))?id.slice(0,-1):id;
 function excluded(a,b){
  const ga=group(a),gb=group(b),s=a.slice(-1),t=b.slice(-1);
  const pair=[ga,gb].sort().join(":");
  if(["pelvis:torso","head:torso","head:ear","ear:head","pelvis:tail","pelvis:thigh"].includes(pair))return true;
  if(s===t&&["L","R"].includes(s)&&["forearm:upperArm","forearm:hand","shin:thigh","foot:shin"].includes(pair))return true;
  // Upper-arm shoulder and torso overlap is allowed by this coarse proxy.
  if(pair==="torso:upperArm")return true;
  return false;
 }
 function diagnose({pose={},root=[0,0,0],tolerance=.002}={}){
  if(!Number.isFinite(tolerance)||tolerance<0)throw Error("invalid tolerance");
  const c=capsules({pose,root}),pairs=[];let checked=0,excludedPairs=0,energy=0,maxPenetration=0;
  for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++){
   if(excluded(c[i].id,c[j].id)){excludedPairs++;continue;}
   checked++;
   const r=capsuleOverlap(c[i],c[j],geometry.segmentDistance);
   maxPenetration=Math.max(maxPenetration,r.penetration);
   if(r.penetration>0){pairs.push({a:c[i].id,b:c[j].id,...r});energy+=Math.max(0,r.penetration-tolerance)**2;}
  }
  return {capsules:c,pairs:pairs.sort((a,b)=>b.penetration-a.penetration),checked,excludedPairs,maxPenetration,energy,proxyCollisionFree:maxPenetration<=tolerance,meshVerified:false};
 }
 function solve({pose={},root=[0,0,0],locks={},floorY=0,active=channels,iterations=8,tolerance=.002,contactTolerance=.005,maxAngleChange=30}={}){
  if(!finite(root,3)||!Number.isFinite(floorY)||![tolerance,contactTolerance,maxAngleChange].every(x=>Number.isFinite(x)&&x>=0)||maxAngleChange>90||!Number.isInteger(iterations)||iterations<1||iterations>20||!Array.isArray(active)||new Set(active).size!==active.length||active.some(n=>!channels.includes(n))||!locks||typeof locks!=="object"||Array.isArray(locks)||Object.entries(locks).some(([k,v])=>!contact.ids.includes(k)||!Array.isArray(v)||v.length!==2||!v.every(x=>finite(x,3))))throw Error("invalid collision settings");
  const prior={...pose},keys=Object.keys(locks);
  function evaluate(q){
   const collision=diagnose({pose:q,root,tolerance}),samples=contact.sample({pose:q,root,floorY}),residuals=Object.fromEntries(keys.map(k=>[k,Math.max(...samples[k].points.map((v,i)=>len(sub(v,locks[k][i]))))]));
   const penetration=Math.max(...Object.values(samples).map(s=>s.penetration));
   return {pose:q,collision,residuals,penetration};
  }
  const initial=evaluate(prior),caps=Object.fromEntries(keys.map(k=>[k,Math.max(initial.residuals[k],contactTolerance)])),floorCap=Math.max(initial.penetration,contactTolerance);
  let best=initial;const trace=[initial.collision.energy];
  for(let pass=0;pass<iterations&&best.collision.energy>1e-14;pass++){
   const step=Math.max(.5,18*Math.pow(.72,pass));
   for(const n of active)for(const axis of [[1,0,0],[0,1,0],[0,0,1]])for(const sign of [-1,1]){
    const q=projectJoint(n,mul(best.pose[n]??I,aa(axis,sign*step)));
    if(angle(prior[n]??I,q)>maxAngleChange*D+1e-9)continue;
    const v=evaluate({...best.pose,[n]:q});
    if(v.penetration>floorCap+1e-10||keys.some(k=>v.residuals[k]>caps[k]+1e-10))continue;
    if(v.collision.maxPenetration>best.collision.maxPenetration+1e-10)continue;
    if(v.collision.energy<best.collision.energy-1e-13)best=v;
   }
   trace.push(best.collision.energy);
  }
  return {pose:best.pose,root:[...root],before:initial.collision,after:best.collision,contactResiduals:best.residuals,contactCaps:caps,floorPenetrationM:best.penetration,floorCap,energyTrace:trace,limitScope:active,meshVerified:false,continuousCollisionVerified:false,forceVerified:false};
 }
 return {capsules,diagnose,solve,channels:[...channels]};
}
