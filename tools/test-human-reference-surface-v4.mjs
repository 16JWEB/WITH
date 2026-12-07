import * as T from 'three';import assert from 'node:assert/strict';import {createShellDance} from '../world/human-shell-dance-v1-admin.js';
const p=createShellDance(T).createPair(),r=p.target.rig,mesh=p.target.mesh,g=mesh.geometry,attr=g.attributes.position,v=new T.Vector3(),edges=new Map(),positions=new Float32Array(attr.count*3),q=new T.Vector3();
for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);for(const [u,z] of [[a,b],[b,c],[c,a]]){const x=Math.min(u,z),y=Math.max(u,z),k=x+':'+y;if(edges.has(k))continue;const len=v.fromBufferAttribute(attr,x).distanceTo(q.fromBufferAttribute(attr,y));if(len>.004)edges.set(k,[x,y,len]);}}
const stats={samples:0,vertexSamples:0,minY:Infinity,maxLift:0,maxEdgeRatio:0,edgeWorst:null,maxPalmReach:0,maxPalmY:0,palmSamples:0,poseMsP95:0},times=[];
try{
 // Test every 120Hz frame of actual displayed skin, including new modes.
 for(let f=0;f<=2100;f++){const t=f/120,start=performance.now(),state=p.apply(t,'v4sync');times.push(performance.now()-start);stats.samples++;stats.maxLift=Math.max(stats.maxLift,Math.abs(state.lift));
 for(let i=0;i<attr.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);assert(Number.isFinite(v.x+v.y+v.z));v.toArray(positions,i*3);stats.minY=Math.min(stats.minY,v.y);stats.vertexSamples++;}
 // Edge stretch is a distortion proxy, not an intersection test.
 if(f%4===0||f>=1614)for(const [x,y,d] of edges.values()){const ratio=Math.hypot(positions[x*3]-positions[y*3],positions[x*3+1]-positions[y*3+1],positions[x*3+2]-positions[y*3+2])/d;if(ratio>stats.maxEdgeRatio){stats.maxEdgeRatio=ratio;stats.edgeWorst={frame:f,time:t,x,y};}}
 if(t>=13.65&&t<=14.1&&state.floor?.contacts)for(const c of state.floor.contacts){stats.palmSamples++;stats.maxPalmReach=Math.max(stats.maxPalmReach,c.reach);stats.maxPalmY=Math.max(stats.maxPalmY,Math.abs(c.wristY+state.lift-.035));}
 }
 times.sort((a,b)=>a-b);stats.poseMsP95=times[Math.floor(times.length*.95)];console.log('FULL SURFACE REVIEW '+JSON.stringify(stats));
 assert(stats.minY>=-1e-5,'visible mesh floor penetration');assert(stats.poseMsP95<150,'headless CPU pose budget');
 // Report rather than hide existing visual quality issues. Explicitly
 // block release of the final candidate if its mesh is grossly distorted.
 assert(stats.maxEdgeRatio<6,'gross skin edge stretch');
}finally{p.dispose();}
