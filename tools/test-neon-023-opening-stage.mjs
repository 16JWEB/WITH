import assert from 'node:assert/strict';
import {neonPairPlan,neonEarlyPairOffset} from '../world/neon-pair-plan.mjs';
const x=(id,t)=>neonEarlyPairOffset(id,t)[0];
assert.equal(x('duet-a',2.2),0);
assert(Math.abs(-.12+x('duet-b',.4)-.10)<1e-12);
assert.equal(x('duet-b',1.6),x('duet-b',.9));
assert.equal(x('duet-b',1.72),x('duet-b',.9));
assert.equal(x('duet-b',2.133),x('duet-b',.9));
assert.equal(x('duet-b',2.95),x('duet-b',.9));
assert(x('duet-b',3.20)<x('duet-b',2.95));
assert.equal(x('duet-b',3.4),0);
assert.equal(x('duet-b',14.7),0);
assert(neonEarlyPairOffset('duet-b',3.633)[1]>.19);
assert.equal(neonEarlyPairOffset('duet-b',4.367)[1],.20);
assert.equal(neonEarlyPairOffset('duet-b',5.55)[1],0);
for(const count of [1,3])for(const lead of ['A','B']){
 const p=neonPairPlan(lead,count),id=p.roles[0],other=p.roles[1];
 for(const t of [0,.4,1.667,2.133,3.4,6,24.76,0]){
   const [base,d]=p.offsets[0], rel=base+x(other,t)-x(id,t);
   assert.equal(d,lead==='A'?-.62:.62);
   assert(Number.isFinite(rel));
   if(t>=3.4) assert.equal(rel,base);
   if(count===3){
    const rearA=p.offsets[1][0]+x(p.roles[2],t)-x(id,t);
    const rearB=p.offsets[2][0]+x(p.roles[3],t)-x(id,t);
    assert(Math.abs((rearB-rearA)-(-.12+x('duet-b',t)))<1e-12);
   }
 }
}
console.log('NEON local opening: 2/4 roles keep depth order, staged B reveal, no effect outside opening.');
