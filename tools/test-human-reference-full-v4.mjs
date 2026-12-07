import * as T from 'three';import assert from 'node:assert/strict';
import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
import {FULL_HZ,FULL_DURATION,FULL_SAMPLE_COUNT} from '../world/human-reference-full-v4-admin.js';
const p=createShellDance(T).createPair(),stats={samples:0,maxStep:0,maxNorm:0,maxBone:0,worstStep:null,jumpsOver30:0},Q=()=>new T.Quaternion(),prev={};
try{
 assert.equal(FULL_SAMPLE_COUNT,2101);
 const bones=()=>p.source.b.skeleton.bones;
 for(let i=0;i<FULL_SAMPLE_COUNT;i++){
  const a=p.source.apply(i/FULL_HZ,'v4sync'),r=p.source.b;
  assert(Number.isFinite(a.fullFrame));assert(r.skeleton.boneMatrices.every(Number.isFinite));
  for(const b of bones()){stats.maxNorm=Math.max(stats.maxNorm,Math.abs(b.quaternion.length()-1));stats.maxBone=Math.max(stats.maxBone,Math.abs(b.position.length()-r.rest[b.name].length()));if(prev[b.name]){const step=b.quaternion.angleTo(prev[b.name]);if(step>Math.PI/6)stats.jumpsOver30++;if(step>stats.maxStep){stats.maxStep=step;stats.worstStep={bone:b.name,frame:i,time:i/FULL_HZ,degrees:step*180/Math.PI};}}prev[b.name]=b.quaternion.clone();}
  stats.samples++;
 }
 assert(stats.maxNorm<1e-6);assert(stats.maxBone<.02);assert(stats.maxStep<Math.PI,'no exact 180deg frame flip');
 const snap=()=>bones().flatMap(b=>[...b.quaternion.toArray(),...b.position.toArray()]);
 for(const t of [0,5.25,6.55,8.2,12.45,13.85,14.65,16,17.35]){
  p.apply(t,'v4floor');const a=snap();const b=p.apply(t,'v4sync');const c=snap();assert(a.every((v,i)=>Math.abs(v-c[i])<1e-6));assert(b.low>=-1e-6);
 }
 p.apply(9.203,'v4sync');const a=snap();p.apply(1,'v2');p.apply(9.203,'v4sync');assert(a.every((v,i)=>Math.abs(v-snap()[i])<1e-7));
 assert.equal(p.apply(18,'v4sync').time,FULL_DURATION);console.log(JSON.stringify(stats));
}finally{p.dispose();}
