import assert from 'node:assert/strict';
import {T, make, get} from './neon-palm-meet-fixture.mjs';
import {createNeonBOpeningUpright} from '../world/neon-b-opening-upright.mjs';
import {createNeonBOpeningLegs} from '../world/neon-b-opening-legs.mjs';
for(const id of ['leni','felix','apprentice']){
 const r=await make('duet-b',id), ctl=createNeonBOpeningLegs(T,r),up=createNeonBOpeningUpright(T,r);
 const p=(k)=>get(r,k);
 const bend=s=>{const a=p('thigh'+s),b=p('shin'+s),c=p('foot'+s);return a.sub(b).angleTo(c.sub(b))*180/Math.PI;};
 const sample=()=>({hips:p('pelvis'),head:p('head'), feet:['L','R'].map(s=>[p('foot'+s),r.m['foot'+s].getWorldQuaternion(new T.Quaternion())]), bend:['L','R'].map(bend)});
 const at=t=>{up?.restore();ctl?.restore();r.read(t);up?.apply(t);const before=sample();up?.restore();ctl?.apply(t);up?.apply(t);return [before,sample()];};
 const intro=at(.75);let err=0,afterCut=0,rot=0,jump=0,side=0,last;
 for(let f=0;f<=124;f++){
 const [a,b]=at(f/60);
 const d=b.hips.clone().sub(a.hips);
 side=Math.max(side,Math.hypot(d.x,d.z));
 if(last!==undefined)jump=Math.max(jump,Math.abs(d.y-last));last=d.y;
 for(let i=0;i<2;i++){err=Math.max(err,a.feet[i][0].distanceTo(b.feet[i][0]));rot=Math.max(rot,a.feet[i][1].angleTo(b.feet[i][1]));}
 if(f/60>=1.39)afterCut=Math.max(afterCut,a.head.distanceTo(b.head),a.hips.distanceTo(b.hips));
 }
 const again=at(.75);
 const loop=again[1].head.distanceTo(intro[1].head);
 const row={id,err,rot,afterCut,jump,side,loop,atPoint75:intro.map(s=>s.bend),lift:intro[1].hips.y-intro[0].hips.y};
 assert.ok(err<1e-5&&rot<1e-5&&afterCut<1e-7&&side<1e-7&&loop<1e-7,row);
 console.log(JSON.stringify(row));
}
