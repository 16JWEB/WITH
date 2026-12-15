import assert from 'node:assert/strict';
import * as T from 'three';
import {createRoyalFanContinuousLeaf} from '../world/royal-fan-continuous-leaf.mjs';
const report=[];
for(const compact of [true,false]){
 const ribs=compact?18:22,spread=2.57610597594363,radius=.39,innerRadius=.105,root=new T.Group();
 const fan=createRoyalFanContinuousLeaf(T,{root,material:new T.MeshBasicMaterial(),ribs,compact,spread,radius,innerRadius});
 assert.equal(root.children.length,1);
 const {geometry:g}=fan.mesh,{columns,rings,columnsPerPleat:n}=fan,p=g.attributes.position,edges=new Map(),indices=Array.from(g.index.array),uv=Array.from(g.attributes.uv.array);
 const edge=(a,b)=>{const key=a<b?a+':'+b:b+':'+a;edges.set(key,(edges.get(key)??0)+1);};
 for(let i=0;i<indices.length;i+=3){const [a,b,c]=indices.slice(i,i+3);edge(a,b);edge(b,c);edge(c,a);}
 assert([...edges.values()].every(n=>n===1||n===2));
 assert.equal([...edges.values()].filter(n=>n===1).length,2*(columns-1)+2*rings);
 assert.equal(p.count-edges.size+indices.length/3,1,'single cloth topology, no holes or disconnected overlapping panels');
 let minArea=Infinity,maxRailError=0,maxClosedWidth=0,minZ=Infinity,maxZ=-Infinity;
 for(let frame=0;frame<=200;frame++){
  const f=frame<100?frame/100:(200-frame)/100;fan.setOpen(f);
  for(let j=0;j<=rings;j++){
   const rad=fan.radialAt(j);
   // In the unrolled (arc length, depth) plane unique rail progress
   // proves adjacent folds do not cross or lie coplanar over another.
   let prev=-Infinity;
   const arc=fan.ribAngle(f,1)*rad-fan.ribAngle(f,0)*rad,pitch=fan.railDepth(1)-fan.railDepth(0);
   for(let i=0;i<columns;i++){
    const at=j*columns+i,x=p.getX(at),y=p.getY(at),z=p.getZ(at),s=Math.atan2(x,y)*rad;
    const monotonic=s*arc+z*pitch;
    assert(monotonic>prev+1e-9);prev=monotonic;
    if(f===0){maxClosedWidth=Math.max(maxClosedWidth,Math.abs(x));minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);}
    if(i%n===0){const k=i/n,a=fan.ribAngle(f,k);
     maxRailError=Math.max(maxRailError,Math.hypot(x-Math.sin(a)*rad,y-Math.cos(a)*rad,z-fan.railDepth(k)));}
   }
  }
  const a=new T.Vector3(),b=a.clone(),c=a.clone();
  for(let i=0;i<indices.length;i+=3){
   a.fromBufferAttribute(p,indices[i]);b.fromBufferAttribute(p,indices[i+1]);c.fromBufferAttribute(p,indices[i+2]);
   minArea=Math.min(minArea,b.sub(a).cross(c.sub(a)).length()*.5);
  }
 }
 fan.setOpen(1);
 const depthAt=j=>{
  const row=j*columns,mid=n/2,t=fan.acrossAt(mid);
  return p.getZ(row+mid)-(p.getZ(row)+(p.getZ(row+n)-p.getZ(row))*t);
 };
 // In unrolled cross-section at each rib interval, verify both slopes are
 // straight and meet at the midpoint, not a rounded bulge.
 for(const f of [.14,.5,.83,1]){
  fan.setOpen(f);
  for(let j=0;j<=rings;j++){
   for(let k=0;k<ribs;k++){
    const row=j*columns+k*n,z0=p.getZ(row),z1=p.getZ(row+n);
    const depth=i=>p.getZ(row+i)-(z0+(z1-z0)*fan.acrossAt(i));
    const crest=depth(n/2);
    assert(crest>0);
    for(let i=1;i<n;i++)assert(Math.abs(depth(i)-crest*(1-Math.abs(2*fan.acrossAt(i)-1)))<1e-7,'rounded rib interval');
   }
  }
 }
 fan.setOpen(1);
 assert.ok(depthAt(rings-2)>.0068,'main leaf full-open crease depth '+depthAt(rings-2));
 assert.ok(depthAt(rings)<.0021,'outer binding remains smooth '+depthAt(rings));
 assert.deepEqual(Array.from(g.index.array),indices);assert.deepEqual(Array.from(g.attributes.uv.array),uv);
 assert.ok(maxRailError<5e-8&&minArea>5e-6,maxRailError+' / '+minArea);
 // Folded packet sits inside the two independent lacquer guards.
 assert.ok(maxClosedWidth<.024&&maxZ-minZ<=ribs*.0025+.002,JSON.stringify({maxClosedWidth,maxZ,minZ,ribs}));
 report.push({compact,clothDraws:1,vertices:p.count,triangles:indices.length/3,minArea,maxRailError,maxClosedWidth,stackDepth:maxZ-minZ});
}
console.log(JSON.stringify(report,null,2));

