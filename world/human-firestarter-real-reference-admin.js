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
// Fixed-stage wrist anchors visually re-reviewed every 0.1s in 155915.mp4.
// Clip-time mapping is provisional, cue-aligned to the existing audio/leg poses.
// Negative X is the screen-left rig channel, positive X screen-right. Anatomical
// handedness under mirroring is unverified. Values in metres are artistic estimates.
// Each phrase fades back into the prior body motion to avoid a discontinuity.
const DENSE=[
[
[2.95,[.13,-.43,.05],[-.15,-.36,.12]],
[3.10,[.13,-.43,.02],[-.45,-.22,.08]],
[3.20,[.13,-.43,.00],[-.56,-.10,.04]],
[3.30,[.13,-.43,.00],[-.12,.00,.43]],
[3.40,[.13,-.43,-.01],[.23,.04,.40]],
[3.50,[.13,-.43,-.02],[.18,.10,.27]],
[3.60,[.13,-.43,-.03],[.02,.21,.26]],
[3.70,[.13,-.43,-.04],[-.05,.32,.21]],
[3.80,[.13,-.43,-.04],[-.24,.45,.12]],
[3.90,[.13,-.43,-.05],[-.28,.50,.04]],
[4.00,[.13,-.43,-.05],[-.27,.50,.02]],
[4.12,[.13,-.43,-.03],[-.28,.49,.03]],
[4.24,[.13,-.43,-.03],[-.30,.47,.06]],
[4.36,[.14,-.41,.02],[-.38,.31,.07]],
[4.48,[.13,-.37,.14],[-.53,.04,.12]],
[4.60,[.11,-.19,.25],[-.47,-.24,.12]],
[4.72,[.15,-.34,.10],[-.22,-.42,.10]]
],
[
[4.90,[.22,-.38,.12],[-.18,-.39,.12]],
[5.00,[.21,-.38,.12],[-.10,.12,.33]],
[5.08,[.19,-.24,.18],[-.01,.25,.30]],
[5.16,[.13,-.05,.40],[-.04,.14,.38]],
[5.25,[.10,.13,.38],[-.12,-.02,.43]],
[5.34,[.10,.12,.39],[-.12,-.02,.43]],
[5.44,[.09,.08,.42],[-.11,.01,.42]],
[5.55,[.05,.21,.32],[-.06,.20,.34]],
[5.68,[.01,.43,.13],[-.01,.43,.14]],
[5.80,[-.02,.52,.05],[.02,.52,.06]],
[5.92,[-.02,.51,.05],[.02,.51,.06]],
[6.04,[.02,.46,.09],[-.02,.46,.10]],
[6.14,[.04,.29,.20],[-.04,.29,.20]],
[6.24,[.03,-.13,.27],[-.03,-.13,.27]],
[6.36,[.02,-.44,.13],[-.02,-.44,.13]],
[6.48,[.03,-.44,.11],[-.03,-.44,.11]],
[6.60,[.08,-.40,.12],[-.08,-.40,.12]],
[6.78,[.13,-.35,.14],[-.13,-.35,.14]]
],
[
[7.05,[.16,-.26,.18],[-.18,-.42,-.10]],
[7.16,[.18,-.39,-.12],[-.12,.04,.24]],
[7.28,[.16,-.28,.14],[-.17,-.24,.18]],
[7.40,[.12,.03,.24],[-.20,-.40,-.12]],
[7.52,[.11,.06,.23],[-.20,-.42,-.14]],
[7.64,[.13,-.15,.21],[-.19,-.40,-.12]],
[7.76,[.20,-.39,-.12],[-.12,.04,.22]],
[7.88,[.20,-.41,-.14],[-.15,-.22,.19]],
[8.00,[.19,-.42,-.16],[-.17,-.36,.03]],
[8.12,[.20,-.40,-.16],[-.13,.02,.23]],
[8.24,[.11,.05,.24],[-.19,-.39,-.12]],
[8.36,[.13,-.15,.21],[-.19,-.41,-.12]],
[8.48,[.20,-.40,-.16],[-.12,.04,.23]],
[8.60,[.20,-.42,-.15],[-.14,-.20,.20]],
[8.72,[.12,.05,.24],[-.20,-.41,-.14]],
[8.84,[.13,-.21,.18],[-.20,-.38,-.12]],
[8.96,[.16,-.25,.18],[-.17,-.24,.17]],
[9.08,[.14,.15,.37],[-.14,.15,.37]],
[9.20,[.23,.36,.24],[-.23,.36,.24]],
[9.34,[.36,.20,.18],[-.36,.20,.18]]
]
];
// Monotone cubic Hermite with a harmonic slope at non-extremal anchors;
// exact anchors, no overshoot, continuous first derivative at shared keys.
function curve(rows,t,col){
 let i=0;while(i<rows.length-2&&t>rows[i+1][0])i++;const a=rows[i],b=rows[i+1],dt=b[0]-a[0],u=clamp((t-a[0])/dt,0,1),v0=a[col],v1=b[col],sec=(v1-v0)/dt;
 const slope=(j,k)=>{if(j===0||j===rows.length-1)return 0;const x=(rows[j][k]-rows[j-1][k])/(rows[j][0]-rows[j-1][0]),y=(rows[j+1][k]-rows[j][k])/(rows[j+1][0]-rows[j][0]);return x*y<=0?0:2*x*y/(x+y);};
 const m0=slope(i,col),m1=slope(i+1,col);
 return clamp((2*u*u*u-3*u*u+1)*v0+(u*u*u-2*u*u+u)*dt*m0+(-2*u*u*u+3*u*u)*v1+(u*u*u-u*u)*dt*m1,Math.min(v0,v1),Math.max(v0,v1));
}
export const REFERENCE_HZ=120,REFERENCE_FRAMES=16*REFERENCE_HZ+1;
const bodyRows=K.map(k=>[k[0],...k.slice(1,4).flat(),...H[k[4]].flat(),...H[k[5]].flat()]);
const denseRows=DENSE.map(rows=>rows.map(k=>[k[0],...k[1],...k[2]]));
// Bake correction channels, not 1921 separate meshes or redundant render frames.
const channels=59,track=new Float32Array(REFERENCE_FRAMES*channels);
const armsTrack=new Float32Array(REFERENCE_FRAMES*7);
for(let i=0;i<REFERENCE_FRAMES;i++){
 const t=i/REFERENCE_HZ;
 for(let k=0;k<channels;k++)track[i*channels+k]=curve(bodyRows,t,k+1);
 for(const rows of denseRows){const start=rows[0][0],end=rows.at(-1)[0];if(t<start||t>end)continue;const w=smooth(clamp((t-start)/.18,0,1))*smooth(clamp((end-t)/.22,0,1));armsTrack[i*7]=w;for(let k=1;k<7;k++)armsTrack[i*7+k]=curve(rows,t,k);}
}
function readTrack(array,width,t,k){const f=clamp(t,0,16)*REFERENCE_HZ,i=Math.floor(f),j=Math.min(REFERENCE_FRAMES-1,i+1);return mix(array[i*width+k],array[j*width+k],f-i);}
export function sampleReference120(t){
 const v=Array.from({length:channels},(_,i)=>readTrack(track,channels,t,i));
 return {body:Array.from({length:3},(_,i)=>v.slice(i*3,i*3+3)),hands:Array.from({length:2},(_,s)=>Array.from({length:5},(_,f)=>v.slice(9+s*25+f*5,14+s*25+f*5)))};
}
function denseArms(t){
 // At phrase boundaries the zero-weight sample must not pull valid anchors
 // toward the origin; read only inside a phrase and evaluate its cubic directly.
 for(const rows of denseRows){const start=rows[0][0],end=rows.at(-1)[0];if(t<=start||t>=end)continue;const f=t*REFERENCE_HZ,i=Math.floor(f),j=Math.min(REFERENCE_FRAMES-1,i+1),valid=i/REFERENCE_HZ>=start&&j/REFERENCE_HZ<=end;
  const w=valid?readTrack(armsTrack,7,t,0):smooth(clamp((t-start)/.18,0,1))*smooth(clamp((end-t)/.22,0,1));
  return {w,targets:[0,1].map(s=>[1,2,3].map(k=>valid?readTrack(armsTrack,7,t,k+s*3):curve(rows,t,k+s*3)))};
 }return null;
}

