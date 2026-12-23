// Retarget the FINAL Leni PMX pose, including authored hand and head corrections,
// rather than rebuilding choreography from the lower-fidelity position stream.
import {loadOriginalPmx,readOriginalPmxZip} from './original-pmx-local-admin.mjs?v=pmx-native-materials-1';
import {bindLeniArrest2} from './leni-arrest2-motion.js?v=neon-planted-389';
import {createProportionSolver} from './pmx-dance-proportions.mjs?v=support1';
const norm=n=>String(n).normalize('NFKC');
const standard=/^(?:全ての親|センター|グルーブ|腰|下半身|上半身[123]?|首|頭|[左右](?:肩[PC]?|腕|腕捩\d*|ひじ|手捩\d*|手首|足D?|ひざD?|足首D?|足先EX|(?:親指|人指|中指|薬指|小指)[0123]))$/;
const children=new Map([['腰','上半身'],['上半身','上半身2'],['上半身2','首'],['首','頭']]);
for(const s of ['左','右']){
 for(const [a,b] of [['肩','腕'],['腕','ひじ'],['ひじ','手首'],['手首','中指1'],['足D','ひざD'],['ひざD','足首D'],['足首D','足先EX']])children.set(s+a,s+b);
 for(const d of ['親指','人指','中指','薬指','小指'])for(let j=d==='親指'?0:1;j<(d==='親指'?2:3);j++)children.set(s+d+j,s+d+(j+1));
}
function mapBones(mesh){
 const m=new Map(),duplicates=new Set();
 for(const b of mesh.skeleton.bones){const key=norm(b.name);if(m.has(key))duplicates.add(key);else m.set(key,b);}
 for(const key of duplicates)m.delete(key);return m;
}
function height(mesh){
 const p=mesh.geometry.attributes.position;let lo=Infinity,hi=-Infinity;
 for(let i=0;i<p.count;i++){const y=p.getY(i);lo=Math.min(lo,y);hi=Math.max(hi,y);}
 return hi-lo;
}
function release(mesh){
 const textures=new Set();
 for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
  if(!m)continue;for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();
 }
 for(const t of textures)t.dispose();mesh.geometry.dispose();mesh.skeleton.dispose();
}
export async function bindFelixFromLeni(T,target,canPlay){
 let source=null,motion=null,original=null;
 try{
  source=await loadOriginalPmx(T,await readOriginalPmxZip('leni',canPlay));
  if(!canPlay())throw Error('Playback was cancelled');
  source.updateMatrixWorld(true);target.updateWorldMatrix(true,true);
  motion=await bindLeniArrest2(T,source);
  if(!canPlay())throw Error('Playback was cancelled');
  original=target.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  target.skeleton.pose();target.updateMatrixWorld(true);
  const sb=mapBones(source),tb=mapBones(target),Q=()=>new T.Quaternion(),V=()=>new T.Vector3();
  const rootQ=Q(),inverse=Q(),parentQ=Q(),delta=Q(),wanted=Q(),now=Q(),temp=V();
  const inRigQ=(mesh,b)=>mesh.getWorldQuaternion(Q()).invert().multiply(b.getWorldQuaternion(Q()));
  const inRigP=(mesh,b)=>mesh.worldToLocal(b.getWorldPosition(V()));
  const required=['腰','下半身','上半身','首','頭',...['左','右'].flatMap(s=>['腕','ひじ','手首','足D','ひざD','足首D'].map(n=>s+n))];
  const missing=required.filter(n=>!sb.has(n)||!tb.has(n));
  if(missing.length)throw Error('Felix donor mapping missing: '+missing.join(', '));
  const ratio=height(target)/height(source);
  if(!Number.isFinite(ratio)||ratio<=0)throw Error('Invalid donor scale');
  const depth=b=>{let n=0;while(b.parent?.isBone){n++;b=b.parent;}return n;};
  const proportions=createProportionSolver(T,source,target,sb,tb,ratio);
  const rootNames=new Set(['全ての親','センター','グルーブ']);
  const mapping=[];
  for(const [key,s] of sb){
   const t=tb.get(key);if(!t||(!standard.test(key)&&!motion.animatedBones.has(s.uuid)))continue;
   const sq=inRigQ(source,s),tq=inRigQ(target,t);
   // Keep the real target bind orientation. The anatomical chain solver
   // aligns moving segments, not the neutral mesh.
   const child=children.get(key),sc=sb.get(child),tc=tb.get(child);
   const axisFix=Q();
   if(sc&&tc){
    const a=inRigP(source,sc).sub(inRigP(source,s)).normalize();
    const b=inRigP(target,tc).sub(inRigP(target,t)).normalize();
    if(a.lengthSq()>.9&&b.lengthSq()>.9)axisFix.setFromUnitVectors(a,b);
   }
   // Root displacement only. Never copy translations of elbows, knees, fingers or other fixed-length bones.
   const translate=rootNames.has(key)&&motion.translatedBones.has(s.uuid);
   mapping.push({s,t,sInv:sq.invert(),tRest:tq,axisFix,axisInv:axisFix.clone().invert(),sp:s.position.clone(),tp:t.position.clone(),translate,
    sourceParent:inRigQ(source,s.parent),targetParent:inRigQ(target,t.parent).invert()});
  }
  mapping.sort((a,b)=>depth(a.t)-depth(b.t));
  const bind=target.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}));
  const restore=state=>{for(const {b,p,q,s} of state){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}};
  function apply(seconds){
   motion.apply(seconds);source.updateMatrixWorld(true);
   restore(bind);target.updateMatrixWorld(true);
   target.getWorldQuaternion(rootQ);source.getWorldQuaternion(inverse).invert();
   for(const item of mapping){
    const {s,t,sInv,tRest,axisFix,axisInv,sp,tp,translate,sourceParent,targetParent}=item;
    if(translate)t.position.copy(tp).add(temp.copy(s.position).sub(sp).applyQuaternion(sourceParent).applyQuaternion(targetParent));
    if(translate){temp.copy(t.position).sub(tp);temp.set(temp.x*proportions.ratios.horizontal,temp.y*proportions.ratios.vertical,temp.z*proportions.ratios.depth);t.position.copy(tp).add(temp);}
    s.getWorldQuaternion(now);
    delta.copy(inverse).multiply(now).multiply(sInv);
    // Conjugate the donor delta into the target anatomical axis without
    // changing the target's bind orientation at zero motion.
    delta.premultiply(axisFix).multiply(axisInv);
    wanted.copy(rootQ).multiply(delta).multiply(tRest);
    t.parent.getWorldQuaternion(parentQ).invert();
    t.quaternion.copy(parentQ.multiply(wanted)).normalize();
    t.updateWorldMatrix(false,false);
   }
   target.updateMatrixWorld(true);
   proportions.apply(seconds);
   target.updateMatrixWorld(true);target.skeleton.update();
  }
  return {duration:motion.duration,apply,diagnostics:{mapped:mapping.length,translation:mapping.filter(x=>x.translate).length,proportions:proportions.ratios,segments:proportions.segments,footAudit:proportions.footAudit,jointAudit:proportions.jointAudit,supportAudit:proportions.supportAudit},dispose(){
   motion.dispose();restore(original);target.updateMatrixWorld(true);target.skeleton.update();release(source);
  }};
 }catch(e){
  motion?.dispose();
  if(original){for(const {b,p,q,s} of original){b.position.copy(p);b.quaternion.copy(q);b.scale.copy(s);}target.updateMatrixWorld(true);}
  if(source)release(source);throw e;
 }
}
