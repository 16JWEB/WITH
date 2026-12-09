// JUNI V3 stage 2D: connect original body and face surfaces at the cervical region.
// Clip away both temporary end caps, then bridge their ordered edge loops.
// No overlapping cap, separate neck cylinder or legacy surface is used.
import {createJuniV3Body} from './juni-v3-anatomy-admin.mjs';
import {createJuniV3Head} from './juni-v3-face-hair-admin.mjs';
export function createJuniV3Joined(T){
 const head=createJuniV3Head(T),face=head.getObjectByName('juni-v3-face'),body=createJuniV3Body(T);
 const P=[],C=[],I=[],gray=new T.Color(0x9daab8),skin=new T.Color(0xd2a68e);
 function clip(g,offset,plane,keepBelow,isFace){
  const p=g.attributes.position,col=g.attributes.color,remap=new Map(),cuts=new Map(),ring=new Set();
  const pos=i=>[p.getX(i),p.getY(i)+offset,p.getZ(i)];
  function rgb(i){if(isFace)return [col.getX(i),col.getY(i),col.getZ(i)];const [x,y]=pos(i),t=T.MathUtils.smoothstep(y,1.495,1.525)*(1-T.MathUtils.smoothstep(Math.abs(x),.048,.070));const c=gray.clone().lerp(skin,t);return [c.r,c.g,c.b];}
  function emit(v,c){const i=P.length/3;P.push(...v);C.push(...c);return i;}
  const keep=i=>keepBelow?pos(i)[1]<plane:pos(i)[1]>plane;
  function vertex(i){if(!remap.has(i))remap.set(i,emit(pos(i),rgb(i)));return remap.get(i);}
  function cross(a,b){const key=Math.min(a,b)+':'+Math.max(a,b);if(cuts.has(key))return cuts.get(key);
   const u=pos(a),v=pos(b),t=(plane-u[1])/(v[1]-u[1]),ca=rgb(a),cb=rgb(b);
   const i=emit([T.MathUtils.lerp(u[0],v[0],t),plane,T.MathUtils.lerp(u[2],v[2],t)],ca.map((x,k)=>T.MathUtils.lerp(x,cb[k],t)));cuts.set(key,i);ring.add(i);return i;}
  for(let i=0;i<g.index.count;i+=3){const tri=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)],poly=[];
   for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3];if(keep(a))poly.push(vertex(a));if(keep(a)!==keep(b))poly.push(cross(a,b));}
   for(let j=1;j<poly.length-1;j++)I.push(poly[0],poly[j],poly[j+1]);
  }
  const loop=[...ring];if(loop.length<8)throw Error('Missing neck cut loop');
  const angle=i=>Math.atan2(P[i*3],P[i*3+2]);loop.sort((a,b)=>angle(a)-angle(b));
  // Verify angular order actually follows all boundary edges (rather than inventing a seam).
  const edges=new Map();for(let j=0;j<I.length;j+=3)for(let k=0;k<3;k++){const a=I[j+k],b=I[j+(k+1)%3];if(!ring.has(a)||!ring.has(b))continue;const key=Math.min(a,b)+':'+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);}
  for(let j=0;j<loop.length;j++){const a=loop[j],b=loop[(j+1)%loop.length];if(edges.get(Math.min(a,b)+':'+Math.max(a,b))!==1)throw Error('Neck loop is not an ordered boundary');}
  return loop;
 }
 const lo=clip(body,0,1.5427,true,false),hi=clip(face.geometry,head.position.y,1.5643,false,true);
 const angle=i=>Math.atan2(P[3*i],P[3*i+2]);
 function step(loop,j){return angle(loop[j%loop.length])+(j>=loop.length?Math.PI*2:0);}
 let a=0,b=0;const start=I.length;
 while(a<lo.length||b<hi.length){
  const l=lo[a%lo.length],h=hi[b%hi.length];
  if(b===hi.length||(a<lo.length&&step(lo,a+1)<=step(hi,b+1))){I.push(l,lo[(a+1)%lo.length],h);a++;}
  else{I.push(l,hi[(b+1)%hi.length],h);b++;}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();
 // The stitched rings have different tessellation densities. Blend their triangle-derived
 // normals into the same analytic elliptical neck normal, keeping the actual mesh watertight.
 const normals=g.attributes.normal,positions=g.attributes.position,radial=new T.Vector3(),n=new T.Vector3();
 for(let i=0;i<positions.count;i++){
  const y=positions.getY(i),x=positions.getX(i),z=positions.getZ(i);
  const w=T.MathUtils.smoothstep(y,1.527,1.543)*(1-T.MathUtils.smoothstep(y,1.5643,1.582));
  if(w<=0||Math.hypot(x,z)<.02)continue;
  const center=T.MathUtils.lerp(-.001,.001,T.MathUtils.smoothstep(y,1.527,1.582));
  radial.set(x/(.041*.041),0,(z-center)/(.041*.041)).normalize();
  n.fromBufferAttribute(normals,i).lerp(radial,w).normalize();normals.setXYZ(i,n.x,n.y,n.z);
 }
 normals.needsUpdate=true;g.computeBoundingSphere();
 const joined=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.73}));joined.name='juni-v3-joined-body-face';
 head.remove(face);face.geometry.dispose();face.material.dispose();body.dispose();
 const group=new T.Group();group.add(joined,head);group.userData={stage:'2E',neckBridge:{bodyRing:lo.length,faceRing:hi.length,triangles:(I.length-start)/3,lowerY:1.5427,upperY:1.5643}};return group;
}
