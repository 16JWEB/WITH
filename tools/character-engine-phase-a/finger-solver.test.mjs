import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createHandControls} from './hand-controls.mjs';
import {handGeometryMath,createFingerSolver} from './finger-solver.mjs';
function verifyGeometry(make){
 const m=make(),near=(a,b)=>Math.abs(a-b)<1e-9;let checks=0;
 const check=(v,msg)=>{if(!v)throw Error(msg);checks++;};
 const A=[0,0,0],B=[1,0,0];
 check(near(m.segmentDistance(A,B,[.5,-1,0],[.5,1,0]),0),"cross");
 check(near(m.segmentDistance(A,B,[0,0,2],[1,0,2]),2),"parallel");
 check(near(m.segmentDistance(A,A,[0,3,4],[0,3,4]),5),"degenerate");
 check(near(m.segmentDistance(A,B,[2,0,0],[3,0,0]),1),"endpoints");
 check(near(m.segmentDistance(A,B,[.5,0,0],[1.5,0,0]),0),"collinear overlap");
 for(let i=0;i<360;i++){
 const a=i*Math.PI/180,q=[0,Math.sin(a/2),0,Math.cos(a/2)],p=[Math.cos(a),0,-Math.sin(a)],v=m.rotate(q,B);
 check(m.length(m.sub(p,v))<1e-9,"3D rotation");
 const c=[.3,1,2],d=[.8,-.5,1.2],r=[3,4,5],x=m.segmentDistance(A,B,c,d),tx=v=>m.add(m.rotate(q,v),r);
 check(near(x,m.segmentDistance(tx(A),tx(B),tx(c),tx(d))),"rigid invariance");
 check(near(x,m.segmentDistance(d,c,B,A)),"swap invariance");
 }
 return checks;
}
let checks=verifyGeometry(handGeometryMath);
const check=(v,m)=>{assert.ok(v,m);checks++;},math=handGeometryMath();
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),h=createHandControls(id),solver=createFingerSolver(def,s,h,math);
 for(const side of ['L','R']){
  const goal=h.pose(side,{digits:{index:[[32,8,0],[40,0,0],[20,0,0]]}}).joints;
  const target=solver.geometry(side,goal).tips.index;
  const r=solver.solve(side,{targets:{index:target},iterations:18,collisionWeight:0});
  check(r.cost<=r.initialCost+1e-10,'monotone objective');
  check(r.after.residuals.index<r.before.residuals.index*.4,'target improvement');
  check(r.angles.middle.flat().every(v=>v===0),'other finger unchanged');
  check(r.meshCollisionVerified===false,'not mesh evidence');
  const impossible=solver.solve(side,{targets:{index:[100,100,100]},iterations:3});
  check(!impossible.targetReached,'unreachable reported');
  const p=solver.solve(side,{contacts:[['thumb','index']],iterations:12});
  check(p.cost<=p.initialCost+1e-10,'contact objective improvement');
  check(Number.isFinite(p.after.contactResiduals[0].gap),'contact residual');
  check(typeof p.proxyCollisionFree==='boolean','proxy status');
  const overlap=solver.solve(side,{initial:{index:[[0,-20,0],[0,0,0],[0,0,0]],middle:[[0,20,0],[0,0,0],[0,0,0]]},active:['index','middle'],iterations:12});
  check(overlap.cost<=overlap.initialCost+1e-10,'collision objective nonincrease');
  check(overlap.after.penetration<=overlap.before.penetration+1e-10,'penetration nonincrease');
  const shifted=[.4,.2,-.3],g=solver.geometry(side,goal,shifted);
  check(math.length(math.sub(g.tips.index,math.add(target,shifted)))<1e-9,'world root translation');
  assert.throws(()=>solver.solve(side,{targets:{index:[0,0,0]},active:[]}));checks++;
 }
}
console.log('A02c 3D finger solver assertions passed:',checks);
