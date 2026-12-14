// A01 torso accent candidate. Source: 10Hz frontal reference vs shared 3D
// roll at 4.5–6.2s, 3-sample smoothing, 35% of difference, <=2 degrees.
// No inferred depth/hip translation: preserve lower-body contacts.
import {arrestV006Enabled} from './arrest2-v006-review.mjs';
import {aimArrest2Arm} from './arrest2-quick-fix.mjs?v=pmx-head1';
export const CORE_REVISION='v006-core-review1';
// Recomputed directly from the committed 10Hz reference and WDC2 source.
const keys=[0.43969,0.60305,0.92174,1.35242,1.65533,1.70543,1.03187,0.73877,0.6619,0.67817,0.4382,0.65299,1.0687,0.99227,0.535,-0.04991,0.14623,0.01117];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function coreRollDegrees(t){
 if(!Number.isFinite(t)||t<=4.5||t>=6.2)return 0;
 const x=(t-4.5)*10,i=Math.min(keys.length-2,Math.floor(x)),u=smooth(x-i);
 return (keys[i]+(keys[i+1]-keys[i])*u)*smooth((t-4.5)/.15)*smooth((6.2-t)/.15);
}
export function bindArrestCoreReview(T,rig,{enabled=arrestV006Enabled()}={}){
 if(!enabled||!rig?.skeleton)return null;
 const named=new Map(rig.skeleton.bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>named.get(n),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const arms=['左','右'].map(n=>[n+'腕',n+'ひじ',n+'手首'].map(get));
 const legs=['左','右'].map(n=>[n+'足D',n+'足首D'].map(get));
 const neck=get('首'),head=get('頭');
 if(!neck||!head||arms.flat().concat(legs.flat()).some(b=>!b))return null;
 const desc=(b,p)=>{for(let n=b.parent;n;n=n.parent)if(n===p)return true;return false;};
 const core=['上半身','上半身2','上半身3'].map(get).find(b=>b&&arms.every(a=>desc(a[0],b))&&desc(neck,b)&&legs.every(l=>!desc(l[0],b)&&!desc(l[1],b)));
 if(!core)return null;
 const p=b=>b.getWorldPosition(V()),world=b=>b.getWorldQuaternion(Q());
 const setWorld=(b,q)=>{b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q)).normalize();b.updateWorldMatrix(false,true);};
 const direction=chain=>[0,1].map(i=>p(chain[i+1]).sub(p(chain[i])).normalize());
 const saved=new Map(),stats={attempted:0,accepted:0,rejected:0,maxRoll:0,maxFootDrift:0,maxHandDrift:0,maxDirectionChange:0,maxPalmChange:0,maxHeadChange:0};
 const clear=()=>{if(!saved.size)return;for(const [b,q] of saved)b.quaternion.copy(q);saved.clear();rig.updateWorldMatrix(true,true);};
 function apply(seconds){
  clear();const deg=coreRollDegrees(seconds);if(!deg)return;
  rig.updateWorldMatrix(true,true);stats.attempted++;
  const targets=arms.map(a=>({p:p(a[2]),q:world(a[2]),dirs:direction(a)}));
  const feet=legs.map(l=>p(l[1])),headQ=world(head),neckQ=world(neck),baseQ=world(core);
  const hip=p(legs[0][0]).lerp(p(legs[1][0]),.5),shoulder=p(arms[0][0]).lerp(p(arms[1][0]),.5),length=hip.distanceTo(shoulder);
  if(length<1e-6){stats.rejected++;return;}
  for(const b of [core,neck,...arms.flat()])saved.set(b,b.quaternion.clone());
  const reset=()=>{for(const [b,q] of saved)b.quaternion.copy(q);rig.updateWorldMatrix(true,true);};
  const z=V().set(0,0,1).applyQuaternion(world(rig)).normalize();
  const roll=()=>{const s=rig.worldToLocal(p(arms[0][0]).lerp(p(arms[1][0]),.5)),h=rig.worldToLocal(p(legs[0][0]).lerp(p(legs[1][0]),.5));return Math.atan2(s.x-h.x,s.y-h.y)*180/Math.PI;};
  const baseRoll=roll();
  for(const fraction of [1,.5,.25,.125]){
   reset();
   setWorld(core,Q().setFromAxisAngle(z,-deg*fraction*Math.PI/180).multiply(baseQ));
   setWorld(neck,neckQ);
   for(const [i,a] of arms.entries()){aimArrest2Arm(T,...a,targets[i].p,1);setWorld(a[2],targets[i].q);}
   const foot=Math.max(...legs.map((l,i)=>p(l[1]).distanceTo(feet[i])));
   const hand=Math.max(...arms.map((a,i)=>p(a[2]).distanceTo(targets[i].p)));
   const palm=Math.max(...arms.map((a,i)=>world(a[2]).angleTo(targets[i].q)));
   const dir=Math.max(...arms.flatMap((a,i)=>direction(a).map((v,j)=>v.angleTo(targets[i].dirs[j])*180/Math.PI)));
   const headDelta=world(head).angleTo(headQ),delta=roll()-baseRoll;
   if(![foot,hand,palm,dir,headDelta,delta].every(Number.isFinite)||foot>length*1e-5||hand>length*.005||palm>1e-5||headDelta>1e-5||dir>2.000001||delta*deg<=0||Math.abs(delta)<=1e-5||Math.abs(delta)>2.1)continue;
   stats.accepted++;stats.maxRoll=Math.max(stats.maxRoll,Math.abs(delta));stats.maxFootDrift=Math.max(stats.maxFootDrift,foot);stats.maxHandDrift=Math.max(stats.maxHandDrift,hand/length);stats.maxDirectionChange=Math.max(stats.maxDirectionChange,dir);stats.maxPalmChange=Math.max(stats.maxPalmChange,palm);stats.maxHeadChange=Math.max(stats.maxHeadChange,headDelta);return;
  }
  clear();stats.rejected++;
 }
 return {apply,clear,stats,revision:CORE_REVISION};
}
