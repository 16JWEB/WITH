// WITH MASTER MOTION stage 1 — admin-only foundation; no human mocap inferred from Usagi.
function masterMotion(){
 const FPS=30,VERSION=1,MAX_DANCERS=3,names=[],defs={};
 function add(n,p,o){names.push(n);defs[n]=Object.freeze({parent:p,offset:Object.freeze(o)});}
 add('root',null,[0,0,0]);add('pelvis','root',[0,.94,0]);add('spine','pelvis',[0,.10,0]);add('spine2','spine',[0,.11,0]);add('chest','spine2',[0,.12,0]);add('upperChest','chest',[0,.12,0]);add('neck','upperChest',[0,.13,0]);add('head','neck',[0,.09,0]);add('jaw','head',[0,-.025,.065]);add('eyeL','head',[-.032,.065,.09]);add('eyeR','head',[.032,.065,.09]);
 for(const [s,d] of [['L',-1],['R',1]]){
  add('clavicle'+s,'upperChest',[d*.07,.045,0]);add('upperArm'+s,'clavicle'+s,[d*.13,0,0]);add('upperArmTwist'+s,'upperArm'+s,[d*.13,0,0]);add('forearm'+s,'upperArm'+s,[d*.29,0,0]);add('forearmTwist'+s,'forearm'+s,[d*.12,0,0]);add('hand'+s,'forearm'+s,[d*.26,0,0]);
  for(const [i,f] of ['thumb','index','middle','ring','pinky'].entries()){let p='hand'+s;for(let j=1;j<=3;j++){const k=f+j+s;add(k,p,j===1?[d*.065,0,(2-i)*.018]:[d*(f==='thumb'?.024:.035),0,0]);p=k;}}
  add('thigh'+s,'pelvis',[d*.095,-.04,0]);add('thighTwist'+s,'thigh'+s,[0,-.20,0]);add('shin'+s,'thigh'+s,[0,-.43,0]);add('shinTwist'+s,'shin'+s,[0,-.20,0]);add('foot'+s,'shin'+s,[0,-.42,0]);add('toe'+s,'foot'+s,[0,-.025,.13]);
 }
 Object.freeze(defs);Object.freeze(names);
 const I=[0,0,0,1],finite=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
 function unit(q){if(!finite(q,4)||Math.hypot(...q)<1e-8)throw Error('Invalid quaternion');const n=Math.hypot(...q);return q.map(v=>v/n);}
 function slerp(a,b,t){let dot=a.reduce((v,x,i)=>v+x*b[i],0);if(dot<0){b=b.map(x=>-x);dot=-dot;}if(dot>.9995)return unit(mix(a,b,t));const h=Math.acos(clamp(dot,-1,1)),s=Math.sin(h);return a.map((v,i)=>(Math.sin((1-t)*h)*v+Math.sin(t*h)*b[i])/s);}
 // Metres, +Y up, +Z forward; local bind-relative quaternion xyzw. Sparse channels default to identity.
 function compileClip({id,frames,source='synthetic',fps=FPS}){
  if(typeof id!=='string'||!id||fps!==FPS||!Array.isArray(frames)||frames.length<2||!['synthetic','human-reference','human-estimate','usagi-retarget'].includes(source))throw Error('Invalid clip');
  const keys=frames.map((f,i)=>{if(f.frame!==i||!finite(f.root,3)||!finite(f.contact,2)||f.contact.some(v=>v<0||v>1)||!f.joints||typeof f.joints!=='object'||Array.isArray(f.joints))throw Error('Invalid frame '+i);
   for(const k of Object.keys(f.joints))if(!Object.hasOwn(defs,k))throw Error('Unknown joint '+k);
   return {root:f.root.slice(),contact:f.contact.slice(),joints:Object.fromEntries(names.map(k=>[k,unit(f.joints[k]??I)]))};});
  return Object.freeze({id,source,fps,duration:(keys.length-1)/FPS,frameCount:keys.length,sample(seconds){if(!Number.isFinite(seconds))throw Error('Invalid time');const f=clamp(seconds*FPS,0,keys.length-1),a=Math.floor(f),b=Math.min(a+1,keys.length-1),t=f-a;return {root:mix(keys[a].root,keys[b].root,t),contact:mix(keys[a].contact,keys[b].contact,t),joints:Object.fromEntries(names.map(k=>[k,slerp(keys[a].joints[k],keys[b].joints[k],t)]))};}});
 }
 function formation(count,{spacing=1.5,side=1}={}){if(!Number.isInteger(count)||count<0||count>MAX_DANCERS||!Number.isFinite(spacing)||spacing<=0||![1,-1].includes(side))throw Error('Invalid formation');return (count===1?[[side,-.65]]:count===2?[[-1,-.85],[1,-.85]]:count===3?[[-1,-.8],[1,-.8],[0,-1.9]]:[]).map(([x,z])=>[x*spacing,0,z*spacing]);}
 function createClock({audioTime=()=>null}={}){let t=0;return {reset(seconds=0){if(!Number.isFinite(seconds)||seconds<0)throw Error('Invalid seek');t=seconds;},tick(dt){if(!Number.isFinite(dt)||dt<0)throw Error('Invalid dt');const media=audioTime();t=Number.isFinite(media)&&media>=0?Math.max(t,media):t+dt;return t;},get time(){return t;}};}
 function createHumanoidRig(T){const group=new T.Group(),bones={};group.name='WITH master humanoid';for(const n of names){const b=new T.Bone();b.name=n;b.position.set(...defs[n].offset);(defs[n].parent?bones[defs[n].parent]:group).add(b);bones[n]=b;}group.updateMatrixWorld(true);return {group,bones,skeleton:new T.Skeleton(names.map(n=>bones[n]))};}
 function createRetargeter(T,{group,bones,mapping={},basis={},rootScale=1,soleOffset=.05,groundAt=()=>0,moveRoot=null,footIK=true}){
  if(!group||!bones||!Number.isFinite(rootScale)||rootScale<=0||!Number.isFinite(soleOffset)||soleOffset<0)throw Error('Invalid target');
  const targets={},used=new Set(),rest={},bases={},locks={L:null,R:null};
  for(const k of names){const n=Object.hasOwn(mapping,k)?mapping[k]:k;if(n==null)continue;const b=bones[n];if(!b)continue;if(used.has(b))throw Error('Duplicate target joint');used.add(b);targets[k]=b;rest[k]=b.quaternion.clone();bases[k]=new T.Quaternion().fromArray(unit(basis[k]??I));}
  const origin=group.position.clone(),heading=group.quaternion.clone(),v=new T.Vector3(),q=new T.Quaternion(),delta=new T.Quaternion(),pq=new T.Quaternion(),world=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),inv=new T.Quaternion(),footQ=new T.Quaternion(),offset=new T.Vector3();
  function reset(){locks.L=locks.R=null;group.position.copy(origin);for(const k in targets)targets[k].quaternion.copy(rest[k]);group.updateMatrixWorld(true);}
  function solve(s,contact){const foot=targets['foot'+s],hip=targets['thigh'+s],knee=targets['shin'+s];if(!footIK||!foot||!hip||!knee)return;
   foot.getWorldPosition(world);if(contact<.45){locks[s]=null;return;}if(!locks[s]&&contact>=.7){const y=groundAt(world.x,world.z);if(Number.isFinite(y))locks[s]=new T.Vector3(world.x,y+soleOffset,world.z);}
   const target=locks[s];if(!target)return;foot.getWorldQuaternion(footQ);
   for(let i=0;i<5;i++)for(const joint of [knee,hip]){joint.getWorldPosition(v);foot.getWorldPosition(a);a.sub(v);b.copy(target).sub(v);if(a.lengthSq()<1e-10||b.lengthSq()<1e-10)continue;a.normalize();b.normalize();q.setFromUnitVectors(a,b);joint.parent.getWorldQuaternion(pq);delta.copy(inv.copy(pq).invert()).multiply(q).multiply(pq);q.identity().slerp(delta,Math.min(.8,contact));joint.quaternion.premultiply(q).normalize();joint.updateMatrixWorld(true);}
   foot.parent.getWorldQuaternion(pq);foot.quaternion.copy(pq.invert().multiply(footQ));foot.updateMatrixWorld(true);
  }
  function apply(pose,{slot=[0,0,0]}={}){if(!finite(slot,3))throw Error('Invalid slot');v.fromArray(pose.root).multiplyScalar(rootScale).add(offset.fromArray(slot)).applyQuaternion(heading).add(origin);
   const proposed=v.clone();if(moveRoot){const allowed=moveRoot(group.position.clone(),proposed);if(!allowed||!finite([allowed.x,allowed.y,allowed.z],3))throw Error('Invalid collision response');group.position.copy(allowed);}else group.position.copy(proposed);
   for(const k in targets){const base=bases[k];q.copy(base).multiply(delta.fromArray(pose.joints[k])).multiply(inv.copy(base).invert());targets[k].quaternion.copy(rest[k]).multiply(q).normalize();}
   group.updateMatrixWorld(true);solve('L',pose.contact[0]);solve('R',pose.contact[1]);}
  return {apply,reset,clearContacts(){locks.L=locks.R=null;},mappedCount:used.size};
 }
 function createSession({clip,targets,canAccess,audioTime=()=>null}){if(!canAccess()||!Array.isArray(targets)||targets.length>MAX_DANCERS)throw Error('Administrator session required');const clock=createClock({audioTime});let active=true,resetDone=false;const slots=formation(targets.length);
  function stop(){active=false;if(!resetDone){resetDone=true;targets.forEach(t=>t.reset());}}
  return {tick(dt){if(!canAccess()){stop();return false;}if(!active)return false;const time=clock.tick(dt),pose=clip.sample(time);targets.forEach((t,i)=>t.apply(pose,{slot:slots[i]}));if(time>=clip.duration){active=false;return false;}return true;},stop,get active(){return active;}};
 }
 function selfTest(T){let checks=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};const clip=compileClip({id:'stage1-fixture',frames:[{frame:0,root:[0,0,0],contact:[0,0],joints:{}},{frame:1,root:[.3,0,.6],contact:[1,0],joints:{neck:[0,1,0,0]}}]});const half=clip.sample(1/60);check(names.length===65,'joint count');check(names.every(n=>!defs[n].parent||names.indexOf(defs[n].parent)<names.indexOf(n)),'hierarchy');check(formation(3).length===3,'formation');check(Math.abs(half.root[2]-.3)<1e-8,'root interpolation');check(Math.abs(Math.hypot(...half.joints.neck)-1)<1e-8,'quaternion');check(half.contact[0]===.5,'contact');check(clip.sample(10).root[2]===.6,'end clamp');let audio=0;const clock=createClock({audioTime:()=>audio});check(clock.tick(1)===0,'buffering');audio=.25;check(clock.tick(1)===.25,'audio sync');clock.reset();check(clock.time===0,'reset');let invalid=false;try{formation(4);}catch{invalid=true;}check(invalid,'formation limit');let deny=false;try{createSession({clip,targets:[],canAccess:()=>false});}catch{deny=true;}check(deny,'access');let access=true,applied=0,reset=0;const session=createSession({clip,targets:[{apply(){applied++;},reset(){reset++;}}],canAccess:()=>access});session.tick(1/60);access=false;session.tick(1/60);check(applied===1&&reset===1&&!session.active,'access loss cleanup');if(T){const rig=createHumanoidRig(T),retarget=createRetargeter(T,{...rig,footIK:false});check(retarget.mappedCount===65,'mapping');retarget.apply(half);check(Math.abs(rig.group.position.z-.3)<1e-8,'actual root');check(Math.abs(rig.bones.neck.quaternion.y-Math.SQRT1_2)<1e-6,'neck retarget');retarget.reset();check(rig.group.position.length()<1e-8,'restore');rig.skeleton.dispose();}return {joints:names.length,checks,pure:true,three:!!T};}
 return {FPS,VERSION,MAX_DANCERS,names,defs,compileClip,formation,createClock,createHumanoidRig,createRetargeter,createSession,selfTest};
}
export const {FPS,VERSION,MAX_DANCERS,names,defs,compileClip,formation,createClock,createHumanoidRig,createRetargeter,createSession,selfTest}=masterMotion();
