import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createBodyControls} from './body-controls.mjs';
import {createHandControls} from './hand-controls.mjs';
import {ikMath,createLimbIK} from './limb-ik.mjs';
import {createConstrainedIK} from './constrained-ik.mjs';
import {retargetMath,createRetargeter} from './retarget.mjs';
import {proportionTargets,createProportionRetargeter} from './retarget-proportions.mjs';
const m=ikMath(),I=[0,0,0,1];let n=0,max=0;
const check=(v,s)=>{assert.ok(v,s);n++;};
for(let i=1;i<=360;i++){
 const t=i*Math.PI/180,q=[0,0,Math.sin(t/2),Math.cos(t/2)];
 const p=proportionTargets(m,{source:{origin:[0,0,0],mid:[1,0,0],end:[1,2,0],parentRotation:I,endRotation:I},target:{origin:[2,3,4],parentRotation:q},sourceLengths:[1,2],targetLengths:[.2,.3]});
 check(Math.abs(m.len(m.sub(p.mid,[2,3,4]))-.2)<1e-9,'upper length');
 check(Math.abs(m.len(m.sub(p.end,p.mid))-.3)<1e-9,'lower length');
 check(m.len(m.sub(p.end,m.add([2,3,4],m.rotate(q,[.2,.3,0]))))<1e-9,'parent rotation');
}
for(const a of ['male','female','usagi'])for(const b of ['male','female','usagi']){
 const sd=createProfile(a),td=createProfile(b),s=createSkeleton(sd),t=createSkeleton(td),body=createBodyControls(b),hand=createHandControls(b),ik=createConstrainedIK(td,t,createLimbIK(td,t,m),body,hand,m);
 const ids=new Set(t.order),mapping=s.order.filter(j=>ids.has(j)).map(j=>({source:j,target:j})),r=createRetargeter(sd,td,s,t,retargetMath(),{mapping}),engine=createProportionRetargeter(sd,td,s,t,r,ik,m);
 const pose={...createHandControls(a).pose('L',{forearm:[45,0]}).joints,index2R:[0,0,.1,Math.sqrt(.99)]};
 const out=engine.solve({pose,iterations:12}),w=t.forward(out.pose,out.root);
 check(out.limbs.length===4,'four limbs');
 for(const d of out.limbs){const end=(d.limb.startsWith('arm')?'hand':'foot')+d.limb.at(-1);check(Math.abs(d.residual-m.len(m.sub(w[end].position,d.target)))<1e-9,'honest residual');check(d.limitsApplied,'limits');max=Math.max(max,d.residual);}
 for(const j of td.joints.filter(j=>j.parent!==null))check(Math.abs(m.len(m.sub(w[j.id].position,w[j.parent].position))-m.len(j.offset))<1e-9,'native lengths');
 check(Math.abs(out.pose.index2R[2]-.1)<1e-9,'finger preserved');
 check(!out.contactVerified&&!out.meshVerified,'scope');
}
console.log('A07b proportion assertions:',n,'max constrained residual m:',max);
