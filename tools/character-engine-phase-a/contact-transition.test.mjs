import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {projectHandDelta} from './constrained-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {createContactRetargeter} from './retarget-contact.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {transitionMath,createPoseTransition} from './pose-transition.mjs';
import {transitionContactEvidence,createContactAwareTransition} from './contact-transition.mjs';
function verifyEvidence(make,blend){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;},states=["planted","released","missing"],ids=["footL","footR"];
 for(const a of states)for(const b of states)for(let i=0;i<=120;i++){
  const w=i/120,r=make(ids,w,{footL:a},{footL:b});
  check(r.contacts.footL===(i===0?a:i===120?b:a===b?a:"missing"),"conservative evidence");
  check(r.contacts.footR==="missing","unobserved foot");
  const authored=make(ids,w,{footL:a},{footL:b},{footL:"released"});
  check(authored.contacts.footL==="released"&&authored.evidence.footL==="authored","explicit authored override");
 }
 const transition={build(a,b,{duration=1}={}){return {duration,sample(t){return {pose:a.pose,root:a.root.map((v,i)=>v+(b.root[i]-v)*t/duration),time:t,weight:t/duration,complete:t===duration};}};}};
 const contact=()=>({reset(){},step(f){return {pose:f.pose,root:f.root,locks:{},phases:f.contacts,after:{},rootShiftM:0,allContactsReached:false};}});
 const e=blend(transition,contact,ids),p=e.build({pose:{},root:[0,0,0]},{pose:{},root:[1,0,0]});
 check(p.step({elapsed:0,fromContacts:{footL:"planted"}}).contacts.footL==="planted","source endpoint");
 check(p.step({elapsed:.5,fromContacts:{footL:"planted"},toContacts:{footL:"released"}}).contacts.footL==="missing","conflict");
 check(p.step({elapsed:1,toContacts:{footL:"released"}}).complete,"complete");
 let rejected=false;try{p.step({elapsed:1});}catch{rejected=true;}check(rejected,"duplicate time");
 p.reset();check(p.step({elapsed:0}).time===0,"reset");
 return n;
}
let n=verifyEvidence(transitionContactEvidence,createContactAwareTransition);const m=ikMath(),check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),h=createHandControls(id),joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?projectHandDelta(j.at(-1),j.startsWith('hand')?'hand':'forearm',q,m,h):b.constrain(j,q).q;
 const bc=createBodyContact(d,s,m,contactGeometry(),createContactTracker,joint),transition=createPoseTransition(s,motionInterpolation(),transitionMath()),make=()=>createContactRetargeter({targetSkeleton:s,bodyContact:bc,m});
 const e=createContactAwareTransition(transition,make,bc.ids),rest=Object.fromEntries(s.order.map(j=>[j,q(0)])),p=e.build({pose:rest,root:[0,0,0]},{pose:{...rest,upperArmL:q(25),index2L:q(30)},root:[.03,0,.01]},{duration:.4});
 const contacts={footL:'planted',footR:'planted'};let initial=null,max=0,rawMax=0;
 for(let i=0;i<=8;i++){
  const f=p.step({elapsed:.4*i/8,fromContacts:contacts,toContacts:contacts,iterations:4});
  if(!initial)initial=JSON.stringify(f.locks);else check(JSON.stringify(f.locks)===initial,'persistent locks');
  check(f.allContactsReached&&f.rootShiftM<=.12+1e-9,'contact correction');
  max=Math.max(max,...Object.values(f.residualsM));
  rawMax=Math.max(rawMax,Math.hypot(...f.raw.root));
  check(Math.abs(f.pose.index2L[2]-f.raw.pose.index2L[2])<1e-12,'finger rotation preserved');
  const w=s.forward(f.pose,f.root);
  for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(w[j.id].position,w[j.parent].position))-m.len(j.offset))<1e-8,'bone length');
 }
 check(max<=.005,'contact tolerance');
 p.reset();p.step({elapsed:0,fromContacts:contacts});
 const conflict=p.step({elapsed:.1,fromContacts:contacts,toContacts:{footL:'released',footR:'planted'}});
 check(conflict.contacts.footL==='missing'&&!Object.hasOwn(conflict.locks,'footL'),'unknown not locked');
 check(conflict.phases.footR==='held','unaffected stance');
 check(!conflict.meshVerified&&!conflict.contactAccuracyVerified,'scope');
 console.log(id,'transition raw root displacement m:',rawMax,'max contact residual m:',max);
}
console.log('A08e contact transition assertions:',n);
