import assert from 'node:assert/strict';
import * as T from 'three';
import {partitionStaticInstances} from '../world/meadow-static-batches-admin.js';
import {centralTreePlan,buildCentralTreeVariant} from '../world/meadow-layout-admin.js';
const camera=new T.PerspectiveCamera(54,1.5,.1,480);camera.position.set(0,2,0);camera.lookAt(0,2,1);camera.updateMatrixWorld(true);
const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
const items=Array.from({length:1500},(_,i)=>[i%2?30:-30,1,i%5?20:-20,i]);
const cells=partitionStaticInstances(items,4,a=>a);assert.equal(cells.flat().length,items.length);assert.deepEqual(cells.flat().map(a=>a[3]).sort((a,b)=>a-b),items.map(a=>a[3]));
const geo=new T.SphereGeometry(1,16,12),mat=new T.MeshStandardMaterial(),dummy=new T.Object3D();
function batch(list){const m=new T.InstancedMesh(geo,mat,list.length);list.forEach((p,i)=>{dummy.position.set(p[0],p[1],p[2]);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.computeBoundingSphere();m.updateMatrixWorld(true);return m;}
const all=batch(items),split=cells.map(batch);assert.ok(frustum.intersectsObject(all));assert.ok(split.filter(m=>frustum.intersectsObject(m)).reduce((n,m)=>n+m.count,0)<all.count);
const matrix=new T.Matrix4(),color=new T.Color(),expect=new T.Object3D();
function key(m,c){return JSON.stringify([...m.elements].map(Math.fround).concat([c.r,c.g,c.b].map(Math.fround)));}
for(const compact of [false,true])for(const id of ['cherry','maple','ginkgo']){
 const plan=centralTreePlan(id,compact),root=buildCentralTreeVariant(T,id,{compact});
 const actual=[],expected=[];let chunks=0;
 root.traverse(o=>{if(o.isInstancedMesh){chunks++;assert.ok(o.castShadow&&o.receiveShadow);assert.ok(o.boundingSphere);for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);o.getColorAt(i,color);actual.push(key(matrix,color));}}});
 for(const l of plan.foliage){expect.position.set(l.x,l.y,l.z);expect.rotation.set(l.rx,l.ry,l.rz);expect.scale.setScalar(l.size);expect.updateMatrix();expected.push(key(expect.matrix,new T.Color(l.color)));}
 assert.deepEqual(actual.sort(),expected.sort());console.log(JSON.stringify({id,compact,instances:actual.length,chunks,exact:true}));
}
console.log('Spatial batches: instance conservation, frustum rejection, exact transforms/colors and shadows passed');
