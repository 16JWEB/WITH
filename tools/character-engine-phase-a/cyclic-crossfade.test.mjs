import assert from 'node:assert/strict';
import {createCyclicCrossfade} from './cyclic-crossfade.mjs';
import {createPhaseMap,synchronizePhase} from './motion-phase.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {transitionMath} from './pose-transition.mjs';
import {transitionContactEvidence} from './contact-transition.mjs';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
function verifyCrossfade(make){
 const q=d=>[0,0,Math.sin(d/2),Math.cos(d/2)],frame=(t,d,travel)=>({root:{kind:"authored",value:[t/d*travel,0,0]},joints:{handL:{kind:"authored",value:q(Math.sin(2*Math.PI*t/d))}},contacts:{footL:{kind:"authored",value:"planted"}}});
 const a={duration:1,sample:t=>frame(t,1,1)},b={duration:.5,sample:t=>frame(t,.5,2)},wrap=(t,d)=>((t%d)+d)%d,sp={duration:1},tp={duration:.5},sync=(s,t,x)=>({sourceTime:wrap(x,s.duration),targetTime:wrap(x,s.duration)*t.duration/s.duration,phase:{id:"step"}});
 const lerp=(a,b,w)=>a.map((x,i)=>x+(b[i]-x)*w),interp={lerp,slerp:(a,b,w)=>q((1-w)*2*Math.atan2(a[2],a[3])+w*2*Math.atan2(b[2],b[3]))};
 const e=make({source:a,target:b,sourcePhase:sp,targetPhase:tp,synchronize:sync,interp,curve:t=>t,regions:["footL"],contactEvidence:(ids,t,a,b)=>({contacts:a,evidence:{footL:"agreement"}})});
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let k=0;k<120;k++){
  const start=k/120-.5,p=e.build({startTime:start,duration:1.2});
  const f=p.sample(0),g=p.sample(1.2);
  check(Math.abs(f.root[0]-start)<1e-10,"start root");
  check(Math.abs(g.root[0]-(start+2.4))<1e-10,"target displacement");
  check(g.complete&&g.contacts.footL==="planted","end state");
  for(let i=1;i<=12;i++){const x=p.sample(i/10),prev=p.sample((i-1)/10);check(x.root[0]>=prev.root[0]-1e-10,"no loop reset");check(x.targetTime>=prev.targetTime-1e-10,"target clock");}
 }
 return n;
}
let n=verifyCrossfade(createCyclicCrossfade);const check=(v,s)=>{assert.ok(v,s);n++;},q=d=>[0,0,Math.sin(d/2),Math.cos(d/2)];
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),interp=motionInterpolation(),a=createPhaseMap(1,[{id:'left',time:0},{id:'right',time:.6}]),b=createPhaseMap(.6,[{id:'left',time:0},{id:'right',time:.25}]);
 const clip=(duration,travel)=>({duration,sample(t){const x=t/duration,pose=Object.fromEntries(s.order.map(j=>[j,{kind:'authored',value:q(j==='index2L'||j==='upperArmL'?Math.sin(x*2*Math.PI)*.4:0)}]));return {root:{kind:'authored',value:[travel*x,0,0]},joints:pose,contacts:{footL:{kind:'authored',value:'planted'}}};}});
 const e=createCyclicCrossfade({source:clip(1,.3),target:clip(.6,.5),sourcePhase:a,targetPhase:b,synchronize:synchronizePhase,interp,curve:transitionMath().weight,regions:['footL'],contactEvidence:transitionContactEvidence}),p=e.build({startTime:.8,duration:.5});
 let prev=-Infinity;
 for(let i=0;i<=60;i++){const f=p.sample(.5*i/60),w=s.forward(f.pose,f.root);check(f.targetTime>=prev-1e-9,'target clock');prev=f.targetTime;
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(Math.hypot(...w[j.id].position.map((v,k)=>v-w[j.parent].position[k]))-Math.hypot(...j.offset))<1e-8,'native length');
 check(f.contacts.footL==='planted'&&!f.contactVerified,'evidence not force');}
 check(p.sample(.5).complete,'arrival');
}
console.log('A08e3 cyclic crossfade assertions:',n);
