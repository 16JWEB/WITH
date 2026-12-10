import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {transitionMath,createPoseTransition} from './pose-transition.mjs';
function verifyTransition(make){
 const m=make();let checks=0;const check=(v,s)=>{if(!v)throw Error(s);checks++;};
 let last=0;
 for(let i=0;i<=1000;i++){
  const t=i/1000,w=m.weight(t);
  check(w>=last-1e-12&&w>=0&&w<=1+1e-12,"monotone weight");
  check(Math.abs(w+m.weight(1-t)-1)<1e-12,"symmetric");
  check(Math.abs(m.hermite([0,0,0],[2,0,0],[2,0,0],[2,0,0],t,1)[0]-2*t)<1e-12,"constant velocity");
  last=w;
 }
 for(let i=1;i<=10000;i++){const t=1-i*1e-12,w=m.weight(t);check(w>=0&&w<=1,"near-end weight stays bounded");}
 const h=1e-5;
 check(m.weight(h)/h<1e-8,"ease start velocity");
 check((1-m.weight(1-h))/h<1e-8,"ease end velocity");
 const a=[.2,0,0],b=[1.2,0,0],v=[.7,0,0],u=[-.1,0,0],d=.5;
 check(Math.abs((m.hermite(a,b,v,u,h,d)[0]-a[0])/(h*d)-v[0])<.001,"root initial derivative");
 check(Math.abs((b[0]-m.hermite(a,b,v,u,1-h,d)[0])/(h*d)-u[0])<.001,"root final derivative");
 return checks;
}
let n=verifyTransition(transitionMath);const check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d*Math.PI/360),Math.cos(d*Math.PI/360)],dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),e=createPoseTransition(s,motionInterpolation(),transitionMath());
 const a=Object.fromEntries(s.order.map(j=>[j,q(0)])),b={...a,upperArmL:q(70),index2L:q(45),index2R:q(-30)};
 if(id==='usagi')b.ear1L=q(20);
 const t=e.build({pose:a,root:[0,0,0]},{pose:b,root:[.2,0,.1]},{duration:.4});
 check(t.sample(0).weight===0&&t.sample(.4).complete,'endpoints');
 check(t.sample(.4*48/48).complete,'roundoff at endpoint');
 check(t.sample(-Number.EPSILON*.4).time===0,'roundoff at start');
 assert.throws(()=>t.sample(.401));n++;
 check(dist(t.sample(.4).root,[.2,0,.1])<1e-10,'root target');
 const mid=t.sample(.2);check(Math.abs(mid.pose.index2L[2]-q(22.5)[2])<1e-10,'finger rotation');
 check(mid.pose.index2R[2]<0,'asymmetric digits');
 let max=0;
 for(let i=0;i<=48;i++){
  const f=t.sample(.4*i/48),w=s.forward(f.pose,f.root);
  for(const j of d.joints.filter(j=>j.parent!==null)){const err=Math.abs(dist(w[j.id].position,w[j.parent].position)-Math.hypot(...j.offset));max=Math.max(max,err);check(err<1e-8,'native lengths');}
  check(f.missingJoints.length===0,'complete pose');
 }
 const sparse={...b};delete sparse.index2L;
 assert.throws(()=>e.build({pose:a,root:[0,0,0]},{pose:sparse,root:[0,0,0]}));n++;
 const u=e.build({pose:a,root:[0,0,0]},{pose:sparse,root:[0,0,0]},{missingPolicy:'preserve-missing'});
 check(u.sample(.125).missingJoints.includes('index2L'),'no fabricated missing digit');
 check(!mid.contactVerified&&!mid.meshVerified,'scope');
 console.log(id,'transition max bone residual m:',max);
}
console.log('A08a transition assertions:',n);
