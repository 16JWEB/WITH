import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {makeLimb} from '../world/rig-v3.js';
import {stepRoyalItem,resetRoyalShoulders} from '../world/royal-costume-admin.mjs';
import {ROYAL_FAN_TIMING as timing,sampleRoyalFan} from '../world/royal-fan-prototype.mjs';
import './test-continuous-fan-leaf.mjs';
import './test-hardware.mjs';
const grad={addColorStop(){}};
const ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})};
// Historical gold-fan regression fixture. The retired style is not reachable
// from the production selector or save normalization. Keep its size/motion pins
// independent of the two A/B styles now used in gameplay.
const historicalCostumeURL=new URL('../world/royal-costume-admin.mjs',import.meta.url);
const historicalSource=fs.readFileSync(historicalCostumeURL,'utf8')
 .replace(/from '(\.\/[^']+)'/g,(_all,spec)=>"from '"+new URL(spec,historicalCostumeURL).href+"'")
 .replace("const style=royalFanStyle(fanStyle),fan=createRoyalFanMesh(T,{compact,design:ROYAL_FAN_DESIGNS[style]});","const style='classic',fan=createRoyalFanMesh(T,{compact});");
assert.ok(historicalSource.includes("const style='classic',fan=createRoyalFanMesh(T,{compact});"));
const {createRoyalItem}=await import('data:text/javascript;base64,'+Buffer.from(historicalSource).toString('base64'));
const html=fs.readFileSync(new URL('../world/index.html',import.meta.url),'utf8');
const a=html.indexOf('const profile=['),b=html.indexOf('const FACE=',a);
assert.ok(a>=0&&b>a);
const sampleFor=new Function(html.slice(a,b)+';return mode=>(y,a)=>bodySurface(y,a,mode>=9?layeredR(y):mode>=7?unifiedR(y):shapedRadius(y,mode>=2),mode>=9?layeredD(y):mode>=7?unifiedD(y):shapedDepth(y,mode>=2),mode>=2,mode>=4&&mode<7);')();
// Exact user-reviewed classic revisions have recorded baselines.
// Every other animation revision must pass the strict zero-clearance gate.
// Permit only the listed style-module cache tag rollovers, not edits to
// approved classic geometry or motion. All remaining bytes stay pinned.
const sha=file=>{
 let bytes=Buffer.from(fs.readFileSync(new URL(file,import.meta.url),'utf8').replace(/\r\n/g,'\n'));
 if(file==='../world/royal-costume-admin.mjs'){
  bytes=Buffer.from(bytes.toString('utf8')
   .replace("from './royal-fan-selection.mjs?v=fan-ab-persist1'","from './royal-fan-selection.mjs?v=1'")
   .replace("compact=false,fanStyle){","compact=false,fanStyle='classic'){")
   .replace("from './royal-fan-designs.mjs?v=gold-satin1'","from './royal-fan-designs.mjs?v=motif-layer1'")
   .replace("from './royal-fan-prototype.mjs?v=rear-motif1'","from './royal-fan-prototype.mjs?v=motif-layer1'"));
 }
 if(file==='../world/royal-fan-prototype.mjs'){
  // Normalize only the three A/B pivot additions; classic bytes remain pinned.
  bytes=Buffer.from(bytes.toString('utf8')
   .replace("import {addRoyalFanRibStack} from './royal-fan-rib-stack.mjs?v=1';\n",'')
   .replace(" const ribStack=styled?addRoyalFanRibStack(T,{root,ribs,gold,compact}):null;\n if(!styled){const pin=add(new T.SphereGeometry(.030,20,12),gold);pin.scale.z=.70;}"," const pin=add(new T.SphereGeometry(.030,20,12),gold);pin.scale.z=styled?1.01:.70;")
   .replace(" // Back-side artwork keeps the same folds and lays on the viewer side of the rear ribs.\n const rearMotif=motif?(()=>{\n  const material=motif.material.clone();\n  material.side=T.BackSide;\n  material.onBeforeCompile=motif.material.onBeforeCompile;\n  material.customProgramCacheKey=motif.material.customProgramCacheKey;\n  const mesh=add(motif.geometry,material);\n  mesh.position.z=-motif.position.z;mesh.frustumCulled=false;mesh.name='Rear silk motif above gold ribs';\n  return mesh;\n })():null;\n",'')
   .replace("    rearMotif.material.opacity=motif.material.opacity;rearMotif.visible=motif.visible;\n",'')
   .replace("  ribStack?.sync();\n",''));
 }
 const cacheTags={
  '../world/royal-costume-admin.mjs':'royal-fan-prototype.mjs',
  '../world/royal-fan-prototype.mjs':'royal-fan-continuous-leaf.mjs',
 };
 const tag=cacheTags[file];
 return createHash('sha256').update(tag?bytes.toString('utf8').replace(tag+'?v=v-crease1',tag+'?v=r4-shop1'):bytes).digest('hex');
};
const legacy=sha('../world/royal-costume-admin.mjs')==='b9d0727a7fd2c0d03c1e4de1111c0c6b240a53dae255561eb78970a3757a6596';
const royalSHA=sha('../world/royal-costume-admin.mjs');
const decorativeFront=royalSHA==='95caba6e5fe53d70019cc9ad1daf447b00e0f40151cd03244e0bc2dec57031bf';
const styledClassic=decorativeFront||royalSHA==='5a0a022ec18d8c29d2e66f1ad1d14a92ccb93c084389b26e1b547bd56c359bab';
const anchored=styledClassic||royalSHA==='7abc0ea6e885bb7efdbdf3c0119e784865d36017396e63c32b131716778469c7';
const approvedLow=anchored||royalSHA==='ebeaf94b16cc45ecf4bc374152df19183b9bdb78bbf5264584dcd64e9167c76a';
const pinned=legacy||approvedLow;
if(pinned)assert.equal(sha('../world/royal-fan-prototype.mjs'),decorativeFront?'cea129c4e6538ee97f9341b86f29cd3e617b751b97a0cdfe6ffb6efca9883a05':styledClassic?'b2f7f49ff4e83d54884714e1e87a69309a45e15e142f0ea202381ad6194473ee':anchored?'5c673fcba37ef2e2826ad99ba43a786e05ec01979e3d5dc190d18fb10c844c37':'1a88eb440106b8d523e130b36ed6a457fc8f411cf3884da72cc5f93e584e3e9c','pinned gold fan/tassel implementation changed');
const legacySampleCounts=new Map([
 ['0:false',18898], ['0:true',14757], ['4:false',18942], ['4:true',14769],
 ['7:false',24472], ['7:true',19705], ['9:false',25779], ['9:true',20630],
]);
const results=[];
for(const mode of [0,4,7,9])for(const compact of [false,true]){
 const sample=sampleFor(mode),parent=new T.Group(),model=new T.Group();parent.add(model);parent.scale.setScalar(compact?.9:1);parent.rotation.y=compact?1.1:0;
 const material=new T.MeshStandardMaterial();
 const limbs=[-1,1].map(side=>makeLimb(T,material,{side,kind:'arm'}));
 for(const l of limbs){l.group.position.x=(l.group.position.x<0?-1:1)*(mode>=9?.55:mode>=7?.605:.54);model.add(l.group);}
 const robe=new T.Group();robe.name='Avatar · royal-robe';model.add(robe);
 const fan=createRoyalItem(T,'royal-fan',model,sample,compact);
 const reset=()=>{resetRoyalShoulders(model);for(let i=0;i<2;i++){const [sh,el,wr]=limbs[i].bones;sh.rotation.set(0,0,(i?1:-1)*22*Math.PI/180,'ZXY');el.rotation.set(-8*Math.PI/180,0,0);wr.rotation.set(0,0,0);}parent.updateMatrixWorld(true);};
 let rejected=0,penetrations=0,bladeVerticesInside=0,activeBodySamples=0,fanBodySamples=0,faceSamples=0,frames=0,openFrames=0,maxCorrection=0;const strokes=new Set(),phases=new Set();let minZ=Infinity,maxZ=-Infinity;
 const v=new T.Vector3(),inverse=new T.Matrix4();
 const mesh=fan.userData.fan.root,eyelet=mesh.getObjectByName('Royal fan fixed tassel knot');
 let knotDrift=0,cordGap=0,maxSway=0,closeSway=0;
 const down=new T.Vector3(0,-1,0),swivel=eyelet?.getObjectByName('Royal fan tassel swivel');
 const cord=swivel?.getObjectByName('Royal fan anchored red cord'),attach=new T.Vector3(0,-.034,0);
 const inBody=p=>{if(p.y<.105||p.y>2.12)return false;const rx=Math.abs(sample(p.y,Math.PI/2)[0]),rz=Math.abs(sample(p.y,p.z>=0?0:Math.PI)[2]);return rx>0&&rz>0&&(p.x/rx)**2+(p.z/rz)**2<.97;};
 for(let frame=0;frame<Math.ceil((timing.wait+timing.raise+timing.open+timing.stroke*timing.count+timing.tap+timing.close+timing.lower+.2)*60);frame++){
  reset();stepRoyalItem(T,fan,1/60,true,model);const q=pinned?{...sampleRoyalFan(fan.userData.state.time),open:fan.userData.lastOpen}:fan.userData.royalFanClearance;assert.ok(q);
  if(anchored){
   parent.updateMatrixWorld(true);
   knotDrift=Math.max(knotDrift,mesh.worldToLocal(eyelet.children[0].getWorldPosition(v)).distanceTo(attach));
   const root=swivel.getWorldPosition(v),end=cord.localToWorld(new T.Vector3(0,.027,0));
   cordGap=Math.max(cordGap,root.distanceTo(end));
   const sway=down.angleTo(down.clone().applyQuaternion(swivel.getWorldQuaternion(new T.Quaternion())))*180/Math.PI;
   maxSway=Math.max(maxSway,sway);if(q.phase==='close')closeSway=Math.max(closeSway,sway);
  }
  frames++;phases.add(q.phase);if(!pinned){if(q.residual)penetrations++;if(q.correction>=99)rejected++;maxCorrection=Math.max(maxCorrection,q.correction);}
  if(q.phase==='fan'&&q.open>.99){strokes.add(q.stroke);openFrames++;parent.updateMatrixWorld(true);inverse.copy(model.matrixWorld).invert();fan.userData.fan.root.getWorldPosition(v).applyMatrix4(inverse);minZ=Math.min(minZ,v.z);maxZ=Math.max(maxZ,v.z);}
  // Sample real rendered fan/tassel vertices. The approved lower path is
  // audited at every vertex per active frame; older checks keep their stride.
  if((approvedLow&&q.active)||(!approvedLow&&frame%4===0)){
   parent.updateMatrixWorld(true);inverse.copy(model.matrixWorld).invert();
   fan.traverseVisible(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position,m=inverse.clone().multiply(o.matrixWorld);
    for(let j=0;j<p.count;j+=approvedLow?1:3){
     v.fromBufferAttribute(p,j).applyMatrix4(m);
     if(!inBody(v))continue;
     bladeVerticesInside++;
     if(approvedLow){activeBodySamples++;if(q.phase==='fan')fanBodySamples++;if(v.y>=.88&&v.z>.33)faceSamples++;}
    }
   });
  }
 }
 results.push({mode,compact,frames,phases:[...phases],strokes:[...strokes],openFrames,rejected:pinned?null:rejected,penetrations:pinned?null:penetrations,bladeVerticesInside,activeBodySamples,fanBodySamples,faceSamples,knotDrift,cordGap,maxSway,closeSway,maxCorrection:pinned?null:maxCorrection,depthTravel:maxZ-minZ});
}
console.log(JSON.stringify(results,null,2));
// These near-boundary comparisons tolerate only 16 vertex samples of
// floating-point differences across runtimes. Face and fanning stay exactly 0.
const anchoredNonFanningCounts=new Map([
 ['0:false',141391], ['0:true',111784], ['4:false',141391], ['4:true',111784],
 ['7:false',198621], ['7:true',161421], ['9:false',209060], ['9:true',168168],
]);
const approvedNonFanningCounts=new Map([
 ['0:false',144721], ['0:true',115107], ['4:false',144721], ['4:true',115107],
 ['7:false',200059], ['7:true',162858], ['9:false',216250], ['9:true',174451],
]);
for(const r of results){
 const key=r.mode+':'+r.compact;
 if(legacy)assert.equal(r.bladeVerticesInside,legacySampleCounts.get(key),'historical sampled clipping baseline changed '+JSON.stringify(r));
 else if(approvedLow){
  assert.equal(r.faceSamples,0,JSON.stringify(r));
  assert.equal(r.fanBodySamples,0,JSON.stringify(r));
  assert.ok(Math.abs(r.activeBodySamples-(anchored?anchoredNonFanningCounts:approvedNonFanningCounts).get(key))<=16,'changed non-fanning torso intersections '+JSON.stringify(r));
 }
 else {assert.equal(r.penetrations,0,JSON.stringify(r));assert.equal(r.rejected,0,JSON.stringify(r));assert.equal(r.bladeVerticesInside,0,JSON.stringify(r));}
 if(anchored){
  assert.ok(r.knotDrift<1e-9&&r.cordGap<1e-9,JSON.stringify(r));
  assert.ok(r.maxSway>.25&&r.maxSway<11&&r.closeSway>.25&&r.closeSway<11,JSON.stringify(r));
 }
 assert.equal(r.strokes.length,4,JSON.stringify(r));
 assert.ok(r.openFrames>=180&&r.depthTravel>.005,JSON.stringify(r));
}
if(legacy)console.log('Historical pose restoration; clipped vertex samples are reported and are not certified clear.');

if(approvedLow)console.log('Approved lower pose: zero fanning/face samples; separately pinned torso intersections in other phases remain.');
