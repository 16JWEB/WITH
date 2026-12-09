import * as T from 'three';
import assert from 'node:assert/strict';
import {createArrestDiagnostic} from '../world/human-arrest-diagnostic-admin.mjs';
import {createArrestQuick} from '../world/human-arrest-quick-admin.mjs';
import {attachJuniV3Preview} from '../world/juni-v3-arrest-retarget-admin.mjs';

function check(trial,frames){
 const t=trial.target,sk=t.rig.skeleton,initial=sk.bones.map(b=>b.position.clone());
 const preview=attachJuniV3Preview(T,t);
 try{
  assert.equal(sk.bones.length,67);assert.equal(preview.mesh.skeleton,sk);assert.equal(preview.hands.skeleton,sk);
  assert.equal(t.mesh.visible,false);assert.equal(preview.head.parent,t.mesh.parent);assert.notEqual(preview.head.parent,t.rig.bones.head);
  const g=preview.mesh.geometry,p=g.attributes.position,w=g.attributes.skinWeight,v=new T.Vector3();
  assert(p.count>1000);assert(preview.hands.geometry.index.count>100);
  for(let i=0;i<w.count;i++){let sum=0;for(let k=0;k<4;k++)sum+=w.getComponent(i,k);assert(Math.abs(sum-1)<1e-5);}
  for(const f of frames){
   const r=trial.apply(f);preview.syncHead();assert(preview.head.matrixWorld.elements.every(Number.isFinite));assert(Number.isFinite(r.lengthError)&&r.lengthError<1e-5);
   assert(sk.bones.every((b,i)=>b.position.equals(initial[i])));
   for(let i=0;i<p.count;i++){preview.mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(preview.mesh.matrixWorld);assert(Number.isFinite(v.x+v.y+v.z));}
  }
  console.log(JSON.stringify({stage:preview.stage,bones:sk.bones.length,vertices:p.count,handsTriangles:preview.hands.geometry.index.count/3,frames}));
 }finally{preview.dispose();assert.equal(t.mesh.visible,true);trial.dispose();}
}
check(createArrestDiagnostic(T),[350,354,362,370,378]);
// Synthetic timeline smoke test only, not evidence of source choreography accuracy.
const points=[[250,200],[200,260],[220,300],[350,200],[400,260],[380,300],[275,350],[250,470],[220,575],[325,350],[350,470],[380,575]];
const rows=Array.from({length:412},(_,i)=>({frame:i*3,points,flags:Array(12).fill(2)}));
for(const frame of [349,350,1235])rows.push({frame,points,flags:Array(12).fill(2)});
rows.sort((a,b)=>a.frame-b.frame);
check(createArrestQuick(T,{schema:'WITH_ARREST_QUICK_V1',source_sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',source_fps:30,source_frames:1236,primary:'M3',cut_frame:350,frames:rows}),[0,349,350,660,1235,1236]);
