import * as T from 'three';
import assert from 'node:assert/strict';
import {createJuniV3Joined} from '../world/juni-v3-joined-admin.mjs';
const r=createJuniV3Joined(T),g=r.getObjectByName('juni-v3-joined-body-face').geometry,p=g.attributes.position,edges=new Map(),adj=p.array.length/3;
const parent=Array.from({length:adj},(_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};let minArea=Infinity;
for(let i=0;i<g.index.count;i+=3){
 const t=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];
 const [a,b,c]=t.map(j=>new T.Vector3().fromBufferAttribute(p,j));
 const area=b.sub(a).cross(c.sub(a)).length()/2;minArea=Math.min(minArea,area);assert(area>1e-13,'nonzero triangle area');
 for(let j=0;j<3;j++){const u=t[j],v=t[(j+1)%3],k=Math.min(u,v)+':'+Math.max(u,v),e=edges.get(k)||[0,0];e[0]++;e[1]+=u<v?1:-1;edges.set(k,e);parent[find(u)]=find(v);}
}
let boundary=0,orientationErrors=0;for(const [n,w] of edges.values()){if(n!==2)boundary++;if(w!==0)orientationErrors++;}
const components=new Set(parent.map((_,i)=>find(i))).size;
assert.equal(boundary,0,'closed joined neck surface');assert.equal(orientationErrors,0,'consistent winding');assert.equal(components,1,'one connected body and face');assert.equal(p.count-edges.size+g.index.count/3,2,'closed genus zero');
assert(g.attributes.normal.array.every(Number.isFinite));assert(g.attributes.color.array.every(Number.isFinite));assert(!r.getObjectByName('juni-v3-face'),'separate overlapping face removed');
let triangles=0,calls=0;r.traverse(o=>{if(o.isMesh){triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;calls++;}});
assert(triangles<65000&&calls<40);console.log(JSON.stringify({components,boundary,orientationErrors,minArea,triangles,calls,...r.userData.neckBridge}));
