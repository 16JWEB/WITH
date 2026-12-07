// Admin-only reference candidate. Camera is never animated. Times are provisional
// cue-aligned to the existing 16s audio, NOT measured 3D motion capture.
// Source: 155915.mp4 (live dancer) 4.5-19.75s; 0700-34.mp4 secondary stylized hands.
// [clip seconds, pelvis pitch/yaw/roll correction, chest pitch/yaw/roll correction,
// head pitch/yaw/roll correction, R/L gesture]. Degrees are authored estimates.
const K=[
[0,[0,0,0],[0,0,0],[0,0,0],'waist','waist'],
[.4,[0,1,-3],[0,-2,2],[0,1,0],'waist','waist'],
[.8,[0,-1,3],[0,2,-2],[0,-1,0],'waist','waist'],
[1.2,[0,1,-3],[0,-2,2],[0,1,0],'relax','waist'],
[1.65,[0,0,2],[-2,-5,3],[0,-5,1],'relax','brush'],
[2.0,[0,-2,-2],[2,-8,2],[1,-7,-1],'relax','brush'],
[2.45,[0,1,2],[0,4,-3],[0,5,0],'relax','relax'],
[3.0,[0,0,-2],[0,-4,2],[0,-5,0],'sweep','relax'],
[3.4,[0,-2,2],[-2,-7,3],[0,-8,1],'sweep','waist'],
[3.85,[0,0,-2],[-3,-4,3],[-2,-8,0],'spread','waist'],
[4.25,[2,1,2],[3,3,-2],[3,5,1],'relax','sweep'],
[4.75,[3,0,3],[3,-3,-3],[1,-3,0],'relax','spread'],
[5.25,[0,0,-2],[1,0,2],[0,0,0],'palm','palm'],
[5.7,[0,0,0],[-2,0,0],[-1,0,0],'spread','spread'],
[6.4,[0,0,0],[0,0,0],[0,0,0],'relax','relax'],
[6.85,[0,0,0],[-2,0,0],[-2,0,0],'sweep','relax'],
[7.2,[4,2,-2],[-5,1,3],[-2,-5,1],'accent','counter'],
[7.5,[6,2,2],[-7,-3,-4],[-3,-6,-1],'counter','accent'],
[7.8,[5,0,-2],[-5,3,3],[0,-5,0],'accent','counter'],
[8.1,[6,-2,2],[-6,-3,-3],[-2,-4,1],'counter','accent'],
[8.35,[5,2,-2],[-5,2,3],[0,-3,-1],'counter','accent'],
[8.65,[6,0,2],[-7,-2,-3],[-2,-5,0],'accent','counter'],
[9.05,[4,0,0],[-4,0,1],[0,-4,0],'sweep','sweep'],
[9.45,[3,0,-1],[-4,0,2],[-1,0,0],'spread','spread'],
[9.85,[5,0,1],[-5,0,-1],[0,-3,0],'counter','counter'],
[10.25,[0,0,0],[-2,0,0],[0,0,0],'spread','spread'],
[10.8,[0,0,0],[0,0,0],[0,0,0],'sweep','sweep'],
[11.4,[0,0,0],[-2,0,0],[0,0,0],'spread','spread'],
[12.2,[0,0,0],[0,0,0],[0,0,0],'relax','relax'],
[12.75,[0,0,0],[0,0,0],[0,0,0],'sweep','brush'],
[13.25,[0,0,0],[-1,0,0],[-2,0,0],'spread','spread'],
[13.6,[0,0,0],[0,0,0],[0,0,0],'support','support'],
[14.15,[0,0,0],[0,0,0],[0,0,0],'support','support'],
[14.65,[0,0,0],[0,0,0],[0,0,0],'relax','relax'],
[16,[0,0,0],[0,0,0],[0,0,0],'relax','relax']
];
// Independent MCP/PIP/DIP flexion for each digit; thumb uses three calibrated
// rig channels rather than claiming three human anatomical hinge joints.
// Fourth number is proximal spread, fifth thumb opposition. All inferred.
const H={
waist:[[18,20,12,-12,10],[12,20,12,5,0],[17,25,16,0,0],[22,30,19,-4,0],[28,36,23,-8,0]],
relax:[[12,15,9,-12,7],[8,12,8,5,0],[12,17,11,0,0],[16,23,15,-4,0],[22,29,18,-8,0]],
brush:[[14,17,12,-16,8],[7,10,6,8,0],[11,14,9,2,0],[16,20,12,-4,0],[21,27,17,-10,0]],
sweep:[[11,13,8,-20,6],[5,9,4,13,0],[8,12,7,3,0],[12,16,10,-6,0],[19,23,15,-14,0]],
spread:[[7,10,5,-25,4],[-3,3,2,18,0],[1,5,3,5,0],[3,7,4,-8,0],[7,10,6,-18,0]],
palm:[[6,9,5,-25,3],[-4,2,1,18,0],[-2,3,2,4,0],[0,5,3,-9,0],[4,8,5,-19,0]],
accent:[[9,12,7,-23,5],[1,4,2,16,0],[4,6,4,5,0],[8,11,7,-7,0],[13,17,11,-15,0]],
counter:[[14,18,10,-17,8],[9,14,8,12,0],[14,19,12,3,0],[20,25,16,-6,0],[26,32,20,-14,0]],
support:[[8,10,6,-23,4],[0,4,3,14,0],[2,6,4,4,0],[4,8,5,-6,0],[8,12,8,-15,0]]
};
const F=['thumb','index','middle','ring','pinky'],D=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=u=>u*u*(3-2*u),mix=(a,b,u)=>a+(b-a)*u;
export function sampleReference(t){
 t=clamp(t,0,16);let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1],u=smooth((t-a[0])/(b[0]-a[0]));
 return {body:[1,2,3].map(j=>a[j].map((v,k)=>mix(v,b[j][k],u))),hands:[4,5].map(j=>H[a[j]].map((row,k)=>row.map((v,l)=>mix(v,H[b[j]][k][l],u))))};
}
// Use absolute target pairs through the asymmetrical crouch phrase. Targets
// are shoulder-relative world offsets in a fixed stage view, not camera motion.
// [clip time, R wrist target, L wrist target] (meters on this 1.74m rig).
const A=[
[7.05,[.16,-.26,.18],[-.18,-.42,-.10]],
[7.25,[.13,.02,.25],[-.18,-.42,-.16]],
[7.48,[.21,-.40,-.16],[-.13,.06,.23]],
[7.72,[.15,-.10,.19],[-.21,-.36,-.10]],
[7.92,[.16,.03,.22],[-.20,-.42,-.14]],
[8.12,[.22,-.42,-.17],[-.12,.03,.25]],
[8.30,[.22,-.39,-.14],[-.16,-.12,.23]],
[8.47,[.20,-.43,-.15],[-.12,.08,.24]],
[8.65,[.15,.02,.25],[-.22,-.40,-.14]],
[8.85,[.19,-.23,.16],[-.23,-.25,.08]],
[9.10,[.31,-.06,.19],[-.31,-.06,.19]]
];
export function applyRealReference(T,r,t){
 const b=r.bones,V=(a=[0,0,0])=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),ori=n=>n.getWorldQuaternion(Q());
 const rot=(a)=>Q().setFromEuler(new T.Euler(a[0]*D,a[1]*D,a[2]*D,'YXZ')),offset=(n,a,w=1)=>{b[n].quaternion.multiply(rot(a.map(v=>v*w))).normalize();};
 const {body,hands}=sampleReference(t);
 offset('pelvis',body[0]);offset('spine',body[1],.30);offset('spine2',body[1],.25);offset('chest',body[1],.25);offset('upperChest',body[1],.20);offset('neck',body[2],.60);offset('head',body[2],.40);
 // Existing foot contact solver and root path remain the baseline; no invented
 // root displacement, no extra hip/knee twist during kicks or floor contacts.
 r.group.updateMatrixWorld(true);
 if(t>A[0][0]&&t<A.at(-1)[0]){
  let i=0;while(i<A.length-2&&t>A[i+1][0])i++;const a=A[i],c=A[i+1],u=smooth((t-a[0])/(c[0]-a[0])),w=smooth(clamp((t-A[0][0])/.19,0,1))*smooth(clamp((A.at(-1)[0]-t)/.25,0,1));
  for(const [j,s] of ['R','L'].entries()){
   const U=b['upperArm'+s],E=b['forearm'+s],Hn=b['hand'+s],o=pos(U),e=pos(E),h=pos(Hn),l1=e.distanceTo(o),l2=h.distanceTo(e),handQ=ori(Hn),goal=o.clone().add(V(a[j+1].map((x,k)=>mix(x,c[j+1][k],u))));
   goal.lerp(h,1-w);const d=goal.clone().sub(o),dist=clamp(d.length(),Math.abs(l1-l2)+.003,l1+l2-.003);if(d.lengthSq()<1e-8)continue;d.normalize();goal.copy(o).addScaledVector(d,dist);
   let pole=e.clone().sub(o);pole.addScaledVector(d,-pole.dot(d));if(pole.lengthSq()<1e-8){pole=V([s==='R'?1:-1,-1,0]);pole.addScaledVector(d,-pole.dot(d));}if(pole.lengthSq()<1e-8)continue;pole.normalize();
   const along=(l1*l1-l2*l2+dist*dist)/(2*dist),mid=o.clone().addScaledVector(d,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   const setWorld=(n,q)=>{n.quaternion.copy(ori(n.parent).invert().multiply(q)).normalize();n.updateMatrixWorld(true);};
   const align=(n,child,target)=>{const old=pos(child).sub(pos(n)).normalize(),next=target.clone().sub(pos(n)).normalize();setWorld(n,Q().setFromUnitVectors(old,next).multiply(ori(n)));};
   align(U,E,mid);align(E,Hn,goal);
   // Restore authored palm orientation only within a bounded wrist adjustment.
   const local=ori(Hn.parent).invert().multiply(handQ).normalize(),delta=Hn.quaternion.angleTo(local);Hn.quaternion.slerp(local,Math.min(1,35*D/Math.max(delta,1e-9))).normalize();
  }
 }
 for(const [j,s] of ['R','L'].entries()){
  const d=s==='L'?1:-1;
  for(const [f,idx] of F.map((f,i)=>[f,i]))for(let k=0;k<3;k++){
   const row=hands[j][idx],flex=row[k],spread=k===0?row[3]:0,twist=k===0&&f==='thumb'?row[4]:0,n=b[f+(k+1)+s];
   n.quaternion.copy(Q().setFromEuler(new T.Euler(d*twist*D,d*spread*D,d*flex*D,'ZYX'))).normalize();
  }
 }
 r.group.updateMatrixWorld(true);r.skeleton.update();
 return {phase:'real-reference-estimate'};
}
