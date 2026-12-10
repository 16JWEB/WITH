import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {skinMath} from './skin-binding.mjs';
import {dualQuaternionMath,createDualSkinBinding} from './dual-skinning.mjs';
import {handFieldMath,createHandDeformation} from './hand-deformation.mjs';
function verify(make){
 const g=make(),ids=["p","a","b","c"];let n=0;const check=(v)=>{if(!v)throw Error("field invariant");n++;};
 for(let i=0;i<=1200;i++){const t=i/400,a=g.digitField(t,ids),b=g.digitField(t,["p","d","e","f"]),w=g.webField(a,b,i/1200,"p");check(Math.abs(a.reduce((s,v)=>s+v.weight,0)-1)<1e-9);check(a.length<=2&&a.every(v=>v.weight>=0));check(w.length<=4&&Math.abs(w.reduce((s,v)=>s+v.weight,0)-1)<1e-9);}
 return n;
}
let n=verify(handFieldMath);const m=ikMath(),g=handFieldMath();
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),w=s.forward(),h=createHandDeformation(d,s,m,g),skin=createDualSkinBinding(s,skinMath(),dualQuaternionMath());
 for(const side of ['L','R'])for(const digit of ['thumb','index','middle','ring','pinky']){
  const a=w[digit+'1'+side].position,b=w[digit+'2'+side].position;
  for(let i=-10;i<=30;i++){
   const position=m.add(a,m.scale(m.sub(b,a),i/10)),influences=h.weights({side,digit,position}),p=skin.bindPoint({position,influences});
   assert.ok(influences.length<=2&&p.discardedFraction<1e-9);n++;
   assert.ok(m.len(m.sub(skin.deform([p])[0].position,position))<1e-9);n++;
   assert.ok(influences.every(v=>v.joint==='hand'+side||v.joint.startsWith(digit)));n++;
  }
 }
 for(const side of ['L','R']){
  const position=w['index1'+side].position;
  for(let i=0;i<=20;i++){
   const influences=h.web({side,digitA:'index',digitB:'middle',position,blend:i/20});
   assert.ok(influences.length<=4&&Math.abs(influences.reduce((s,v)=>s+v.weight,0)-1)<1e-9);n++;
  }
 }
}
console.log('A05e hand field assertions:',n);
