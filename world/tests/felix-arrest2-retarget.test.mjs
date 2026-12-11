import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDanceSkeleton,decodeSharedDance} from '../shared-dance-retarget.mjs';
function mockRig(){
 const b=(name,parent=null)=>({name,parent,isBone:true});
 const pelvis=b('腰'),chest=b('上半身2',pelvis),bones=[pelvis,chest];
 for(const side of ['左','右']){
  const arm=b(side+'腕',chest),elbow=b(side+'ひじ',arm),wrist=b(side+'手首',elbow);
  const thigh=b(side+'足D',pelvis),shin=b(side+'ひざD',thigh),foot=b(side+'足首D',shin);
  bones.push(arm,elbow,wrist,thigh,shin,foot,b(side+'足',pelvis));
 }
 return {userData:{},skeleton:{bones},traverse(){throw Error('Prefer actual skeleton bones');}};
}
test('prefer native PMX deform bones',()=>{
 const r=resolveDanceSkeleton(mockRig());
 assert.equal(r.compatible,true);
 assert.equal(r.mapping.thighL.name,'左足D');
 assert.equal(r.mapping.footR.name,'右足首D');
});
test('reject disconnected limb hierarchy',()=>{
 const rig=mockRig();
 rig.skeleton.bones.find(b=>b.name==='左ひざD').parent=null;
 const r=resolveDanceSkeleton(rig);
 assert.equal(r.compatible,false);
 assert.ok(r.malformed.includes('thighL'));
});
test('decode exact Arrest2 timeline and reject truncation',()=>{
 const buf=new ArrayBuffer(12+2472*70*6),v=new DataView(buf);
 v.setUint32(0,0x57444332);v.setUint32(4,2472,true);v.setUint16(8,60,true);v.setUint16(10,70,true);
 const clip=decodeSharedDance(buf);
 assert.equal(clip.count/clip.fps,41.2);
 assert.throws(()=>decodeSharedDance(buf.slice(0,-2)));
});
