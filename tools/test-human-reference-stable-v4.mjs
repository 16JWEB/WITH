import * as T from 'three';import assert from 'node:assert/strict';import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig,prev={},stats={samples:0,maxStep:0,worst:null,jumpsOver30:0,maxLift:0,maxReach:0,maxPalmY:0,minY:Infinity};
try{
 for(let f=0;f<=2100;f++){
 const t=f/120,a=p.apply(t,'v5stable');stats.samples++;stats.minY=Math.min(stats.minY,a.low);stats.maxLift=Math.max(stats.maxLift,Math.abs(a.lift));
 for(const b of r.skeleton.bones){assert(Number.isFinite(b.quaternion.length()));if(prev[b.name]){const step=b.quaternion.angleTo(prev[b.name])*180/Math.PI;if(step>30)stats.jumpsOver30++;if(step>stats.maxStep){stats.maxStep=step;stats.worst={bone:b.name,t};}}prev[b.name]=b.quaternion.clone();}
 if(t>=13.65&&t<=14.1&&a.floor?.contacts)for(const c of a.floor.contacts){stats.maxReach=Math.max(stats.maxReach,c.reach);const hand=r.bones['hand'+c.side].getWorldPosition(new T.Vector3());stats.maxPalmY=Math.max(stats.maxPalmY,Math.abs(hand.y-.035));}
 }
 console.log('V5 STABLE REVIEW '+JSON.stringify(stats));
 assert(stats.maxStep<30,'no large instantaneous rotation');assert(stats.minY>=-1e-5);assert(stats.maxReach<.20813084070312238,'reach improved');assert(stats.maxPalmY<.37243851528120997,'displayed palm height improved');assert(stats.maxLift<=.33981356842668764+.025,'bounded ground correction');
 const snap=()=>r.skeleton.bones.flatMap(b=>b.quaternion.toArray());p.apply(13.85,'v5stable');const a=snap();p.apply(5,'v2');p.apply(13.85,'v5stable');assert(a.every((x,i)=>Math.abs(x-snap()[i])<1e-6));
}finally{p.dispose();}
