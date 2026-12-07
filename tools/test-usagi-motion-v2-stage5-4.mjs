import assert from 'node:assert/strict';import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';import {createDynamicHand} from '../world/usagi-dynamic-hand-admin.js';import {createArrestGestureStudy} from '../world/usagi-arrest-m3-admin.js';
const rig=new T.Group(),mat=new T.MeshStandardMaterial(),limbs=[-1,1].map(side=>({side,arm:makeLimb(T,mat,{side,kind:'arm'}),leg:makeLimb(T,mat,{side,kind:'leg'})}));for(const l of limbs)rig.add(l.arm.group,l.leg.group);rig.updateMatrixWorld(true);
const hands=limbs.map(l=>createDynamicHand(T,l.arm,l.side)),profile=[[.105,0,0],[.15,.25,.23],[.22,.42,.39],[.32,.53,.49],[.45,.606,.56],[.58,.63,.59],[.67,.66,.61],[.75,.745,.65],[.86,.885,.74],[.99,.965,.81],[1.16,1,.855],[1.31,1.005,.866],[1.48,.98,.85],[1.65,.916,.792],[1.82,.785,.68],[1.97,.59,.505],[2.075,.32,.285],[2.12,0,0]];
function clearance(x,y,z){if(y<=profile[0][0]||y>=profile.at(-1)[0])return -1;let i=1;while(profile[i][0]<y)i++;const a=profile[i-1],b=profile[i],u=(y-a[0])/(b[0]-a[0]),rx=a[1]+(b[1]-a[1])*u,rz=a[2]+(b[2]-a[2])*u;return (1-Math.hypot(x/rx,z/rz))*Math.min(rx,rz);}

const rests=limbs.map(l=>l.arm.group.position.clone());
const legacy=createArrestGestureStudy(T,{rig,limbs,hands,bodyClearance:clearance,quality:'legacy'});legacy.apply(1);const old=legacy.diagnostics.map(x=>x.after);legacy.reset();
const study=createArrestGestureStudy(T,{rig,limbs,hands,bodyClearance:clearance,quality:'v3'});
let maxTipDelta=0,last=[null,null],worstFinger=0,worstBody=0;
for(let f=0;f<=300;f++){study.apply(f/60);for(let i=0;i<2;i++){const d=study.diagnostics[i];assert.ok(Number.isFinite(d.after)&&d.anchorShift<=.22);worstFinger=Math.max(worstFinger,d.fingerDepth);worstBody=Math.max(worstBody,d.after);const p=hands[i].tipWorld('index');if(last[i])maxTipDelta=Math.max(maxTipDelta,p.distanceTo(last[i]));last[i]=p;}}
study.apply(1);const full=study.diagnostics.map(d=>({...d}));assert.ok(full.every(d=>d.fingerVisible>.65&&d.meanY>1.15),'full gesture finger visibility/height '+JSON.stringify(full));const ring=hands[1].inspectDigits();assert.ok(ring.okTipGap<.012&&ring.ringMidGap>.045,'ring arcs '+JSON.stringify(ring));study.apply(2);assert.ok(hands[0].inspectDigits().okTipGap<.012);
study.apply(3);const cross=hands[0].inspectDigits();assert.ok(cross.crossCenterlineGap>.012,'cross centerline spacing '+cross.crossCenterlineGap);study.reset();assert.ok(limbs.every((l,i)=>l.arm.group.position.distanceTo(rests[i])<1e-8));assert.ok(hands.every(h=>h.amount===0));assert.ok(maxTipDelta<.135,'gesture temporal step '+maxTipDelta);
console.log(JSON.stringify({legacyBodyDepth:old,full,allFrames:301,worstFinger,worstBody,maxTipDelta,crossCenterlineGap:cross.crossCenterlineGap,ring,reset:true}));
