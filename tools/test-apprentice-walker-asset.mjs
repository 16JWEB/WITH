import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
function readAsset(name){
 const bytes=gunzipSync(readFileSync(new URL("../world/assets/"+name,import.meta.url)));
 assert.equal(bytes.toString("ascii",0,4),"glTF");
 assert.equal(bytes.readUInt32LE(8),bytes.length);
 const jsonSize=bytes.readUInt32LE(12);
 return {doc:JSON.parse(bytes.toString("utf8",20,20+jsonSize)),binary:bytes.subarray(28+jsonSize)};
}
const old=readAsset("academy-apprentice-cotton-v1.glb.gz");
const next=readAsset("academy-apprentice-pixal-walker-v1.glb.gz");
assert.deepEqual(next.binary.subarray(0,old.binary.length),old.binary);
assert.deepEqual(next.doc.skins,old.doc.skins);
for(const [i,node] of old.doc.nodes.entries())if(![1,161,162,163].includes(i))assert.deepEqual(next.doc.nodes[i],node);
for(const [i,mesh] of old.doc.meshes.entries())assert.deepEqual(next.doc.meshes[i],mesh);
assert.equal(next.doc.nodes[161].mesh,undefined);
for(const side of ["L","R"]){
 const boot=next.doc.nodes.find(n=>n.name==="Pixal3D Walker "+side);
 assert.equal(boot.skin,1);
 const mesh=next.doc.meshes[boot.mesh].primitives[0];
 assert.equal(next.doc.accessors[mesh.indices].count,105000);
 for(const key of ["POSITION","NORMAL","TEXCOORD_0","JOINTS_0","WEIGHTS_0"])assert.ok(Number.isInteger(mesh.attributes[key]));
 const weights=next.doc.accessors[mesh.attributes.WEIGHTS_0],view=next.doc.bufferViews[weights.bufferView],offset=(view.byteOffset??0)+(weights.byteOffset??0);
 for(let i=0;i<weights.count;i++){
  const sum=[0,1,2,3].reduce((total,j)=>total+next.binary.readFloatLE(offset+i*16+j*4),0);
  assert.ok(Math.abs(sum-1)<1e-5);
 }
}
const body=next.doc.meshes[next.doc.nodes[1].mesh];
assert.equal(body.name,"Body.baked | Pixal3D footwear render mask");
console.log("PASS: original source binary, meshes, skin, all unrelated nodes and both weighted walker meshes");
const compressed=readAsset("academy-apprentice-pixal-walker-v2.glb.gz");
for(const key of ["nodes","meshes","skins","accessors","materials","samplers"])assert.deepEqual(compressed.doc[key],next.doc[key]);
const walker=next.doc.materials.at(-1);
const textureIndices=[walker.normalTexture.index,walker.pbrMetallicRoughness.baseColorTexture.index,walker.pbrMetallicRoughness.metallicRoughnessTexture.index];
const changedViews=new Set();
for(const index of textureIndices){
 const expected=next.doc.textures[index].source;
 assert.equal(compressed.doc.textures[index].extensions.EXT_texture_webp.source,expected);
 assert.equal(compressed.doc.images[expected].mimeType,"image/webp");
 changedViews.add(next.doc.images[expected].bufferView);
}
for(const [i,view] of next.doc.bufferViews.entries()){
 if(changedViews.has(i))continue;
 const updated=compressed.doc.bufferViews[i];
 assert.equal(updated.byteLength,view.byteLength);
 assert.deepEqual(compressed.binary.subarray(updated.byteOffset??0,(updated.byteOffset??0)+updated.byteLength),next.binary.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength));
}
assert.ok(compressed.doc.extensionsRequired.includes("EXT_texture_webp"));
assert.ok(compressed.binary.length<next.binary.length);
console.log("PASS: compressed boot textures exclusively; every other buffer view and mesh/skin/accessor/material preserved");
const optimized=readAsset("academy-apprentice-pixal-walker-v3.glb.gz");
for(const key of ["nodes","meshes","skins","images","textures","materials","samplers"])assert.deepEqual(optimized.doc[key],compressed.doc[key]);
const changedAccessors=new Set(),changedGeometryViews=new Set();
for(const side of ["L","R"]){
 const boot=optimized.doc.nodes.find(n=>n.name==="Pixal3D Walker "+side);
 const mesh=optimized.doc.meshes[boot.mesh].primitives[0];
 assert.equal(optimized.doc.accessors[mesh.indices].count,45000);
 for(const id of [mesh.indices,...Object.values(mesh.attributes)]){
  changedAccessors.add(id);
  changedGeometryViews.add(optimized.doc.accessors[id].bufferView);
 }
 const weights=optimized.doc.accessors[mesh.attributes.WEIGHTS_0],view=optimized.doc.bufferViews[weights.bufferView],offset=(view.byteOffset??0)+(weights.byteOffset??0);
 for(let i=0;i<weights.count;i++){
  const sum=[0,1,2,3].reduce((total,j)=>total+optimized.binary.readFloatLE(offset+i*16+j*4),0);
  assert.ok(Math.abs(sum-1)<1e-5);
 }
}
for(const [i,a] of compressed.doc.accessors.entries())if(!changedAccessors.has(i))assert.deepEqual(optimized.doc.accessors[i],a);
for(const [i,view] of compressed.doc.bufferViews.entries()){
 if(changedGeometryViews.has(i))continue;
 const updated=optimized.doc.bufferViews[i];
 assert.equal(updated.byteLength,view.byteLength);
 assert.deepEqual(optimized.binary.subarray(updated.byteOffset??0,(updated.byteOffset??0)+updated.byteLength),compressed.binary.subarray(view.byteOffset??0,(view.byteOffset??0)+view.byteLength));
}
assert.ok(optimized.binary.length<compressed.binary.length);
console.log("PASS: 30,000 boot triangles; existing textures, non-boot buffers, skeleton and materials identical");
const cleaned=readAsset("academy-apprentice-pixal-walker-v4.glb.gz");
assert.equal(cleaned.doc.meshes.length,optimized.doc.meshes.length-3);
assert.equal(cleaned.doc.nodes.length,optimized.doc.nodes.length-3);
assert.ok(!cleaned.doc.meshes.some(m=>/low-profile shoe shells|Custom slim ankle boot shaft/.test(m.name)));
assert.ok(cleaned.doc.meshes.some(m=>m.name==="Body.baked"));
const compSize={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4},typeSize={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
function assertSameAccessor(a,ai,b,bi){
 const aa=a.doc.accessors[ai],bb=b.doc.accessors[bi];
 assert.equal(aa.count,bb.count);assert.equal(aa.componentType,bb.componentType);assert.equal(aa.type,bb.type);
 const av=a.doc.bufferViews[aa.bufferView],bv=b.doc.bufferViews[bb.bufferView];
 const size=compSize[aa.componentType]*typeSize[aa.type];
 const ao=(av.byteOffset??0)+(aa.byteOffset??0),bo=(bv.byteOffset??0)+(bb.byteOffset??0);
 const as=av.byteStride??size,bs=bv.byteStride??size;
 if(as===size&&bs===size){
  assert.deepEqual(a.binary.subarray(ao,ao+aa.count*size),b.binary.subarray(bo,bo+bb.count*size));
 }else for(let i=0;i<aa.count;i++)assert.deepEqual(a.binary.subarray(ao+i*as,ao+i*as+size),b.binary.subarray(bo+i*bs,bo+i*bs+size));
}
for(const m of cleaned.doc.meshes){
 const prev=optimized.doc.meshes.find(o=>o.name===m.name);
 assert.ok(prev);assert.equal(prev.primitives.length,m.primitives.length);
 for(const [i,p] of m.primitives.entries()){
  const q=prev.primitives[i];assertSameAccessor(optimized,q.indices,cleaned,p.indices);
  for(const [attr,id] of Object.entries(p.attributes))assertSameAccessor(optimized,q.attributes[attr],cleaned,id);
  for(const [t,target] of (p.targets??[]).entries())for(const [attr,id] of Object.entries(target))assertSameAccessor(optimized,q.targets[t][attr],cleaned,id);
 }
}
for(const [i,skin] of cleaned.doc.skins.entries()){
 const oldSkin=optimized.doc.skins[i];
 assertSameAccessor(optimized,oldSkin.inverseBindMatrices,cleaned,skin.inverseBindMatrices);
 assert.deepEqual(skin.joints.map(id=>cleaned.doc.nodes[id].name),oldSkin.joints.map(id=>optimized.doc.nodes[id].name));
}
assert.ok(cleaned.binary.length<optimized.binary.length);
console.log("PASS: excluded retired footwear, all surviving mesh attributes and skin matrices byte-identical");
const packedBytes=gunzipSync(readFileSync(new URL("../world/assets/academy-apprentice-pixal-walker-v5.wpk.gz",import.meta.url)));
const {unpackApprenticeWalker}=await import("../world/apprentice-walker-unpack.mjs");
const unpacked=Buffer.from(unpackApprenticeWalker(packedBytes.buffer.slice(packedBytes.byteOffset,packedBytes.byteOffset+packedBytes.byteLength)));
const approvedBytes=gunzipSync(readFileSync(new URL("../world/assets/academy-apprentice-pixal-walker-v4.glb.gz",import.meta.url)));
assert.deepEqual(unpacked,approvedBytes);
assert.ok(readFileSync(new URL("../world/assets/academy-apprentice-pixal-walker-v5.wpk.gz",import.meta.url)).length<readFileSync(new URL("../world/assets/academy-apprentice-pixal-walker-v4.glb.gz",import.meta.url)).length);
console.log("PASS: mirrored and losslessly packed walker reconstructs complete approved GLB byte for byte");
