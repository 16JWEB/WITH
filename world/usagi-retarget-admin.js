// Stage 3: human bind-relative quaternion -> short-limb Usagi adapter.
// Input contract is MASTER MOTION sample: metres, +Y up, +Z forward, XYZW, L/R contact.
// Not a new motion capture or a finished song-specific choreography.
import {createUsagiMotionV2} from './usagi-motion-v2-admin.js';
import {DIGITS,HAND_POSES} from './usagi-dynamic-hand-admin.js';
const sat=x=>Math.max(0,Math.min(1,x)),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=sat(x);return x*x*(3-2*x);};
const good=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
export function createUsagiRetargeter(T,{rig,limbs,hands,rootScale=.55,ground=.012}){
 if(!rig||limbs?.length!==2||hands?.length!==2||!Number.isFinite(rootScale)||rootScale<=0)throw Error('Usagi target required');
 const motion=createUsagiMotionV2(limbs),origin=rig.position.clone(),baseQ=rig.quaternion.clone(),I=new T.Quaternion(),down=new T.Vector3(0,-1,0),lastLocks=[null,null],foot=new T.Vector3(),scratch=new T.Vector3();
 const side=limbs.map((l,i)=>{const s=l.side<0?'L':'R',axis=new T.Vector3(l.side,0,0),basis=new T.Quaternion().setFromUnitVectors(axis,down);return {l,h:hands[i],s,basis,inv:basis.clone().invert(),contactIndex:s==='L'?0:1};});
 let last=null;
 function q(p,n){const v=p.joints[n]??[0,0,0,1];if(!good(v,4)||Math.hypot(...v)<1e-8)throw Error('Invalid joint '+n);return new T.Quaternion().fromArray(v).normalize();}
 function bounded(v,max){return I.clone().slerp(v,Math.min(1,max/Math.max(1e-9,I.angleTo(v)))).normalize();}
 function armQ(p,a,n){return a.basis.clone().multiply(q(p,n+a.s)).multiply(a.inv).normalize();}
 function validate(p){if(!p||!good(p.root,3)||!good(p.contact,2)||!p.joints||p.contact.some(x=>x<0||x>1))throw Error('Invalid human sample');}
 function groundFeet(){rig.updateMatrixWorld(true);const lows=limbs.map(l=>l.leg.minY());return lows;}
 function footWorld(i){return limbs[i].leg.bones[2].localToWorld(foot.set(0,-.075,.036)).clone();}
 function apply(p,{time=0,gestures={},air=0}={}){
  validate(p);if(!Number.isFinite(time))throw Error('Invalid time');
  if(last===null||time<last||time-last>.20)lastLocks.fill(null);last=time;
  // Preserve heading, compress torso tilt; no artificial head detachment.
  const root=q(p,'root'),pelvis=q(p,'pelvis'),spine=q(p,'spine'),chest=q(p,'chest');
  const torso=bounded(pelvis.multiply(spine).multiply(chest),.6);
  rig.quaternion.copy(baseQ).multiply(root).multiply(torso).normalize();
  rig.position.copy(origin).add(new T.Vector3(p.root[0]*rootScale,0,p.root[2]*rootScale));
  const lengthPose={};
  for(const a of side){const {l,s}=a,upper=armQ(p,a,'upperArm'),lower=armQ(p,a,'forearm'),leg=q(p,'thigh'+s),knee=q(p,'shin'+s);
   // Reach on open elbow, high kick on extended knee. Limits from stage 1.
   const elbow=I.angleTo(lower),lift=down.clone().applyQuaternion(upper).y,legLift=down.clone().applyQuaternion(leg).y;
   lengthPose[s==='L'?'left':'right']={arm:{length:1+.25*smooth((lift+.75)/1.5)*(1-smooth(elbow/2.2))},leg:{length:1+.15*smooth((legLift+.7)/1.5)*(1-smooth(I.angleTo(knee)/2))}};
  }
  motion.apply(lengthPose);
  for(const a of side){const {l,s,h}=a,ab=l.arm.bones,lb=l.leg.bones;
   ab[0].quaternion.copy(bounded(armQ(p,a,'clavicle').multiply(armQ(p,a,'upperArm')),2.8));
   ab[1].quaternion.copy(bounded(armQ(p,a,'upperArmTwist').multiply(armQ(p,a,'forearm')),2.35));
   ab[2].quaternion.copy(bounded(armQ(p,a,'forearmTwist').multiply(armQ(p,a,'hand')),1.65));
   lb[0].quaternion.copy(bounded(q(p,'thigh'+s),2.5));lb[1].quaternion.copy(bounded(q(p,'thighTwist'+s).multiply(q(p,'shin'+s)),2.5));lb[2].quaternion.copy(bounded(q(p,'shinTwist'+s).multiply(q(p,'foot'+s)),1.4));
   const cue=gestures[s];
   if(cue&&HAND_POSES.includes(cue.to)){h.blend(HAND_POSES.includes(cue.from)?cue.from:'neutral',cue.to,sat(Number.isFinite(cue.mix)?cue.mix:1));}
   else {const qs=DIGITS.flatMap(d=>[1,2,3].map(n=>armQ(p,a,d+n).toArray()));const strength=Math.max(...qs.map(v=>I.angleTo(new T.Quaternion().fromArray(v))));h.applyJointQuaternions(smooth((strength-.12)/.60),qs);}
  }
  let lows=groundFeet(),airborne=Number.isFinite(air)?clamp(air,0,.35):0,contacts=side.map(a=>p.contact[a.contactIndex]);
  const targetY=ground+(contacts.every(c=>c<.45)?airborne:0);
  rig.position.y+=targetY-Math.min(...lows);rig.updateMatrixWorld(true);
  // Contact-weighted horizontal root compensation. A bounded correction avoids
  // fighting deliberate travelling steps; it is not a full per-leg IK solver.
  const delta=new T.Vector3();let total=0;
  for(let i=0;i<2;i++){const c=contacts[i],v=footWorld(i);if(c<.45){lastLocks[i]=null;continue;}if(!lastLocks[i]&&c>=.7)lastLocks[i]=v.clone();if(lastLocks[i]){const w=smooth((c-.45)/.55);scratch.copy(lastLocks[i]).sub(v);scratch.y=0;delta.addScaledVector(scratch,w);total+=w;}}
  if(total>1e-6){delta.multiplyScalar(1/total);if(delta.length()>.16)delta.setLength(.16);rig.position.add(delta);}
  lows=groundFeet();rig.position.y+=targetY-Math.min(...lows);rig.updateMatrixWorld(true);
  return {contacts,sole:Math.min(...groundFeet()),rootCorrection:delta.length(),hands:hands.map(h=>h.amount)};
 }
 function reset(){last=null;lastLocks.fill(null);motion.reset();hands.forEach(h=>h.reset());rig.position.copy(origin);rig.quaternion.copy(baseQ);rig.updateMatrixWorld(true);}
 return {apply,reset,clearContacts(){last=null;lastLocks.fill(null);}};
}
