import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {balanceMath,createBalanceEstimator} from './balance-estimator.mjs';
function verifyBalance(make){
 const g=make();let count=0;const check=(v,m)=>{if(!v)throw Error(m);count++;},near=(a,b)=>Math.abs(a-b)<1e-9;
 const square=[[-1,-1],[1,-1],[1,1],[-1,1],[0,0],[1,1]];
 check(g.hull(square).length===4,"convex hull");
 const inside=g.support(square,[0,0]);check(inside.status==="inside"&&near(inside.signedMarginM,1)&&near(inside.areaM2,4),"inside");
 const outside=g.support(square,[2,2]);check(outside.status==="outside"&&near(outside.signedMarginM,-Math.SQRT2),"outside");
 check(g.support(square,[1,0]).status==="boundary","boundary");
 check(g.support([], [0,0]).status==="unsupported","airborne");
 check(g.support([[0,0],[1,0],[2,0]],[1,0]).status==="degenerate","collinear");
 const c=g.weightedCenter([{position:[0,0,0],mass:1},{position:[4,8,12],mass:3}]);
 check(c.position.every((x,i)=>near(x,[3,6,9][i])),"weighted center");
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,rotate=([x,z])=>[x*Math.cos(t)-z*Math.sin(t)+3,x*Math.sin(t)+z*Math.cos(t)-2];
  const s=g.support(square.map(rotate),rotate([1.5,.3]));
  check(s.status==="outside"&&near(s.signedMarginM,-.5),"rigid margin");
  check(near(s.areaM2,4),"rigid area");
 }
 return count;
}
const g=balanceMath(),m=ikMath();let n=verifyBalance(balanceMath);
const check=(v,msg)=>{assert.ok(v,msg);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBalanceEstimator(d,s,m,g);
 const contacts={L:true,R:true},a=b.evaluate({contacts});
 check(a.staticWithinSupport,'double support '+id);
 check(Math.abs(a.centerOfMass[0])<1e-9,'symmetry');
 check(Math.abs(a.normalizedMasses.reduce((v,x)=>v+x.fraction,0)-1)<1e-9,'normalized weights');
 check(a.support.areaM2>0,'area');
 const one=b.evaluate({contacts:{L:true}});
 check(one.support.status==='outside','one foot centered body outside');
 const air=b.evaluate({contacts,root:[0,.3,0]});
 check(air.support.status==='unsupported','raised feet not accepted');
 const shift=[.4,.2,-.3],moved=b.evaluate({contacts,root:shift,floorY:.2});
 check(m.len(m.sub(moved.centerOfMass,m.add(a.centerOfMass,shift)))<1e-9,'translation COM');
 check(Math.abs(moved.support.signedMarginM-a.support.signedMarginM)<1e-9,'translation margin');
 const heavy=b.evaluate({contacts,massWeights:{head:100}});
 check(heavy.centerOfMass[1]>a.centerOfMass[1],'head weight raises COM');
 check(!a.dynamicBalanceVerified&&!a.meshVerified,'scope');
 assert.throws(()=>b.evaluate({massWeights:{head:-1}}));n++;
}
console.log('A04b balance assertions:',n);
