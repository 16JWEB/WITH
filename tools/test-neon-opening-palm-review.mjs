import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {T, make} from './neon-palm-meet-fixture.mjs';
import {createDuetPose,loadDuetMotion} from '../world/duet-motion-admin.mjs';
import {withNeonOpeningAndPalms,neonOpenReachWeight,neonPlantedOpeningWeight,NEON_FIRST_LEAN_SECONDS} from '../world/neon-opening-palm-review.mjs';
const deg=r=>r*180/Math.PI;
globalThis.fetch=async path=>{const u=new URL(path);u.search='';try{return new Response(await fs.readFile(u));}catch{return new Response(null,{status:404});}};
const originals=await Promise.all(['duet-a','duet-b'].map(loadDuetMotion));
for(const [i,id] of ['duet-a','duet-b'].entries()){
 const o=originals[i],nr=withNeonOpeningAndPalms(id,o,originals[0]);let changed=0;
 for(let f=0;f<o.count;f++){
  if((i&&neonPlantedOpeningWeight(f/60)>0)||neonOpenReachWeight(f/60)>0){changed++;continue;}
  assert.deepEqual(nr.positions.subarray(f*210,f*210+210),o.positions.subarray(f*210,f*210+210),id+' side effect at frame '+f);
 }
 assert.deepEqual(nr.support.slice(117*3),o.support.slice(117*3));assert(changed>0);
}
const sourceA=originals[0],sourceB=originals[1],draftB=withNeonOpeningAndPalms('duet-b',sourceB,sourceA);
const roll=(clip,i)=>{
 const d=(j,k)=>clip.positions[i*210+j*3+k];
 const p=k=>d(5,k)+d(6,k)-d(9,k)-d(10,k);
 return deg(Math.atan2(p(0),p(1)));
};
const stand0=roll(draftB,0);
const hold=Math.round(NEON_FIRST_LEAN_SECONDS*60);
for(let f=0;f<=hold;f++)assert(Math.abs(roll(draftB,f)-stand0)<.03,'B leaned early at '+f);
const first=(v)=>Array.from({length:30},(_,i)=>i+90).find(i=>Math.abs(roll(v,i)-roll(v,0))>=3);
const aBeat=first(sourceA),bBeat=first(draftB);
assert(aBeat===bBeat,'Sustained accent misaligned '+aBeat+' vs '+bBeat);
assert(roll(draftB,bBeat)<stand0,'B must lean left');
console.log(JSON.stringify({aBeat,bBeat,before:hold/60,deltaMs:Math.abs(aBeat-bBeat)*1000/60}));
async function pose(id,characterId,neonPolish){
 const r=await make(id,characterId);
 const p=await createDuetPose(T,{id,original:r.original,characterId,neonPolish,groundHeightAt:()=>0});
 const vec=k=>r.m[k].getWorldPosition(new T.Vector3());
 const map=()=>Object.fromEntries(Object.entries(r.m).map(([k,b])=>[k,b.quaternion.clone()]));
 const arm=s=>{const a=vec('upperArm'+s),b=vec('lowerArm'+s),c=vec('hand'+s);
  return [deg(b.clone().sub(a).angleTo(c.clone().sub(b))),vec('Middle3'+s).sub(vec('Middle1'+s)).normalize().y,vec('hand'+s).distanceTo(vec('chest'))];};
 return {p,vec,map,arm};
}
const compare=(a,b)=>Math.max(...Object.keys(a).map(k=>a[k].angleTo(b[k])));
for(const characterId of ['leni','felix','apprentice']){
 const [a,b,x,y]=await Promise.all([pose('duet-a',characterId,true),pose('duet-b',characterId,true),pose('duet-a',characterId,false),pose('duet-b',characterId,false)]);
 a.p.apply(0);b.p.apply(0);
 const opening=deg(compare(a.map(),b.map()));
 const stageDepth=Math.abs(a.vec('pelvis').z-b.vec('pelvis').z);
 assert(opening<.04,characterId+' pose mismatch: '+opening);
 assert(stageDepth>.50,characterId+' collapsed A/B spacing');
 for(const t of [2,4,14,15.2,16.25,17.15,19.45,24.7]){
  a.p.apply(t);b.p.apply(t);x.p.apply(t);y.p.apply(t);
  assert(deg(compare(a.map(),x.map()))<.12,characterId+' A leak '+t);
  assert(deg(compare(b.map(),y.map()))<.5,characterId+' B leak '+t+' '+JSON.stringify(Object.keys(b.map()).map(k=>[k,deg(b.map()[k].angleTo(y.map()[k]))]).filter(k=>k[1]>.001)));
 }
 const reports=[];
 for(const [before,after,s] of [[x,a,'L'],[y,b,'R']]){
  before.p.apply(15.9166666667);after.p.apply(15.9166666667);
  const u=before.arm(s),v=after.arm(s);reports.push({old:u,candidate:v});
  console.log(JSON.stringify({characterId,s,before:u,after:v}));
  assert(v[0]<u[0]-10,characterId+' elbow did not open');
  assert(v[1]>.55,characterId+' fingertips not pointing up');
  assert(v[2]>.16,characterId+' hand near own torso');
 }
 console.log(JSON.stringify({characterId,opening,stageDepth,reports}));
 for(const r of [a,b,x,y])r.p.dispose();
}
