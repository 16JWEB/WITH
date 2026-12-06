import assert from 'node:assert/strict';
import * as T from 'three';
import {names} from '../world/master-motion-admin.js';
import {createHumanFirestarter} from '../world/backdancer-preview-motion.js';
const human=createHumanFirestarter(T),old=human.createClip({refined:false}),next=human.createClip();
const allowed=/^(clavicle|upperArm|forearm|hand)[RL]$/;
let changed=0,maxStep=0,previous=null,maxUnchanged=0;
const diff=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
for(let f=0;f<=480;f++){const a=old.sample(f/30),b=next.sample(f/30);assert.ok(diff(a.root,b.root)<1e-10,'root '+f);assert.ok(diff(a.contact,b.contact)<1e-10,'contact '+f);
 const inside=(f>30&&f<84)||(f>90&&f<132)||(f>216&&f<270);
 for(const n of names){const q=new T.Quaternion().fromArray(b.joints[n]),r=new T.Quaternion().fromArray(a.joints[n]);assert.ok(Math.abs(q.length()-1)<1e-6,'unit '+f+' '+n);if(!inside||!allowed.test(n)){const e=Math.min(diff(a.joints[n],b.joints[n]),diff(a.joints[n],b.joints[n].map(x=>-x)));maxUnchanged=Math.max(maxUnchanged,e);assert.ok(e<1e-8,'unchanged '+f+' '+n+' '+e);}else if(q.angleTo(r)>1e-5)changed++;
 if(previous&&allowed.test(n))maxStep=Math.max(maxStep,q.angleTo(new T.Quaternion().fromArray(previous.joints[n]))*180/Math.PI);}
 previous=b;
}
assert.ok(changed>100,'changed '+changed);assert.ok(maxStep<55,'maxStep '+maxStep);
const windows=[[42,66,'R'],[96,120,'L'],[234,264,'R']];const results=[];
for(const [a,b,s] of windows){function travel(clip){let sum=0;for(let f=a+1;f<=b;f++){for(const joint of ['upperArm','forearm','hand']){const n=joint+s;sum+=new T.Quaternion().fromArray(clip.sample(f/30).joints[n]).angleTo(new T.Quaternion().fromArray(clip.sample((f-1)/30).joints[n]))*180/Math.PI;}}return sum;}const before=travel(old),after=travel(next);assert.ok(after>before+1,'support travel '+a+' '+before+' '+after);results.push({a,b,s,before,after});}
const rig=human.verify();console.log(JSON.stringify({changed,maxStep,maxUnchanged,results,rig}));const formation=human.verifyFormation({step:6});console.log(JSON.stringify({formation}));
