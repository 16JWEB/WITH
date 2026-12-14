import assert from 'node:assert/strict';
import * as T from 'three';
import {buildApprenticeVisual} from '../world/academy-apprentice-visual.mjs';
const room={root:new T.Group(),obstacles:[],academyInterior:true};
const {root,update}=buildApprenticeVisual(T,{room,x:4,z:-5});
assert.equal(root.position.x,4);assert.equal(root.position.z,-5);
assert.equal(room.obstacles.length,7);
let meshes=0,triangles=0;
room.root.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;const a=g.attributes.position;assert(a&&a.array.every(Number.isFinite));if(g.attributes.normal)assert(g.attributes.normal.array.every(Number.isFinite));triangles+=(g.index?.count??a.count)/3;}});
const reference={root:new T.Group(),obstacles:[],academyInterior:true};buildApprenticeVisual(T,{room:reference,x:4,z:-5,optimize:false});let referenceMeshes=0,referenceTriangles=0;reference.root.traverse(o=>{if(o.isMesh){referenceMeshes++;referenceTriangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
assert.equal(root.userData.visualBatch.before,referenceMeshes);assert.equal(root.userData.visualBatch.after,meshes);assert(meshes<120&&triangles<105000,JSON.stringify({meshes,triangles}));assert.equal(triangles,referenceTriangles);
for(const t of [0,.2,1,4,9]){update(t);room.root.updateMatrixWorld(true);room.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));}
console.log(JSON.stringify({meshes,triangles,frames:5,obstacles:room.obstacles.length,batch:root.userData.visualBatch}));
