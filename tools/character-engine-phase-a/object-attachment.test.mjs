import {createObjectAttachment,attachmentAgreement} from './object-attachment.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {ikMath} from './limb-ik.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import assert from 'node:assert/strict';
function verifyAttachment(make,frames){
 let n=0;const check=(v,msg)=>{if(!v)throw Error(msg);n++};
 const I=[0,0,0,1],skeleton={forward:(pose,root)=>({handL:{position:root,rotation:pose.q??I},handR:{position:root,rotation:pose.q??I}})},engine=make({frames,skeleton});
 for(let j=1;j<=360;j++){
  const side=j%2?"L":"R",pose={q:I},root=[j/1000,0,0],object={position:[.2,.3,.4],rotation:I},graspResult={pose,root,allProxyGraspsReady:true,reports:{[side]:{status:"proxy-ready",graspReady:true}},reach:{stanceWithinTolerance:true},mutual:{withinTolerance:true}};
  const args={objectId:"fixture",object,side,pose,root,mode:"synthetic-preview",graspResult};
  const b=engine.start(args);
  check(b.state==="preview-bound"&&!b.attachmentAuthorized,"explicit preview only");
  check(engine.start({...args,graspResult:{...graspResult,allProxyGraspsReady:false}}).state==="rejected","unready gate");
  check(engine.start({...args,root:[...root]}).state==="rejected","snapshot gate");
  check(engine.start({...args,graspResult:{...graspResult,reports:{L:graspResult.reports[side],R:graspResult.reports[side]}}}).state==="rejected","dual gate");
  const h=j*Math.PI/360,q=[0,Math.sin(h),0,Math.cos(h)],moved={attachment:b.attachment,pose:{q},root:[.5,-.2,.1]},v=engine.sample(moved);
  check(v.relativeResidual.positionM<1e-12&&v.relativeResidual.rotationDeg<1e-10,"relative preserved");
  check(!v.collisionVerified&&!v.physicalVerified,"scope");
  const drop=engine.release(moved);
  check(drop.state==="released"&&drop.attachment===null&&drop.velocity===null&&JSON.stringify(drop.object)===JSON.stringify(v.object),"release retains transform");
  check(Object.isFrozen(b.attachment.relative.position),"immutable offset");
 }
 return n;
}
const m=ikMath(),frames=createInteractionFrames(m);
console.log('A09d1 isolated assertions:',verifyAttachment(createObjectAttachment,frames));
let n=0,maxPosition=0,maxRotation=0;
const I=[0,0,0,1],check=(v,msg)=>{assert.ok(v,msg);n++};
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),engine=createObjectAttachment({frames,skeleton:s});
 for(const side of ['L','R']){
  const pose={},root=[0,0,0],hand=s.forward(pose,root)['hand'+side];
  const relative={position:[.04,-.02,.015],rotation:[0,Math.sin(.3),0,Math.cos(.3)]};
  const object=frames.compose(hand,relative),graspResult={pose,root,allProxyGraspsReady:true,reports:{[side]:{status:'proxy-ready',graspReady:true}},reach:{stanceWithinTolerance:true},mutual:{withinTolerance:true}};
  const b=engine.start({objectId:id+side,object,side,pose,root,mode:'synthetic-preview',graspResult});
  check(b.state==='preview-bound','bind');
  for(let j=0;j<=120;j++){
   const a=j/120*.4,q=[0,0,Math.sin(a),Math.cos(a)],nextPose={['upperArm'+side]:q,['hand'+side]:[Math.sin(a/2),0,0,Math.cos(a/2)]},nextRoot=[.15*j/120,.02,-.03];
   const v=engine.sample({attachment:b.attachment,pose:nextPose,root:nextRoot}),expected=frames.compose(s.forward(nextPose,nextRoot)['hand'+side],relative),err=frames.measure(v.object,{position:[0,0,0],rotation:I},expected);
   maxPosition=Math.max(maxPosition,err.positionM);maxRotation=Math.max(maxRotation,err.rotationDeg);
   check(err.positionM<1e-10&&err.rotationDeg<1e-8,'world rigid follow');
   check(v.relativeResidual.positionM<1e-10&&v.relativeResidual.rotationDeg<1e-8,'relative lock');
   check(!v.attachmentAuthorized&&!v.collisionVerified,'preview scope');
  }
 }
}
console.log('A09d1 three-profile FK assertions:',n,'max position m',maxPosition,'max rotation deg',maxRotation);

let dualChecks=0;
const dualCheck=(v,msg)=>{assert.ok(v,msg);dualChecks++};
for(let j=1;j<=360;j++){
 const p=j/1e5,a=j/120;
 dualCheck(attachmentAgreement(p,a,p,a),"inclusive limits");
 dualCheck(!attachmentAgreement(p+1e-9,a,p,a),"position guard");
 dualCheck(!attachmentAgreement(p,a+1e-9,p,a),"rotation guard");
 dualCheck(attachmentAgreement(0,0,p,a),"zero");
 dualCheck(!attachmentAgreement(p*2,0,p,a),"no averaging away conflict");
}
for(const id of ['male','female','usagi']){
 const s=createSkeleton(createProfile(id)),e=createObjectAttachment({frames,skeleton:s});
 const pose={},root=[0,0,0],object={position:[0,1,.1],rotation:I};
 const ready={status:'proxy-ready',graspReady:true};
 const graspResult={pose,root,reports:{L:ready,R:ready},allProxyGraspsReady:true,reach:{stanceWithinTolerance:true},mutual:{withinTolerance:true},objectFrame:object};
 const args={objectId:id,object,side:'L',secondarySide:'R',pose,root,mode:'synthetic-preview',graspResult,requireObjectEvidence:true};
 const b=e.start(args);
 dualCheck(b.state==='preview-bound','dual fixture bound');
 dualCheck(e.start({...args,object:{...object,position:[0,1,.2]}}).state==='rejected','object mismatch rejected');
 dualCheck(e.start({...args,graspResult:{...graspResult,mutual:null}}).state==='rejected','missing mutual gate');
 const same=e.sample({attachment:b.attachment,pose,root:[.1,.2,.3]});
 dualCheck(same.agreement&&same.secondaryResidual.positionM<1e-10,'common translation');
 const changed=e.sample({attachment:b.attachment,pose:{upperArmR:[0,0,Math.sin(.2),Math.cos(.2)]},root});
 dualCheck(changed.state==='secondary-conflict'&&!changed.agreement,'conflicting hand reported');
 dualCheck(frames.measure(changed.object,{position:[0,0,0],rotation:I},object).positionM<1e-10,'primary does not drift');
 dualCheck(!changed.attachmentAuthorized&&!changed.collisionVerified,'no physics claim');
}
console.log('A09d2 policy and dual FK assertions:',dualChecks);
