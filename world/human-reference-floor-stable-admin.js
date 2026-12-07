// Admin-only human 0.5x floor candidate. Inferred 3D pose and side;
// original 16s audio and legacy poses remain unchanged. Extra tail is silent.
export const FLOOR_DURATION=17.5;
export const FLOOR_KEYS={descent:13.45,contact:13.85,release:14.35,leg:14.60,hold:16.05,roll:16.40,end:17.50};
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function createReferenceFloorStable(T){
 const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=b=>b.getWorldPosition(V()),ori=b=>b.getWorldQuaternion(Q()),rot=(x=0,y=0,z=0)=>Q().setFromEuler(new T.Euler(x*D,y*D,z*D,'YXZ'));
 const setQ=(b,q)=>{b.quaternion.copy(ori(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 function anchors(r){r.group.updateMatrixWorld(true);return Object.fromEntries(['L','R'].map(s=>{const h=pos(r.bones['hand'+s]),u=pos(r.bones['upperArm'+s]),d=s==='R'?1:-1;const x=h.x-u.x,z=h.z-u.z,len=Math.hypot(x,z),scale=Math.min(1,.14/Math.max(len,1e-6));const q=ori(r.bones['hand'+s]),axis=V(d,0,0).applyQuaternion(q);axis.y=0;if(axis.lengthSq()<1e-6)axis.set(d,0,0);axis.normalize();return [s,{p:[u.x+x*scale,.035,u.z+z*scale],finger:axis.toArray()}];}));}
 function apply(r,t,plant){
  if(!Number.isFinite(t))throw Error('Invalid floor time');
  if(t<=13.45)return {phase:'baseline',weight:0,contacts:[]};
  const b=r.bones,update=()=>{r.group.updateMatrixWorld(true);r.skeleton.update();};update();
  const align=(bone,child,p)=>{const u=pos(child).sub(pos(bone)),v=p.clone().sub(pos(bone));if(u.lengthSq()>1e-10&&v.lengthSq()>1e-10)setQ(bone,Q().setFromUnitVectors(u.normalize(),v.normalize()).multiply(ori(bone)));};
  // Preserve the old descent path with a small additional downward accent.
  const down=ease((t-13.45)/.32)*ease((14.3-t)/.35);
  r.group.position.y-=.055*down;update();
  const contactWeight=ease((t-13.48)/.30)*ease((14.35-t)/.30),contacts=[];
  if(contactWeight>0&&plant)for(const s of ['L','R']){
   const U=b['upperArm'+s],E=b['forearm'+s],H=b['hand'+s],sign=s==='R'?1:-1;
   const origin=pos(U),oldElbow=pos(E),oldWrist=pos(H),oldHand=ori(H),l1=oldElbow.distanceTo(origin),l2=oldWrist.distanceTo(oldElbow);
   const anchor=V(...plant[s].p),vertical=anchor.y-origin.y,maxReach=l1+l2-.006;const horizontal=anchor.clone().sub(origin);horizontal.y=0;const allowed=Math.sqrt(Math.max(0,maxReach*maxReach-vertical*vertical));if(horizontal.length()>allowed)horizontal.setLength(allowed);anchor.x=origin.x+horizontal.x;anchor.z=origin.z+horizontal.z;const target=oldWrist.clone().lerp(anchor,contactWeight),dir=target.clone().sub(origin),raw=dir.length();
   if(raw<1e-8)continue;dir.divideScalar(raw);
   const dist=clamp(raw,Math.abs(l1-l2)+.002,l1+l2-.002),end=origin.clone().addScaledVector(dir,dist);
   const pole=oldElbow.clone().sub(origin);pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-8)pole.set(sign,0,0).addScaledVector(dir,-sign*dir.x);if(pole.lengthSq()<1e-8)continue;pole.normalize();
   const along=(l1*l1-l2*l2+dist*dist)/(2*dist),mid=origin.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
   align(U,E,mid);align(E,H,end);
   // Palm mesh local Z points out of palm. Aim down, fingers along the
   // horizontal forearm projection; use explicit basis rather than Euler guess.
   const z=V(0,-1,0),x=V(...plant[s].finger).multiplyScalar(sign);
   const y=z.clone().cross(x).normalize(),palm=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
   setQ(H,oldHand.slerp(palm,.80*contactWeight));
   for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++)b[f+k+s].quaternion.slerp(rot(0,0,(s==='L'?1:-1)*(f==='thumb'?8:4)),contactWeight*.6).normalize();
   contacts.push({side:s,target:plant[s].p,adjustedTarget:anchor.toArray(),anchorDrift:anchor.distanceTo(V(...plant[s].p)),error:pos(H).distanceTo(end),reach:Math.abs(raw-dist),wristY:pos(H).y,normalY:V(0,0,1).applyQuaternion(ori(H)).y});
  }
  const hold=ease((t-14.32)/.32)*(1-ease((t-16.05)/.52));
  if(hold>0){
   // Existing human convention: left leg rises in the supine phrase.
   // Aim that leg toward global vertical, preserving segment lengths.
   const h=b.thighL,k=b.shinL,f=b.footL,toe=b.toeL;
   const qh=ori(h),qk=ori(k);
   align(h,k,pos(h).add(V(0,1,0)));const goal=ori(h);setQ(h,qh.slerp(goal,.85*hold));
   // Use current thigh direction to avoid a knee that bends backward.
   const axis=pos(k).sub(pos(h)).normalize();align(k,f,pos(k).add(axis));const straight=ori(k);setQ(k,qk.slerp(straight,.78*hold));
   f.quaternion.slerp(rot(-10),hold*.65);toe.quaternion.slerp(rot(-8),hold*.65);update();
  }
  const roll=ease((t-16.02)/1.35);
  if(t>16.02){
   // Baseline freezes at 16 seconds; the newly observed roll is authored
   // separately after the end of the unchanged original audio.
   const pivot=pos(b.pelvis);
   b.root.quaternion.multiply(Q().setFromAxisAngle(V(0,1,0),roll*72*D)).normalize();
   b.pelvis.quaternion.multiply(rot(0,roll*8,roll*5)).normalize();
   b.spine.quaternion.multiply(rot(roll*7,roll*10,roll*4)).normalize();
   b.neck.quaternion.multiply(rot(roll*6,roll*8,0)).normalize();
   b.thighL.quaternion.slerp(rot(-70,0,-5),roll);b.shinL.quaternion.slerp(rot(95),roll);b.footL.quaternion.slerp(rot(-18),roll);
   b.thighR.quaternion.slerp(rot(-75,0,8),roll*.85);b.shinR.quaternion.slerp(rot(100),roll*.85);b.footR.quaternion.slerp(rot(-16),roll*.85);
   for(const s of ['L','R']){const d=s==='R'?1:-1,dir=V(d*.34,-.65,.53).normalize(),arm=Q().setFromUnitVectors(V(d,0,0),dir);b['upperArm'+s].quaternion.slerp(arm,roll*.75);b['forearm'+s].quaternion.slerp(rot(0,-d*(s==='L'?78:55),0),roll*.75);}
   update();const delta=pivot.sub(pos(b.pelvis));r.group.position.add(delta);r.group.position.x+=roll*.07;update();
  }
  update();return {phase:t>16.02?'floor-roll':t>=14.45?'floor-vertical-leg':contactWeight>0?'floor-palm-support':'floor-descent',weight:Math.max(contactWeight,hold,roll,down),contacts,roll,legHeight:pos(b.footL).y-pos(b.pelvis).y};
 }
 return {apply,anchors};
}
