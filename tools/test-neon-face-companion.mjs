import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import zlib from 'node:zlib';
import {bindNeonFaceCompanion,neonFaceWeights} from '../world/neon-face-companion.mjs';
import {NEON_FACE_DATA} from '../world/neon-face-companion-data.mjs';
import {unpackApprenticeWalker} from '../world/apprentice-walker-unpack.mjs';
const deps=path.resolve(process.argv[2]??'node_modules','three');
const load=p=>import(pathToFileURL(path.join(deps,p)).href);
const T=await load('build/three.module.js');
const {Parser}=await load('examples/jsm/libs/mmdparser.module.js');
const {MMDLoader}=await load('examples/jsm/loaders/MMDLoader.js');
const {unzipSync}=await load('examples/jsm/libs/fflate.module.js');
const ids=['duet-a','duet-b'];
const peaks=Object.fromEntries(ids.map((id,k)=>{
 const role=k===0?'A':'B', list=NEON_FACE_DATA.roles[role].flatMap(x=>x.weights.map((_,i)=>(x.first+i)/30-.21));
 assert(list.length>=20);
 const score=j=>list.reduce((a,b)=>neonFaceWeights(id,b)[j]>neonFaceWeights(id,a)[j]?b:a);
 return [id,{mouth:score(0),blink:list.reduce((a,b)=>neonFaceWeights(id,b)[4]+neonFaceWeights(id,b)[5]>neonFaceWeights(id,a)[4]+neonFaceWeights(id,a)[5]?b:a)}];
}));
for(const id of ids)for(const t of [0,3.4,14.4,22.09,24.7667,Infinity])assert(neonFaceWeights(id,t).every(v=>v===0),id+' invalid face activity at '+t);
assert.notDeepEqual(neonFaceWeights('duet-a',peaks['duet-a'].mouth),neonFaceWeights('duet-b',peaks['duet-a'].mouth));
const out=[];
for(const file of ['Leni.zip','Summer Fest_Felix.zip']){
 const files=unzipSync(new Uint8Array(await fs.readFile(new URL('../world/assets/character-test/'+file,import.meta.url))));
 const bytes=files[Object.keys(files).find(x=>x.toLowerCase().endsWith('.pmx'))];
 const pmx=new Parser().parsePmx(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),true);
 // Exact position/morph data built by the game's MMD loader without textures.
 const geom=new MMDLoader().meshBuilder.geometryBuilder.build(pmx);
 const mesh=new T.Mesh(geom);
 const openUnicode='\u3042',blinkUnicode='\u307e\u3070\u305f\u304d';
 const mouthIndex=mesh.morphTargetDictionary[openUnicode],blinkIndex=mesh.morphTargetDictionary[blinkUnicode];
 assert(Number.isInteger(mouthIndex));assert(Number.isInteger(blinkIndex));
 const indices=pmx.morphs.find(q=>q.name===openUnicode).elements.map(v=>v.index);
 const blinkIndices=pmx.morphs.find(q=>q.name===blinkUnicode).elements.map(v=>v.index);
 const measure=(i)=>mesh.getVertexPosition(i,new T.Vector3());
 const baseMouth=indices.map(measure),baseBlink=blinkIndices.map(measure);
 const compare=(ids,base)=>Math.max(...ids.map((i,j)=>measure(i).distanceTo(base[j])));
 for(const id of ids){
  const face=bindNeonFaceCompanion(mesh,id);assert(face&&face.channels===4);
  const initial=mesh.morphTargetInfluences.slice();
  face.apply(peaks[id].mouth);
  const mouthDelta=compare(indices,baseMouth);
  assert(mouthDelta>.01);
  face.apply(peaks[id].blink);
  const eyelidDelta=compare(blinkIndices,baseBlink);
  assert(eyelidDelta>.01);
  face.apply(22.09);
  assert.deepEqual(mesh.morphTargetInfluences,initial);
  face.apply(peaks[id].mouth);
  face.apply(0); // Loop rewind
  assert.deepEqual(mesh.morphTargetInfluences,initial);
  face.apply(peaks[id].blink);face.dispose();
  assert.deepEqual(mesh.morphTargetInfluences,initial);
  out.push({asset:file,id,mouthSampleGameSeconds:peaks[id].mouth,blinkSampleGameSeconds:peaks[id].blink,maxMouthVertexDeltaNative:mouthDelta,maxEyelidVertexDeltaNative:eyelidDelta,missingResets:true,loopResets:true,disposeRestores:true});
 }
 geom.dispose();
}
const enc=zlib.gunzipSync(await fs.readFile(new URL('../world/assets/academy-apprentice-pixal-walker-v5.wpk.gz',import.meta.url)));
const unpacked=unpackApprenticeWalker(enc.buffer.slice(enc.byteOffset,enc.byteOffset+enc.byteLength));
const size=new DataView(unpacked).getUint32(12,true);
const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(unpacked,20,size)));
const anonymous=glb.meshes.find(x=>x.name==='Face.baked').extras.targetNames;
assert(anonymous.every((n,i)=>n===String(i)));
const mock={morphTargetDictionary:Object.fromEntries(anonymous.map((n,i)=>[n,i])),morphTargetInfluences:anonymous.map(()=>0)};
assert.equal(bindNeonFaceCompanion({traverse:fn=>fn(mock)},'duet-a'),null);
assert.equal(bindNeonFaceCompanion({traverse:fn=>fn({})},'duet-a'),null);
const result={derivedTracks:Object.fromEntries(Object.entries(NEON_FACE_DATA.roles).map(([r,runs])=>[r,{sampleFrames:runs.reduce((s,x)=>s+x.weights.length,0),runs:runs.length}])),tested:out,unsupported:{apprentice:'56 anonymously indexed targets; mapping deliberately disabled',usagi:'no matching named expression-channel binding'}};
if(process.argv[3])await fs.writeFile(process.argv[3],JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result));
