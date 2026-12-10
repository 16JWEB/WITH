import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {ikMath} from './limb-ik.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {projectHandDelta} from './constrained-ik.mjs';
import {createContactTracker} from './foot-contact.mjs';
import {contactGeometry,createBodyContact} from './body-contact.mjs';
function verifyGeometry(make){
 const g=make();let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=0;i<360;i++){
  const t=i*Math.PI/180,c=[Math.cos(t),.2+Math.sin(t)*.1,Math.sin(t)],r=.25,f=g.floorPoint(c,r,.03);
  check(Math.abs(f.height-(c[1]-r-.03))<1e-10,"signed height");
  check(Math.abs(f.penetration-Math.max(0,-f.height))<1e-10,"penetration");
  const v=g.anchorError([c,f.point],[c,f.projected]);
  check(Math.abs(v.max-Math.abs(f.height))<1e-10,"anchor residual");
  check(Math.abs(v.rms-v.max/Math.SQRT2)<1e-10,"rms");
 }
 return n;
}
const m=ikMath(),g=contactGeometry();let n=verifyGeometry(contactGeometry);
const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const d=createProfile(id),s=createSkeleton(d),b=createBodyControls(id),h=createHandControls(id),project=(j,q)=>j.startsWith('forearm')||j.startsWith('hand')?projectHandDelta(j.at(-1),j.startsWith('hand')?'hand':'forearm',q,m,h):b.constrain(j,q).q;
 const e=createBodyContact(d,s,m,g,createContactTracker,project),pose={index2L:[0,0,.3,Math.sqrt(.91)]},a=e.sample({pose});
 check(e.ids.length===11,'eleven contact proxies');
 check(Math.abs(a.footL.height)<1e-9,'rest floor');
 const root=[.04,.08,-.03],z=e.sample({pose,root});
 for(const k of e.ids)for(let i=0;i<2;i++)check(m.len(m.sub(z[k].points[i],m.add(a[k].points[i],root)))<1e-9,'3D translation');
 const tracker=e.createTracker({enterSeconds:.04}),conf=Object.fromEntries(e.ids.map(k=>[k,k.startsWith('foot')?1:0]));
 tracker.step({time:0,pose,confidence:conf});
 const tracked=tracker.step({time:.05,pose,confidence:conf});
 check(Object.keys(tracked.locks).length===2,'feet only locked');
 const r=e.solve({pose,root:[.025,.015,-.015],locks:tracked.locks,iterations:4,maxRootShift:.1});
 check(r.allContactsReached,'translated foot anchors reached');
 check(r.rootShift<=.1+1e-9,'root bound');
 check(r.cost<=r.initialCost+1e-10,'cost improves');
 check(r.pose.index2L===pose.index2L,'hand pose preserved');
 const target={palmL:a.palmL.points.map(v=>[v[0],v[1]-.08,v[2]])};
 const q=e.solve({pose,locks:target,maxRootShift:0,iterations:8});
 check(q.cost<=q.initialCost+1e-10,'palm objective');
 check(q.after.palmL<=q.before.palmL+1e-9,'palm residual');
 const final=s.forward(q.pose,q.root);
 for(const j of d.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(final[j.id].position,final[j.parent].position))-m.len(j.offset))<1e-8,'bone length');
 const conflict=e.solve({pose,locks:{...tracked.locks,palmL:[[100,0,100],[100,0,100]]},iterations:2});
 check(!conflict.allContactsReached,'unreachable reported');
 check(conflict.after.footL<=conflict.footCaps.footL+1e-9&&conflict.after.footR<=conflict.footCaps.footR+1e-9,'foot priority');
 check(!conflict.meshVerified&&!conflict.forceVerified,'scope');
 const airborne=e.solve({pose,root:[0,.3,0]});check(!airborne.allContactsReached&&airborne.rootShift===0,'no lock no correction');
}
console.log('A04e contact assertions:',n);
