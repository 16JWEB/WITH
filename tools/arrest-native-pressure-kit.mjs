// Load static bind geometry and split the lower visible shoe at its geometric
// toe/heel pivot. Y result refers to actual skinned vertices, not ankle proxies.
export function createPivotReader(T,mesh,legs,toes){
 const V=()=>new T.Vector3();
 const p=mesh.geometry.attributes.position, v=V(), rigScale=mesh.getWorldScale(V()).y;
 const feet=legs.map((c,i)=>{
  const ankle=c[2].getWorldPosition(V()),fwd=toes[i].getWorldPosition(V()).sub(ankle);
  fwd.y=0;fwd.normalize();
  return {ankle,fwd,rows:[[],[]]};
 });
 let lo=Infinity;for(let i=0;i<p.count;i++){mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);lo=Math.min(lo,v.y);}
 const cut=lo+.10;
 for(let i=0;i<p.count;i++){
  mesh.getVertexPosition(i,v).applyMatrix4(mesh.matrixWorld);
  if(v.y>cut)continue;
  const d=feet.map(o=>(v.x-o.ankle.x)**2+(v.z-o.ankle.z)**2), side=d[0]<d[1]?0:1;
  const r=feet[side],proj=v.clone().sub(r.ankle).dot(r.fwd);
  r.rows[proj>rigScale*.03?0:1].push([i,v.y]);
 }
 const samples=feet.map(f=>f.rows.map(a=>a.sort((l,r)=>l[1]-r[1]).filter((v,i)=>i<42||i%Math.max(1,Math.floor(a.length/120))===0).map(r=>r[0])));
 if(samples.flat().some(x=>x.length===0))throw Error('Incomplete native heel/toe mask');
 const read=i=>{
  if(mesh.bindMode===T.AttachedBindMode)mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert();
  return samples[i].map(ids=>{let y=Infinity;for(const id of ids){mesh.getVertexPosition(id,v).applyMatrix4(mesh.matrixWorld);y=Math.min(y,v.y);}return y;});
 };
 function stable(i){
  if(mesh.bindMode===T.AttachedBindMode)mesh.bindMatrixInverse.copy(mesh.matrixWorld).invert();
  return samples[i].map(ids=>{
   const q=V(),a=ids.slice(0,8);
   for(const id of a){mesh.getVertexPosition(id,v).applyMatrix4(mesh.matrixWorld);q.add(v);}
   return q.multiplyScalar(1/a.length).toArray();
  });
 }
 return {read,stable,samples:samples.map(s=>s.map(a=>a.length))};
}
function applyPitch(T,mesh,feet,reader,src,amount,only=null){
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),clamp=T.MathUtils.clamp;
 const profile=[];
 for(let j=0;j<feet.length;j++){
  const [ankle,toe]=feet[j], [toeY,heelY]=src[j], low=Math.min(toeY,heelY);
  if(amount<=0||only!==null&&only!==j||low>=.01||Math.min(...src.flat())>.02){profile.push({mode:'swing',angle:0});continue;}
  const desired=clamp((heelY-toeY)*1.55,-.065,.065);
  const q=ankle.getWorldQuaternion(Q()), base=ankle.quaternion.clone();
  const dir=toe.getWorldPosition(V()).sub(ankle.getWorldPosition(V()));dir.y=0;dir.normalize();
  const axis=V().set(0,1,0).cross(dir).normalize();
  const apply=x=>{ankle.quaternion.copy(ankle.parent.getWorldQuaternion(Q()).invert().multiply(Q().setFromAxisAngle(axis,x)).multiply(q));ankle.updateWorldMatrix(false,true);mesh.skeleton.update();};
  const d0=reader.read(j),y0=d0[1]-d0[0];
  apply(.05);
  const d1=reader.read(j), derivative=(d1[1]-d1[0]-y0)/.05;
  ankle.quaternion.copy(base);ankle.updateWorldMatrix(false,true);
  const deg=Math.abs(derivative)>.03?clamp((desired-y0)/derivative,-.16,.16)*amount:0;
  if(deg)apply(deg);
  const d=reader.read(j);
  profile.push({angle:deg,mode:heelY-toeY>.018?'toe':toeY-heelY>.018?'heel':'flat',sourceDifference:desired,nativeDifference:d[1]-d[0]});
 }
 return profile;
}
export function pitchAtActualContact(T,o,src,amount,only=null){
 const original=[o.pivot.stable(0),o.pivot.stable(1)];
 const pivots=applyPitch(T,o.mesh,o.feet,o.pivot,src,amount,only);
 o.channels.roles=pivots.map(x=>x.mode);
 const footPlane=pivots.map(({mode},i)=>{
  if(mode==='swing'||mode==='flat')return [0,0];
  const k=mode==='toe'?0:1,p0=original[i][k],p1=o.pivot.stable(i)[k];
  return [p0[0]-p1[0],p0[2]-p1[2]];
 });
 return {pivots,footPlane};
}
