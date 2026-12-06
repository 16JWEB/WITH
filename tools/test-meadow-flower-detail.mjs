import assert from 'node:assert/strict';
import * as T from 'three';
import {flowerDetailLevel,createFlowerDetailController} from '../world/meadow-static-batches-admin.js';
assert.equal(flowerDetailLevel(12),0);assert.equal(flowerDetailLevel(4),1);assert.equal(flowerDetailLevel(1),2);
assert.equal(flowerDetailLevel(2.5,2),2);assert.equal(flowerDetailLevel(3,2),1);assert.equal(flowerDetailLevel(6,1),1);assert.equal(flowerDetailLevel(7,1),0);assert.equal(flowerDetailLevel(Infinity,2),0);
const high=new T.SphereGeometry(1,16,12),material=new T.MeshStandardMaterial(),mesh=new T.InstancedMesh(high,material,3),dummy=new T.Object3D();
for(let i=0;i<3;i++){dummy.position.set(i*.3,0,0);dummy.scale.setScalar(.08);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color(0xffc8d8));}
mesh.computeBoundingSphere();mesh.receiveShadow=true;
const before=Array.from(mesh.instanceMatrix.array),colors=Array.from(mesh.instanceColor.array),sphere=mesh.boundingSphere.clone(),controller=createFlowerDetailController(T,high);
assert.ok(controller.register(mesh,.08));
const camera=new T.PerspectiveCamera(54,1.5,.1,480);
function at(z){camera.position.set(.3,0,z);camera.lookAt(.3,0,0);controller.update(camera,760);}
at(2);assert.equal(mesh.geometry,high);const full=mesh.geometry.index.count/3;
at(20);const medium=mesh.geometry.index.count/3;assert.ok(medium<full&&medium>36);
at(100);const far=mesh.geometry.index.count/3;assert.ok(far<medium);
at(2);assert.equal(mesh.geometry,high);assert.equal(mesh.material,material);assert.equal(mesh.count,3);assert.ok(mesh.receiveShadow);assert.ok(mesh.boundingSphere.equals(sphere));assert.deepEqual(Array.from(mesh.instanceMatrix.array),before);assert.deepEqual(Array.from(mesh.instanceColor.array),colors);
console.log(JSON.stringify({full,medium,far,nearRestored:true,transformsAndColorsExact:true}));

// Real Three.js cherry variant: distant triangles only; original mesh, flags,
// instance matrices and colors restored on approach. No character changes.
const {buildCentralTreeVariant}=await import('../world/meadow-layout-admin.js');
for(const compact of [false,true]){
 const tree=buildCentralTreeVariant(T,'cherry',{compact});
 const leaf=tree.children.find(m=>m.name==='Central cherry foliage cell');
 const original=leaf.geometry,count=leaf.count,material0=leaf.material,matrices=Array.from(leaf.instanceMatrix.array),tints=Array.from(leaf.instanceColor.array),bounds=leaf.boundingSphere.clone();
 const tris=g=>g.index.count/3;
 camera.position.set(0,6,10);camera.lookAt(0,6,0);tree.userData.updateFlowerDetail(camera,760);assert.equal(leaf.geometry,original);
 camera.position.set(0,6,300);camera.lookAt(0,6,0);tree.userData.updateFlowerDetail(camera,760);assert.ok(tris(leaf.geometry)<tris(original));
 camera.position.set(0,6,10);camera.lookAt(0,6,0);tree.userData.updateFlowerDetail(camera,760);assert.equal(leaf.geometry,original);
 assert.equal(leaf.count,count);assert.equal(leaf.material,material0);assert.ok(leaf.castShadow&&leaf.receiveShadow);assert.ok(leaf.boundingSphere.equals(bounds));assert.deepEqual(Array.from(leaf.instanceMatrix.array),matrices);assert.deepEqual(Array.from(leaf.instanceColor.array),tints);
}
console.log('central cherry distant detail and near recovery verified');
