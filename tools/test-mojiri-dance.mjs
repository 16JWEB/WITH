import assert from 'node:assert/strict';
import {mojiriDancePose} from '../world/mojiri-dance-admin.js';
const DURATION=3.2;
function verify(check){
 const poses=Array.from({length:321},(_,i)=>mojiriDancePose(i*.01));
 for(const p of poses){
  check(Math.abs(p.roll)<=.131&&Math.abs(p.yaw)<=.101,'bounded torso');
  check(p.arms.flat().concat(p.legs.flat()).every(Number.isFinite),'finite limb channels');
  check(p.arms.every(a=>a[0]>=-38&&a[0]<=72&&a[2]>=72&&a[2]<=96),'bounded arm range');
  check(p.legs.every(a=>a[1]>=12&&a[1]<=79),'bounded knee range');
 }
 check(JSON.stringify(mojiriDancePose(0))===JSON.stringify(mojiriDancePose(DURATION)),'seamless cycle');
 check(poses.some(p=>p.legs[0][1]>75&&p.legs[1][1]===12)&&poses.some(p=>p.legs[1][1]>75&&p.legs[0][1]===12),'alternating lifted foot');
 check(poses.some(p=>p.arms[0][0]<-30&&p.arms[1][0]>65)&&poses.some(p=>p.arms[1][0]<-30&&p.arms[0][0]>65),'alternating crossing arms');
 return {samples:poses.length,duration:DURATION};
}
console.log(verify(assert.ok));
