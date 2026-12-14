// V006 review candidate, isolated from production. A01 repeated heel accents only.
// Time and accent heights are sampled from the existing 60Hz shared master.
// A01 V005 teaching: add 20% of the existing forward knee accent without moving the ankle.
import {adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
import {createPmxBodyClearance} from './pmx-body-clearance.mjs?v=arrest-v006-admin303';
import {aimArrest2Arm,arrest2HandCue} from './arrest2-quick-fix.mjs?v=pmx-head1';

export const ARREST_V006_REVISION='v006-runtime-review1';
export const arrestV006Enabled=adminArrestV005Enabled;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// Actual source heel elevations (metres) at 0.1s, 4.5–6.2s.
// Use a bounded envelope: never change the separately taught 10–11s V005.
const heelSamples=[0.031,0.0005,0.0016,0.0303,0.0593,0.0201,0.0036,0.0421,0.0397,0.0029,0.0052,0.0193,0.0339,0.0108,0.0019,0.0118,0.0572,0.038];
export function arrestV006KneeGain(t){
 if(!Number.isFinite(t)||t<=4.5||t>=6.2)return 0;
 const x=(t-4.5)*10,i=Math.min(heelSamples.length-2,Math.floor(x)),u=x-i;
 const heel=heelSamples[i]+(heelSamples[i+1]-heelSamples[i])*smooth(u);
 return .009*smooth((heel-.007)/.042)*smooth((t-4.5)/.12)*smooth((6.2-t)/.12);
}
// Contact does not imply a flat foot. A raised heel retains the authored
// toe/heel pitch during this verified accent, without changing contact anchors.
export function arrestV006FootPitch(t,side,contact,pitch,enabled=arrestV006Enabled()){
 const limit=contact?12:65;
 if(!enabled||side!==0||!contact||t<=4.5||t>=6.2)return clamp(pitch,-limit,limit);
 const w=smooth((t-4.5)/.12)*smooth((6.2-t)/.12);
 return clamp(pitch,-12-16*w,12);
}
// Rotate an existing two-link chain about the line joining hip and ankle.
// This retains both bone lengths, ankle world position and world orientation.
export function accentKnee(T,chain,forward,gain){
 if(!chain?.every(Boolean)||!(gain>0))return false;
 const [hip,knee,ankle]=chain,V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 hip.updateWorldMatrix(true,true);
 const H=hip.getWorldPosition(V()),K=knee.getWorldPosition(V()),A=ankle.getWorldPosition(V());
 const axis=A.clone().sub(H),length=H.distanceTo(K)+K.distanceTo(A);
 if(axis.lengthSq()<1e-10||length<1e-6)return false;
 axis.normalize();const r=K.clone().sub(H);r.addScaledVector(axis,-r.dot(axis));
 const F=forward.clone().addScaledVector(axis,-forward.dot(axis));
 if(r.lengthSq()<1e-10||F.lengthSq()<1e-10)return false;
 F.normalize();const tangent=axis.clone().cross(r),derivative=tangent.dot(F);
 if(Math.abs(derivative)<length*.015)return false;
 const requested=gain*length/.82,angle=clamp(requested/derivative,-5*Math.PI/180,5*Math.PI/180);
 const original=hip.quaternion.clone(),oldAnkle=ankle.quaternion.clone(),oldWorld=ankle.getWorldQuaternion(Q());
 const rotation=Q().setFromAxisAngle(axis,angle),desired=rotation.multiply(hip.getWorldQuaternion(Q()));
 hip.quaternion.copy(hip.parent.getWorldQuaternion(Q()).invert().multiply(desired)).normalize();hip.updateWorldMatrix(false,true);
 ankle.quaternion.copy(ankle.parent.getWorldQuaternion(Q()).invert().multiply(oldWorld)).normalize();ankle.updateWorldMatrix(false,true);
 const shift=knee.getWorldPosition(V()).sub(K).dot(F);
 if(!Number.isFinite(shift)||shift<=0||shift>requested*1.1+1e-6||ankle.getWorldPosition(V()).distanceTo(A)>length*1e-5){
  hip.quaternion.copy(original);ankle.quaternion.copy(oldAnkle);hip.updateWorldMatrix(false,true);return false;
 }
 return true;
}
export function createArrestV006Native(T,rig,{enabled=arrestV006Enabled(),clearanceEnabled=true}={}){
 if(!enabled)return ()=>{};
 const named=new Map(rig.skeleton.bones.map(b=>[b.name.normalize('NFKC'),b])),get=n=>named.get(n),V=()=>new T.Vector3();
 const chain=names=>{const a=names.map(get);if(!a.every(Boolean))return null;const desc=(b,p)=>{for(let n=b.parent;n;n=n.parent)if(n===p)return true;return false;};return desc(a[1],a[0])&&desc(a[2],a[1])?a:null;};
 const digits=['親指','人指','中指','薬指','小指'];
 const sides=['左','右'].map((n,index)=>({index,arm:chain([n+'腕',n+'ひじ',n+'手首']),leg:chain([n+'足D',n+'ひざD',n+'足首D']),regular:chain([n+'足',n+'ひざ',n+'足首']),toe:get(n+'足先EX'),fingers:digits.map((d,i)=>Array.from({length:3},(_,j)=>get(n+d+(i?j+1:j))))}));
 const left=sides[0],right=sides[1];
 if(sides.some(s=>!s.arm||!s.leg))return ()=>{};
 const clearance=clearanceEnabled?createPmxBodyClearance(T,rig,{sides,head:get('頭'),neck:get('首'),pelvis:get('腰')??get('下半身'),aimArm:aimArrest2Arm}):null;
 const apply=(seconds,{directionScore=null}={})=>{
  const gain=arrestV006KneeGain(seconds);
  if(gain){
   const forward=left.leg[0].getWorldPosition(V()).sub(right.leg[0].getWorldPosition(V())).cross(V().set(0,1,0)).normalize();
   if(left.toe){const toe=left.toe.getWorldPosition(V()).sub(left.leg[2].getWorldPosition(V()));toe.y=0;if(forward.dot(toe)<0)forward.negate();}
   accentKnee(T,left.leg,forward,gain);
   if(left.regular&&left.regular[0]!==left.leg[0])accentKnee(T,left.regular,forward,gain);
  }
  // Existing proven conservative capsule guard. Preserve all taught finger
  // rotations and palm orientation; protect intentional waist/whistle poses.
  clearance?.apply(seconds,{directionScore,protectSide:s=>{const cue=arrest2HandCue(seconds,s.index===0?'left':'right');return cue?.pose==='waist'||cue?.pose==='whistle';}});
 };
 apply.clearanceStats=clearance?.stats??null;
 return apply;
}
export function createArrestV006Usagi(T,rig,limbs,{enabled=arrestV006Enabled()}={}){
 if(!enabled)return ()=>{};
 const L=limbs.find(l=>l.side>0),R=limbs.find(l=>l.side<0);
 if(!L||!R)return ()=>{};
 return seconds=>{
  const gain=arrestV006KneeGain(seconds);if(!gain)return;
  const V=()=>new T.Vector3();
  const forward=L.leg.bones[0].getWorldPosition(V()).sub(R.leg.bones[0].getWorldPosition(V())).cross(V().set(0,1,0)).normalize();
  accentKnee(T,L.leg.bones,forward,gain);
 };
}
