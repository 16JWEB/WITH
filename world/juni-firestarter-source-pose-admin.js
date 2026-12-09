// FIRESTARTER original live reference 30 fps, first 0–13.25s.
// Hand-observed screen-plane direction keys, NOT AI 3D measurements.
// angles from downward vertical: positive = screen right; camera faces +Z.
// R/L are anatomical; yaw and depth are hypotheses for a frontal review.
export const SOURCE_KEYS=[
 [0,15,-24,28,18,-30,10,-12,-12,12],
 [.25,12,-30,40,18,-28,15,-16,-15,15],
 [.5,2,-23,48,27,-55,4,2,-18,-8],
 [.75,-8,-25,48,30,-48,3,0,-24,10],
 [1,8,-18,15,25,-40,9,-14,-12,15],
 [1.25,14,-12,4,16,-30,15,-20,-15,14],
 [1.5,-5,-7,-2,10,-16,3,-2,-12,3],
 [1.75,-12,-6,-5,-65,-125,2,0,-4,4],
 [2,-48,-15,-5,-75,-86,6,-5,-5,6],
 [2.25,-18,-6,8,5,-70,4,0,-15,-4],
 [2.5,3,-3,6,23,30,1,0,-14,8],
 [2.75,0,-44,34,8,-5,0,1,5,-1],
 [3,5,-63,-57,7,1,1,0,2,0],
 [3.25,-8,-95,112,9,-22,3,1,1,1],
 [3.5,-24,-145,140,8,-25,2,1,2,1],
 [3.75,-62,-145,-151,8,-6,3,1,1,2],
 [4,-64,-142,-150,10,-8,5,-1,2,1],
 [4.25,-58,-88,-90,12,-20,5,-4,2,1],
 [4.5,6,-8,-6,29,43,-3,6,5,-6],
 [4.75,28,-2,4,34,70,-12,9,7,-5],
 [5,10,-5,-4,25,36,-8,7,5,-6],
 // Live source 5.25–7.0: right hand near face, then both overhead,
 // right high kick (screen-left), then controlled lowering. Manually estimated.
 [5.25,16,-113,145,11,35,-8,15,5,-7],
 [5.5,4,-125,112,140,-125,-7,14,5,-10],
 [5.75,2,-145,158,135,-155,-2,3,4,-5],
 [6,0,-159,-171,162,174,-6,-9,4,2],
 [6.25,4,-158,-160,145,160,-88,-35,3,2],
 [6.5,3,-5,12,9,-12,-151,-169,2,0],
 [6.75,5,-12,17,8,-16,-92,-95,3,0],
 [7,4,-92,-66,55,-40,-3,5,3,-2],
 [7.25,-44,-35,-50,49,63,-35,32,7,-12],
 // Side-profile asymmetry: near arm alternates between raised and trailing,
 // knees pulse forward independently of the chest. Occluded joints estimated.
 [7.5,-62,-15,-100,22,155,-43,37,-24,28],
 [7.75,-69,-12,-30,26,50,-34,38,-18,33],
 [8,-65,-13,-37,34,48,-44,46,-22,30],
 [8.25,-60,-9,-60,24,150,-37,38,-25,29],
 [8.5,-75,-9,-20,22,68,-79,19,-14,34],
 [8.75,-66,-10,-30,37,67,-42,41,-29,35],
 [9,-65,-113,-130,137,-151,-76,42,-16,29],
 [9.25,-67,-8,-22,39,62,-37,45,-22,30],
 [9.5,-66,-134,-160,151,174,-39,40,-25,31],
 [9.75,-65,-132,-152,141,171,-41,41,-25,32],
 [10,-69,-8,-25,42,62,-39,44,-26,35],
 [10.25,-70,-75,-58,56,79,-44,47,-30,35],
 // Heel flick and overhead reach, turn into second high kick.
 [10.5,-72,-145,-166,151,171,4,114,8,-4],
 [10.75,-35,-143,-161,149,165,-19,118,6,-8],
 [11,-9,-81,-83,88,80,-30,15,20,5],
 [11.25,-71,-119,-112,120,-123,-17,9,23,5],
 [11.5,-125,-144,-164,145,166,-21,17,18,-3],
 [11.75,5,-160,167,161,-165,-10,12,10,-4],
 [12,2,-165,170,165,-170,-3,4,6,-2],
 [12.25,5,-22,-12,24,8,-68,35,5,-3],
 [12.5,3,-10,-5,13,9,-167,-175,4,0],
 [12.75,6,-125,145,12,151,-15,10,5,-3],
 [13,5,-130,150,16,155,-10,6,3,-4],
 [13.25,-105,-72,-103,53,112,-7,8,2,-3]
];
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export function sampleSource(t){
 if(!Number.isFinite(t))throw Error('invalid source time');
 const x=clamp(t,0,13.25)*4,i=Math.min(SOURCE_KEYS.length-2,Math.floor(x)),u=smooth(x-i);
 return SOURCE_KEYS[i].slice(1).map((a,k)=>a+delta(SOURCE_KEYS[i+1][k+1]*rad,a*rad)/rad*u);
}
export function sourceWeight(t){return t<0||t>=13.25?0:1-smooth((t-12.75)/.5);}
export function kickWeight(t){return Math.max(smooth((t-6.05)/.20)*smooth((7.05-t)/.25),smooth((t-12.15)/.18)*smooth((12.80-t)/.20));}
export function createSourcePoseRepair(T,target){
 const g=target.group,b=target.rig.bones,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),up=V(0,1,0);
 const pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);target.rig.skeleton.update();};
 const setWorld=(n,q)=>{n.quaternion.copy(wq(n.parent).invert().multiply(q)).normalize();n.updateMatrixWorld(true);};
 const direction=(n,child)=>pos(child).sub(pos(n)).normalize();
 const angle=v=>Math.atan2(v.x,-v.y);
 const segments=[['upperArmR','forearmR'],['forearmR','handR'],['upperArmL','forearmL'],['forearmL','handL'],['thighR','shinR'],['shinR','footR'],['thighL','shinL'],['shinL','footL']];
 function aim(n,child,a,w,flatten=0){
  const v=direction(n,child),z=clamp(v.z,-.85,.85)*(1-flatten*.85),xy=Math.sqrt(1-z*z),goal=V(Math.sin(a)*xy,-Math.cos(a)*xy,z);
  const correction=Q().setFromUnitVectors(v,goal);
  setWorld(n,Q().slerp(correction,w).multiply(wq(n)));
 }
 function error(keys){
  return segments.slice(0,4).reduce((s,[n,c],i)=>s+Math.abs(delta(keys[i+1]*rad,angle(direction(b[n],b[c])))),0)/4/rad;
 }
 function apply(t){
  const w=sourceWeight(t);if(!w)return {sourceWeight:0};
  const keys=sampleSource(t),before=error(keys);
  // Rotate the complete skeleton around the lower support foot, not just the torso.
  const f=V(0,0,1).applyQuaternion(wq(b.pelvis)),yaw=Math.atan2(f.x,f.z),q=Q().setFromAxisAngle(up,delta(keys[0]*rad,yaw)*w);
  const l=pos(b.footL),r=pos(b.footR),pivot=r.clone().lerp(l,smooth(.5+(r.y-l.y)/.14));
  g.position.sub(pivot).applyQuaternion(q).add(pivot);g.quaternion.premultiply(q).normalize();update();
  // Preserve baked depth where it is ambiguous; stronger weights for visible arms.
  const kick=kickWeight(t);
  segments.forEach(([n,c],i)=>aim(b[n],b[c],keys[i+1]*rad,w*(i<4?.92:i<6?.48+.49*kick:.48),i>=4&&i<6?kick:0));
  // On the side-profile phrase, gaze returns toward the frontal camera while hips remain turned.
  const gaze=w*smooth((t-7.3)/.2)*smooth((10.35-t)/.25),head=b.head;
  if(gaze>0){const f=V(0,0,1).applyQuaternion(wq(head)),a=Math.atan2(f.x,f.z),turn=clamp(delta(0,a),-40*rad,40*rad)*gaze*.7;setWorld(head,Q().setFromAxisAngle(up,turn).multiply(wq(head)));}
  update();return {sourceWeight:w,sourceArmErrorBefore:before,sourceArmErrorAfter:error(keys),sourceYawTarget:keys[0],sourceKickWeight:kick,sourceKickHeight:pos(b.footR).y-pos(b.pelvis).y};
 }
 return {apply};
}
