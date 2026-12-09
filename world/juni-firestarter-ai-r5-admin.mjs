// Opt-in offline candidate. Source observations are not bundled.
import {bakeFirestarterR4,segments} from './juni-firestarter-ai-r4-admin.mjs';
export {segments};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function bakeFirestarterR5(T,target,rows,oldHands,hands,base,{width=466,height=958}={}){
 if(hands.length!==481||hands.some((r,i)=>r.frame!==i||Math.abs(r.t-i/30)>1e-4))throw Error('Invalid R5 hand timestamps');
 const r4=bakeFirestarterR4(T,target,rows,oldHands,base,{width,height}),b=target.rig.bones,sk=target.rig.skeleton,g=target.group,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const rotate=(n,q,w,max=.45)=>{const to=wq(n.parent).invert().multiply(q).normalize(),d=n.quaternion.angleTo(to);n.quaternion.slerp(to,Math.min(w,max/Math.max(d,1e-8))).normalize();n.updateMatrixWorld(true);};
 function aim(n,c,goal,w,max=.45){const a=pos(c).sub(pos(n));if(a.lengthSq()<1e-9||goal.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(a.normalize(),goal.clone().normalize()).multiply(wq(n)),w,max);}
 const screen=(p,i)=>V(p[i].xy[0]*width,-p[i].xy[1]*height,0),zaxis=V(0,0,1);
 const handpoint=(h,i)=>V(h.world[i][0],-h.world[i][1],-h.world[i][2]);
 const trusted=h=>h&&h.ownership>=.45&&!h.ambiguous&&h.world?.length===21&&h.world.every(a=>a.length===3&&a.every(Number.isFinite));
 function basis(a,c){const x=a.clone().normalize(),y=c.clone().addScaledVector(x,-c.dot(x));if(x.lengthSq()<.5||y.lengthSq()<1e-8)return null;y.normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y).normalize()));}
 function addHand(s,h){if(!trusted(h))return false;const n=b['hand'+s],p=pos(n),q0=basis(pos(b['middle1'+s]).sub(p),pos(b['pinky1'+s]).sub(pos(b['index1'+s]))),q1=basis(handpoint(h,9).sub(handpoint(h,0)),handpoint(h,17).sub(handpoint(h,5))),w=.64*smooth((h.ownership-.35)/.5);if(q0&&q1)rotate(n,q1.multiply(q0.invert()).multiply(wq(n)),w,.5);
 for(const [j,f] of ['thumb','index','middle','ring','pinky'].entries())for(let m=0;m<3;m++){const k=1+4*j,a=handpoint(h,k+m).sub(handpoint(h,m===0?0:k+m-1)),c=handpoint(h,k+m+1).sub(handpoint(h,k+m));if(a.lengthSq()<1e-9||c.lengthSq()<1e-9)continue;const n=b[f+(m+1)+s],ang=clamp(a.angleTo(c),0,[85,100,75][m]*Math.PI/180);n.quaternion.slerp(Q().setFromAxisAngle(zaxis,(s==='L'?1:-1)*ang),w).normalize();n.updateMatrixWorld(true);}return true;}
 function alignProjected(p,n,c,j,k,strength){const confidence=Math.min(p[j].confidence,p[k].confidence);if(confidence<.65)return;const goal=screen(p,k).sub(screen(p,j)),d=pos(b[c]).sub(pos(b[n]));if(goal.length()<4||Math.hypot(d.x,d.y)<.015)return;const a=Math.atan2(d.y,d.x),v=Math.atan2(goal.y,goal.x),angle=Math.atan2(Math.sin(v-a),Math.cos(v-a));rotate(b[n],Q().setFromAxisAngle(zaxis,clamp(angle,-.85,.85)).multiply(wq(b[n])),strength*smooth((confidence-.6)/.32),.55);}
 const palm=s=>pos(b['hand'+s]).lerp(pos(b['middle1'+s]),.8);
 function closePalms(weight){const L=palm('L'),R=palm('R'),mid=L.clone().lerp(R,.5),axis=R.clone().sub(L).normalize();for(let iter=0;iter<5;iter++)for(const [s,sign] of [['L',-1],['R',1]]){const goal=mid.clone().addScaledVector(axis,sign*.022);for(const n of [b['forearm'+s],b['upperArm'+s]]){const a=palm(s).sub(pos(n)),d=goal.clone().sub(pos(n));if(a.lengthSq()>1e-8&&d.lengthSq()>1e-8)rotate(n,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(wq(n)),weight*.65,.22);}}}
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 const raw=[],baseline=[],meta=[];for(let i=0;i<481;i++){const st=r4.apply(i/30),p=rows[i].pose,h=hands[i].hands,old=oldHands[i].hands;baseline.push(capture());
  const floor=smooth((i-402)/12)*smooth((441-i)/13),entry=smooth((i-416)/3)*smooth((425-i)/4),touch=smooth((i-352)/7)*smooth((368-i)/7);
  // Manually identified support phrase from original at 13.6–14.4s. Depth is a hypothesis.
  if(entry>0){const X=V(1,0,0),Y=V(0,-.35,.94).normalize();rotate(b.pelvis,Q().setFromRotationMatrix(new T.Matrix4().makeBasis(X,Y,V().crossVectors(X,Y).normalize())),entry*.60,1.0);aim(b.upperChest,b.head,V(0,-.38,.92),entry*.45,.7);for(const [s,sign] of [['L',-1],['R',1]]){aim(b['upperArm'+s],b['forearm'+s],V(sign*.78,-.59,.18),entry*.75,1.1);aim(b['forearm'+s],b['hand'+s],V(sign*.91,-.28,.12),entry*.75,1.1);}}
  // Keep R4 leg and foot quaternions intact; improve high-confidence projected upper arm cues.
  for(const [n,c,j,k] of segments.slice(0,4))alignProjected(p,n,c,j,k,(.58+.35*floor)*(1-.35*entry));
  let added=0;for(const s of ['L','R'])if(!trusted(old[s])&&addHand(s,h[s]))added++;
  if(touch>0)closePalms(touch);
  // Support targets during visible floor entry; bounded CCD to lower palm centers.
  if(entry>0){const attr=target.mesh.geometry.attributes.position,tmp=V();let low=Infinity;update();for(let j=0;j<attr.count;j++){target.mesh.applyBoneTransform(j,tmp.fromBufferAttribute(attr,j)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,tmp.y);}for(const side of ['L','R']){const goal=palm(side);goal.y=low+.045;for(let iter=0;iter<4;iter++)for(const n of [b['forearm'+side],b['upperArm'+side]]){const a=palm(side).sub(pos(n)),d=goal.clone().sub(pos(n));if(a.lengthSq()>1e-8&&d.lengthSq()>1e-8)rotate(n,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(wq(n)),entry*.70,.22);}}}

  raw.push(capture());meta.push({...st,handCount:Number(!!trusted(h.L))+Number(!!trusted(h.R)),added,sourceFloorWeight:floor,contactWeight:touch});}
 // Smooth correction relative to R4, not the entire baseline. Avoid re-filtering legs.
 const f=raw.map((r,i)=>{const a=baseline[i];return {p:a.p.clone(),q:a.q.clone(),j:a.j.map((n,k)=>{const q=Q();let total=0;for(let j=-2;j<=2;j++){const t=clamp(i+j,0,480),w=3-Math.abs(j),delta=baseline[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!total)q.copy(delta);else q.slerp(delta,w/(total+w));total+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(const sign of [1,-1])for(let j=1;j<=480;j++){const i=sign>0?j:480-j,prev=f[i-sign],r=f[i];for(let k=0;k<r.j.length;k++){const a=prev.j[k].q,b=r.j[k].q,d=a.angleTo(b);if(d>limit)b.copy(a.clone().slerp(b,limit/d)).normalize();}}
 const attr=target.mesh.geometry.attributes.position,tmp=V();for(let i=0;i<481;i++){restore(f[i]);let low=Infinity;for(let j=0;j<attr.count;j++){target.mesh.applyBoneTransform(j,tmp.fromBufferAttribute(attr,j)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,tmp.y);}const dy=i>=402?-low:Math.max(0,-low);f[i].p.y+=dy;meta[i].floorShift=dy;meta[i].palmDistance=palm('L').distanceTo(palm('R'));meta[i].wristDistance=pos(b.handL).distanceTo(pos(b.handR));meta[i].supportHeights=['L','R'].map(s=>palm(s).y+dy);}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid time');const x=clamp(t,0,16)*30,i=Math.floor(x),j=Math.min(480,i+1),u=x-i,a=f[i],z=f[j];restore(a);g.position.lerp(z.p,u);g.quaternion.slerp(z.q,u);sk.bones.forEach((n,k)=>{n.position.lerp(z.j[k].p,u);n.quaternion.slerp(z.j[k].q,u).normalize();n.scale.lerp(z.j[k].s,u);});update();return {frame:x,...meta[i]};}
 return {apply,meta,baseline:r4,contactSamples:r4.contactSamples,slipBefore:r4.slipBefore,slipAfter:r4.slipAfter,scope:'source projection + manually authored floor support, palm center proxies, not physical contact proof'};
}
