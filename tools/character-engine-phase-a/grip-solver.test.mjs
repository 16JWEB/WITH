import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createHandControls} from './hand-controls.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
import {gripMath,createGripSolver} from './grip-solver.mjs';
function verifyGripMath(make){
 const m=make();let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;},near=(a,b)=>Math.abs(a-b)<1e-9;
 const o=m.capsule({a:[0,0,0],b:[0,0,2],radius:.2});
 check(near(m.gap([.3,0,1],.1,o),0),"surface touch");
 check(near(m.gap([0,0,1],.1,o),-.3),"penetration");
 check(near(m.gap([0,0,3],.1,o),.7),"cap distance");
 check(near(m.gap([0,0,3],.1,m.capsule({a:[0,0,2],b:[0,0,2],radius:.2})),.7),"sphere");
 for(let i=0;i<=100;i++){
 const c=i/100,a=m.coupledAngles(c),b=m.coupledAngles(Math.min(1,c+.01));
 for(const f of Object.keys(a))for(let k=0;k<3;k++){check(a[f][k].every(Number.isFinite),"finite angle");check(a[f][k][0]<=b[f][k][0]+1e-9,"monotone curl");}
 }
 let rejected=false;try{m.capsule({a:[0,0,0],b:[0,0,0],radius:-1})}catch{rejected=true}check(rejected,"invalid radius");
 return n;
}
let checks=verifyGripMath(gripMath);
const check=(v,m)=>{assert.ok(v,m);checks++;},m=gripMath(),g=handGeometryMath();
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),h=createHandControls(id),f=createFingerSolver(def,s,h,g),grip=createGripSolver(def,s,h,f,g,m);
 for(const side of ['L','R']){
 const w=s.forward()['hand'+side],frame=h.palmFrame(side,w.rotation),p=def.proportions.palm,r=p*(id==='usagi'?.30:.22),rad=p*.23;
 const center=m.add(m.add(w.position,m.scale(frame.longitudinal,p*.48)),m.scale(frame.normal,r+rad));
 const obj={a:center,b:center,radius:rad},palm=grip.palm(side,{},[0,0,0],obj);
 check(Math.abs(palm.surfaceGap)<1e-9,'palm surface contact');
 check(palm.normalAlignment>.99999&&palm.penetration<1e-9,'palm orientation and clearance');
 const result=grip.solve(side,{object:obj,curl:.55,iterations:6});
 check(result.after.cost<=result.before.cost+1e-9,'objective monotone');
 check(Object.values(result.after.gaps).every(Number.isFinite),'five finite gaps');
 check(result.palmContactReached,'palm contact achieved');
 check(!result.gripForceVerified&&!result.meshCollisionVerified&&!result.wristAdjusted,'no unsupported claim');
 check(Object.keys(result.joints).length===15,'all finger controls');
 const distant={a:[100,100,100],b:[100,100,101],radius:.01};
 const far=grip.solve(side,{object:distant,iterations:1});
 check(!far.fingerContactReached&&!far.palmContactReached,'unreachable reported');
 const delta=[.2,.3,.4],shift={a:m.add(obj.a,delta),b:m.add(obj.b,delta),radius:obj.radius};
 const sp=grip.palm(side,{},delta,shift);
 check(Math.abs(sp.surfaceGap-palm.surfaceGap)<1e-9,'translation invariant');
 const bad={a:w.position,b:w.position,radius:p};
 check(grip.palm(side,{},[0,0,0],bad).penetration>0,'palm penetration detected');
 assert.throws(()=>grip.solve(side,{object:obj,basePose:{['index1'+side]:[0,0,0,1]}}));checks++;
 }
}
console.log('A02d grip/palm assertions passed:',checks);
