import assert from 'node:assert/strict';
import {neonPairPlan} from '../world/neon-pair-plan.mjs';
for (const n of [0,2,4,5]) assert.equal(neonPairPlan('A',n),null);
assert.equal(neonPairPlan('C',1),null);
for (const n of [1,3]) {
 for (const role of ['A','B']) {
  const p=neonPairPlan(role,n), other=role==='A'?'b':'a';
  assert.equal(p.roles[0],'duet-'+role.toLowerCase());
  assert.equal(p.roles[1],'duet-'+other);
  assert.equal(p.offsets.length,n);
  const [x,z]=p.offsets[0];
  assert.equal(x,role==='A'?-.12:.12);
  assert.equal(z,role==='A'?-.62:.62);
  if (n===3){
   assert.deepEqual(p.roles.slice(2),['duet-a','duet-b']);
   assert(Math.abs(p.offsets[2][1]-p.offsets[1][1]+.62)<1e-9);
   assert(p.offsets[1][1]<-1.5);
  }
 }
}
console.log('NEON roles preserve A front/B rear at 2 and 4 characters');
