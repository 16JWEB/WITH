// A09a: rigid object-local anchor and effector offset alignment; geometry only.
export function createInteractionFrames(m){
 const normalize=f=>{if(!f||!m.finite(f.position,3))throw Error("invalid interaction frame");return {position:[...f.position],rotation:m.qnorm(f.rotation)};};
 function compose(a,b){a=normalize(a);b=normalize(b);return {position:m.add(a.position,m.rotate(a.rotation,b.position)),rotation:m.qnorm(m.mul(a.rotation,b.rotation))};}
 function inverse(a){a=normalize(a);const rotation=m.inv(a.rotation);return {position:m.rotate(rotation,m.scale(a.position,-1)),rotation};}
 function resolve({object,anchor,effectorOffset={position:[0,0,0],rotation:[0,0,0,1]},approachDistance=0}={}){
  if(!Number.isFinite(approachDistance)||approachDistance<0||approachDistance>10)throw Error("invalid approach distance");
  const contact=compose(object,anchor),goal=compose(contact,inverse(effectorOffset)),normal=m.rotate(contact.rotation,[0,0,1]);
  return {contact,goal,approach:{position:m.add(goal.position,m.scale(normal,approachDistance)),rotation:[...goal.rotation]},normal,contactVerified:false,meshVerified:false};
 }
 function measure(effector,offset,contact){const a=compose(effector,offset),b=normalize(contact),sign=m.dot(a.rotation,b.rotation)<0?-1:1;return {positionM:m.len(m.sub(a.position,b.position)),rotationDeg:4*Math.asin(Math.min(1,m.len(m.sub(a.rotation,m.scale(b.rotation,sign)))/2))*180/Math.PI};}
 return {compose,inverse,resolve,measure};
}
