import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {skinMath,createSkinBinding} from './skin-binding.mjs';
import {dualQuaternionMath,createDualSkinBinding} from './dual-skinning.mjs';
function verifyDQ(make){
 const m=make(),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),neg=d=>({real:d.real.map(x=>-x),dual:d.dual.map(x=>-x)});let n=0,maxRadiusError=0;
 const check=(v,s)=>{if(!v)throw Error(s);n++;};
 const id=m.fromRigid([0,0,0,1],[0,0,0]),p=[0,.05,0],inf=[{joint:"a",weight:.5},{joint:"b",weight:.5}];
 for(let i=0;i<=360;i++){
  const t=i*Math.PI/180,q=[Math.sin(t/2),0,0,Math.cos(t/2)],b=m.fromRigid(q,[.1,.2,-.3]);
  const expected=[.1,.2+.05*Math.cos(t),-.3+.05*Math.sin(t)];
  check(dist(m.transform(b,p),expected)<1e-9,"rigid transform");
  check(dist(m.transform(m.inverse(b),expected),p)<1e-9,"inverse");
  check(dist(m.transform(m.compose(b,m.inverse(b)),p),p)<1e-9,"composition");
  const pure=m.fromRigid(q,[0,0,0]),a=m.blend(inf,{a:id,b:pure}),v=m.transform(a,p),e=Math.abs(Math.hypot(...v)-.05);maxRadiusError=Math.max(e,maxRadiusError);
  check(e<1e-9,"radial preservation");
  check(dist(v,m.transform(m.blend([...inf].reverse(),{a:neg(id),b:neg(pure)}),p))<1e-9,"sign and order invariant");
  check(Math.abs(m.dot(a.real,a.dual))<1e-10,"Study constraint");
  check(Math.abs(Math.hypot(...m.transform(a,[0,1,0],true))-1)<1e-9,"unit normal");
 }
 const half=m.blend(inf,{a:id,b:m.fromRigid([1,0,0,0],[0,0,0])});check(half.ambiguousHemisphere,"half-turn ambiguity reported");
 const translation=m.blend(inf,{a:id,b:m.fromRigid([0,0,0,1],[2,0,0])});check(dist(m.transform(translation,p),[1,.05,0])<1e-9,"translation blend");
 return {checks:n,maxRadiusErrorM:maxRadiusError};
}
const pure=verifyDQ(dualQuaternionMath),m=skinMath(),dq=dualQuaternionMath();let n=pure.checks;
const check=(v,s)=>{assert.ok(v,s);n++;},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),w=s.forward(),skin=createSkinBinding(s,m),dual=createDualSkinBinding(s,m,dq),points=s.order.map(joint=>dual.bindPoint({position:w[joint].position.map((x,i)=>x+[.01,.02,.03][i]),influences:[{joint,weight:1}],normal:[0,1,0]}));
 const rest=dual.deform(points),t=[.3,.4,-.2],shifted=dual.deform(points,{},t);
 for(let i=0;i<points.length;i++){
  check(dist(rest[i].position,points[i].position)<1e-9,'rest');
  check(dist(shifted[i].position,points[i].position.map((x,k)=>x+t[k]))<1e-9,'root shift');
  check(dist(shifted[i].normal,[0,1,0])<1e-9,'normal translation invariant');
 }
 const pose={forearmL:[1,0,0,0]},pivot=w.forearmL.position,radius=.025;
 const point=dual.bindPoint({position:[pivot[0],pivot[1]+radius,pivot[2]],influences:[{joint:'upperArmL',weight:.5},{joint:'forearmL',weight:.5}],normal:[0,1,0]});
 const a=skin.deform([point],pose)[0],b=dual.deform([point],pose)[0];
 check(dist(a,pivot)<1e-9,'LBS collapse reproduced');
 check(Math.abs(dist(b.position,pivot)-radius)<1e-9,'DQ preserves radial distance');
 check(b.ambiguousHemisphere,'180 ambiguity');
 const single=dual.bindPoint({position:w.index3L.position,influences:[{joint:'index2L',weight:1}]});
 const fp={index2L:[0,0,Math.sin(.3),Math.cos(.3)]};
 check(dist(dual.deform([single],fp)[0].position,s.forward(fp).index3L.position)<1e-9,'finger');
 const custom=createDualSkinBinding(s,m,dq,{bindPose:fp,bindRoot:t}),v=custom.bindPoint({position:s.forward(fp,t).index3L.position,influences:[{joint:'index2L',weight:1}]});
 check(dist(custom.deform([v],fp,t)[0].position,v.position)<1e-9,'nonzero bind');
 console.log(id,'LBS/DQ radius m:',dist(a,pivot),dist(b.position,pivot));
}
console.log('A05b assertions:',n,'pure:',pure);
