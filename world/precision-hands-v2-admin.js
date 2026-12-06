// V2 stage 4 independent precision hand lab. Existing V1 and dance engines are read-only.
import {createBodyIsolation} from './body-isolation-v2-admin.js?v=1';
import {createHandEngine} from './master-motion-hands-admin.js?v=1';
export const HAND_MODES=Object.freeze({wave:'연속 손가락 웨이브',tutting:'핑거터팅',sequence:'독립 순차 움직임',grasp:'손바닥 오므리기·쥐기',opposition:'엄지 맞섬',pinch:'엄지·검지 접촉',manual:'수동 관절 제어'});
const F=['thumb','index','middle','ring','pinky'],S=['L','R'],D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function createPrecisionHandsV2(T){
 const base=createBodyIsolation(T),legacy=createHandEngine(T),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const key=(f,k,s)=>f+(k+1)+s,unit=(x=0)=>{if(!Number.isFinite(x))throw Error('Invalid hand channel');return clamp(x,-1,1);};
 function wrist(s,{flex=0,deviation=0,twist=0}={}){const d=s==='L'?1:-1;return Q().setFromEuler(new T.Euler(d*unit(twist)*8*D,d*unit(deviation)*25*D,d*unit(flex)*65*D,'ZYX')).toArray();}
 function character(){
  const r=base.character();base.apply(r);const g=r.mesh.geometry,p=g.attributes.position;
  const attrs=S.map(s=>{const a=new Float32Array(p.count*3),start=r.parts['hand'+s],end=r.parts['thumb1'+s],b=r.bones['hand'+s],origin=b.getWorldPosition(V()); // bind coordinates use rest arm axis, not preview pose.
   const bind=new T.Matrix4().copy(r.skeleton.boneInverses[r.skeleton.bones.indexOf(b)]).invert(),inv=bind.clone().invert(),local=V(),delta=V(),d=s==='L'?-1:1;
   for(let i=start;i<end;i++){local.fromBufferAttribute(p,i).applyMatrix4(inv);const u=clamp(Math.abs(local.x)/.10,0,1),edge=clamp(Math.abs(local.z)/.055,0,1);delta.set(-d*.002*u, -.006*edge*u,-local.z*.10*u).transformDirection(bind).multiplyScalar(Math.hypot(.002*u,.006*edge*u,local.z*.10*u));if(u===0)delta.set(0,0,0);delta.toArray(a,i*3);}
   const attr=new T.BufferAttribute(a,3);attr.name='palmCup'+s;return attr;});
  g.morphAttributes.position.push(...attrs);r.mesh.updateMorphTargets();return r;
 }
 function inputPose(s,input={}){
  const a={},cup=clamp(unit(input.cup),0,1),opposition=clamp(unit(input.opposition),0,1);
  for(const [i,f] of F.entries()){const c=clamp(unit(input.curls?.[f]),0,1),spread=unit(input.spread),thumb=f==='thumb',limits=thumb?[50,50,50]:[85,100,75];
   for(let k=0;k<3;k++){const manual=input.joints?.[f+(k+1)],flex=manual===undefined?c*limits[k]:clamp(unit(manual)*limits[k],thumb?0:-8,limits[k]);
    a[key(f,k,s)]=[flex,k===0?(thumb?-32*opposition:(2-i)*7*spread):0,k===0&&thumb?28*opposition:0];}
   // Distal coupling only when no independently authored distal channel exists.
   if(!thumb&&input.joints?.[f+'3']===undefined)a[key(f,2,s)][0]=Math.min(75,a[key(f,1,s)][0]*.72);
  }
  return {angles:a,wrist:wrist(s,input.wrist),contact:input.contact?['thumb','index']:null,cup};
 }
 function preset(mode,t,s){if(!Number.isFinite(t)||!S.includes(s)||!Object.hasOwn(HAND_MODES,mode))throw Error('Invalid precision preset');const phase=t*Math.PI*2+(s==='R'?.32:0),curls={},joints={};let cup=0,spread=.5,opposition=0,contact=false;const w=(1+Math.sin(phase))/2;
  for(const [i,f] of F.entries()){if(mode==='wave')curls[f]=.5+.45*Math.sin(phase-i*.74);else if(mode==='sequence')curls[f]=Math.pow((1+Math.cos(phase-i*2*Math.PI/5))/2,4);else if(mode==='tutting'){curls[f]=.5+.42*Math.sin(phase*.5+i*1.1);joints[f+'2']=.5+.45*Math.cos(phase*.5+i*1.1);joints[f+'3']=.12+.10*Math.sin(phase+i);}else if(mode==='grasp')curls[f]=w;else if(mode==='opposition')curls[f]=f==='thumb'?.2+.35*w:.08;else if(mode==='pinch')curls[f]=f==='thumb'?.35:f==='index'?.38:.85;else curls[f]=0;}
  if(mode==='grasp'){cup=w;spread=1-w;opposition=w*.65;}if(mode==='opposition'){opposition=w;cup=.3*w;}if(mode==='pinch'){opposition=.7;cup=.35;contact=true;spread=.4;}
  return {curls,joints,cup,spread,opposition,contact,wrist:{flex:.25*Math.sin(phase*.5),deviation:.24*Math.cos(phase*.5),twist:.2*Math.sin(phase*.5)}};
 }
 function apply(r,s,input={},options={}){
  if(!S.includes(s))throw Error('Invalid side');const pose=inputPose(s,input);
  // Existing local calibrated solver stays read-only; V2 adds continuous authored channels and bounded palm shape.
  const result=legacy.apply(r,s,pose,{collision:options.collision!==false,iterations:options.iterations??4});
  r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary['palmCup'+s]]=pose.cup;
  r.group.updateMatrixWorld(true);r.skeleton.update();return result;
 }
 // Adversarial converging finger poses, separate from ordinary presets.
 function adaptDance(r,s,weight){
  if(!S.includes(s)||!Number.isFinite(weight)||weight<0||weight>1)throw Error('Invalid dance hand channel');
  const d=s==='L'?1:-1,names=F.flatMap(f=>[0,1,2].map(k=>key(f,k,s))),saved=Object.fromEntries(names.map(n=>[n,r.bones[n].quaternion.clone()]));
  const decode=q=>{const e=new T.Euler().setFromQuaternion(q,'ZYX');return [d*e.z/D,d*e.y/D,d*e.x/D];};
  const encode=a=>Q().setFromEuler(new T.Euler(d*a[2]*D,d*a[1]*D,d*a[0]*D,'ZYX'));
  const angles=Object.fromEntries(names.map(n=>[n,decode(saved[n])])),measure=a=>legacy.metrics(legacy.geometry(r.bones,s,a),null).penetration;
  const before=measure(angles),desired=Object.fromEntries(names.map(n=>[n,angles[n].slice()]));
  let curl=0;
  for(const f of F.slice(1)){const pip=desired[key(f,1,s)][0],dip=desired[key(f,2,s)];curl+=clamp(pip/100,0,1)/4;dip[0]+=.35*(clamp(pip*.72,0,75)-dip[0]);}
  // Small opposition derived from authored grip strength, not an invented gesture track.
  const thumb=desired[key('thumb',0,s)];thumb[1]-=curl*5;thumb[2]+=curl*6;
  const solved=legacy.solve(r.bones,s,{angles:desired,wrist:null,contact:null},{collision:true,iterations:3});
  let delta=0;for(const n of names){const q=encode(solved.angles[n]),angle=saved[n].angleTo(q);r.bones[n].quaternion.copy(saved[n]).slerp(q,weight*Math.min(1,8*D/Math.max(angle,1e-9))).normalize();delta=Math.max(delta,r.bones[n].quaternion.angleTo(saved[n]));}
  let after=measure(Object.fromEntries(names.map(n=>[n,decode(r.bones[n].quaternion)])));
  if(after>before+1e-10){for(const n of names)r.bones[n].quaternion.copy(saved[n]);after=before;delta=0;}
  const cup=weight*curl*.55;r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary['palmCup'+s]]=cup;
  r.group.updateMatrixWorld(true);r.skeleton.update();return {before,after,delta,cup};
 }
 function verifyStress(r){
  let cases=0,overlapCases=0,before=0,after=0,worstIncrease=0;
  for(const s of S)for(const flex of [0,25,55,80])for(const spread of [15,25,30]){
   const angles=inputPose(s,{}).angles;
   for(const [f,k,sign] of [['index',0,-1],['middle',0,1],['ring',0,-1],['pinky',0,1]])angles[key(f,k,s)]=[flex,sign*spread,0];
   const pose={angles,contact:null,wrist:null},a=legacy.solve(r.bones,s,pose,{collision:true,iterations:5});
   cases++;before+=a.before.penetration;after+=a.after.penetration;worstIncrease=Math.max(worstIncrease,a.after.penetration-a.before.penetration);if(a.before.penetration>1e-10)overlapCases++;
  }
  if(overlapCases===0||!(after<before)||worstIncrease>1e-10)throw Error('Adversarial overlap correction not demonstrated');
  return {cases,overlapCases,before,after,worstIncrease};
 }
 function verify(){
  const r=character(),checks=[],check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);},p=r.mesh.geometry.attributes.position,v=V(),before=V(),rest=Object.fromEntries(r.skeleton.bones.map(b=>[b.name,b.position.length()]));let frames=0,samples=0,collisionBefore=0,collisionAfter=0,worstIncrease=0,maxLength=0,maxQuat=0,tipBefore=0,tipAfter=0,tipCount=0;
  try{check(r.skeleton.bones.length===67&&r.mesh.isSkinnedMesh,'67 weighted bones retained');
   const skinI=r.mesh.geometry.attributes.skinIndex,skinW=r.mesh.geometry.attributes.skinWeight,used=new Set();for(let i=0;i<p.count;i++)for(let j=0;j<4;j++)if(skinW.getComponent(i,j)>0)used.add(skinI.getComponent(i,j));
   const moved=[];for(const s of S)for(const f of F)for(let k=1;k<=3;k++){const n=key(f,k-1,s),bone=r.bones[n];check(used.has(r.skeleton.bones.indexOf(bone)),n+' weighted');base.apply(r);const i=r.parts[n]+17;r.mesh.getVertexPosition(i,before);bone.quaternion.setFromAxisAngle(new T.Vector3(0,0,1),.6*(s==='L'?1:-1));r.group.updateMatrixWorld(true);r.skeleton.update();r.mesh.getVertexPosition(i,v);moved.push(v.distanceTo(before));}
   check(Math.min(...moved)>1e-5,'all 30 finger joints deform actual vertices');
   base.apply(r);apply(r,'L',{curls:{index:.8},joints:{index1:.8,index2:0,index3:0}},{collision:false});check(r.bones.index1L.quaternion.angleTo(Q())>.5&&r.bones.index2L.quaternion.angleTo(Q())<1e-7&&r.bones.index1R.quaternion.angleTo(Q())<1e-7,'isolated finger and side control');
   base.apply(r);apply(r,'L',{cup:1},{collision:false});let palmDelta=0;for(let i=r.parts.handL;i<r.parts.thumb1L;i++){r.mesh.getVertexPosition(i,v);r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary.palmCupL]=0;r.mesh.getVertexPosition(i,before);r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary.palmCupL]=1;palmDelta=Math.max(palmDelta,v.distanceTo(before));}check(palmDelta>.0005,'actual palm corrective mesh motion');
   for(const mode of Object.keys(HAND_MODES).filter(n=>n!=='manual'))for(let f=0;f<=60;f++){base.apply(r);for(const s of S){const a=apply(r,s,preset(mode,f/30,s),{iterations:3});collisionBefore+=a.before.penetration;collisionAfter+=a.after.penetration;worstIncrease=Math.max(worstIncrease,a.after.penetration-a.before.penetration);if(a.before.tipDistance!==null){tipCount++;tipBefore+=Math.abs(a.before.tipDistance-.012);tipAfter+=Math.abs(a.after.tipDistance-.012);}}
    frames++;for(const b of r.skeleton.bones){maxLength=Math.max(maxLength,Math.abs(b.position.length()-rest[b.name]));maxQuat=Math.max(maxQuat,Math.abs(b.quaternion.length()-1));}
    if(!r.skeleton.boneMatrices.every(Number.isFinite))throw Error('Nonfinite bones');if(f%4===0)for(let i=0;i<p.count;i++){r.mesh.getVertexPosition(i,v);if(![v.x,v.y,v.z].every(Number.isFinite))throw Error('Nonfinite skin');samples++;}
   }
   check(collisionAfter<=collisionBefore+1e-9,'aggregate segment overlap not increased');check(tipCount>0&&tipAfter<tipBefore,'pinch proxy tip error reduced');check(maxLength<1e-8&&maxQuat<1e-8,'fixed bone lengths and unit rotations');
   base.apply(r);const pose=preset('wave',.7,'L');apply(r,'L',pose);const snapshot=r.skeleton.bones.map(b=>b.quaternion.toArray());base.apply(r);apply(r,'L',pose);check(JSON.stringify(snapshot)===JSON.stringify(r.skeleton.bones.map(b=>b.quaternion.toArray())),'deterministic seek');
   base.apply(r);check(r.mesh.morphTargetInfluences.every(x=>x===0),'morph neutral reset');const stress=verifyStress(r);check(stress.overlapCases>0,'adversarial converging finger overlap reduced');return {checks,stress,bones:67,fingerJoints:30,frames,samples,collisionBefore,collisionAfter,worstIncrease,tipBefore,tipAfter,tipCount,maxLength,maxQuat,palmDelta,minFingerVertexMotion:Math.min(...moved)};
  }finally{r.dispose();}
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),mode=document.createElement('select'),side=document.createElement('select'),close=document.createElement('button'),pause=document.createElement('button'),manual=document.createElement('div'),status=document.createElement('p'),compare=document.createElement('select');d.id='precisionHandDialog';d.style.cssText='width:min(760px,94vw);max-height:92dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:12px';wrap.style.cssText='height:min(48dvh,420px);width:100%';for(const [k,v] of Object.entries(HAND_MODES))mode.add(new Option(v,k));for(const s of S)side.add(new Option(s==='L'?'왼손':'오른손',s));for(const [k,v] of [['v2','V2 정밀 보정'],['v1','기존 손 엔진']])compare.add(new Option(v,k));close.textContent='닫기';pause.textContent='일시정지';
  const values={},fields=[...F.map(f=>[f,f]),['joint1','선택 손가락 1관절'],['joint2','선택 손가락 2관절'],['joint3','선택 손가락 3관절'],['cup','손바닥'],['opposition','엄지 맞섬'],['spread','벌리기'],['flex','손목 굽힘'],['deviation','손목 좌우'],['twist','손목 회전']],finger=document.createElement('select');for(const f of F)finger.add(new Option(f,f));manual.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:5px';manual.append(finger);
  for(const [k,label] of fields){const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.type='range';i.min=['spread','flex','deviation','twist','joint1','joint2','joint3'].includes(k)?-100:0;i.max=100;i.value=0;i.style.width='100%';i.oninput=()=>values[k]=Number(i.value)/100;l.append(i);manual.append(l);}
  d.append('MASTER MOTION V2 · 정밀 손 실험실',wrap,mode,side,compare,pause,close,manual,status);document.body.append(d);
  let r,renderer,obs,raf=0,done=false,paused=false,last=0,t=0;
  function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);obs?.disconnect();r?.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',dispose);d.remove();}
  function hide(){if(document.hidden)dispose();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));wrap.append(renderer.domElement);const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.01,10);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xf1faff,0x657080,2));const light=new T.DirectionalLight(0xffffff,2.3);light.position.set(2,4,3);scene.add(light);r=character();scene.add(r.group);close.onclick=()=>d.close();pause.onclick=()=>{paused=!paused;pause.textContent=paused?'재생':'일시정지';};d.addEventListener('close',dispose);d.addEventListener('cancel',dispose);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',dispose);d.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();};obs=new ResizeObserver(resize);obs.observe(wrap);resize();
   function tick(now){if(!canAccess()||!d.open){dispose();return;}if(!paused&&last)t+=Math.min(.05,(now-last)/1000);last=now;const s=side.value;manual.style.display=mode.value==='manual'?'grid':'none';base.apply(r);let stats;if(compare.value==='v1'&&mode.value!=='manual'){const mapping={wave:'wave',tutting:'tutting',sequence:'sequence',grasp:'open-close',opposition:'heart',pinch:'heart'};stats=legacy.apply(r,s,legacy.preset(mapping[mode.value],t,s),{iterations:2});}else{const input=mode.value==='manual'?{curls:values,joints:Object.fromEntries([1,2,3].map(k=>[finger.value+k,values['joint'+k]]).filter(x=>x[1]!==undefined)),cup:values.cup,opposition:values.opposition,spread:values.spread,wrist:{flex:values.flex,deviation:values.deviation,twist:values.twist}}:preset(mode.value,t,s);stats=apply(r,s,input,{iterations:2});}
    const b=r.bones['hand'+s],p=b.getWorldPosition(V()),q=b.getWorldQuaternion(Q());p.add(new T.Vector3(s==='L'?-.065:.065,0,0).applyQuaternion(q));cam.position.copy(p).add(new T.Vector3(0,.26,.36).applyQuaternion(q));cam.up.set(0,1,0).applyQuaternion(q);cam.lookAt(p);renderer.render(scene,cam);status.textContent='30 손가락 관절 · 겹침 지표 '+(stats.after?.penetration??0).toFixed(6)+' · '+(compare.value==='v1'&&mode.value!=='manual'?'기존':'V2');d.dataset.frames=String(Number(d.dataset.frames||0)+1);raf=requestAnimationFrame(tick);}
   raf=requestAnimationFrame(tick);
  }catch(e){dispose();throw e;}return {close:dispose};
 }
 return {character,inputPose,preset,apply,verify,preview,adaptDance};
}
