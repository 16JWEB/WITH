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
