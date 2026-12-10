import assert from 'node:assert/strict';
import {createProfile} from './profiles.mjs';
import {createSkeleton} from './skeleton.mjs';
import {createMotionSchema} from './motion-schema.mjs';
import {motionInterpolation} from './motion-sampler.mjs';
import {compressionMath,createMotionCompression} from './motion-compression.mjs';
function verifyCompression(make){
 const m=make(),interp={lerp:(a,b,t)=>a.map((v,i)=>v*(1-t)+b[i]*t),slerp:(a,b,t)=>{const x=2*Math.atan2(a[2],a[3]),y=2*Math.atan2(b[2],b[3]),z=x*(1-t)+y*t;return [0,0,Math.sin(z/2),Math.cos(z/2)];}};
 let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;};
 for(let i=1;i<=360;i++){
  const times=Array.from({length:31},(_,j)=>j/120),v=times.map(t=>[t*i/100,0,0]),r=m.simplify(times,v,"root",interp,1e-9,.25);
  check(r.indices.length===2,"linear keys");
  check(r.maxError<1e-9,"linear error");
  const q=times.map(t=>[0,0,Math.sin(t*i/100),Math.cos(t*i/100)]),a=m.simplify(times,q,"rotation",interp,1e-8,.25);
  check(a.indices.length===2,"rotation keys");
  check(a.maxError<1e-8,"rotation error");
  check(m.error(q[0],q[0].map(x=>-x),"rotation")===0,"sign equivalent");
 }
 const t=[0,.1,.2],v=[[0,0,0],[1,0,0],[0,0,0]];
 check(m.simplify(t,v,"root",interp,.01,1).indices.length===3,"spike retained");
 check(m.simplify(t,[[0,0,0],[.1,0,0],[.2,0,0]],"root",interp,.01,.1).indices.length===3,"span cap");
 return n;
}
let n=verifyCompression(compressionMath);const check=(v,s)=>{assert.ok(v,s);n++;};
for(const id of ['male','female','usagi']){
 const s=createSkeleton(createProfile(id)),schema=createMotionSchema(s),m=compressionMath(),engine=createMotionCompression(schema,m,motionInterpolation());
 const a=(value,kind='inferred',confidence=null)=>({value,kind,confidence,sourceId:'fixture'}),frames=[];
 for(let i=0;i<=120;i++){
  const t=i/120,joints={};
  for(const j of s.order)joints[j]=a([0,0,0,1]);
  joints.index2L=a([0,0,Math.sin(t*.3),Math.cos(t*.3)]);
  if(i===60)joints.index2L=a([0,0,Math.sin(t*.3),Math.cos(t*.3)],'authored');
  if(i===40)delete joints.index2R;
  frames.push({time:t,root:a([t,0,0]),joints,contacts:{footL:a(i<50?'planted':'released','authored')}});
 }
 const clip={schema:'WITH_MOTION_V1',units:'m',axes:'RH_Y_UP_Z_FORWARD',rotation:'LOCAL_REST_DELTA_XYZW',timeUnit:'s',skeletonId:id+'-synthetic-v1',clipId:'fixture',category:'generic',sources:[{id:'fixture',kind:'synthetic',reference:'test',method:'generated',license:'project-authored'}],frames};
 const original=schema.normalizeClip(clip).clip,enc=engine.encode(clip,{protectedTimes:[.4]}),decoded=engine.decode(JSON.parse(JSON.stringify(enc.packed))).clip;
 check(enc.diagnostics.keyReduction>.75,'key reduction');
 check(decoded.frames[60].joints.index2L.kind==='authored','authored retained');
 check(decoded.frames[40].joints.index2R.kind==='missing','missing retained');
 check(decoded.frames[50].contacts.footL.value==='released','contact boundary');
 let maxRoot=0,maxJoint=0,maxFinger=0;
 for(let i=0;i<frames.length;i++){
  const a=original.frames[i],b=decoded.frames[i];maxRoot=Math.max(maxRoot,m.error(a.root.value,b.root.value,'root'));
  check(a.time===b.time,'exact timestamp');
  check(JSON.stringify(a.contacts)===JSON.stringify(b.contacts),'contacts lossless');
  for(const j of s.order){
   if(a.joints[j].kind==='missing'){check(b.joints[j].kind==='missing','missing exact');continue;}
   const e=m.error(a.joints[j].value,b.joints[j].value,'rotation')*180/Math.PI;
   if(/^(thumb|index|middle|ring|pinky)/.test(j))maxFinger=Math.max(maxFinger,e);else maxJoint=Math.max(maxJoint,e);
   if(a.joints[j].kind!=='inferred')check(a.joints[j].kind===b.joints[j].kind&&a.joints[j].sourceId===b.joints[j].sourceId,'known provenance');
  }
 }
 check(maxRoot<=.0005&&maxJoint<=.25&&maxFinger<=.1,'decoded error limits');
 const p=schema.framePose(decoded.frames[30],{missingPolicy:'rest'});check(Number.isFinite(s.forward(p.pose,p.root).index3L.position[0]),'FK');
 console.log(id,'key reduction:',enc.diagnostics.keyReduction,'normalized JSON bytes:',Buffer.byteLength(JSON.stringify(original)),'packed JSON bytes:',Buffer.byteLength(JSON.stringify(enc.packed)),'max errors:',maxRoot,maxJoint,maxFinger);
}
console.log('A06e compression assertions:',n);
