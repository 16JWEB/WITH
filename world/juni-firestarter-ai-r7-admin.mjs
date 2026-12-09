// Offline administrator candidate; no private observations bundled.
import {bakeFirestarterR6,segments} from './juni-firestarter-ai-r6-admin.mjs';
export {segments};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function bakeFirestarterR7(T,target,rows,oldHands,hands,base,{width=466,height=958,visible=null}={}){
 if(!visible?.mesh||!visible?.hands||!visible?.head)throw Error('Actual visible JUNI geometry required');
 const r6=bakeFirestarterR6(T,target,rows,oldHands,hands,base,{width,height,visible}),b=target.rig.bones,sk=target.rig.skeleton,g=target.group,V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),pos=n=>n.getWorldPosition(V()),wq=n=>n.getWorldQuaternion(Q());
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 function restore(f){g.position.copy(f.p);g.quaternion.copy(f.q);sk.bones.forEach((n,k)=>{n.position.copy(f.j[k].p);n.quaternion.copy(f.j[k].q);n.scale.copy(f.j[k].s);});update();}
 function rotate(n,q,w=1,max=1.2){const to=wq(n.parent).invert().multiply(q).normalize(),d=n.quaternion.angleTo(to);n.quaternion.slerp(to,Math.min(w,max/Math.max(d,1e-9))).normalize();n.updateMatrixWorld(true);}
 function aim(n,c,goal,w=1,max=1.2){const d=pos(c).sub(pos(n));if(d.lengthSq()<1e-9||goal.lengthSq()<1e-9)return;rotate(n,Q().setFromUnitVectors(d.normalize(),goal.clone().normalize()).multiply(wq(n)),w,max);}
 const actual=[];for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position,ix=o.geometry.index,ids=ix?Array.from(new Set(ix.array)):Array.from({length:a.count},(_,i)=>i);actual.push({o,a,ids});}});
 const ha=visible.hands.geometry.attributes.position,used=Array.from(new Set(visible.hands.geometry.index.array)),handIds={L:used.filter(i=>ha.getX(i)<0),R:used.filter(i=>ha.getX(i)>0)},tmp=V();
 function vertex(o,a,j){tmp.fromBufferAttribute(a,j);if(o.isSkinnedMesh)o.applyBoneTransform(j,tmp);return tmp.applyMatrix4(o.matrixWorld);}
 function handLow(s){let low=Infinity;for(const j of handIds[s])low=Math.min(low,vertex(visible.hands,ha,j).y);return low;}
 function floorLow(){visible.syncHead();let low=Infinity;for(const {o,a,ids} of actual)for(const j of ids)low=Math.min(low,vertex(o,a,j).y);return low;}
 const palm=s=>pos(b['hand'+s]).lerp(pos(b['middle1'+s]),.8);
 function palmIK(s,goal,w){for(let iter=0;iter<4;iter++)for(const n of [b['forearm'+s],b['upperArm'+s]]){const a=palm(s).sub(pos(n)),d=goal.clone().sub(pos(n));if(a.lengthSq()>1e-8&&d.lengthSq()>1e-8)rotate(n,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(wq(n)),w,.25);}}
 function observed(i,j,k){let sum=V(),n=0,conf=0;for(let off=-2;off<=2;off++){const p=rows[clamp(i+off,0,480)].pose,a=p[j],c=p[k],w=3-Math.abs(off),q=Math.min(a.confidence,c.confidence);const d=V((c.xy[0]-a.xy[0])*width,-(c.xy[1]-a.xy[1])*height,0);if(d.length()<4||q<.55)continue;d.normalize();sum.addScaledVector(d,w*q*q);conf+=w*q;n+=w;}return {v:sum.normalize(),confidence:n?conf/n:0};}
 function refine(i,strength){const w=smooth((i-396)/8)*strength;for(const [n,c,j,k] of segments){const o=observed(i,j,k),cur=pos(b[c]).sub(pos(b[n])).normalize();if(o.confidence<.63||o.v.lengthSq()<.5||Math.hypot(cur.x,cur.y)<.08)continue;
 let gain=w*smooth((o.confidence-.56)/.32),depth=cur.z;const p=rows[i].pose,a=p[j],z=p[k],dv=V(z.world[0]-a.world[0],-(z.world[1]-a.world[1]),-(z.world[2]-a.world[2])).normalize();if(Math.min(a.confidence,z.confidence)>.78&&rows[i].median_core_disagreement_px<25)depth=clamp(depth+(dv.z-depth)*.12,-.95,.95);
 if(i>=435&&['thighR','shinR','footR'].includes(n)){gain*=.12;depth=cur.z;}if(i>=414&&['upperArmL','upperArmR','forearmL','forearmR'].includes(n))gain*=.35;
 const goal=o.v.multiplyScalar(Math.sqrt(1-depth*depth));goal.z=depth;aim(b[n],b[c],goal,gain,.85);}}
 function contact(i,weight){if(i<414)return;const w=smooth((i-414)/6)*weight;for(let iter=0;iter<4;iter++){const low=floorLow();for(const s of ['L','R']){const h=handLow(s)-low;if(h>.007){const goal=palm(s);goal.y-=Math.min(.14,h-.004);palmIK(s,goal,w);}}}}
 const raw=[],baseline=[],meta=[];for(let i=0;i<=480;i++){const st=r6.apply(i/30);baseline.push(capture());if(i>396){refine(i,.9);contact(i,1);}raw.push(capture());meta.push({...st});}
 const f=raw.map((r,i)=>{if(i<=396)return baseline[i];const a=baseline[i];return {p:r.p.clone(),q:r.q.clone(),j:a.j.map((n,k)=>{let total=0,q=Q();for(let j=-1;j<=1;j++){const t=clamp(i+j,396,480),w=2-Math.abs(j),delta=baseline[t].j[k].q.clone().invert().multiply(raw[t].j[k].q);if(!total)q.copy(delta);else q.slerp(delta,w/(total+w));total+=w;}return {p:n.p.clone(),q:n.q.clone().multiply(q).normalize(),s:n.s.clone()};})};});
 const limit=Math.PI/6;for(let i=397;i<=480;i++)for(let k=0;k<f[i].j.length;k++){const a=f[i-1].j[k].q,b=f[i].j[k].q,d=a.angleTo(b);if(d>limit)b.copy(a.clone().slerp(b,limit/d)).normalize();}
 for(let i=397;i<=480;i++){restore(f[i]);const low=floorLow(),dy=-low+.0001;f[i].p.y+=dy;restore(f[i]);meta[i].supportHeights=['L','R'].map(s=>handLow(s));meta[i].floorShift=dy;meta[i].visibleFloorMin=floorLow();}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid time');const x=clamp(t,0,16)*30;if(x<=396)return r6.apply(t);const i=Math.floor(x),j=Math.min(480,i+1),u=x-i,a=f[i],z=f[j];restore(a);g.position.lerp(z.p,u);g.quaternion.slerp(z.q,u);sk.bones.forEach((n,k)=>{n.position.lerp(z.j[k].p,u);n.quaternion.slerp(z.j[k].q,u).normalize();n.scale.lerp(z.j[k].s,u);});update();const low=floorLow();if(low<0){g.position.y-=low;update();visible.syncHead();}return {frame:x,...meta[i]};}
 return {apply,meta,baseline:r6,contactSamples:r6.contactSamples,slipBefore:r6.slipBefore,slipAfter:r6.slipAfter,scope:'confidence-gated projected direction with bounded model depth, visible mesh clearance and palm proximity; no force or self-collision proof'};
}
