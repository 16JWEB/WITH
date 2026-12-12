import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {FIRESTARTER_RELEASE,FIRESTARTER_TRACK,danceAssetURL} from '../world/dance-motion-catalog.mjs';
import {decodeSharedDance,repairRotationTrack,signedPalmRoll,limitAxialRoll} from '../world/shared-dance-retarget.mjs';
import {attachFirestarterSupport,bindLiveUsagiFirestarter,createFirestarterWorldController,FIRESTARTER_DURATION} from '../world/firestarter-motion.mjs';
import {makeLimb} from '../world/rig-v3.js';
import {canPurchaseDance} from '../world/with-dance-products.mjs';
const data=p=>fs.readFileSync(new URL(p,new URL('../world/',import.meta.url)));
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const clip=attachFirestarterSupport(decodeSharedDance(buffer(data(FIRESTARTER_RELEASE.motion))),buffer(data(FIRESTARTER_RELEASE.support)));
assert.equal(clip.fps,60);assert.equal(clip.count,962);assert.equal(clip.support.length,clip.count*3);
assert.equal(clip.count/clip.fps,FIRESTARTER_DURATION);
assert.equal(FIRESTARTER_TRACK.audio,danceAssetURL(FIRESTARTER_RELEASE.audio).href);
assert.equal(data(FIRESTARTER_RELEASE.audio).subarray(4,8).toString(),'ftyp');
assert(canPurchaseDance('firestarter'));assert(!canPurchaseDance('arrest2'));
const material=new T.MeshStandardMaterial(),player=new T.Group(),rig=new T.Group();player.add(rig);
const body=new T.Mesh(new T.SphereGeometry(.55,24,16),material);body.position.y=.75;rig.add(body);
const limbs=[-1,1].map(side=>{const arm=makeLimb(T,material,{side,kind:'arm'}),leg=makeLimb(T,material,{side,kind:'leg'});rig.add(arm.group,leg.group);arm.group.position.set(side*.255,.475,.251);leg.group.position.set(side*.165,.235,.035);return {side,arm,leg};});
player.updateMatrixWorld(true);
const snapshot=()=>[rig,...limbs.flatMap(l=>[l.arm.group,...l.arm.bones,l.leg.group,...l.leg.bones])].map(n=>[...n.position.toArray(),...n.quaternion.toArray()]);
const initial=snapshot(),geometry=limbs.map(l=>l.arm.skin.geometry);
const q=degrees=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),degrees*Math.PI/180);
const synthetic=repairRotationTrack(T,[q(0),q(1),q(100),q(2),q(3),q(30),q(60),q(90)]);
assert(synthetic.stats.maxAfter<synthetic.stats.maxBefore&&synthetic.corrections[2].angleTo(q(0))>1,'Isolated spike not repaired');assert(synthetic.corrections[6].angleTo(q(0))<1e-6,'Continuous turn modified');
const locked=repairRotationTrack(T,[q(0),q(90),q(0)],{protectedFrames:[true,true,true]});assert.equal(locked.stats.changed,0,'Protected grip altered');
const axis=new T.Vector3(0,-1,0),across=new T.Vector3(1,0,0),target=new T.Vector3(0,0,1);
const axial=signedPalmRoll(T,q(0),across,target,axis);assert(Math.abs(axial-Math.PI/2)<1e-8,'Signed roll axis incorrect');
const limited=limitAxialRoll([0,1,1,1,-1,0],[true,false,false,false,false,true]);
assert.equal(limited[0],0);assert.equal(limited[5],0);assert(limited.every((v,i)=>!i||Math.abs(v-limited[i-1])<=4*Math.PI/180+1e-8),'Roll rate exceeded');
// Independent surface check, using all vertices and a mild non-flat floor.
const terrain=(x,z)=>.06*x-.035*z;
function footSurface(l){const mesh=l.leg.skin,g=mesh.geometry.attributes.position,p=new T.Vector3();mesh.updateMatrixWorld(true);let low=Infinity;for(let i=0;i<g.count;i++){mesh.getVertexPosition(i,p);p.applyMatrix4(mesh.matrixWorld);low=Math.min(low,p.y-terrain(p.x,p.z));}return low;}
function contactPass(refine){
 const controller=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,heightAt:terrain,clearance:false,contactRefinement:refine}),frames=[];
 for(let i=0;i<clip.count;i++){controller.apply(i/clip.fps);frames.push({feet:limbs.map(footSurface),q:limbs.map(l=>l.leg.bones[2].getWorldQuaternion(new T.Quaternion())),p:rig.position.clone(),joints:limbs.map(l=>l.leg.bones[2].getWorldPosition(new T.Vector3()))});}
 const stats={...controller.contactStats};controller.dispose();return {frames,stats};
}
const beforeContact=contactPass(false),afterContact=contactPass(true);
let contactCount=0,contactBefore=0,contactAfter=0,protectedCount=0;
for(let i=0;i<clip.count;i++){
 const a=beforeContact.frames[i],b=afterContact.frames[i];assert(a.p.distanceTo(b.p)<1e-6,'Refinement changed root travel');
 for(let j=0;j<2;j++){
  // Fixture order is R,L; source support track is L,R.
  const supported=clip.support[i*3+1-j]/255>=.8,bodyFloor=clip.support[i*3+2]>0;
  assert(a.q[j].angleTo(b.q[j])<1e-5,'Refinement changed foot direction');
  if(!supported||bodyFloor){protectedCount++;assert(a.joints[j].distanceTo(b.joints[j])<1e-6,'Airborne or floor foot changed');}
  else{contactCount++;contactBefore+=Math.abs(a.feet[j]);contactAfter+=Math.abs(b.feet[j]);}
 }
}
assert(contactCount>0&&afterContact.stats.frames===962&&afterContact.stats.maxAfter<=afterContact.stats.maxBefore+1e-8,'Contact refinement gate');
assert(contactAfter<=contactBefore+1e-4,'Full mesh surface contact regressed');
console.log('Usagi terrain contact',JSON.stringify({contactCount,protectedCount,meanBefore:contactBefore/contactCount,meanAfter:contactAfter/contactCount,stats:afterContact.stats}));
const noBody=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,clearance:false,bodyContinuity:false});
const beforeBody=[];for(let i=0;i<clip.count;i++){noBody.apply(i/clip.fps);beforeBody.push({q:rig.quaternion.clone(),p:rig.position.clone(),palms:limbs.map(l=>l.arm.bones[2].getWorldQuaternion(new T.Quaternion()))});}noBody.dispose();
const noRoll=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,clearance:false,palmRoll:false});
const beforeRoll=[];for(let i=0;i<clip.count;i++){noRoll.apply(i/clip.fps);beforeRoll.push(limbs.map(l=>l.arm.bones[2].getWorldQuaternion(new T.Quaternion())));}noRoll.dispose();
const rawPose=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,clearance:false,continuity:false});
const fingers=()=>limbs.flatMap(l=>l.arm.skin.skeleton.bones.slice(3).map(b=>b.quaternion.clone()));
const rawPalms=[],rawFingers=[];for(let i=0;i<clip.count;i++){rawPose.apply(i/clip.fps);rawPalms.push(limbs.map(l=>l.arm.bones[2].getWorldQuaternion(new T.Quaternion())));rawFingers.push(fingers());}rawPose.dispose();
assert(rawFingers.every(f=>f.length===30),'Expected 30 real finger bones');
const source=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,clearance:false});
const reference=[];
for(let i=0;i<clip.count;i++){source.apply(i/clip.fps);reference.push({root:rig.position.clone(),bodyQ:rig.quaternion.clone(),feet:limbs.map(l=>l.leg.bones[2].getWorldPosition(new T.Vector3())),palms:limbs.map(l=>l.arm.bones[2].getWorldQuaternion(new T.Quaternion()))});}
source.dispose();assert.deepEqual(snapshot(),initial);
const pose=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body});
const wristSteps=[0,0],wristSpikes=[0,0],repairedFingers=[];
const rollStats=pose.palmRollStats;assert(rollStats?.length===2&&rollStats.every(s=>s.frames===962&&s.maxRoll<=45+1e-6&&s.maxStep<=4+1e-6),'Palm roll limits');
let rollAxisError=0,rollChanged=0;
const bodyStats=pose.bodyContinuityStats;assert(bodyStats?.frames===962&&bodyStats.maxAfter<=bodyStats.maxBefore+1e-5&&bodyStats.maxCorrection<=8+1e-5&&bodyStats.maxStep<=3+1e-5,'Body continuity bounds');
let bodyChanged=0,bodyHeightDelta=0;
const fingerTracks=pose.fingerContinuityStats;assert(fingerTracks?.length===2&&fingerTracks.every(s=>s.tracks.length===15),'Missing finger continuity tracks');assert(fingerTracks.every(s=>s.tracks.every(t=>t.maxAfter<=t.maxBefore+1e-5)),'Finger continuity track regression');
const continuity=pose.continuityStats;assert(continuity&&continuity.length===2,'Missing shared continuity track');assert(continuity.flat().every(t=>t.maxAfter<=t.maxBefore+1e-5),'Continuity track regression');console.log('Usagi arm continuity',JSON.stringify(continuity));
const fixedBoneOffsets=limbs.flatMap(l=>[...l.arm.bones.slice(1),...l.leg.bones.slice(1)]).map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
for(let frame=0;frame<clip.count;frame++){
 const t=frame/clip.fps;
 pose.apply(t);assert(snapshot().flat().every(Number.isFinite),'Nonfinite pose '+t);
 const digits=fingers();assert(digits.every(q=>Number.isFinite(q.lengthSq())&&Math.abs(q.lengthSq()-1)<1e-4),'Invalid finger rotation '+t);repairedFingers.push(digits);
 const expected=reference[frame];assert(rig.position.distanceTo(expected.root)<1e-6,'Root drift '+t);
 const prevBody=beforeBody[frame],bodyAngle=prevBody.q.angleTo(expected.bodyQ);
 if(bodyAngle>1e-5)bodyChanged++;
 assert(Math.hypot(prevBody.p.x-expected.root.x,prevBody.p.z-expected.root.z)<1e-6,'Body repair altered travel');
 bodyHeightDelta=Math.max(bodyHeightDelta,Math.abs(prevBody.p.y-expected.root.y));
 for(let k=0;k<2;k++)assert(prevBody.palms[k].angleTo(expected.palms[k])<1e-5,'Body repair changed palm target');
 if(clip.support[frame*3+2]>0)assert(bodyAngle<1e-5&&prevBody.p.distanceTo(expected.root)<1e-6,'Protected floor body changed');
 for(let i=0;i<2;i++){const before=beforeRoll[frame][i],after=expected.palms[i];rollAxisError=Math.max(rollAxisError,axis.clone().applyQuaternion(before).distanceTo(axis.clone().applyQuaternion(after)));if(before.angleTo(after)>1e-5)rollChanged++;if(clip.support[frame*3+2]/255>.05)assert(before.angleTo(after)<1e-5,'Protected floor palm changed');}
 for(let i=0;i<limbs.length;i++){assert(limbs[i].leg.bones[2].getWorldPosition(new T.Vector3()).distanceTo(expected.feet[i])<1e-6,'Foot drift '+t);assert(limbs[i].arm.bones[2].getWorldQuaternion(new T.Quaternion()).angleTo(expected.palms[i])<1e-5,'Palm drift '+t);}
 for(const l of limbs)assert(l.arm.skin.geometry.attributes.position.array.every(Number.isFinite),'Nonfinite hand '+t);
 for(const {b,p,s} of fixedBoneOffsets){assert(b.position.distanceTo(p)<1e-6,'Bone length drift '+t);assert(b.scale.distanceTo(s)<1e-6,'Bone scale drift '+t);assert(Math.abs(b.quaternion.lengthSq()-1)<1e-4,'Invalid limb rotation '+t);}
}
console.log('Usagi body continuity',JSON.stringify({bodyStats,bodyChanged,bodyHeightDelta}));
assert(rollAxisError<1e-5&&rollChanged>0,'Axial roll did not preserve pointing axis or was inactive');console.log('Usagi palm roll',JSON.stringify({rollStats,rollAxisError,rollChanged}));
const stats=pose.clearanceStats;assert(stats&&stats.frames===clip.count,'Usagi common clearance not active');assert(stats.maxAfter<=stats.maxBefore+1e-8,'Usagi body proxy regression');console.log('Usagi clearance',JSON.stringify(stats));
const limbStats=pose.limbClearanceStats;assert(limbStats&&limbStats.frames===clip.count,'Usagi common limb clearance not active');assert(limbStats.maxFingerAfter<=limbStats.maxFingerProximity+1e-8,'Finger proximity regression');assert(limbStats.maxLegAfter<=limbStats.maxLegBefore+1e-8,'Leg proximity regression');assert.equal(limbStats.legCorrected,0,'Do not change authored feet');console.log('Usagi limb clearance',JSON.stringify(limbStats));
for(let i=1;i<reference.length;i++)for(let side=0;side<2;side++){
 const angle=reference[i-1].palms[side].angleTo(reference[i].palms[side])*180/Math.PI;wristSteps[side]=Math.max(wristSteps[side],angle);
 if(i+1<reference.length&&angle>35&&reference[i].palms[side].angleTo(reference[i+1].palms[side])*180/Math.PI>35&&reference[i-1].palms[side].angleTo(reference[i+1].palms[side])*180/Math.PI<15)wristSpikes[side]++;
}
const rawSteps=[0,0];for(let i=1;i<rawPalms.length;i++)for(let j=0;j<2;j++)rawSteps[j]=Math.max(rawSteps[j],rawPalms[i-1][j].angleTo(rawPalms[i][j])*180/Math.PI);
console.log('Usagi wrist diagnostic',JSON.stringify({rawSteps,wristSteps,wristSpikes}));
function digitMotion(seq){let peak=0,sum=0,count=0,spikes=0;for(let i=1;i<seq.length;i++)for(let j=0;j<30;j++){
 const a=seq[i-1][j],b=seq[i][j],step=a.angleTo(b)*180/Math.PI;peak=Math.max(peak,step);sum+=step;count++;
 if(i+1<seq.length&&step>25&&b.angleTo(seq[i+1][j])*180/Math.PI>25&&a.angleTo(seq[i+1][j])*180/Math.PI<12)spikes++;
 }return {peak,mean:sum/count,spikes};}
const rawDigits=digitMotion(rawFingers),fixedDigits=digitMotion(repairedFingers);
assert(fixedDigits.peak<=rawDigits.peak+1e-4&&fixedDigits.spikes<=rawDigits.spikes,'Live finger continuity regression');
console.log('Usagi finger continuity',JSON.stringify({raw:rawDigits,repaired:fixedDigits,tracks:fingerTracks.map(s=>({protected:s.protected,changed:s.tracks.reduce((n,t)=>n+t.changed,0)}))}));
pose.dispose();assert.deepEqual(snapshot(),initial);assert(limbs.every((l,i)=>l.arm.skin.geometry===geometry[i]));
const controller=createFirestarterWorldController(T,{rig,limbs,clip,body,heightAt:()=>0,canFloor:()=>true});
assert(controller.start());assert(controller.tick(.016,.016,6.5));assert.equal(controller.sampleTime,6.5);
assert(!controller.tick(.016,.016,FIRESTARTER_DURATION));assert(!controller.active);assert.deepEqual(snapshot(),initial);
console.log('Shared FIRESTARTER data, live rig, release permission, clock, cleanup passed');
