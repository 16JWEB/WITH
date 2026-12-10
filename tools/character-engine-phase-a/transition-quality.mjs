// A08f: loop seam diagnostics and moving contact-aware transition audit.
export function inspectCycle(sampler,m,{maxJointSeamDeg=.5,maxRootVelocityJump=.15,probeSeconds=.01}={}){
 if(!Number.isFinite(sampler?.duration)||sampler.duration<=0||![maxJointSeamDeg,maxRootVelocityJump,probeSeconds].every(x=>Number.isFinite(x)&&x>=0)||probeSeconds<=0)throw Error("invalid seam audit");
 const d=sampler.duration,h=Math.min(probeSeconds,d/4),a=sampler.sample(0),b=sampler.sample(d),c=sampler.sample(h),e=sampler.sample(d-h);
 const good=(v,n)=>v&&v.kind!=="missing"&&m.finite(v.value,n);
 const angle=(x,y)=>{x=m.qnorm(x);y=m.qnorm(y);const sign=m.dot(x,y)<0?-1:1;return 4*Math.asin(Math.min(1,m.len(m.sub(x,m.scale(y,sign)))/2))*180/Math.PI;};
 const missing=[],jointErrorsDeg={},contactConflicts=[];
 for(const j of new Set([...Object.keys(a.joints),...Object.keys(b.joints)])){
  if(!good(a.joints[j],4)||!good(b.joints[j],4))missing.push(j);
  else jointErrorsDeg[j]=angle(a.joints[j].value,b.joints[j].value);
 }
 for(const k of new Set([...Object.keys(a.contacts??{}),...Object.keys(b.contacts??{})])){
  const x=a.contacts[k],y=b.contacts[k];
  if(x?.kind!=="missing"&&y?.kind!=="missing"&&x?.value&&y?.value&&x.value!==y.value)contactConflicts.push(k);
 }
 const roots=[a,b,c,e].every(f=>good(f.root,3)),displacementM=roots?m.sub(b.root.value,a.root.value):null,rootVelocityJumpMps=roots?m.len(m.sub(m.scale(m.sub(c.root.value,a.root.value),1/h),m.scale(m.sub(b.root.value,e.root.value),1/h))):null;
 const max=Math.max(0,...Object.values(jointErrorsDeg)),failures=[];
 if(max>maxJointSeamDeg+1e-9)failures.push("joint-seam");
 if(rootVelocityJumpMps!==null&&rootVelocityJumpMps>maxRootVelocityJump+1e-9)failures.push("root-velocity-seam");
 if(contactConflicts.length)failures.push("contact-conflict");
 return {status:failures.length?"out-of-tolerance":missing.length||!roots?"incomplete":"within-tolerance",failures,missingJoints:missing,maxJointSeamDeg:max,jointErrorsDeg,contactConflicts,displacementM,rootVelocityJumpMps,probeSeconds:h,angularVelocityVerified:false,meshVerified:false};
}
export function createMovingTransitionAudit({crossfade,contact,skeleton,m}){
 let last=null,previous=null;
 function step(elapsed,{floorY=0,maxRootShift=.12,tolerance=.005,iterations=4,balance=false}={}){
  const raw=crossfade.sample(elapsed);
  if(last!==null&&raw.elapsed<=last)throw Error("nonmonotonic moving transition");
  if(raw.missingJoints.length)throw Error("incomplete pose cannot be corrected");
  const c=contact.step({time:raw.elapsed,pose:raw.pose,root:raw.root,contacts:raw.contacts,floorY,maxRootShift,tolerance,iterations,balance});
  const world=skeleton.forward(c.pose,c.root),dt=last===null?null:raw.elapsed-last;
  const rootSpeedMps=dt===null?null:m.len(m.sub(c.root,previous.root))/dt;
  const angle=(a,b)=>{a=m.qnorm(a);b=m.qnorm(b);return 4*Math.asin(Math.min(1,m.len(m.sub(a,m.scale(b,m.dot(a,b)<0?-1:1)))/2))*180/Math.PI;};
  const maxJointSpeedDeg=dt===null?null:Math.max(0,...Object.keys(world).map(j=>angle(world[j].rotation,previous.world[j].rotation)/dt));
  const rootAccelerationMps2=dt===null||previous.speed===null?null:Math.abs(rootSpeedMps-previous.speed)/((dt+previous.dt)/2);
  last=raw.elapsed;previous={root:[...c.root],world,speed:rootSpeedMps,dt};
  return {pose:c.pose,root:c.root,raw,locks:c.locks,phases:c.phases,contactResidualsM:c.after,rootShiftM:c.rootShiftM,penetrationM:c.penetrationAfterM,rootSpeedMps,maxJointSpeedDeg,rootAccelerationMagnitudeOfSpeedMps2:rootAccelerationMps2,contactWithinTolerance:c.allContactsReached,meshVerified:false,dynamicBalanceVerified:false};
 }
 return {step,reset(){last=null;previous=null;contact.reset();}};
}
