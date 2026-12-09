// Administrator-only offline candidate. Original 30 Hz timestamps; no source data embedded.
import {bakeFirestarterR5,segments} from './juni-firestarter-ai-r5-admin.mjs';
export {segments};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// Manual floor cues from source stills. Depth, exact support forces and camera calibration are unknown.
// frame, pelvis height, backward pitch, raised screen-left (rig R) knee and foot directions
const KEYS=[[396,.95,0,0],[402,.90,0,0],[408,.50,8,0],[414,.24,16,0],[420,.18,52,0],[426,.13,77,0],[432,.13,90,0],[438,.13,90,1],[480,.13,90,1]];
function cue(i){let k=0;while(k<KEYS.length-2&&i>KEYS[k+1][0])k++;const a=KEYS[k],b=KEYS[k+1],w=smooth((i-a[0])/(b[0]-a[0]));return a.slice(1).map((x,j)=>x+(b[j+1]-x)*w);}
export function bakeFirestarterR6(T,target,rows,oldHands,hands,base,{width=466,height=958,visible=null}={}){
 const r5=bakeFirestarterR5(T,target,rows,oldHands,hands,base,{width,height}),b=target.rig.bones,sk=target.rig.skeleton,g=target.group,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function rotate(n,q,w=1){n.quaternion.slerp(wq(n.parent).invert().multiply(q).normalize(),w).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,goal,w=1){const d=pos(c).sub(pos(n));if(d.lengthSq()<1e-9||goal.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(d.normalize(),goal.clone().normalize()).multiply(wq(n)),w);}
 const palm=s=>pos(b['hand'+s]).lerp(pos(b['middle1'+s]),.8);
 const proxy=target.mesh,attr=proxy.geometry.attributes.position,tmp=V();
 const handGeo=visible?.hands?.geometry,ha=handGeo?.attributes.position,used=ha?Array.from(new Set(Array.from(handGeo.index.array))):[],sideIds={L:used.filter(i=>ha.getX(i)<0),R:used.filter(i=>ha.getX(i)>0)};
 function handLow(s){if(!ha)return palm(s).y-.025;let low=Infinity;for(const j of sideIds[s]){visible.hands.applyBoneTransform(j,tmp.fromBufferAttribute(ha,j)).applyMatrix4(visible.hands.matrixWorld);low=Math.min(low,tmp.y);}return low;}
 function lowest(){let low=Infinity;for(let j=0;j<attr.count;j++){proxy.applyBoneTransform(j,tmp.fromBufferAttribute(attr,j)).applyMatrix4(proxy.matrixWorld);low=Math.min(low,tmp.y);}return low;}
 function setTorso(n,pitch,w){const a=pitch*Math.PI/180,x=V(-1,0,0),y=V(0,Math.cos(a),Math.sin(a));rotate(n,Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,V().crossVectors(x,y))),w);}
 function orientPalm(s,w){const n=b['hand'+s],a=pos(b['middle1'+s]).sub(pos(n)),c=pos(b['pinky1'+s]).sub(pos(b['index1'+s]));const x=a.clone().normalize(),y=c.clone().addScaledVector(x,-c.dot(x)).normalize(),normal=V().crossVectors(x,y).normalize();if(normal.lengthSq()<.5)return;const desired=V(0,1,0);if(normal.dot(desired)<0)desired.negate();rotate(n,Q().setFromUnitVectors(normal,desired).multiply(wq(n)),w);}
 function solvePalm(s,goal,w){for(let iter=0;iter<8;iter++){for(const n of [b['forearm'+s],b['upperArm'+s]]){const a=palm(s).sub(pos(n)),d=goal.clone().sub(pos(n));if(a.lengthSq()>1e-8&&d.lengthSq()>1e-8)rotate(n,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(wq(n)),w*.65);}}}
 const raw=[],baseline=[],meta=[];
 for(let i=0;i<481;i++){const st=r5.apply(i/30);baseline.push(capture());const w=smooth((i-396)/12),support=smooth((i-411)/8),[height,pitch,raise]=cue(i);
  if(w>0){setTorso(b.pelvis,pitch,w);setTorso(b.upperChest,Math.min(90,pitch+6),w);setTorso(b.head,pitch+16*smooth((i-426)/9),w);update();g.position.y+=(height-pos(b.pelvis).y)*w;update();
   // Back-facing squat, roll onto back, and screen-left vertical leg. These are authored depth cues.
   const roll=smooth((i-414)/12),squat=smooth((i-403)/11),ky=(-.32+.62*squat)*(1-roll)+roll,knee=V(0,ky,-Math.sqrt(Math.max(0,1-ky*ky))*(1-roll)),sy=(-.76+.24*squat)*(1-roll)-.37*roll,bent=V(0,sy,Math.sqrt(1-sy*sy)*(1-2*roll));
   for(const [s,sign] of [['L',1],['R',-1]]){const thigh=V(sign*.12,knee.y,knee.z),shin=bent.clone();if(s==='R')shin.lerp(V(-.045,1,.03),raise);aim(b['thigh'+s],b['shin'+s],thigh,w);aim(b['shin'+s],b['foot'+s],shin,w);aim(b['foot'+s],b['toe'+s],s==='R'?V(-.02,-.10,-1).lerp(V(-.06,1,0),raise):V(.02,-.12,-1),w*.75);}
   // Arm opening and bilateral support. Hands are independent targets, not a hand-to-hand lock.
   for(const [s,sign] of [['L',1],['R',-1]]){const upper=V(sign*(.70+.28*roll),-.72*(1-roll)-.08*roll,.08),lower=V(sign*(.86+.12*roll),-.48*(1-roll)-.08*roll,.08);aim(b['upperArm'+s],b['forearm'+s],upper,w);aim(b['forearm'+s],b['hand'+s],lower,w);
    if(support>0){for(const f of ['thumb','index','middle','ring','pinky'])for(let j=1;j<=3;j++)b[f+j+s].quaternion.slerp(Q(),support*.65).normalize();update();orientPalm(s,support*.8);const sh=pos(b['upperArm'+s]),goal=palm(s);goal.x=sh.x+sign*(.38+.14*roll);goal.z=sh.z+.12*(1-roll);goal.y=.015;solvePalm(s,goal,support);orientPalm(s,support*.8);}}
  }
  if(w>0){update();g.position.y-=Math.min(0,lowest());update();}
  raw.push(capture());meta.push({...st,r6Weight:w,supportWeight:support,sourceFloorWeight:w});}
 // Smooth corrections only; preserve R5 frames 0–396 exactly.
 const f=raw.map((r,i)=>{if(i<=396)return baseline[i];const a=baseline[i],q=Q();return {p:r.p.clone(),q:r.q.clone(),j:a.j.map((n,k)=>{let total=0;q.identity();for(let j=-1;j<=1;j++){const t=clamp(i+j,396,480),w=2-Math.abs(j),delta=baseline[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!total)q.copy(delta);else q.slerp(delta,w/(total+w));total+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(let i=397;i<=480;i++)for(let k=0;k<f[i].j.length;k++){const a=f[i-1].j[k].q,b=f[i].j[k].q,d=a.angleTo(b);if(d>limit)b.copy(a.clone().slerp(b,limit/d)).normalize();}
 // Final floor clearance uses the same proxy as prior candidates. Visible hand geometry is measured separately.
 for(let i=397;i<=480;i++){restore(f[i]);const low=lowest();f[i].p.y-=low;restore(f[i]);meta[i].supportHeights=['L','R'].map(s=>handLow(s));meta[i].floorShift=-low;}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid time');const x=clamp(t,0,16)*30;if(x<=396)return r5.apply(t);const i=Math.floor(x),j=Math.min(480,i+1),u=x-i,a=f[i],z=f[j];restore(a);g.position.lerp(z.p,u);g.quaternion.slerp(z.q,u);sk.bones.forEach((n,k)=>{n.position.lerp(z.j[k].p,u);n.quaternion.slerp(z.j[k].q,u).normalize();n.scale.lerp(z.j[k].s,u);});update();return {frame:x,...meta[i]};}
 return {apply,meta,baseline:r5,contactSamples:r5.contactSamples,slipBefore:r5.slipBefore,slipAfter:r5.slipAfter,scope:'authored floor-depth cues and bilateral IK; not independently calibrated 3D or force measurement'};
}
