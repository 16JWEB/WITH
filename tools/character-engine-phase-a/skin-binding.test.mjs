import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {skinMath,createSkinBinding} from './skin-binding.mjs';
function verifySkin(make){
 const m=make(),nrm=a=>Math.hypot(...a),sub=(a,b)=>a.map((v,i)=>v-b[i]);let checks=0,max=0;
 const check=(v,s)=>{if(!v)throw Error(s);checks++;};
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,q=[0,0,Math.sin(t/2),Math.cos(t/2)],pos=[.25,-.4,.1],p=[.7,-.2,.3],a=m.matrix(q,pos),inv=m.inverseRigid(q,pos);
  const expected=[p[0]*Math.cos(t)-p[1]*Math.sin(t)+pos[0],p[0]*Math.sin(t)+p[1]*Math.cos(t)+pos[1],p[2]+pos[2]],v=m.transform(a,p);
  check(nrm(sub(v,expected))<1e-9,"rotation");
  const error=nrm(sub(m.transform(inv,v),p));max=Math.max(max,error);check(error<1e-9,"inverse");
  check(nrm(sub(m.transform(m.mul(a,inv),p),p))<1e-9,"matrix composition");
  check(nrm(sub(m.transform(m.matrix(q.map(v=>-v),pos),p),v))<1e-9,"quaternion sign");
 }
 const known=new Set(["a","b","c","d","e"]),w=m.weights([{joint:"a",weight:2},{joint:"a",weight:1},{joint:"b",weight:3},{joint:"c",weight:2},{joint:"d",weight:1},{joint:"e",weight:1}],known);
 check(w.influences.length===4&&w.influences[0].joint==="a","merge and deterministic tie");
 check(Math.abs(w.discardedFraction-.1)<1e-9,"truncation");
 check(Math.abs(w.influences.reduce((s,v)=>s+v.weight,0)-1)<1e-9,"normalized");
 const p=m.blend([1,0,0],[{joint:"a",weight:.5},{joint:"b",weight:.5}],{a:m.matrix([0,0,0,1],[0,0,0]),b:m.matrix([0,0,1,0],[0,0,0])});
 check(nrm(p)<1e-9,"LBS twist collapse explicitly reproduced");
 return {checks,maxInverseResidualM:max};
}
const pure=verifySkin(skinMath),m=skinMath();let n=pure.checks,max=0;
const check=(v,s)=>{assert.ok(v,s);n++;},dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
for(const id of ['male','female','usagi']){
 const def=createProfile(id),s=createSkeleton(def),w=s.forward(),bind=createSkinBinding(s,m),points=[];
 for(const joint of s.order){
  const p=w[joint].position.map((x,i)=>x+[.011,.021,.013][i]);
  points.push(bind.bindPoint({position:p,influences:[{joint,weight:1}]}));
 }
 const rest=bind.deform(points),t=[.3,.4,-.2],shifted=bind.deform(points,{},t);
 for(let i=0;i<points.length;i++){
  const e=dist(rest[i],points[i].position);max=Math.max(max,e);check(e<1e-9,'rest identity');
  check(dist(shifted[i],points[i].position.map((x,k)=>x+t[k]))<1e-9,'root translation');
 }
 const q=[0,0,Math.sin(.4),Math.cos(.4)],pose={index2L:q,upperArmL:q},f=s.forward(pose);
 const rigid=bind.bindPoint({position:w.index3L.position,influences:[{joint:'index2L',weight:1}]});
 check(dist(bind.deform([rigid],pose)[0],f.index3L.position)<1e-9,'finger rigid bind');
 const blend=bind.bindPoint({position:w.forearmL.position,influences:[{joint:'upperArmL',weight:.5},{joint:'forearmL',weight:.5}]});
 check(dist(bind.deform([blend],pose)[0],f.forearmL.position)<1e-9,'elbow seam shared point');
 const custom=createSkinBinding(s,m,{bindPose:pose,bindRoot:t}),v=custom.bindPoint({position:f.index3L.position.map((x,i)=>x+t[i]),influences:[{joint:'index2L',weight:1}]});
 check(dist(custom.deform([v],pose,t)[0],v.position)<1e-9,'nonzero bind pose and root');
 assert.throws(()=>bind.bindPoint({position:[0,0,0],influences:[{joint:'missing',weight:1}]}));n++;
 assert.throws(()=>bind.bindPoint({position:[0,0,0],influences:[{joint:'root',weight:0}]}));n++;
}
console.log('A05a skin assertions:',n,'max rest error m:',max,'pure:',pure);
