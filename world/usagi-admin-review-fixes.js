// Administrator-only soft shoulder and full-character framing.
export function softenArmRoot(T,arm){
 const g=arm.skin.geometry,p=g.attributes.position;
 if(p.count!==777)throw Error('Unexpected V3 arm topology');
 // Extend the buried cap and widen the proximal shoulder, retaining all
 // indices, distal skin weights, bind matrices and original joint positions.
 p.setY(0,.095);
 for(let r=1;r<=10;r++){
  const u=r/10,w=1-u*u*(3-2*u),scale=1+.26*w;
  for(let j=0;j<=24;j++){const i=1+(r-1)*25+j;p.setXYZ(i,p.getX(i)*scale,p.getY(i)+.080*w,p.getZ(i)*scale);}
 }
 p.needsUpdate=true;g.computeVertexNormals();
 const n=g.attributes.normal;
 for(let r=1;r<32;r++){const i=1+(r-1)*25,j=i+24,q=new T.Vector3().fromBufferAttribute(n,i).add(new T.Vector3().fromBufferAttribute(n,j)).normalize();n.setXYZ(i,q.x,q.y,q.z);n.setXYZ(j,q.x,q.y,q.z);}
 n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
}
export function createDanceFraming(T,{rig,limbs,ears,camera,controls}){
 const points=[],v=new T.Vector3(),center=new T.Vector3(),offset=new T.Vector3(),box=new T.Box3(),last=new T.Vector3();
 // Conservative body bounds and real sampled limb surfaces. Ear tip and base
 // bounds include the long ears even when the body is lying on the floor.
 function gather(){
  rig.updateWorldMatrix(true,true);points.length=0;
  for(const x of [-1.04,1.04])for(const y of [.09,2.14])for(const z of [-.90,.93])points.push(new T.Vector3(x,y,z).applyMatrix4(rig.matrixWorld));
  for(const e of ears)for(const x of [-.21,.21])for(const y of [0,1.12])for(const z of [-.15,.15])points.push(new T.Vector3(x,y,z).applyMatrix4(e.matrixWorld));
  for(const l of limbs)for(const part of [l.arm,l.leg]){
   const s=part.skin,p=s.geometry.attributes.position;s.updateMatrixWorld(true);
   for(let i=0;i<p.count;i+=13)points.push(s.getVertexPosition(i,new T.Vector3()).applyMatrix4(s.matrixWorld));
   points.push(s.getVertexPosition(p.count-1,new T.Vector3()).applyMatrix4(s.matrixWorld));
  }
 }
 function update(){
  gather();box.setFromPoints(points);box.getCenter(center);
  offset.copy(camera.position).sub(controls.target);if(offset.lengthSq()<.001)offset.set(0,0,1);
  const halfV=camera.fov*Math.PI/360,halfH=Math.atan(Math.tan(halfV)*Math.max(.1,camera.aspect));
  let radius=0;for(const p of points)radius=Math.max(radius,p.distanceTo(center));
  const distance=(radius+.11)/Math.sin(Math.min(halfV,halfH));
  controls.target.copy(center);camera.position.copy(center).add(offset.setLength(Math.max(offset.length(),distance)));last.copy(center);
 }
 function report(){
  camera.updateMatrixWorld(true);let x=0,y=0;for(const p of points){v.copy(p).project(camera);x=Math.max(x,Math.abs(v.x));y=Math.max(y,Math.abs(v.y));}
  return {x,y,center:last.toArray(),points:points.length};
 }
 return {update,report};
}
