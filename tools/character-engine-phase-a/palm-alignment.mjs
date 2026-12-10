// A09c3: analytic cylindrical side-contact palm anchor; no physical grasp claim.
// A09c9: signed swivel about the volar normal preserves palm-facing direction.
export function palmSwivelQuaternion(normal,side,degrees){
 if(!Array.isArray(normal)||normal.length!==3||!normal.every(Number.isFinite)||!["L","R"].includes(side)||!Number.isFinite(degrees)||Math.abs(degrees)>30)throw Error("invalid palm swivel");
 const n=Math.hypot(...normal);
 if(n<1e-12)throw Error("degenerate palm normal");
 const h=degrees*Math.PI/360*(side==="L"?1:-1);
 return [...normal.map(x=>x/n*Math.sin(h)),Math.cos(h)];
}
export function createPalmAlignment(def,frames,m){
 const p=def.proportions;if(!["male","female","usagi"].includes(def.profile)||!Number.isFinite(p?.palm)||p.palm<=0)throw Error("invalid profile");
 const radius=p.palm*(def.profile==="usagi"?.30:.22);
 function plan({side,object,axisFraction=.5,radial=[0,1,0],clearance=.0005,approachDistance=.03,palmFraction=.48,swivelDeg=0}={}){
  if(!["L","R"].includes(side)||!object||!m.finite(object.capsule?.a,3)||!m.finite(object.capsule?.b,3)||!Number.isFinite(object.capsule.radius)||object.capsule.radius<=0||!m.finite(radial,3)||!Number.isFinite(axisFraction)||axisFraction<0||axisFraction>1||!Number.isFinite(clearance)||clearance<0||!Number.isFinite(palmFraction)||palmFraction<.20||palmFraction>.76)throw Error("invalid palm alignment");
  const c=object.capsule,axis=m.unit(m.sub(c.b,c.a)),out=m.unit(m.sub(radial,m.scale(axis,m.dot(radial,axis)))),normal=m.scale(out,-1),shaft=m.unit(m.cross(axis,normal)),d=side==="L"?1:-1;
  const q1=m.aim([d,0,0],shaft,[0,0,1]),q2=m.aim(m.rotate(q1,[0,-1,0]),normal,shaft),baseRotation=m.qnorm(m.mul(q2,q1)),rotation=m.qnorm(m.mul(palmSwivelQuaternion(normal,side,swivelDeg),baseRotation));
  const center=m.add(c.a,m.scale(m.sub(c.b,c.a),axisFraction)),surface=m.add(center,m.scale(out,c.radius+clearance));
  const contactRotation=m.aim([0,0,1],out,axis),anchor={position:surface,rotation:contactRotation};
  const effectorOffset={position:[d*p.palm*palmFraction,-radius,0],rotation:m.qnorm(m.mul(m.inv(rotation),contactRotation))};
  const request={side,object:{position:object.position,rotation:object.rotation},anchor,effectorOffset,approachDistance};
  return {request,resolved:frames.resolve(request),palmRadius:radius,clearance,palmFraction,swivelDeg,meshVerified:false,graspVerified:false};
 }
 return {plan};
}
