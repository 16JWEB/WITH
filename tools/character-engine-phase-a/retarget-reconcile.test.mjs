import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {balanceMath,createBalanceEstimator} from './balance-estimator.mjs';
import {createWeightShift} from './weight-shift.mjs';
import {retargetMath,createRetargeter} from './retarget.mjs';
import {createProportionRetargeter} from './retarget-proportions.mjs';
import {fingerRetargetMath,createFingerRetargeter} from './retarget-fingers.mjs';
import {createContactRetargeter} from './retarget-contact.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {adaptationMath,createCharacterAdaptation} from './character-adaptation.mjs';
import {retargetQualityMath,createRetargetQuality,createRetargetPipeline} from './retarget-quality.mjs';
import {reconcileGoals,createGoalReconciler,resolveGoalSpace,reachLowerBound} from './retarget-reconcile.mjs';
function verifyIntent(resolve,bound){
 const m={finite:(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),len:v=>Math.hypot(...v),sub:(a,b)=>a.map((v,i)=>v-b[i])};let n=0;
 const check=(x,s)=>{if(!x)throw Error(s);n++;};
 for(let i=1;i<=360;i++){
  const x=i/100;
  check(resolve("mixed",["armL"],"armL")==="world","anchored");
  check(resolve("mixed",["armL"],"armR")==="root-relative","free");
  check(Math.abs(bound(m,[0,0,0],[1,0,0],[1.5,0,0],[x,0,0])-Math.max(0,x-1.5,.5-x))<1e-10,"reach annulus");
 }
 return n;
}
function verifyGoals(make){
 const m={finite:(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),add:(a,b)=>a.map((v,i)=>v+b[i]),sub:(a,b)=>a.map((v,i)=>v-b[i])};let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  const t=i/1000,input={limbTargets:{armL:[1,2,3],legL:[0,0,0]},digitTargets:{L:{index:[2,2,3]}},locks:{footL:[[0,0,0],[0,0,1]]},rootBefore:[0,0,0],rootAfter:[t,0,0]};
  const a=make(m,input),b=make(m,{...input,policy:"root-relative"});
  check(a.locked.join()==="legL"&&!Object.hasOwn(a.free,"legL"),"locked leg");
  check(a.free.armL[0]===1&&a.digits.L.index[0]===2,"world goal");
  check(Math.abs(b.free.armL[0]-1-t)<1e-12&&Math.abs(b.digits.L.index[0]-2-t)<1e-12,"relative goal");
  check(make(m,{...input,locks:{palmL:[]}}).digits.L===undefined,"planted palm protected");
 }
 return n;
}
function verifyQuality(make){
 const m=make();let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  const t=i/1000,r=m.errors([[[0,0,0],[t,0,0]],[[0,0,0],[0,t*2,0]]]);
  check(Math.abs(r.maxM-2*t)<1e-12,"max");check(Math.abs(r.rmsM-t*Math.sqrt(2.5))<1e-12,"rms");
  check(m.assess({a:t},{a:t}).status==="within-tolerance","threshold");
  check(m.assess({a:t+.001},{a:t}).status==="out-of-tolerance","exceedance");
 }
 check(m.errors([]).maxM===null,"unmeasured");
 check(m.assess({a:null},{a:1}).status==="incomplete","missing is not pass");
 check(m.assess({a:null,b:2},{a:1,b:1}).status==="out-of-tolerance","failure priority");
 return n;
}
const m=ikMath(),math=retargetQualityMath();let n=verifyGoals(reconcileGoals)+verifyIntent(resolveGoalSpace,reachLowerBound);
const check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)];
for(const source of ['male','female','usagi'])for(const target of ['male','female','usagi']){
 const a=createProfile(source),d=createProfile(target),s=createSkeleton(a),t=createSkeleton(d),b=createBodyControls(target),h=createHandControls(target),sh=createHandControls(source);
 const ids=new Set(t.order),mapping=s.order.filter(j=>ids.has(j)).map(j=>({source:j,target:j})),scale=(d.proportions.thigh+d.proportions.shin)/(a.proportions.thigh+a.proportions.shin);
 const r=createRetargeter(a,d,s,t,retargetMath(),{mapping,rootScale:[scale,scale,scale]}),analytic=createLimbIK(d,t,m),ik=createConstrainedIK(d,t,analytic,b,h,m),project=(side,j,q)=>projectHandDelta(side,j,q,m,h),full=createFullBodyIK(d,t,ik,b,m,project);
 const proportions=createProportionRetargeter(a,d,s,t,r,ik,m),g=handGeometryMath(),sg=createFingerSolver(a,s,sh,g),tg=createFingerSolver(d,t,h,g);
 const fingers=createFingerRetargeter({sourceSkeleton:s,targetSkeleton:t,sourceGeometry:sg,targetGeometry:tg,targetControls:h,math:fingerRetargetMath(m),m});
 const joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?project(j.at(-1),j.startsWith('hand')?'hand':'forearm',q):b.constrain(j,q).q;
 const bc=createBodyContact(d,t,m,contactGeometry(),createContactTracker,joint),est=createBalanceEstimator(d,t,m,balanceMath()),ws=createWeightShift(d,t,full,b,est,m),contact=createContactRetargeter({targetSkeleton:t,bodyContact:bc,weightShift:ws,m});
 const adaptation=createCharacterAdaptation(d,t,b,adaptationMath(m,motionInterpolation()),m,bc),quality=createRetargetQuality({targetDef:d,targetSkeleton:t,targetGeometry:tg,bodyContact:bc,math,m}),reconciler=createGoalReconciler({skeleton:t,geometry:tg,contact:bc,ik,m}),pipe=createRetargetPipeline({proportions,fingers,contact,adaptation,quality,reconciler});
 const sourcePose={upperArmL:q(-20),upperArmR:q(20),...sh.pose('L',{digits:{index:[[20,0,0],[30,0,0],[10,0,0]]}}).joints,...sh.pose('R',{digits:{index:[[15,0,0],[20,0,0],[10,0,0]]}}).joints};
 const input={sourcePose,activeDigits:{L:['index'],R:['index']},contacts:{footL:'planted',footR:'planted'},adaptationRequests:target==='usagi'?[{joint:'ear1L',rotation:q(5)}]:[],limbIterations:4,digitIterations:2,contactIterations:2};
 const f=pipe.step({...input,time:0}),v=pipe.step({...input,time:.05,sourceRoot:[.012,0,.004]});
 for(const x of [f,v]){
  check(x.finalAudit.residuals.boneM<1e-8,'native lengths');
  check(x.finalAudit.limb.count===4&&x.finalAudit.digit.count===2&&x.finalAudit.contact.count===4,'complete audited points');
  check(x.stages.contact.rootShiftM<=.12+1e-9,'bounded root');
  check(!x.meshVerified&&!x.finalAudit.captureAccuracyVerified,'scope');
  check(x.finalAudit.status!=='incomplete','all metrics sampled');
  for(const y of Object.values(x.finalAudit.residuals))check(Number.isFinite(y),'finite residual');
 }
 check(v.stages.contact.phases.footL==='held','persistent anchor');
 check(v.reconciliation.goals.locked.length===2,'locked feet excluded from free goals');
 check(v.reconciliation.after.cost<=v.reconciliation.before.cost+1e-10,'free goal cost nonincrease');
 check(v.goalAudit.limb.count===2&&v.finalAudit.limb.count===4,'separate goal and original world audit');
 check(v.finalAudit.residuals.contactM<=.005+1e-9,'contact remains protected');
 console.log('A07g',source+'->'+target,'free goal before/after',JSON.stringify(v.reconciliation.before.errors),JSON.stringify(v.reconciliation.after.errors),'world',v.finalAudit.residuals,'goal',v.goalAudit.residuals);
 pipe.reset();const rel=pipe.step({...input,time:0,goalPolicy:'root-relative'});check(rel.reconciliation.goals.policy==='root-relative','explicit alternative policy');
 const rel2=pipe.step({...input,time:.05,sourceRoot:[.012,0,.004],goalPolicy:'root-relative'});
 check(rel2.goalAudit.status==='within-tolerance','relative dance intent meets fixture tolerances');
 check(rel2.finalAudit.limb.count===4,'original absolute audit retained');
 check(rel2.finalAudit.residuals.contactM<=.005,'relative contact retained');
 pipe.reset();pipe.step({...input,time:0,goalPolicy:'mixed',worldAnchored:['armL']});
 const mixed=pipe.step({...input,time:.05,sourceRoot:[.012,0,.004],goalPolicy:'mixed',worldAnchored:['armL']});
 check(mixed.reconciliation.goals.spaces.armL==='world'&&mixed.reconciliation.goals.spaces.armR==='root-relative','mixed intent');
 check(mixed.finalAudit.residuals.contactM<=.005,'mixed contact retained');
 check(mixed.reconciliation.reachBoundsM.armL<=mixed.reconciliation.after.errors.armL+1e-8,'reach lower bound');
 console.log('A07h',source+'->'+target,'relative',JSON.stringify(rel2.goalAudit.residuals),'original',JSON.stringify(rel2.finalAudit.residuals),'mixed',JSON.stringify(mixed.goalAudit.residuals),'reach',JSON.stringify(mixed.reconciliation.reachBoundsM));
 const bad=quality.audit({pose:v.pose,root:v.root,limbTargets:{armL:[100,100,100]},limits:{limbM:.01}});check(bad.status==='out-of-tolerance','bad target reported');
 console.log(source+'->'+target,'final audit',JSON.stringify(v.finalAudit.residuals),v.finalAudit.status);
}
console.log('A07h goal intent assertions:',n);
