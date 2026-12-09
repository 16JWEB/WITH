// Offline opt-in R4. Observations remain local; no claimed independent ground truth.
import {bakeFirestarterR3,segments} from './juni-firestarter-ai-r3-admin.mjs';
export {segments};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const fingers=['thumb','index','middle','ring','pinky'];
export function bakeFirestarterR4(T,target,rows,hands,base,{width=466,height=958}={}){
 if(hands.length!==481||hands.some((r,i)=>r.frame!==i||Math.abs(r.t-i/30)>1e-4))throw Error('Invalid hand timestamps');
 const r3=bakeFirestarterR3(T,target,rows,base,{width,height}),b=target.rig.bones,sk=target.rig.skeleton,g=target.group,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const rotate=(n,q,w,max=.45)=>{const to=wq(n.parent).invert().multiply(q).normalize(),d=n.quaternion.angleTo(to);n.quaternion.slerp(to,Math.min(w,max/Math.max(d,1e-8))).normalize();n.updateMatrixWorld(true);};
 function aim(n,c,goal,w,max=.45){const a=pos(c).sub(pos(n));if(a.lengthSq()<1e-9||goal.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(a.normalize(),goal.clone().normalize()).multiply(wq(n)),w,max);}
 const point=(p,i)=>V(p[i].world[0],-p[i].world[1],-p[i].world[2]);
 const screen=(p,i)=>V(p[i].xy[0]*width,-p[i].xy[1]*height,0);
 const handpoint=(h,i)=>V(h.world[i][0],-h.world[i][1],-h.world[i][2]);
 const trusted=h=>h&&h.ownership>=.45&&!h.ambiguous&&h.world?.length===21&&h.xy?.length===21&&h.world.every(a=>a.length===3&&a.every(Number.isFinite));
 function basis(a,c){const x=a.clone().normalize(),y=c.clone().addScaledVector(x,-c.dot(x));if(x.lengthSq()<.5||y.lengthSq()<1e-8)return null;y.normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y).normalize()));}
 function handApply(s,h){if(!trusted(h))return false;const n=b['hand'+s],p=pos(n),ac=pos(b['middle1'+s]).sub(p),bc=pos(b['pinky1'+s]).sub(pos(b['index1'+s])),a=handpoint(h,9).sub(handpoint(h,0)),c=handpoint(h,17).sub(handpoint(h,5));const q0=basis(ac,bc),q1=basis(a,c),w=.72*smooth((h.ownership-.35)/.5);
  if(q0&&q1)rotate(n,q1.multiply(q0.invert()).multiply(wq(n)),w,.70);
  for(let j=0;j<5;j++){const f=fingers[j],k=1+4*j,limit=f==='thumb'?[45,55,50]:[85,100,75],dir=s==='L'?1:-1;for(let m=0;m<3;m++){const a=handpoint(h,k+m).sub(handpoint(h,m===0?0:k+m-1)),c=handpoint(h,k+m+1).sub(handpoint(h,k+m));if(a.lengthSq()<1e-9||c.lengthSq()<1e-9)continue;const ang=clamp(a.angleTo(c),0,limit[m]*Math.PI/180),n=b[f+(m+1)+s];const q=Q().setFromAxisAngle(V(0,0,1),dir*ang);n.quaternion.slerp(q,w).normalize();n.updateMatrixWorld(true);}}
  return true;}
 function bodyDirection(p,a,c){const d=point(p,c).sub(point(p,a)).normalize(),s=screen(p,c).sub(screen(p,a)).normalize(),z=clamp(d.z,-.85,.85);s.multiplyScalar(Math.sqrt(1-z*z));s.z=z;return s;}
 function wristContact(i,h){const a=h.L,c=h.R;if(!trusted(a)||!trusted(c))return null;const d=(u,v)=>Math.hypot(u[0]-v[0],u[1]-v[1]),size=(d(a.xy[0],a.xy[9])+d(c.xy[0],c.xy[9]))/2;if(size<3)return null;const near=Math.min(...[4,8,12,16,20].flatMap(j=>[4,8,12,16,20].map(k=>d(a.xy[j],c.xy[k]))));if(near>size*.6||d(a.xy[0],c.xy[0])>size*2.7)return null;
  const p=rows[i].pose,shoulder=screen(p,11).distanceTo(screen(p,12));if(shoulder<12)return null;const worldShoulder=pos(b.upperArmL).distanceTo(pos(b.upperArmR)),want=clamp(d(a.xy[0],c.xy[0])/shoulder*worldShoulder,.065,.26),L=pos(b.handL),R=pos(b.handR),before=L.distanceTo(R);if(before<=want)return {before,want};const mid=L.clone().lerp(R,.5),axis=R.clone().sub(L).normalize();for(const [s,sign] of [['L',-1],['R',1]]){const goal=mid.clone().addScaledVector(axis,sign*want*.5);for(let iter=0;iter<2;iter++)for(const n of [b['forearm'+s],b['upperArm'+s]])aim(n,b['hand'+s],goal.clone().sub(pos(n)),.6,.22);}return {before,want};}
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 const raw=[],meta=[];for(let i=0;i<481;i++){const s=r3.apply(i/30),p=rows[i].pose,h=hands[i].hands;update();const floor=smooth((i-393)/9)*smooth((440-i)/12);if(floor>0){for(const [n,c,a,z] of segments.slice(0,4)){if(Math.min(p[a].confidence,p[z].confidence)>.62)aim(b[n],b[c],bodyDirection(p,a,z),floor*.85,1.15);}}
 // Source nose relative to ears: coarse head facing, not eye tracking.
 const ear=point(p,7).add(point(p,8)).multiplyScalar(.5),face=point(p,0).sub(ear);if(i<405&&Math.min(p[0].confidence,p[7].confidence,p[8].confidence)>.70&&face.lengthSq()>.002){const current=V(0,0,1).applyQuaternion(wq(b.head));rotate(b.head,Q().setFromUnitVectors(current,face.normalize()).multiply(wq(b.head)),.28,.25);}
 const contact=wristContact(i,h),handCount=Number(handApply('L',h.L))+Number(handApply('R',h.R));raw.push(capture());meta.push({...s,handCount,contact,sourceFloorWeight:floor});}
 // Smooth observed corrections without changing source timestamps, preserve 30-degree envelope.
 const f=raw.map((r,i)=>{const a=capture();a.p.copy(r.p);a.q.copy(r.q);for(let j=0;j<a.j.length;j++){a.j[j].p.copy(r.j[j].p);a.j[j].s.copy(r.j[j].s);let n=0;for(let k=-2;k<=2;k++){const w=3-Math.abs(k),v=raw[clamp(i+k,0,480)].j[j].q;if(!n)a.j[j].q.copy(v);else a.j[j].q.slerp(v,w/(n+w));n+=w;}a.j[j].q.normalize();}return a;});
 const limit=Math.PI/6;for(const sign of [1,-1])for(let j=1;j<=480;j++){const i=sign>0?j:480-j,prev=f[i-sign],r=f[i];for(let k=0;k<r.j.length;k++){const a=prev.j[k].q,b=r.j[k].q,d=a.angleTo(b);if(d>limit)b.copy(a.clone().slerp(b,limit/d)).normalize();}}
 // A source-observed near-floor stationary shoe is a contact candidate, not an inferred lock during kicks.
 let offset=V(),prevFeet=null,slipBefore=0,slipAfter=0,contactSamples=0;const attr=target.mesh.geometry.attributes.position,tmp=V();
 for(let i=0;i<481;i++){restore(f[i]);let low=Infinity;for(let j=0;j<attr.count;j++){target.mesh.applyBoneTransform(j,tmp.fromBufferAttribute(attr,j)).applyMatrix4(target.mesh.matrixWorld);low=Math.min(low,tmp.y);}f[i].p.y-=low;g.position.y-=low;update();const feet=['L','R'].map(s=>pos(b['toe'+s])),deltas=[];if(i>0&&i<396)for(const [k,j] of [[0,32],[1,31]]){const a=rows[i].pose[j],z=rows[i-1].pose[j];const dx=(a.xy[0]-z.xy[0])*width,dy=(a.xy[1]-z.xy[1])*height;if(Math.min(a.confidence,z.confidence)>.7&&a.xy[1]>.685&&Math.hypot(dx,dy)<2.2&&feet[k].y<.11){const delta=prevFeet[k].clone().sub(feet[k]).sub(offset);delta.y=0;deltas.push(delta);slipBefore+=delta.length();}}
 if(deltas.length){const d=deltas.reduce((a,c)=>a.add(c),V()).divideScalar(deltas.length);d.clampLength(0,.025);offset.addScaledVector(d,.75).clampLength(0,.18);for(const v of deltas)slipAfter+=v.sub(d.clone().multiplyScalar(.75)).length();contactSamples+=deltas.length;}else offset.multiplyScalar(.9);f[i].p.add(offset);prevFeet=feet.map(v=>v.add(offset));meta[i].floorShift=-low;meta[i].footContacts=deltas.length;restore(f[i]);if(meta[i].contact)meta[i].contact.after=pos(b.handL).distanceTo(pos(b.handR));}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid time');const x=clamp(t,0,16)*30,i=Math.floor(x),j=Math.min(480,i+1),u=x-i,a=f[i],z=f[j];restore(a);g.position.lerp(z.p,u);g.quaternion.slerp(z.q,u);sk.bones.forEach((n,k)=>{n.position.lerp(z.j[k].p,u);n.quaternion.slerp(z.j[k].q,u).normalize();n.scale.lerp(z.j[k].s,u);});update();return {frame:x,...meta[i]};}
 return {apply,meta,contactSamples,slipBefore,slipAfter,scope:'hand model estimates, coarse head facing, source stationary shoe candidates; not calibrated 3D'};
}
