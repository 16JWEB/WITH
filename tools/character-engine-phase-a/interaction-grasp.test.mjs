import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath} from './limb-ik.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {gripMath,createGripSolver} from './grip-solver.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {createInteractionGrasp} from './interaction-grasp.mjs';
function verifyGrasp(make){
 const I=[0,0,0,1],m={finite:(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)};
 const frames={compose:(a,b)=>({position:a.position.map((v,i)=>v+b.position[i]),rotation:I}),resolve:r=>({contact:r.object}),measure:(a,b,c)=>({positionM:Math.abs(a.position[0]-c.position[0]),rotationDeg:0})};
 let calls=0,ready=true,stance=true;const reach={solve:({pose,root})=>({pose,root,stanceWithinTolerance:stance})},skeleton={forward:p=>({handL:{position:[p.x??0,0,0],rotation:I},handR:{position:[p.y??0,0,0],rotation:I}})},grip={solve(side){calls++;return {joints:{["index2"+side]:I},fingerContactReached:ready,palmContactReached:ready,proxyCollisionWithinTolerance:ready,after:{gaps:{index:0},maxObjectOverlap:0,maxSelfPenetration:0}};}};
 const e=make({reach,grip,frames,skeleton,m,interHand:{audit:()=>({withinTolerance:true})}}),object={position:[0,0,0],rotation:I,capsule:{a:[0,0,0],b:[0,.1,0],radius:.02}},requests=[{side:"L",anchor:{position:[0,0,0],rotation:I}},{side:"R",anchor:{position:[0,0,0],rotation:I}}];
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  calls=0;ready=i%2===0;stance=true;const x=i/1000,r=e.solve({object,requests,pose:{x,y:0,index2L:[1,0,0,0]}});
  check(calls===(x<=.005?2:1),"reach gate");check(r.allProxyGraspsReady===(ready&&x<=.005),"combined ready");check(r.reports.R.graspReady===ready,"right independent");check(!r.attachmentAuthorized&&!r.forceVerified,"no attachment from proxy");
 }
 stance=false;calls=0;check(!e.solve({object,requests}).allProxyGraspsReady&&calls===0,"stance gate");
 return n;
}
let n=verifyGrasp(createInteractionGrasp);const m=ikMath(),frames=createInteractionFrames(m),I=[0,0,0,1],check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),h=createHandControls(id),g=handGeometryMath(),f=createFingerSolver(d,s,h,g),grip=createGripSolver(d,s,h,f,g,gripMath());
 const reach={solve:({pose,root})=>({pose,root,stanceWithinTolerance:true})},engine=createInteractionGrasp({reach,grip,frames,skeleton:s,m}),w=s.forward({});
 for(const side of ['L','R']){
  const p=w['hand'+side].position,object={position:p,rotation:I,capsule:{a:[0,-.03,-.02],b:[0,-.03,.02],radius:.012}},anchor={position:[0,0,0],rotation:I};
  const r=engine.solve({object,requests:[{side,anchor}],gripIterations:2});
  check(r.reports[side].status!=='reach-unmet','aligned wrist');
  check(Object.keys(r.pose).length===15,'owned fingers');
  check(r.allProxyGraspsReady===r.reports[side].graspReady,'honest proxy status');
  check(!r.attachmentAuthorized&&!r.meshVerified,'scope');
  const far=engine.solve({object:{...object,position:m.add(p,[.2,0,0])},requests:[{side,anchor}],gripIterations:1});
  check(far.reports[side].status==='reach-unmet'&&!far.allProxyGraspsReady,'failed reach prevents grip');
  console.log(id,side,'A09c proxy',JSON.stringify(r.reports[side]));
 }
}
console.log('A09c grasp assertions:',n);
