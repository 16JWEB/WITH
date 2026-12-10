import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {skinMath,createSkinBinding} from './skin-binding.mjs';
import {sectionMath,createJointSectionCorrector} from './section-correction.mjs';
function verifySections(make){
 const g=make();let n=0,max=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const ring=(r,center=[0,0,0])=>Array.from({length:32},(_,i)=>{const a=i*Math.PI/16;return [center[0]+r*Math.cos(a),center[1],center[2]+r*Math.sin(a)];});
 const ref=g.measure(ring(.05),[0,1,0]);
 for(let i=0;i<360;i++){
  const k=.7+i/600,t=i*Math.PI/180,raw=ring(.05*k,[.2,.4,-.3]),a=[Math.sin(t),Math.cos(t),0],rot=p=>[p[0]*Math.cos(t)+p[1]*Math.sin(t),-p[0]*Math.sin(t)+p[1]*Math.cos(t),p[2]],r=g.correct(raw.map(rot),a,ref.area,{minScale:.5,maxScale:2});
  const e=Math.abs(r.after.area/ref.area-1);max=Math.max(max,e);
  check(e<1e-9,"area restoration");check(Math.hypot(...r.after.center.map((v,j)=>v-r.before.center[j]))<1e-9,"center preserved");check(Math.abs(r.after.axialRms-r.before.axialRms)<1e-9,"axial preserved");check(!r.unresolved,"within bounds");
 }
 const capped=g.correct(ring(.01),[0,1,0],ref.area);check(capped.scale===1.5&&capped.unresolved,"capped");
 const deg=g.correct(Array.from({length:4},()=>[0,0,0]),[0,1,0],ref.area);check(deg.unresolved&&deg.scale===1,"no arbitrary expansion");
 const v=g.volumeProxy([ref,{...ref,center:[0,2,0]}]);check(Math.abs(v-ref.area*2)<1e-9,"cylinder proxy");
 return {checks:n,maxRelativeAreaError:max};
}
const pure=verifySections(sectionMath),m=ikMath(),g=sectionMath(),skin=skinMath();let n=pure.checks;
const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),w=s.forward(),bind=createSkinBinding(s,skin),corrector=createJointSectionCorrector(d,s,m,g);
 for(const side of ['L','R'])for(const joint of ['forearm'+side,'shin'+side]){
  const arm=joint.startsWith('forearm'),parent=(arm?'upperArm':'thigh')+side,axis=arm?[side==='L'?1:-1,0,0]:[0,-1,0],r=.025,center=w[joint].position;
  const points=Array.from({length:32},(_,i)=>{const t=i*Math.PI/16;return m.add(center,arm?[0,r*Math.cos(t),r*Math.sin(t)]:[r*Math.cos(t),0,r*Math.sin(t)]);});
  const samples=points.map(position=>bind.bindPoint({position,influences:[{joint:parent,weight:.5},{joint,weight:.5}]}));
  const pose={[joint]:[...axis.map(x=>x*Math.sin(Math.PI/4)),Math.cos(Math.PI/4)]},raw=bind.deform(samples,pose);
  const out=corrector.solve({joint,bindPoints:points,deformedPoints:raw,pose,minScale:.5,maxScale:2});
  check(Math.abs(out.relativeAreaBefore-.5)<1e-8,'90 degree LBS area');
  check(Math.abs(out.relativeAreaAfter-1)<1e-8,'corrected area');
  check(!out.volumeVerified&&!out.meshVerified,'scope');
  check(m.len(m.sub(out.before.center,out.after.center))<1e-9,'center');
 }
}
console.log('A05c section assertions:',n,'pure:',pure);
