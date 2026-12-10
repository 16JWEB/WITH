import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK,projectHandDelta} from './constrained-ik.mjs';
import {createFullBodyIK} from './full-body-ik.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {createInteractionFrames} from './interaction-frames.mjs';
import {createInteractionReach} from './interaction-reach.mjs';
function verifyReach(make){
 const m={finite:(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),add:(a,b)=>a.map((v,i)=>v+b[i]),sub:(a,b)=>a.map((v,i)=>v-b[i]),scale:(a,t)=>a.map(v=>v*t),len:v=>Math.hypot(...v),dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),qnorm:q=>q};const I=[0,0,0,1],f=position=>({position,rotation:I});
 const skeleton={forward(p,r){return {handL:f([p.x??0,0,0]),forearmL:f([0,0,0]),footL:f(r),shinL:f([0,.5,0])};}},bodyContact={sample({root}){return {footL:{points:[root,root],penetration:0}};}},frames={resolve(r){return {goal:r.object,approach:r.object,contact:r.object};},measure(a,o,b){return {positionM:m.len(m.sub(a.position,b.position)),rotationDeg:0};}};
 const fullIK={solve({targets,root,shared,maxRootShift}){return {pose:{x:targets[0].target[0]*(shared.length?1:.5)},root:[root[0]+maxRootShift,0,0]};}};
 const e=make({skeleton,frames,fullIK,bodyContact,m});let n=0;const check=(x,s)=>{if(!x)throw Error(s);n++;};
 for(let i=1;i<=360;i++){const x=i/100,r=e.solve({requests:[{side:"L",object:f([x,0,0])}],stance:["L"],maxRootShift:.1});
 check(r.allTargetsReached,"target reached");check(r.metrics.rootShiftM===0,"stance protected");check(r.reports[2].safe===false,"unsafe root rejected");check(r.metrics.cost<=r.before.cost,"nonregression");}
 return n;
}
let n=verifyReach(createInteractionReach);const m=ikMath(),frames=createInteractionFrames(m),check=(v,s)=>{assert.ok(v,s);n++;},I=[0,0,0,1];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),h=createHandControls(id),analytic=createLimbIK(d,s,m),ik=createConstrainedIK(d,s,analytic,b,h,m),project=(side,j,q)=>projectHandDelta(side,j,q,m,h),full=createFullBodyIK(d,s,ik,b,m,project);
 const joint=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?project(j.at(-1),j.startsWith('hand')?'hand':'forearm',q):b.constrain(j,q).q;
 const bc=createBodyContact(d,s,m,contactGeometry(),createContactTracker,joint),engine=createInteractionReach({skeleton:s,frames,fullIK:full,bodyContact:bc,m}),w=s.forward({}),anchor={position:[0,0,0],rotation:I};
 const request={side:'L',object:{position:m.add(w.handL.position,[.02,0,0]),rotation:w.handL.rotation},anchor};
 const r=engine.solve({requests:[request],stance:['L','R'],iterations:3,limbIterations:6,maxRootShift:.04});
 check(r.metrics.cost<=r.before.cost+1e-10,'nonregression');check(r.stanceWithinTolerance,'stance');check(r.metrics.rootShiftM<=.04+1e-9,'root cap');
 const far=engine.solve({requests:[{...request,object:{position:[10,10,10],rotation:I}}],stance:['L','R'],iterations:1,limbIterations:3,maxRootShift:.02});
 check(!far.allTargetsReached&&far.repositionRequired,'unreachable reported');check(far.stanceWithinTolerance,'far stance');
 const out=s.forward(r.pose,r.root);for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(out[j.id].position,out[j.parent].position))-m.len(j.offset))<1e-8,'bone length');
 console.log(id,'A09b reach before/after m',r.before.hands.L.positionM,r.metrics.hands.L.positionM,'stance',JSON.stringify(r.metrics.feet),'reached',r.allTargetsReached);
}
console.log('A09b reach assertions:',n);
