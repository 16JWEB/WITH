import assert from 'node:assert/strict';
import {neonPairPlan} from '../world/neon-pair-plan.mjs';
for (const n of [0,2,4,5]) assert.equal(neonPairPlan('A',n),null);
assert.equal(neonPairPlan('C',1),null);
for (const n of [1,3]) {
 for (const role of ['A','B']) {
  const p=neonPairPlan(role,n),other=role==='A'?'b':'a';
  assert.equal(p.roles[0],'duet-'+role.toLowerCase());
  assert.equal(p.roles[1],'duet-'+other);
  assert.equal(p.offsets.length,n);
  assert.equal(Math.sign(p.offsets[0][0]),role==='A'?1:-1);
  if(n===3){
   assert.deepEqual(p.roles.slice(2),['duet-a','duet-b']);
   assert.equal(p.offsets[1][1],p.offsets[2][1]);
   assert(p.offsets[1][1]<0);
   assert(Math.abs(p.offsets[2][0]-p.offsets[1][0]-1.65)<1e-9);
  }
 }
}
console.log('NEON role/formation plans passed');
