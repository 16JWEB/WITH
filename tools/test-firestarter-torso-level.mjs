import assert from 'node:assert/strict';
import {firestarterTorsoPitch,FIRESTARTER_STANDING_TORSO_PITCH as standingPitch} from '../world/firestarter-torso-level.mjs';
const active={firestarterTorsoLevel:true};
assert.equal(firestarterTorsoPitch({},3),0,'Arrest/legacy clips are not marked by the release loader');
for(const t of [0,2.2,7.50,9.80,11.40])assert.equal(firestarterTorsoPitch(active,t),standingPitch);
for(const [from,to] of [[6.25,6.82],[10.05,11],[11.77,12.9],[13.65,481/30]]){
    for(let i=0;i<=30;i++)assert.equal(firestarterTorsoPitch(active,from+(to-from)*i/30),0,`protected phase ${from}–${to}`);
}
let maxJump=0;
for(let i=1;i<962;i++)maxJump=Math.max(maxJump,Math.abs(firestarterTorsoPitch(active,i/60)-firestarterTorsoPitch(active,(i-1)/60)));
assert.ok(maxJump<.55*Math.PI/180,'ease in/out across capture keys');
assert.ok(standingPitch>0&&standingPitch<4*Math.PI/180,'partial correction, not flattening');
console.log('FIRESTARTER torso pitch scope, overlaps, protected choreography, and continuity passed');
