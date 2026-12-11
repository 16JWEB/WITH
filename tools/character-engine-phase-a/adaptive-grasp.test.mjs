import {freezeGraspEvidence,graspEvidenceMatches} from './grasp-evidence.mjs';
import {createObjectAttachment} from './object-attachment.mjs';
import {createMovingGraspAudit,evaluateMovingGrasp} from './moving-grasp-audit.mjs';
import {createObjectContactAudit} from './secondary-hand-correction.mjs';
import {createAdaptiveGrasp,expandPalmSamples,expandPalmSwivelSamples,graspPairIndices} from './adaptive-grasp.mjs';
import {createPalmAlignment,palmSwivelQuaternion} from './palm-alignment.mjs';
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
import {gripMath,createGripSolver,gripContactRank,betterGripRank,segmentExcessEnergy,coupledFlexCandidates} from './grip-solver.mjs';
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
// A09c6 rank regression: exact collision gate, contact improvement, stable ties.
for(let j=1;j<=360;j++){
 const tol=j/1e5,make=(o,s,gap)=>gripContactRank({maxObjectOverlap:o,maxSelfPenetration:s,gaps:{index:gap,pinky:.9},cost:1},["index"],tol);
 check(betterGripRank(make(tol,tol,.02),make(tol+1e-9,0,0)),"hard safety");
 check(betterGripRank(make(tol/2,0,.001),make(0,0,.002)),"safe contact");
 check(betterGripRank(make(tol+1e-6,0,.02),make(tol+2e-6,0,0)),"unsafe excess");
 check(!betterGripRank(make(0,0,.002),make(0,0,.001)),"gap regression");
 check(!betterGripRank(make(0,0,.002),make(0,0,.002)),"stable tie");
}
for(let j=1;j<=360;j++){
 const tol=j/1e6;
 check(segmentExcessEnergy([tol,tol/2,0],tol)===0,"zero feasible energy");
 check(segmentExcessEnergy([tol*3,tol*2],tol)>segmentExcessEnergy([tol*3,tol],tol),"plateau progress");
 const c=coupledFlexCandidates(30,40,[0,90],[0,90],j/10);
 check(c.length===4,"four paired candidates");
 check(c.every(([a,b])=>a>=0&&a<=90&&b>=0&&b<=90&&a!==30&&b!==40),"bounded pair");
 check(coupledFlexCandidates(0,0,[0,90],[0,90],j/10).length===1,"boundary duplicate exclusion");
}
for(let j=1;j<=360;j++){
 const d=.015+j/10000,seed=[{radial:[0,1,0],curl:.65},{radial:[0,1,0],curl:.35},{radial:[0,1,0],curl:.85}];
 const before=JSON.stringify(seed),out=expandPalmSamples(seed,d);
 check(out.length===9,"nine candidates");
 check(JSON.stringify(out.slice(0,3))===before,"baseline retained");
 check(JSON.stringify(seed)===before,"input unchanged");
 check(out.slice(3).every(s=>s.palmFraction>=.20&&s.palmFraction<=.76&&s.clearance<=d*.15),"bounded samples");
 check(expandPalmSamples(out,d).length===9,"budget preserved");
}
const reachRanking=createAdaptiveGrasp({alignment:{plan:s=>({request:{side:s.side,x:s.x}})},grasp:{solve:({requests})=>{
 const x=requests[0].x;
 return {allProxyGraspsReady:false,reports:{L:x?{status:"reach-unmet",residual:{positionM:.01,rotationDeg:0}}:{status:"grip-unmet",residual:{positionM:0,rotationDeg:0},proxyCollisionWithinTolerance:false,gaps:{index:.001},maxObjectOverlap:.002}}};
}}});
check(reachRanking.solve({object:{},hands:[{side:'L',samples:[{x:0},{x:1}]}]}).selectedIndex===0,'missing collision evidence cannot outrank reached candidate');
for(let j=1;j<=360;j++){
 const deg=(j%61)-30,normal=[1,j/360,2],seed={swivelDeg:deg,palmFraction:.20+(j%57)*.01,clearance:.003};
 const l=palmSwivelQuaternion(normal,"L",deg),rr=palmSwivelQuaternion(normal,"R",deg);
 check(Math.abs(Math.hypot(...l)-1)<1e-12,"unit rotation");
 check(l.slice(0,3).every((v,i)=>Math.abs(v+rr[i])<1e-12)&&l[3]===rr[3],"mirrored signed swivel");
 const out=expandPalmSwivelSamples(seed);
 check(out.length<=9&&JSON.stringify(out[0])===JSON.stringify(seed),"baseline and budget");
 check(out.every(s=>Math.abs(s.swivelDeg??0)<=30&&(s.palmFraction??.48)>=.20&&(s.palmFraction??.48)<=.76&&s.clearance===seed.clearance),"bounded swivel candidates");
 check(new Set(out.map(s=>`${s.swivelDeg??0}:${s.palmFraction??.48}`)).size===out.length,"unique");
}
function verifyPairOrder(check){
 for(let i=1;i<=9;i++)for(let j=1;j<=9;j++){
  const balanced=graspPairIndices([i,j],"balanced"),row=graspPairIndices([i,j]);
  check(balanced.length===i*j&&new Set(balanced.map(x=>x.join(","))).size===i*j,"complete unique pairs");
  check(balanced.every(([x,y])=>x>=0&&x<i&&y>=0&&y<j),"valid indices");
  check(balanced[0].join(",")==="0,0","baseline first");
  check(balanced.every((v,k)=>k===0||v[0]+v[1]>=balanced[k-1][0]+balanced[k-1][1]),"rank diagonal order");
  check(JSON.stringify(balanced)===JSON.stringify(graspPairIndices([i,j],"balanced")),"deterministic");
  check(row.every(([x,y],k)=>x===Math.floor(k/j)&&y===k%j),"legacy enumeration");
  if(i>1&&j>1)check(balanced.slice(0,3).some(x=>x[0]===1)&&balanced.slice(0,3).some(x=>x[1]===1),"both hands explored");
 }
 for(let i=1;i<=9;i++)check(JSON.stringify(graspPairIndices([i],"balanced"))===JSON.stringify(graspPairIndices([i])),"single hand unchanged");
}
function verifyMovingPolicy(check){
 for(let j=1;j<=360;j++){
  const d=j/100000,l={penetrationTolerance:d,gapTolerance:d*5},m={objectPenetrationM:d,selfPenetrationM:d,gapM:d*5,mutualPenetrationM:0,secondaryPositionM:0,secondaryRotationDeg:0,palmFacing:true};
  check(evaluateMovingGrasp(m,l).withinTolerance,"inclusive existing bounds");
  for(const k of ["objectPenetrationM","selfPenetrationM","gapM"])check(!evaluateMovingGrasp({...m,[k]:m[k]+1e-8},l).withinTolerance,"reject contact regression");
  check(!evaluateMovingGrasp({...m,palmFacing:false},l).withinTolerance,"reject palm normal");
  check(!evaluateMovingGrasp({...m,secondaryPositionM:.006},l).withinTolerance,"reject hand drift");
  check(!evaluateMovingGrasp({...m,mutualPenetrationM:.002},l).withinTolerance,"reject mutual collision");
 }
}
function verifyEvidence(check){
 for(let j=1;j<=360;j++){
  const c={a:[0,0,-j/1000],b:[0,0,j/1000],radius:.01},d={L:["index","middle"],R:["ring","pinky"]},e=freezeGraspEvidence(c,d);
  check(graspEvidenceMatches(e,{capsule:{...c,a:c.b,b:c.a},contactDigits:{R:["pinky","ring"],L:["middle","index"]}}),"unordered geometry/contact equality");
  check(!graspEvidenceMatches(e,{capsule:{...c,radius:.011},contactDigits:d}),"radius mismatch");
  check(!graspEvidenceMatches(e,{capsule:{...c,b:[0,0,j/1000+.001]},contactDigits:d}),"endpoint mismatch");
  check(!graspEvidenceMatches(e,{capsule:c,contactDigits:{L:["index"],R:d.R}}),"missing contact mismatch");
  c.a[0]=7;d.L[0]="thumb";
  check(e.capsule.a[0]===0&&e.contactDigits.L.includes("index"),"snapshot independent");
  check(Object.isFrozen(e)&&Object.isFrozen(e.capsule.a)&&Object.isFrozen(e.contactDigits.L),"immutable evidence");
 }
}
verifyPairOrder(check);
verifyEvidence(check);
verifyMovingPolicy(check);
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
 // A09d6: one shared cylinder along X, both arms flexed forward, no readiness stubs.
 const dualPose={};
 for(const side of ['L','R']){
  const sign=side==='L'?1:-1,a=70*Math.PI/360;
  dualPose['upperArm'+side]=b.constrain('upperArm'+side,[0,-sign*Math.sin(a),0,Math.cos(a)]).q;
  Object.assign(dualPose,h.pose(side,{forearm:[20,0]}).joints);
 }
 const dw=s.forward(dualPose),left=dw.handL.position,right=dw.handR.position;
 const halfWidth=Math.max(.06,(left[0]-right[0])*.5+.06),midX=(left[0]+right[0])*.5;
 const radius=d.proportions.digit*.28,clearance=d.proportions.digit*.135,palmRadius=d.proportions.palm*(id==='usagi'?.30:.22);
 const dualObject={position:[midX,(left[1]+right[1])*.5-palmRadius-radius-clearance,(left[2]+right[2])*.5+d.proportions.palm*.48],rotation:identity,capsule:{a:[halfWidth,0,0],b:[-halfWidth,0,0],radius}};
 const contactDigits=['index','middle','ring','pinky'];
 const hands=['L','R'].map(side=>({side,contactDigits,samples:[0,16,24].map(swivelDeg=>({axisFraction:(halfWidth-(dw['hand'+side].position[0]-midX))/(2*halfWidth),radial:[0,1,0],clearance,swivelDeg,curl:.65}))}));
 const dual=engine.solve({object:dualObject,hands,pose:dualPose,stance:['L','R'],pairOrder:'balanced',maxCandidates:9,graspOptions:{reachOptions:{iterations:1,limbIterations:6,maxRootShift:0},gripIterations:3,contactRefinementPasses:10,coupledRefinement:true}});
 check(dual.diagnostics.length===9&&dual.totalCandidates===9,'all dual combinations');
 check(new Set(dual.diagnostics.map(x=>x.indices.join(','))).size===9,'dual unique combinations');
 check(dual.reach.stanceWithinTolerance,'dual stance');
 check(dual.mutual.checked===256,'dual actual mutual audit');
 check(dual.allProxyGraspsReady===(dual.reports.L.graspReady&&dual.reports.R.graspReady&&dual.mutual.withinTolerance),'dual readiness from actual evidence');
 const binding=createObjectAttachment({frames,skeleton:s}).start({objectId:'dual-'+id,object:dualObject,side:'L',secondarySide:'R',pose:dual.pose,root:dual.root,mode:'synthetic-preview',graspResult:dual,requireObjectEvidence:true});
 check((binding.state==='preview-bound')===dual.allProxyGraspsReady,'real dual attachment gate');
 check(!binding.attachmentAuthorized&&!dual.attachmentAuthorized&&!dual.meshVerified,'dual scope');
 console.log('A09d6 shared object fixture',JSON.stringify({profile:id,selected:dual.selectedSampleIndices,ready:dual.allProxyGraspsReady,binding:binding.state,mutualMm:dual.mutual.maxPenetrationM*1000,reports:Object.fromEntries(['L','R'].map(side=>{const q=dual.reports[side];return [side,{status:q.status,reachMm:q.residual.positionM*1000,rotationDeg:q.residual.rotationDeg,overlapMm:q.maxObjectOverlap===undefined?null:q.maxObjectOverlap*1000,gapMm:q.gaps?Math.max(...contactDigits.map(k=>Math.abs(q.gaps[k])))*1000:null}]})),candidates:dual.diagnostics.map(x=>({indices:x.indices,ready:x.ready,hands:x.hands}))}));
 check(dual.allProxyGraspsReady,'previous verified dual fixture must remain ready');
 const moving=createMovingGraspAudit({def:d,attachmentEngine:createObjectAttachment({frames,skeleton:s}),objectAudit:createObjectContactAudit({frames,interHand,geometry:geo,grip,math:gripMath()}),frames,grip,fingers,interHand});
 const sequence=Array.from({length:13},(_,i)=>{const a=i/12*.18;return {time:i/60,pose:{...dual.pose,root:[0,Math.sin(a),0,Math.cos(a)]},root:m.add(dual.root,[i/12*.03,0,i/12*.02])};});
 const movingArgs={attachment:binding.attachment,localCapsule:dualObject.capsule,contactDigits:{L:contactDigits,R:contactDigits}};
 const invalidBinding=createObjectAttachment({frames,skeleton:s}).start({objectId:'dual-shape-mismatch',object:{...dualObject,capsule:{...dualObject.capsule,radius:dualObject.capsule.radius+.001}},side:'L',secondarySide:'R',pose:dual.pose,root:dual.root,mode:'synthetic-preview',graspResult:dual,requireObjectEvidence:true});
 check(invalidBinding.state==='rejected','actual solver shape mismatch rejected');
 check(Object.isFrozen(binding.attachment.graspEvidence.capsule.a),'bound evidence immutable');
 assert.throws(()=>moving.audit({...movingArgs,localCapsule:{...dualObject.capsule,radius:dualObject.capsule.radius+.001},frames:sequence}),/evidence mismatch/);checks++;
 assert.throws(()=>moving.audit({...movingArgs,contactDigits:{L:['index'],R:contactDigits},frames:sequence}),/evidence mismatch/);checks++;
 const motion=moving.audit({...movingArgs,frames:sequence});
 check(motion.shapeEvidenceMatched,'actual bound shape and contacts matched');
 check(motion.checked===13,'all time samples');
 check(motion.withinSampledTolerance,'common rigid movement retains actual proxy grasp');
 check(motion.samples.every(x=>x.checkedObjectProxies===32&&x.checkedMutualPairs===256),'all collision pairs');
 check(!motion.physicalVerified&&!motion.continuousCollisionVerified&&!motion.meshVerified,'motion scope');
 const broken=sequence.map((f,i)=>i===6?{...f,pose:{...f.pose,upperArmR:m.qnorm(m.mul(f.pose.upperArmR??identity,[0,0,Math.sin(.25),Math.cos(.25)]))}}:f);
 const negative=moving.audit({...movingArgs,frames:broken});
 check(!negative.withinSampledTolerance&&negative.firstFailure.time===sequence[6].time,'interior hand drift detected');
 console.log('A09d7 moving grasp fixture',JSON.stringify({profile:id,samples:motion.checked,ready:motion.withinSampledTolerance,maxGapMm:Math.max(...motion.samples.map(x=>x.metrics.gapM))*1000,maxPenetrationMm:Math.max(...motion.samples.map(x=>x.metrics.objectPenetrationM))*1000,maxSecondaryMm:Math.max(...motion.samples.map(x=>x.metrics.secondaryPositionM))*1000,negativeFirstFailure:negative.firstFailure.time,negativeReasons:negative.firstFailure.failures}));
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
  const refined=engine.solve({...opts,graspOptions:{...opts.graspOptions,contactRefinementPasses:10}});
  const rr=refined.reports[side],ref=rr.contactRefinement;
  check(refined.reach.stanceWithinTolerance,'refined stance');
  check(refined.mutual.checked===256,'refined mutual audit');
  check(ref&&lexLE(ref.finalRank,ref.baselineRank),'refinement rank nonregression');
  check(ref.baselineRank[0]!==0||ref.finalRank[0]===0,'feasible digit collision preserved');
  check(!refined.attachmentAuthorized&&!refined.meshVerified,'refined proxy scope');
  const paired=engine.solve({...opts,graspOptions:{...opts.graspOptions,contactRefinementPasses:10,coupledRefinement:true}});
  const pr=paired.reports[side],pf=pr.contactRefinement;
  check(paired.reach.stanceWithinTolerance,'paired stance');
  check(pf&&lexLE(pf.finalRank,pf.baselineRank),'paired rank nonregression');
  check(pf.baselineRank[0]!==0||pf.finalRank[0]===0,'paired feasible collision preserved');
  check(Object.values(pr.segmentOverlap).flat().length===15,'all segment diagnostics');
  check(Math.abs(Math.max(...Object.values(pr.segmentOverlap).flat())-pr.maxObjectOverlap)<1e-12,'max segment audit');
  check(!paired.attachmentAuthorized&&!paired.meshVerified,'paired proxy scope');
  const expandedSamples=expandPalmSamples(samples,d.proportions.digit);
  const expanded=engine.solve({...opts,hands:[{side,contactDigits,samples:expandedSamples}],maxCandidates:9,graspOptions:{...opts.graspOptions,contactRefinementPasses:10,coupledRefinement:true}});
  const er=expanded.reports[side];
  check(expanded.diagnostics.length===9,'all expanded candidates evaluated');
  check(lexLE(expanded.diagnostics[expanded.selectedIndex].rank,paired.diagnostics[paired.selectedIndex].rank),'baseline rank preserved');
  check(expanded.reach.stanceWithinTolerance,'expanded stance');
  check(er.status!=='reach-unmet','reached baseline remains eligible');
  check(expanded.mutual.checked===256,'expanded mutual audit');
  check(!expanded.attachmentAuthorized&&!expanded.meshVerified&&!expanded.forceVerified,'expanded proxy scope');
  const swivelSamples=expandPalmSwivelSamples(expandedSamples[expanded.selectedIndex]);
  for(const sample of swivelSamples){
   const plan=alignment.plan({...sample,side,object:obj});
   const normal=m.rotate(plan.resolved.goal.rotation,[0,-1,0]);
   check(m.len(m.add(normal,plan.resolved.normal))<1e-8,'swivel preserves palm normal');
   const point=frames.compose(plan.resolved.goal,plan.request.effectorOffset);
   check(m.len(m.sub(point.position,plan.resolved.contact.position))<1e-8,'swivel contact anchor preserved');
  }
  const swivel=engine.solve({...opts,hands:[{side,contactDigits,samples:swivelSamples}],maxCandidates:9,graspOptions:{...opts.graspOptions,contactRefinementPasses:10,coupledRefinement:true}});
  const sr=swivel.reports[side];
  check(lexLE(swivel.diagnostics[swivel.selectedIndex].rank,expanded.diagnostics[expanded.selectedIndex].rank),'previous winner retained');
  check(!expanded.allProxyGraspsReady||swivel.allProxyGraspsReady,'ready baseline preserved');
  check(swivel.reach.stanceWithinTolerance,'swivel stance');
  check(swivel.mutual.checked===256,'swivel mutual audit');
  check(sr.status!=='reach-unmet','reached baseline retained');
  check(!swivel.attachmentAuthorized&&!swivel.meshVerified&&!swivel.forceVerified,'swivel proxy scope');
  if(swivel.allProxyGraspsReady){
   const attach=createObjectAttachment({frames,skeleton:s}),args={objectId:id+side,object:obj,side,pose:swivel.pose,root:swivel.root,mode:'synthetic-preview',graspResult:swivel,requireObjectEvidence:true};
   const bound=attach.start(args);
   check(bound.state==='preview-bound','actual grasp result binds preview');
   check(attach.start({...args,object:{...obj,position:m.add(obj.position,[.01,0,0])}}).state==='rejected','wrong object transform rejected');
   const moved=attach.sample({attachment:bound.attachment,pose:swivel.pose,root:m.add(swivel.root,[.03,0,0])});
   check(moved.relativeResidual.positionM<1e-10&&!moved.attachmentAuthorized,'grasp preview follows');
  }
  console.log('A09c9 swivel fixture',JSON.stringify({profile:id,side,selected:swivel.selectedIndex,swivelDeg:swivelSamples[swivel.selectedIndex].swivelDeg??0,priorOverlapMm:er.maxObjectOverlap*1000,swivelOverlapMm:sr.maxObjectOverlap*1000,priorGapMm:maxGap(er),swivelGapMm:maxGap(sr),palmGapMm:sr.palmGap*1000,ready:swivel.allProxyGraspsReady,diagnostics:swivel.diagnostics}));
  console.log('A09c8 palm search fixture',JSON.stringify({profile:id,side,selected:expanded.selectedIndex,priorOverlapMm:pr.maxObjectOverlap*1000,expandedOverlapMm:er.maxObjectOverlap*1000,priorGapMm:maxGap(pr),expandedGapMm:maxGap(er),thumbOverlapMm:er.segmentOverlap["thumb"][0]*1000,palmGapMm:er.palmGap*1000,ready:expanded.allProxyGraspsReady,diagnostics:expanded.diagnostics}));
  console.log('A09c7 coupled fixture',JSON.stringify({profile:id,side,selected:paired.selectedIndex,priorGapMm:maxGap(rr),pairedGapMm:maxGap(pr),priorOverlapMm:rr.maxObjectOverlap*1000,pairedOverlapMm:pr.maxObjectOverlap*1000,segmentsMm:Object.fromEntries(Object.entries(pr.segmentOverlap).map(([k,v])=>[k,v.map(x=>x*1000)])),ready:paired.allProxyGraspsReady,refinement:pf}));
  console.log('A09c6 refined fixture',JSON.stringify({profile:id,side,selected:refined.selectedIndex,previousGapMm:maxGap(r),refinedGapMm:maxGap(rr),ready:refined.allProxyGraspsReady,objectOverlapMm:rr.maxObjectOverlap*1000,selfOverlapMm:rr.maxSelfPenetration*1000,palmPenetrationMm:rr.palmPenetration*1000,palmGapMm:rr.palmGap*1000,palmNormalAlignment:rr.palmNormalAlignment,collisionWithinTolerance:rr.proxyCollisionWithinTolerance,refinement:ref}));
  console.log('A09c5 real solver fixture',JSON.stringify({profile:id,side,selected:result.selectedIndex,baselineGapMm:maxGap(br),selectedGapMm:maxGap(r),baselineStatus:br.status,status:r.status,ready:result.allProxyGraspsReady,reachMm:r.residual.positionM*1000,stanceMm:Math.max(0,...Object.values(result.reach.metrics.feet))*1000,mutualPenetrationMm:result.mutual.maxPenetrationM*1000}));
 }
}
console.log('A09c5 integrated assertions:',checks);
