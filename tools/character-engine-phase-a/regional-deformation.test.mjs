import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {skinMath} from './skin-binding.mjs';
import {dualQuaternionMath,createDualSkinBinding} from './dual-skinning.mjs';
import {regionalBlendMath,createRegionalDeformation} from './regional-deformation.mjs';
function verifyRegional(make){
 const g=make();let n=0,maxStep=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const keys=[[0,"a"],[.4,"b"],[1,"c"]];
 const at=(t,j)=>g.field(t,keys).find(v=>v.joint===j)?.weight??0;
 for(let i=0;i<=1000;i++){
  const t=i/1000,w=g.field(t,keys),mix=g.mix([{joint:"a",weight:1}],w,.3);
  check(Math.abs(w.reduce((s,v)=>s+v.weight,0)-1)<1e-9,"field partition");
  check(w.every(v=>v.weight>=0)&&w.length<=2,"support");
  check(Math.abs(mix.reduce((s,v)=>s+v.weight,0)-1)<1e-9,"mix partition");
  if(i){const d=Math.abs(at(t,"b")-at(t-.001,"b"));maxStep=Math.max(maxStep,d);check(d<.004,"continuous sample");}
 }
 const a=g.correctiveEnvelope({angleDeg:0,coordinate:0,amplitude:.1});check(a.offset===0,"rest no correction");
 const b=g.correctiveEnvelope({angleDeg:120,coordinate:1,amplitude:.1});check(b.offset===0,"boundary no correction");
 const c=g.correctiveEnvelope({angleDeg:120,coordinate:0,amplitude:.1});check(c.offset===.02&&c.capped,"bounded positive");
 const d=g.correctiveEnvelope({angleDeg:120,coordinate:0,amplitude:-.1});check(d.offset===-.02&&d.capped,"bounded negative");
 return {checks:n,maxSampleWeightDelta:maxStep};
}
const pure=verifyRegional(regionalBlendMath),m=ikMath(),g=regionalBlendMath();let n=pure.checks;
const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),p=d.proportions,w=s.forward(),r=createRegionalDeformation(d,s,m,g),skin=createDualSkinBinding(s,skinMath(),dualQuaternionMath());
 for(const region of ['shoulder','hip']){
  const base=w[region==='shoulder'?'upperChest':'pelvis'].position;
  for(let i=0;i<=80;i++){
   const x=(i/80)*1.5*(region==='shoulder'?p.shoulder:p.hip),y=region==='shoulder'?-p.torso*.1:-p.thigh*.22;
   const l=r.weights({region,side:'L',position:m.add(base,[x,y,0])}),rr=r.weights({region,side:'R',position:m.add(base,[-x,y,0])});
   check(l.length<=4&&rr.length<=4,'influence budget');
   check(Math.abs(l.reduce((a,v)=>a+v.weight,0)-1)<1e-9,'sum');
   for(const v of l){const j=v.joint.endsWith('L')?v.joint.slice(0,-1)+'R':v.joint;check(Math.abs((rr.find(z=>z.joint===j)?.weight??0)-v.weight)<1e-9,'mirrored fields');}
   const b=skin.bindPoint({position:m.add(base,[x,y,0]),influences:l});check(b.discardedFraction<1e-9,'no prune loss');check(m.len(m.sub(skin.deform([b])[0].position,b.position))<1e-9,'rest identity');
  }
  const point=m.add(base,region==='shoulder'?[p.shoulder,0,0]:[p.hip,0,0]),joint=region==='shoulder'?'upperArmL':'thighL',q=[0,0,Math.sin(Math.PI/4),Math.cos(Math.PI/4)],req={region,side:'L',bindPosition:point,deformedPosition:point,localDirection:[0,0,1],amplitude:.1,maxOffset:.01};
  const a=r.corrective(req),b=r.corrective({...req,pose:{[joint]:q}});
  check(a.offset===0,'rest corrective zero');check(b.offset>0&&b.offset<=.01,'bounded corrective');check(!b.meshVerified,'scope');
 }
}
console.log('A05d regional assertions:',n,'pure:',pure);
