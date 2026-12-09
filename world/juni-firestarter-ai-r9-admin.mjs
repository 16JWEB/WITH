// Opt-in post-R8 screenshot correction; signed-X L = anatomical right.
// Screenshot depth is estimated, not calibrated 3D.
export function bakeJuniR9(T,target,visible,applyR8,rows){
 if(rows.length!==481||target.rig.skeleton.bones.length!==67)throw Error('R9 requires 481 frames and 67 bones');
 const g=target.group,b=target.rig.bones,sk=target.rig.skeleton,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const clamp=(x,a,z)=>Math.max(a,Math.min(z,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);},win=(i,a,c,d,z)=>smooth((i-a)/(c-a))*smooth((z-i)/(z-d));
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function rotate(n,q,w){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,v,w){const a=pos(c).sub(pos(n));if(a.lengthSq()<1e-9||v.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(a.normalize(),v.clone().normalize()).multiply(wq(n)),w);}
 const Z=V(0,0,1),Y=V(0,1,0);
 function turn(n,axis,a,w){rotate(n,Q().setFromAxisAngle(axis,a).multiply(wq(n)),w);}
 function handIK(s,goal,w){for(let k=0;k<5;k++)for(const n of [b['forearm'+s],b['upperArm'+s]])aim(n,b['hand'+s],goal.clone().sub(pos(n)),w*.65);}
 function dir(i,j,k,depth){const p=rows[i].pose,a=p[j],c=p[k],d=V((c.xy[0]-a.xy[0])*466,-(c.xy[1]-a.xy[1])*958,0);if(d.length()<3)return null;d.normalize().multiplyScalar(Math.sqrt(1-depth*depth));d.z=depth;return d;}
 function floor(){visible.syncHead();let lo=Infinity;for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(!o.isMesh)return;const a=o.geometry.attributes.position,ids=o.geometry.index?new Set(o.geometry.index.array):Array.from({length:a.count},(_,j)=>j),v=V();for(const j of ids){v.fromBufferAttribute(a,j);if(o.isSkinnedMesh)o.applyBoneTransform(j,v);lo=Math.min(lo,v.applyMatrix4(o.matrixWorld).y);}});return lo;}
 const base=[],raw=[];for(let i=0;i<=70;i++){
  applyR8(i);base.push(capture());const knee=win(i,10,19,23,29),cross=win(i,24,29,35,42),sweep=win(i,43,50,55,68),head=win(i,49,55,61,70);
  if(knee>0){turn(b.pelvis,Z,.13,knee);turn(b.upperChest,Z,.075,knee);
   aim(b.thighR,b.shinR,V(-.15,-.16,.975),knee*.95);aim(b.shinR,b.footR,V(.02,-.62,-.78),knee*.93);aim(b.footR,b.toeR,V(.02,-.78,-.62),knee*.7);
   aim(b.thighL,b.shinL,V(.07,-.997,.02),knee*.65);aim(b.shinL,b.footL,V(.01,-.99,-.04),knee*.6);
   const p=pos(b.pelvis);for(const [s,sign] of [['L',-1],['R',1]])handIK(s,p.clone().add(V(sign*.135,.105,.10)),knee);
  }
  if(cross>0){turn(b.pelvis,Z,-.11,cross);turn(b.upperChest,Z,.10,cross);
   for(const [s,j,k,l,depth] of [['R',23,25,27,.19],['L',24,26,28,-.17]]){const d=dir(i,j,k,depth),e=dir(i,k,l,depth*.45);if(d)aim(b['thigh'+s],b['shin'+s],d,cross*.78);if(e)aim(b['shin'+s],b['foot'+s],e,cross*.78);}
   handIK('R',pos(b.pelvis).add(V(.135,.125,.035)),cross*.85);
  }
  if(sweep>0){const a=dir(i,11,13,.22),d=dir(i,13,15,.13);if(a)aim(b.upperArmR,b.forearmR,a,sweep*.9);if(d)aim(b.forearmR,b.handR,d,sweep*.9);
   const t=smooth((i-50)/5),goal=pos(b.upperArmL).add(V(-.04-.09*t,-.035+.005*t,.10));handIK('R',goal,sweep*.85);
   aim(b.handR,b.middle1R,V(-.40-.60*t,.80-.79*t,.18),sweep*.93);
   for(const f of ['index','middle','ring','pinky'])for(let j=1;j<=3;j++)b[f+j+'R'].quaternion.slerp(Q(),sweep*.65).normalize();update();
  }
  if(head>0){turn(b.upperChest,Y,-.22,head);turn(b.head,Y,-.50,head);turn(b.head,Z,-.08,head);}
  raw.push(capture());
 }
 const frames=raw.map((r,i)=>{const a=base[i];if(i<10||i>=70)return a;return {p:a.p.clone(),q:a.q.clone(),j:a.j.map((n,k)=>{let q=Q(),sum=0;for(let d=-1;d<=1;d++){const t=clamp(i+d,0,70),w=2-Math.abs(d),v=base[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!sum)q.copy(v);else q.slerp(v,w/(sum+w));sum+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(let pass=0;pass<3;pass++)for(const sign of [1,-1])for(let j=1;j<=60;j++){const i=sign===1?9+j:70-j;for(let k=0;k<frames[i].j.length;k++){const a=frames[i-sign].j[k].q,z=frames[i].j[k].q,d=a.angleTo(z);if(d>limit)z.copy(a.clone().slerp(z,limit/d)).normalize();}}
 for(let i=10;i<70;i++){restore(frames[i]);const lo=floor();if(lo<0)frames[i].p.y-=lo;}
 function apply(i){if(!Number.isInteger(i)||i<0||i>480)throw Error('Invalid frame');const st=applyR8(i);if(i>=10&&i<70){restore(frames[i]);visible.syncHead();}return {...st,r9Adjusted:i>=10&&i<70};}
 return {apply};
}
