import {loadPair,pairs,T,get} from './neon-palm-meet-fixture.mjs';
import {bindNeonPalmTouch} from '../world/neon-palm-touch.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const V=()=>new T.Vector3();
const sides=['L','R'];
const Q=()=>new T.Quaternion();
const scale=r=>['upperArm','lowerArm','hand'].map(k=>get(r,k+(r.id==='duet-a'?'L':'R')));
const XYZ=(r)=>{
 const s=r.id==='duet-a'?'L':'R', h=get(r,'hand'+s),i=get(r,'Index1'+s),m=get(r,'Middle1'+s),p=get(r,'Pinky1'+s);
 const normal=i.clone().sub(p).normalize().cross(m.clone().sub(h).normalize()).normalize().multiplyScalar(s==='L'?1:-1);
 const palm=i.add(m).add(p).multiplyScalar(.2).addScaledVector(h,.4).addScaledVector(normal,.008);
 const joints=scale(r);
 return {palm,normal,hip:get(r,'pelvis'),head:get(r,'head'),
    wrist:h,reach:joints[0].distanceTo(joints[2])/(joints[0].distanceTo(joints[1])+joints[1].distanceTo(joints[2])),
    feet:sides.map(s=>get(r,'foot'+s)),orientation:sides.map(s=>r.m['foot'+s].getWorldQuaternion(Q())),
    legs:sides.map(s=>{
      const a=get(r,'thigh'+s),b=get(r,'shin'+s),c=get(r,'foot'+s);
      return {a,b,length:[a.distanceTo(b),b.distanceTo(c)],bend:Math.PI-a.clone().sub(b).angleTo(c.clone().sub(b))};
    })
 };
};
const out=[];
for(const chars of [['leni','leni'],['felix','felix'],...pairs]){
 const rs=await loadPair(chars),audit=[],supports=await Promise.all(['a','b'].map(s=>fs.readFile(new URL('../world/assets/motion/duet-'+s+'-walkoff-023-support.bin',import.meta.url))));
 const apply=bindNeonPalmTouch(T,rs[0],rs[1],{stageYaw:0});
 let last=null,lastPalms=null,lastBasePalms=null;
 for(let f=925;f<=994;f++){
  const t=f/60;rs.forEach(r=>r.read(t));const before=rs.map(XYZ);
  const ok=apply(t),after=rs.map(XYZ);
  const foot=after.map((r,i)=>r.feet.map((p,j)=>p.clone().sub(before[i].feet[j])));
  const declaredWorldHandContact=ok&&after[0].palm.distanceTo(after[1].palm)<.04;
  const stats={f,t,ok,declaredWorldHandContact,gap:[before[0].palm.distanceTo(before[1].palm),after[0].palm.distanceTo(after[1].palm)],
    wristGap:after[0].wrist.distanceTo(after[1].wrist),hip:after.map((r,i)=>r.hip.distanceTo(before[i].hip)),
    normalOpposition:after[0].normal.dot(after[1].normal),reach:after.map(r=>r.reach),
    footY:Math.max(...foot.flat().map(p=>Math.abs(p.y))),fixedFoot:Math.max(foot[0][1].length(),foot[1][0].length()),
    shoeQuaternion:Math.max(...after.flatMap((r,i)=>r.orientation.map((q,j)=>q.angleTo(before[i].orientation[j])))),
    maxBone:Math.max(...after.flatMap((r,i)=>r.legs.flatMap((l,j)=>l.length.map((v,k)=>Math.abs(v-before[i].legs[j].length[k]))))),
    addedStrongSlide:last?Math.max(0,...foot.flatMap((v,i)=>v.map((p,j)=>Math.min(supports[i][8+(f-1)*3+j],supports[i][8+f*3+j])>=179?p.distanceTo(last[i][j]):0))):0};
  stats.afterHipGap=after[0].hip.distanceTo(after[1].hip);stats.basePalmStep=lastBasePalms?Math.max(...before.map((a,i)=>a.palm.distanceTo(lastBasePalms[i]))):0;lastBasePalms=before.map(a=>a.palm);stats.maxPalmStep=lastPalms?Math.max(...after.map((a,i)=>a.palm.distanceTo(lastPalms[i]))):0;lastPalms=after.map(a=>a.palm);last=foot;audit.push(stats);
 }
 out.push({chars,contact:audit.filter(x=>x.declaredWorldHandContact),min:audit.reduce((best,x)=>x.gap[1]<best.gap[1]?x:best),frames:audit});
}
console.log(JSON.stringify(out,null,2));