export function applyRealReference(T,r,t,highResolution=false){
 const b=r.bones,V=(a=[0,0,0])=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),ori=n=>n.getWorldQuaternion(Q());
 const rot=(a)=>Q().setFromEuler(new T.Euler(a[0]*D,a[1]*D,a[2]*D,'YXZ')),offset=(n,a,w=1)=>{b[n].quaternion.multiply(rot(a.map(v=>v*w))).normalize();};
 const {body,hands}=highResolution?sampleReference120(t):sampleReference(t);
 offset('pelvis',body[0]);offset('spine',body[1],.30);offset('spine2',body[1],.25);offset('chest',body[1],.25);offset('upperChest',body[1],.20);offset('neck',body[2],.60);offset('head',body[2],.40);
 // Existing foot contact solver and root path remain the baseline; no invented
 // root displacement, no extra hip/knee twist during kicks or floor contacts.
 r.group.updateMatrixWorld(true);
 let arm=highResolution?denseArms(t):null;
 if(!highResolution&&t>A[0][0]&&t<A.at(-1)[0]){let i=0;while(i<A.length-2&&t>A[i+1][0])i++;const a=A[i],c=A[i+1],u=smooth((t-a[0])/(c[0]-a[0]));arm={w:smooth(clamp((t-A[0][0])/.19,0,1))*smooth(clamp((A.at(-1)[0]-t)/.25,0,1)),targets:[1,2].map(j=>a[j].map((x,k)=>mix(x,c[j][k],u)))};}
 if(arm){const {w,targets}=arm;
  for(const [j,s] of ['R','L'].entries()){
   const U=b['upperArm'+s],E=b['forearm'+s],Hn=b['hand'+s],o=pos(U),e=pos(E),h=pos(Hn),l1=e.distanceTo(o),l2=h.distanceTo(e),handQ=ori(Hn),goal=o.clone().add(V(targets[j]));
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
 return {phase:highResolution?'real-reference-120hz-estimate':'real-reference-estimate'};
}
