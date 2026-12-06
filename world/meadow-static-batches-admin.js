// Static opaque instance partition: same transforms/colors/geometry, tighter frustum bounds.
// Coordinates are local to the common parent. No distance-based hiding or density change.
export function partitionStaticInstances(items,cell,position){
 if(!Number.isFinite(cell)||cell<=0)throw Error('invalid cell size');
 const groups=new Map();
 for(const item of items){const [x,y,z]=position(item);if(![x,y,z].every(Number.isFinite))throw Error('invalid instance position');
  const key=[Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell)].join(':');
  let group=groups.get(key);if(!group)groups.set(key,group=[]);group.push(item);
 }
 return [...groups.values()];
}

// Conservative projected radius of the largest instance in a batch. Use the
// nearest possible depth of the cell sphere, not the distance to its center.
export function flowerDetailLevel(radiusPixels,previous=0){
 if(!Number.isFinite(radiusPixels)||radiusPixels<0)return 0;
 if(previous===2&&radiusPixels<=2.6)return 2;
 if(radiusPixels<=2)return 2;
 if(previous>0&&radiusPixels<=6.5)return 1;
 return radiusPixels<=5?1:0;
}
export function createFlowerDetailController(T,high,{alternates=null,minDepth=0}={}){
 const levels=[high,...(alternates??[new T.SphereGeometry(1,10,8),new T.SphereGeometry(1,6,4)])],cells=[];
 const center=new T.Vector3(),view=new T.Vector3();
 function register(mesh,maxRadius){if(!mesh?.isInstancedMesh||mesh.geometry!==high||!Number.isFinite(maxRadius)||maxRadius<=0)return false;
  if(!mesh.boundingSphere)mesh.computeBoundingSphere();
  if(alternates){const bound=mesh.boundingSphere.clone();for(const geometry of alternates){mesh.geometry=geometry;mesh.computeBoundingSphere();bound.union(mesh.boundingSphere);}mesh.geometry=high;mesh.boundingSphere=bound;}
  cells.push({mesh,maxRadius,level:0});return true;
 }
 function update(camera,height){
  if(!camera?.isPerspectiveCamera||!Number.isFinite(height)||height<=0)return;
  camera.updateMatrixWorld(true);
  const focal=height*.5*camera.projectionMatrix.elements[5];
  for(const c of cells){const m=c.mesh,s=m.boundingSphere;m.updateWorldMatrix(true,false);
   center.copy(s.center).applyMatrix4(m.matrixWorld);view.copy(center).applyMatrix4(camera.matrixWorldInverse);
   const scale=m.matrixWorld.getMaxScaleOnAxis(),depth=-view.z-s.radius*scale;
   const px=depth>Math.max(camera.near,minDepth)?focal*c.maxRadius*scale/depth:Infinity;
   const next=flowerDetailLevel(px,c.level);if(next!==c.level){m.geometry=levels[next];c.level=next;}
  }
 }
 return {register,update};
}
