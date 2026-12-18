import assert from 'node:assert/strict';
import {firestarterSoleContact} from '../world/firestarter-standing-soles.mjs';
const DEG=Math.PI/180, clip={firestarterStandingSoles:true,fps:60,count:962,support:new Uint8Array(962*3)};
for(let f=0;f<clip.count;f++){clip.support[f*3]=255;clip.support[f*3+1]=255;}
const contact=(t,weights=[1,1,0],side=0,pitch=-22)=>firestarterSoleContact(clip,t,weights,side,pitch*DEG);
assert.deepEqual(contact(0),{weight:1,pitch:0});
assert.ok(Math.abs(contact(.2,[1,1,0],0,-26).pitch/DEG+4)<1e-10,'retain a small authored toe roll');
assert.equal(contact(.4,[.2,1,0]).weight,0,'no lifted-foot rewrite');
assert.equal(contact(.4,[1,1,0],0,-53).weight,0,'no deliberate toe-point rewrite');
for(const [from,to] of [[6.25,6.82],[10.05,11],[11.77,12.9],[13.53,481/30]]){
 for(let i=0;i<=30;i++)assert.equal(contact(from+(to-from)*i/30).weight,0);
}
assert.equal(contact(9,[1,1,.3]).weight,0,'no floor contact rewrite');
assert.equal(firestarterSoleContact({},2,[1,1,0],0,-22*DEG).weight,0,'Arrest/other inputs are unmarked');
clip.support[30*3]=0;
assert.equal(contact(0).weight,1);
assert.equal(contact(.50,[0,1,0]).weight,0);
assert.ok(contact(.47).weight>0&&contact(.47).weight<.30,'smooth approach to release');
assert.ok(contact(.55).weight>.4&&contact(.55).weight<.6,'smooth reacquisition');
assert.equal(contact(.60).weight,1);
assert.equal(contact(.50,[0,1,0],1).weight,1,'one leg’s release does not affect the other shoe');
console.log('FIRESTARTER stable sole gain: opening fit, residual, transitions and untouched protected choreography passed');
