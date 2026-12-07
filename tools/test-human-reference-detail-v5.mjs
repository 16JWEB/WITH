import * as T from 'three';import assert from 'node:assert/strict';import {createShellDance} from '../world/human-shell-dance-v1-admin.js';import {ACCENTS,accentTime} from '../world/human-reference-detail-v5-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig,prev={},stats={samples:0,maxStep:0,minY:Infinity,applied:0,gapBefore:0,gapAfter:0,maxLift:0};
try{
 for(const a of ACCENTS)assert(Math.abs(accentTime(a.transient)-a.authored)<1e-9);
 let last=-1;for(let i=0;i<=2100;i++){const t=i/120,z=accentTime(t);assert(z>last);last=z;}
 for(let i=0;i<=2100;i++){
 const t=i/120,a=p.apply(t,'v5detail');stats.samples++;stats.minY=Math.min(stats.minY,a.low);stats.maxLift=Math.max(stats.maxLift,Math.abs(a.lift));
 for(const b of r.skeleton.bones){assert(Number.isFinite(b.quaternion.length()));if(prev[b.name])stats.maxStep=Math.max(stats.maxStep,b.quaternion.angleTo(prev[b.name])*180/Math.PI);prev[b.name]=b.quaternion.clone();}
 if(a.contact){assert(a.contact.palmVertices.L>0&&a.contact.palmVertices.R>0);for(const c of a.contact.results){assert(c.after<=c.before+1e-6);stats.applied+=Number(c.applied);stats.gapBefore+=Math.max(0,c.before);stats.gapAfter+=Math.max(0,c.after);}}
 }
 console.log('V5 DETAIL REVIEW '+JSON.stringify(stats));
 assert(stats.minY>=-1e-5);assert(stats.maxStep<30);assert(stats.applied>10);assert(stats.gapAfter<stats.gapBefore);assert(stats.maxLift<.365);
 const snap=()=>r.skeleton.bones.flatMap(b=>b.quaternion.toArray());p.apply(13.85,'v5detail');const a=snap();p.apply(5,'v2');p.apply(13.85,'v5detail');assert(a.every((x,i)=>Math.abs(x-snap()[i])<1e-6));
}finally{p.dispose();}
