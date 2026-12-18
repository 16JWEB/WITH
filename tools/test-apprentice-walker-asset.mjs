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
