// Offline inspection of actual skinned garment and body triangles.
// A bounded sampled edge/triangle intersection audit, not full collision detection.
// Never modifies the source mesh, material visibility, or animation.
export function createGarmentIntersectionAudit(T,mesh,wardrobe){
 const geo=mesh.geometry,materials=Array.isArray(mesh.material)?mesh.material:[mesh.material],index=geo.index;
 const bodyIds=new Set(materials.map((m,i)=>({m,i})).filter(({m})=>/^(body|skin|base.?body|素体|肌|身体|体)([ _.-].*)?$/i.test(m?.name?.trim()??'')).map(x=>x.i));
 const garments=new Set(wardrobe.parts.filter(p=>p.key==='top'||p.key==='bottom').flatMap(p=>p.materials));
 const garmentIds=new Set(materials.map((m,i)=>garments.has(m)?i:-1).filter(i=>i>=0));
 const vertex=i=>index?index.getX(i):i;
 function sample(ids,budget){
  const triangles=[];
  const groups=geo.groups.filter(g=>ids.has(g.materialIndex));
  const total=groups.reduce((n,g)=>n+Math.floor(g.count/3),0);
  const stride=Math.max(1,Math.ceil(total/budget));let n=0;
  for(const g of groups)for(let k=g.start;k+2<g.start+g.count;k+=3,n++)if(n%stride===0)triangles.push({ids:[vertex(k),vertex(k+1),vertex(k+2)],material:g.materialIndex});
  return triangles;
 }
 const body=sample(bodyIds,450),cloth=sample(garmentIds,100);
 const stats={available:!!(body.length&&cloth.length),bodyTriangles:body.length,garmentTriangles:cloth.length,frames:0,framesWithIntersections:0,maxIntersections:0,materialNames:materials.map(m=>m?.name??'')};
 const v=new T.Vector3(),ray=new T.Ray(),hit=new T.Vector3(),dir=new T.Vector3();
 function intersectsEdge(a,b,triangle){
  dir.copy(b).sub(a);const length=dir.length();if(length<1e-8)return false;
  ray.set(a,dir.multiplyScalar(1/length));
  const point=ray.intersectTriangle(...triangle,false,hit);
  if(!point)return false;
  const d=point.distanceTo(a);return d>1e-7&&d<length-1e-7;
 }
 function inspect(){
  if(!stats.available)return null;
  mesh.updateWorldMatrix(true,true);mesh.skeleton.update();
  const cache=new Map();
  const get=i=>{if(!cache.has(i)){mesh.getVertexPosition(i,v);cache.set(i,v.clone());}return cache.get(i);};
  const make=t=>{const points=t.ids.map(get);return {points,box:new T.Box3().setFromPoints(points)};};
  const skin=body.filter(t=>materials[t.material]?.visible!==false).map(make);
  const clothes=cloth.filter(t=>materials[t.material]?.visible!==false).map(make);
  let count=0;
  for(const c of clothes)for(const s of skin){
   if(!c.box.intersectsBox(s.box))continue;
   if([0,1,2].some(i=>intersectsEdge(c.points[i],c.points[(i+1)%3],s.points)||intersectsEdge(s.points[i],s.points[(i+1)%3],c.points)))count++;
  }
  stats.frames++;if(count)stats.framesWithIntersections++;
  stats.maxIntersections=Math.max(stats.maxIntersections,count);return count;
 }
 return {inspect,stats};
}
