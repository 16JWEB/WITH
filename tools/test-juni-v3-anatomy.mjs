import * as T from 'three';
import assert from 'node:assert/strict';
import {buildJuniCage,subdivideJuni,createJuniV3Body} from '../world/juni-v3-anatomy-admin.mjs';
function topology(p,f){
 const e=new Map(),seen=new Set(),adj=p.map(()=>[]);let volume=0;
 for(const face of f){assert.equal(new Set(face).size,face.length);for(let j=0;j<face.length;j++){const a=face[j],b=face[(j+1)%face.length],k=Math.min(a,b)+':'+Math.max(a,b);seen.add(a);const signs=e.get(k)||[];signs.push(a<b?1:-1);e.set(k,signs);adj[a].push(b);adj[b].push(a);}
 const a=new T.Vector3(...p[face[0]]);for(let j=1;j<face.length-1;j++){const b=new T.Vector3(...p[face[j]]),c=new T.Vector3(...p[face[j+1]]);assert(b.clone().sub(a).cross(c.clone().sub(a)).length()>1e-10,'degenerate face');volume+=a.dot(b.cross(c))/6;}}
 assert.equal(seen.size,p.length);for(const s of e.values()){assert.equal(s.length,2,'closed edge');assert.equal(s[0]+s[1],0,'orientation');}const visited=new Set([0]),queue=[0];for(let i=0;i<queue.length;i++)for(const n of adj[queue[i]])if(!visited.has(n)){visited.add(n);queue.push(n);}assert.equal(visited.size,p.length,'one connected mesh');assert.equal(p.length-e.size+f.length,2,'genus-zero body');assert(volume>0,'outward volume');return {vertices:p.length,faces:f.length,edges:e.size,volume};
}
// Verify reflected vertex correspondence rather than only bounding-box symmetry.
function mirrorCheck(p){
 const key=(x,y,z)=>[x,y,z].map(v=>Math.round(v*1e5)).join(':');
 const lookup=new Set(p.map(([x,y,z])=>key(x,y,z)));
 let missing=0;for(const [x,y,z] of p)if(!lookup.has(key(-x,y,z)))missing++;
 assert.equal(missing,0,'reflected body geometry');
}
let cage=buildJuniCage();mirrorCheck(cage.positions);const reports=[];for(let level=0;level<=2;level++){reports.push({level,...topology(cage.positions,cage.faces)});if(level<2)cage=subdivideJuni(cage);}
const g=createJuniV3Body(T);// Detect the shoulder saddle seen in stage C via cross-sectional silhouette.
const silhouette=[];
for(const x of [.09,.12,.15,.18,.21,.24,.27,.30]){
 const p=g.attributes.position;let top=-Infinity;
 for(let i=0;i<p.count;i++)if(Math.abs(Math.abs(p.getX(i))-x)<.015)top=Math.max(top,p.getY(i));
 assert(Number.isFinite(top),'shoulder silhouette sample');silhouette.push({x,top});
}
let saddle=0;for(let i=0;i<silhouette.length;i++)for(let j=i+1;j<silhouette.length;j++)saddle=Math.max(saddle,silhouette[j].top-silhouette[i].top);
console.log(JSON.stringify({shoulderSilhouette:silhouette,maxOutwardRise:saddle,criterionMet:saddle<=.012}));
assert(saddle<=.012,'shoulder upper contour rises again by more than 12 mm');
// Check the hip/thigh outer envelope and posterior depth independently.
const hipProfile=[];
for(const y of [.70,.73,.76,.79,.82,.85,.88,.91,.94]){
 const p=g.attributes.position;let outer=-Infinity,posterior=Infinity;
 for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-y)<.015){
  outer=Math.max(outer,Math.abs(p.getX(i)));posterior=Math.min(posterior,p.getZ(i));
 }
 assert(Number.isFinite(outer)&&Number.isFinite(posterior),'hip profile sample');
 hipProfile.push({y,outer,posterior});
}
// Moving from the upper thigh toward the hip, prevent a sharp inward waist-like notch.
let inwardNotch=0,outerKink=0,posteriorKink=0;
for(let i=0;i<5;i++)inwardNotch=Math.max(inwardNotch,hipProfile[i].outer-hipProfile[i+1].outer);
for(let i=1;i<hipProfile.length-1;i++){
 const a=hipProfile[i-1],b=hipProfile[i],c=hipProfile[i+1];
 outerKink=Math.max(outerKink,Math.abs(a.outer-2*b.outer+c.outer));
 posteriorKink=Math.max(posteriorKink,Math.abs(a.posterior-2*b.posterior+c.posterior));
}
console.log(JSON.stringify({hipProfile,inwardNotch,outerKink,posteriorKink}));
assert(inwardNotch<=.008,'hip-to-thigh outer contour notch exceeds 8 mm');
assert(outerKink<=.015&&posteriorKink<=.020,'abrupt hip contour change');
g.computeBoundingBox();const b=g.boundingBox;assert(g.index.count/3<40000,'triangle budget');assert(b.min.y>=0&&b.max.y<1.56);assert(b.max.x>.70&&b.min.x<-.70);assert(Math.abs(b.max.x+b.min.x)<.005);for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),'finite attributes');console.log(JSON.stringify({reports,triangles:g.index.count/3,bounds:{min:b.min.toArray(),max:b.max.toArray()},note:'Topology only; visual anatomy and skinning not certified'},null,2));g.dispose();
