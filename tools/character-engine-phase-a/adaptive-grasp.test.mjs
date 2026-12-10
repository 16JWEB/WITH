import {createAdaptiveGrasp} from './adaptive-grasp.mjs';
import {createPalmAlignment} from './palm-alignment.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {ikMath} from './limb-ik.mjs';
function verify(make){
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const alignment={plan:s=>({request:{side:s.side,anchor:s.x}})};
 const grasp={solve:({requests,pose})=>{const reports=Object.fromEntries(requests.map(r=>[r.side,{status:r.anchor===0?"proxy-ready":"grip-unmet",residual:{positionM:0,rotationDeg:0},gaps:{index:r.anchor},proxyCollisionWithinTolerance:r.anchor!==-1}]));return {pose,reports,allProxyGraspsReady:requests.every(r=>r.anchor===0)};}};
 const e=make({alignment,grasp});
 for(let i=1;i<=360;i++){
 const hands=[{side:"L",samples:[{x:i/1000},{x:-1},{x:0}]},{side:"R",samples:[{x:0}]}],pose={a:[0,0,0,1]};
 const r=e.solve({object:{},hands,pose});check(r.selectedIndex===2,"ready");check(r.allProxyGraspsReady,"ready status");check(r.diagnostics.length===3,"count");check(r.pose===pose&&!r.attachmentAuthorized,"scope");
 const b=e.solve({object:{},hands,maxCandidates:2});check(b.selectedIndex===0&&b.truncated,"safe bounded selection");
 }
 return n;
}
console.log('A09c4 policy assertions:',verify(createAdaptiveGrasp));
const m=ikMath(),frames=createInteractionFrames(m),object={position:[0,0,0],rotation:[0,0,0,1],capsule:{a:[0,0,-.1],b:[0,0,.1],radius:.02}};
for(const profile of ['male','female','usagi']){
 const alignment=createPalmAlignment({profile,proportions:{palm:.08}},frames,m);
 const grasp={solve:({requests})=>({reports:Object.fromEntries(requests.map(r=>[r.side,{status:'grip-unmet',residual:{positionM:0,rotationDeg:0},gaps:{index:Math.abs(r.anchor.position[0])},proxyCollisionWithinTolerance:true}])),allProxyGraspsReady:false})};
 const r=createAdaptiveGrasp({alignment,grasp}).solve({object,hands:[{side:'L',samples:[{radial:[1,0,0]},{radial:[0,1,0]}]}]});
 if(r.selectedIndex!==1||r.allProxyGraspsReady)throw Error('anchor ranking');
}
console.log('A09c4 alignment integration: 3 synthetic profiles, grasp stub');


// A09c5 real three-profile end-to-end reference: no reach, grip or collision stubs.
import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {gripMath,createGripSolver} from './grip-solver.mjs';
import {createInteractionReach} from './interaction-reach.mjs';
import {createInteractionGrasp} from './interaction-grasp.mjs';
import {createInterHandAudit} from './inter-hand-audit.mjs';

let checks=0;
const check=(v,msg)=>{assert.ok(v,msg);checks++;};
// A tiny wrist difference within tolerance must not beat a smaller active digit gap.
const ranking=createAdaptiveGrasp({alignment:{plan:s=>({request:{side:s.side,x:s.x}})},grasp:{solve:({requests})=>{
 const x=requests[0].x;
 return {allProxyGraspsReady:false,reports:{L:{status:"grip-unmet",residual:{positionM:x*.001,rotationDeg:0},proxyCollisionWithinTolerance:x!==2,gaps:{index:x===0?.008:x===1?.003:0,pinky:x===1?.09:0}}}};
}}});
const rank=ranking.solve({object:{},hands:[{side:'L',contactDigits:['index'],samples:[{x:0},{x:1},{x:2}]}]});
check(rank.selectedIndex===1,'safe reached active-digit accuracy priority');
const lexLE=(a,b)=>{for(let i=0;i<a.length;i++){if(a[i]<b[i]-1e-12)return true;if(a[i]>b[i]+1e-12)return false;}return true;};
const identity=[0,0,0,1];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),h=createHandControls(id);
 const ik=createConstrainedIK(d,s,createLimbIK(d,s,m),b,h,m);
 const project=(side,j,q)=>projectHandDelta(side,j,q,m,h);
 const full=createFullBodyIK(d,s,ik,b,m,project);
 const joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?project(j.at(-1),j.startsWith('hand')?'hand':'forearm',q):b.constrain(j,q).q;
 const bc=createBodyContact(d,s,m,contactGeometry(),createContactTracker,joint);
 const geo=handGeometryMath(),fingers=createFingerSolver(d,s,h,geo),grip=createGripSolver(d,s,h,fingers,geo,gripMath());
 const reach=createInteractionReach({skeleton:s,frames,fullIK:full,bodyContact:bc,m});
 const interHand=createInterHandAudit({def:d,skeleton:s,fingers,controls:h,geometry:geo,m});
 const grasp=createInteractionGrasp({reach,grip,frames,skeleton:s,m,interHand}),alignment=createPalmAlignment(d,frames,m);
 const engine=createAdaptiveGrasp({alignment,grasp});
 const w=s.forward({});
 for(const side of ['L','R']){
  // Calibrate a synthetic capsule to the rest wrist, not a real hand or captured pose.
  const local={position:[0,0,0],rotation:identity,capsule:{a:[0,0,-.06],b:[0,0,.06],radius:d.proportions.digit*.28}};
  const radial=[0,1,0],seed=alignment.plan({side,object:local,radial}).resolved.goal;
  const obj={...local,...frames.compose(w['hand'+side],frames.inverse(seed))};
  const contactDigits=['index','middle','ring','pinky'];
  const samples=[{radial,curl:.65},{radial,curl:.35},{radial,curl:.85,axisFraction:.52}];
  const opts={object:obj,hands:[{side,contactDigits,samples}],stance:['L','R'],graspOptions:{reachOptions:{iterations:1,limbIterations:3,maxRootShift:0},gripIterations:3}};
  const baseline=engine.solve({...opts,maxCandidates:1}),result=engine.solve(opts);
  const r=result.reports[side],br=baseline.reports[side];
  check(br.status!=='reach-unmet','calibrated baseline reaches wrist');
  check(result.diagnostics.length===3,'all candidates evaluated');
  check(lexLE(result.diagnostics[result.selectedIndex].rank,baseline.diagnostics[0].rank),'no score regression');
  check(result.reach.stanceWithinTolerance,'stance preserved');
  check(result.mutual.checked===256,'real cross-hand audit');
  check(!result.attachmentAuthorized&&!result.meshVerified&&!result.forceVerified,'proxy scope');
  check(result.allProxyGraspsReady===(r.graspReady&&result.mutual.withinTolerance),'honest readiness');
  const out=s.forward(result.pose,result.root);
  for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(out[j.id].position,out[j.parent].position))-m.len(j.offset))<1e-8,'bone length');
  const maxGap=h=>h.gaps?Math.max(...contactDigits.map(k=>Math.abs(h.gaps[k])))*1000:null;
  console.log('A09c5 real solver fixture',JSON.stringify({profile:id,side,selected:result.selectedIndex,baselineGapMm:maxGap(br),selectedGapMm:maxGap(r),baselineStatus:br.status,status:r.status,ready:result.allProxyGraspsReady,reachMm:r.residual.positionM*1000,stanceMm:Math.max(0,...Object.values(result.reach.metrics.feet))*1000,mutualPenetrationMm:result.mutual.maxPenetrationM*1000}));
 }
}
console.log('A09c5 integrated assertions:',checks);
