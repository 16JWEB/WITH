// Stage 1: isolated anatomical motion adapter. Angles are authored rig targets, not clinical limits.
import {createMasterMotionLab} from './master-motion-lab-admin.js?v=2';
export const anatomy=(function anatomy(){
 const D=Math.PI/180,I=[0,0,0,1],clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const unit=q=>{if(!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.hypot(...q)<1e-10)throw Error('Invalid quaternion');const l=Math.hypot(...q);return q.map(x=>x/l);};
 const canonical=q=>{q=unit(q);const k=Math.abs(q[3])>1e-12?3:q.findIndex(x=>Math.abs(x)>1e-12);return q[k]<0?q.map(x=>-x):q;};
 const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
 const inv=q=>[-q[0],-q[1],-q[2],q[3]],axis=(i,s=1)=>[0,1,2].map(j=>i===j?s:0),X=axis(0),Y=axis(1),Z=axis(2);
 function angleAxis(a,d){return [...a.map(x=>x*Math.sin(d*D/2)),Math.cos(d*D/2)];}
 function decompose(q,a){q=canonical(q);const p=dot(q.slice(0,3),a),t=Math.hypot(p,q[3]);const twist=t<1e-9?I:canonical([...a.map(x=>x*p/t),q[3]/t]),swing=canonical(mul(q,inv(twist)));const l=Math.hypot(...swing.slice(0,3)),angle=2*Math.atan2(l,swing[3])/D;return {swing,twist,vector:l<1e-10?[0,0,0]:swing.slice(0,3).map(x=>x/l*angle),degrees:2*Math.atan2(dot(twist.slice(0,3),a),twist[3])/D};}
 const rules={};function add(n,a,u,v,ur,vr,tr){rules[n]=Object.freeze({axis:a,u,v,ur,vr,tr});}
 const central={pelvis:[[-35,40],[-25,25],[-45,45]],spine:[[-20,25],[-15,15],[-15,15]],spine2:[[-20,25],[-15,15],[-15,15]],chest:[[-20,25],[-18,18],[-22,22]],upperChest:[[-15,20],[-15,15],[-18,18]],neck:[[-45,50],[-35,35],[-60,60]],head:[[-25,30],[-20,20],[-30,30]]};
 for(const [n,[x,z,y]] of Object.entries(central))add(n,Y,X,Z,x,z,y);
 add('jaw',X,Y,Z,[-5,5],[-5,5],[-5,35]);
 for(const s of ['L','R']){const d=s==='L'?-1:1,h=-d,A=axis(0,d),B=axis(1,h),C=axis(2,h);
 add('eye'+s,Z,X,Y,[-30,30],[-40,40],[-5,5]);
 add('clavicle'+s,A,Y,C,[-25,25],[-20,30],[-20,20]);
 add('upperArm'+s,A,B,C,[-100,125],[-95,175],[-95,95]);
 add('forearm'+s,A,B,C,[-5,150],[-7,7],[-85,85]);
 add('hand'+s,A,B,C,[-25,40],[-80,85],[-8,8]);
 add('thigh'+s,axis(1,-1),X,axis(2,d),[-135,35],[-30,65],[-50,55]);
 add('shin'+s,axis(1,-1),X,axis(2,d),[-3,155],[-5,5],[-15,15]);
 add('foot'+s,Z,X,Y,[-25,55],[-20,20],[-25,25]);
 add('toe'+s,Z,X,Y,[-75,35],[-8,8],[-8,8]);
 for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++){const t=f==='thumb';add(f+k+s,A,B,C,k===1?[-30,30]:[-5,5],[-10,t?[45,65,80][k-1]:[90,110,80][k-1]],t&&k===1?[-35,35]:[-5,5]);}
 }
 Object.freeze(rules);
 function constrain(n,q){const r=rules[n];if(!r)return {q:unit(q),twist:0,swing:[0,0]};const p=decompose(q,r.axis);let u=clamp(dot(p.vector,r.u),...r.ur),v=clamp(dot(p.vector,r.v),...r.vr);const m=Math.hypot(u/(u<0?-r.ur[0]:r.ur[1]),v/(v<0?-r.vr[0]:r.vr[1]));if(m>1){u/=m;v/=m;}let tr=clamp(p.degrees,...r.tr);if(n.startsWith('shin')){const k=clamp(u/35,0,1);tr=clamp(tr,-(3+12*k),3+12*k);}const l=Math.hypot(u,v),s=l<1e-9?I:angleAxis(r.u.map((x,i)=>(x*u+r.v[i]*v)/l),l);return {q:unit(mul(s,angleAxis(r.axis,tr))),twist:tr,swing:[u,v]};}
 function verify(){let checks=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++;};for(const [n,r] of Object.entries(rules)){for(const [a,lim] of [[r.u,r.ur],[r.v,r.vr],[r.axis,r.tr]])for(const d of [lim[0],lim[1],lim[0]-15,lim[1]+15]){const q=angleAxis(a,d),p=constrain(n,q),neg=constrain(n,q.map(x=>-x));check(Math.abs(Math.hypot(...p.q)-1)<1e-9,n+' normalized');check(Math.abs(dot(p.q,neg.q))>1-1e-8,n+' sign invariant');check(p.swing[0]>=r.ur[0]-1e-8&&p.swing[0]<=r.ur[1]+1e-8&&p.swing[1]>=r.vr[0]-1e-8&&p.swing[1]<=r.vr[1]+1e-8&&p.twist>=r.tr[0]-1e-8&&p.twist<=r.tr[1]+1e-8,n+' limits');}const q=mul(angleAxis(r.u,r.ur[1]),angleAxis(r.axis,r.tr[1]));const p=constrain(n,q);check(p.q.every(Number.isFinite),n+' compound');}
 check(Math.abs(constrain('forearmL',angleAxis(Y,130)).swing[0]-130)<1e-6,'left elbow deep flex');check(Math.abs(constrain('forearmR',angleAxis(Y,-130)).swing[0]-130)<1e-6,'right elbow deep flex');check(Math.abs(constrain('shinL',angleAxis(X,145)).swing[0]-145)<1e-6,'deep knee');check(Math.abs(constrain('upperArmR',angleAxis(X,80)).twist-80)<1e-6,'axial rotation');return {checks,joints:Object.keys(rules).length};}
 return {rules,angleAxis,mul,inv,constrain,verify,decompose};
})();
export function createMasterMotionV2(T){
 const lab=createMasterMotionLab(T),S=['L','R'],I=[0,0,0,1],rad=Math.PI/180;
 function character(){
  const r=lab.character(),old=r.skeleton,all=[...old.bones],g=r.mesh.geometry,skinI=g.attributes.skinIndex,skinW=g.attributes.skinWeight;
  for(const s of S){
   const c=r.bones['clavicle'+s],a=r.bones['upperArm'+s],b=new T.Bone();b.name='scapula'+s;c.add(b);b.add(a);r.bones[b.name]=b;const index=all.length;all.push(b);
   // Split clavicle/shoulder skin weights into a new scapular influence without losing the original sum.
   const ci=all.indexOf(c);
   for(let i=0;i<skinI.count;i++){let j=-1,k=-1;for(let z=0;z<4;z++){if(skinI.getComponent(i,z)===ci&&skinW.getComponent(i,z)>0)j=z;else if(skinW.getComponent(i,z)===0)k=z;}if(j<0||k<0)continue;const w=skinW.getComponent(i,j)*.38;skinI.setComponent(i,k,index);skinW.setComponent(i,k,w);skinW.setComponent(i,j,skinW.getComponent(i,j)-w);}
  }
  skinI.needsUpdate=skinW.needsUpdate=true;r.group.updateMatrixWorld(true);r.skeleton=new T.Skeleton(all);r.mesh.bind(r.skeleton);r.mesh.normalizeSkinWeights();const dispose=r.dispose;r.dispose=()=>{r.skeleton.dispose();dispose();};return r;
 }
 function apply(r,joints={}){
  for(const b of r.skeleton.bones)b.quaternion.identity();
  const result={};for(const [n,q] of Object.entries(joints)){if(!r.bones[n]||n.startsWith('scapula')||n.includes('Twist'))continue;const a=anatomy.constrain(n,q);r.bones[n].quaternion.fromArray(a.q);result[n]=a;}
  for(const s of S){const d=s==='L'?-1:1,arm=r.bones['upperArm'+s],sc=r.bones['scapula'+s'],clav=r.bones['clavicle'+s];
   // Raise the shoulder girdle with the arm; compensate the humerus so its authored orientation is preserved.
   const up=new T.Vector3(d,0,0).applyQuaternion(arm.quaternion).y;
   const lift=Math.max(0,Math.min(1,(up-.25)/.75));
   sc.quaternion.setFromAxisAngle(new T.Vector3(0,0,d),lift*28*rad);
   arm.quaternion.premultiply(sc.quaternion.clone().invert()).normalize();
   for(const [n,factor] of [['upperArm',.42],['forearm',.55],['thigh',.35],['shin',.30]]){const p=result[n+s],b=r.bones[n+'Twist'+s];if(p&&b)b.quaternion.fromArray(anatomy.angleAxis(anatomy.rules[n+s].axis,-p.twist*factor));}
  }
  r.group.updateMatrixWorld(true);r.skeleton.update();return result;
 }
 function fixture(n,phase){const r=anatomy.rules[n],wave=Math.sin(phase),axis=phase<2*Math.PI?r.u:phase<4*Math.PI?r.v:r.axis,lim=phase<2*Math.PI?r.ur:phase<4*Math.PI?r.vr:r.tr;return anatomy.angleAxis(axis,wave>=0?wave*lim[1]:-wave*lim[0]);}
 function verify(){const r=character(),checks=[];const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};const g=r.mesh.geometry,w=g.attributes.skinWeight,ix=g.attributes.skinIndex,p=g.attributes.position;const V=new T.Vector3(),before=new Float64Array(p.count*3);let samples=0,maxMotion=0;try{
  check(r.mesh.isSkinnedMesh&&r.skeleton.bones.length===67,'67 actual skin bones');
  const used=new Set();for(let i=0;i<w.count;i++){let sum=0;for(let k=0;k<4;k++){const a=w.getComponent(i,k),b=ix.getComponent(i,k);if(a>0)used.add(b);if(!Number.isFinite(a)||a<0||b<0||b>=67)throw Error('invalid skin weight/index');sum+=a;}if(Math.abs(sum-1)>1e-5)throw Error('weight sum');}check(used.has(65)&&used.has(66),'both scapula bones weighted');
  apply(r);for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i);r.mesh.applyBoneTransform(i,V);V.toArray(before,i*3);}
  const cases=Object.entries(anatomy.rules).flatMap(([n,a])=>[[a.u,a.ur],[a.v,a.vr],[a.axis,a.tr]].flatMap(([ax,lim])=>lim.map(x=>[n,anatomy.angleAxis(ax,x)])));
  const motionByJoint={};for(const [n,q] of cases){apply(r,{[n]:q});let move=0;for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i);r.mesh.applyBoneTransform(i,V);if(![V.x,V.y,V.z].every(Number.isFinite))throw Error('nonfinite skin '+n);move=Math.max(move,Math.hypot(V.x-before[i*3],V.y-before[i*3+1],V.z-before[i*3+2]));}motionByJoint[n]=Math.max(motionByJoint[n]||0,move);maxMotion=Math.max(maxMotion,move);samples+=p.count;}
  check(Object.values(motionByJoint).every(x=>x>1e-5),'each anatomical joint moves actual vertices');check(r.skeleton.boneMatrices.every(Number.isFinite),'finite bone matrices');
  apply(r,{upperArmR:anatomy.angleAxis([0,0,1],100),forearmR:anatomy.angleAxis([1,0,0],65)});check(r.bones.scapulaR.quaternion.angleTo(new T.Quaternion())>.1,'scapular rhythm');check(r.bones.forearmTwistR.quaternion.angleTo(new T.Quaternion())>.1,'distributed twist');
  apply(r);let err=0;for(let i=0;i<p.count;i++){V.fromBufferAttribute(p,i);r.mesh.applyBoneTransform(i,V);err=Math.max(err,Math.hypot(V.x-before[i*3],V.y-before[i*3+1],V.z-before[i*3+2]));}check(err<1e-6,'restoration');
  return {checks,math:anatomy.verify(),bones:r.skeleton.bones.length,vertices:p.count,poses:cases.length,samples,maxMotion,restError:err};
 }finally{r.dispose();}}
 function preview(canAccess){if(!canAccess())throw Error('Admin required');const dialog=document.createElement('dialog'),wrap=document.createElement('div'),title=document.createElement('h3'),controls=document.createElement('div'),joint=document.createElement('select'),mode=document.createElement('select'),slider=document.createElement('input'),auto=document.createElement('button'),close=document.createElement('button'),info=document.createElement('p');title.textContent='MASTER MOTION V2 · 관절 회전 실험실';dialog.style.cssText='width:min(760px,94vw);max-height:92dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:12px';wrap.style.cssText='height:min(54dvh,440px);width:100%';for(const n of Object.keys(anatomy.rules))joint.add(new Option(n,n));joint.value='upperArmR';for(const [v,l] of [['u','굽힘/폄'],['v','벌림/기울기'],['axis','축 회전']])mode.add(new Option(l,v));slider.type='range';slider.min=-100;slider.max=100;slider.value=0;auto.textContent='자동 시연';close.textContent='닫기';controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px';controls.append(joint,mode,slider,auto,close);dialog.append(title,wrap,controls,info);document.body.append(dialog);
  let renderer,r,grid,observer,raf=0,done=false,playing=false;function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();r?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',dispose);dialog.remove();}function hide(){if(document.hidden)dispose();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,40);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xe9f7ff,0x506478,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);grid=new T.GridHelper(6,24);scene.add(grid);r=character();scene.add(r.group);camera.position.set(2.5,1.65,3.7);camera.lookAt(0,1,0);close.onclick=()=>dialog.close();auto.onclick=()=>{playing=!playing;auto.textContent=playing?'정지':'자동 시연';};slider.oninput=()=>{playing=false;auto.textContent='자동 시연';};dialog.addEventListener('close',dispose);dialog.addEventListener('cancel',dispose);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',dispose);dialog.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
  function tick(t){if(!canAccess()||!dialog.open){dispose();return;}const rule=anatomy.rules[joint.value],key=mode.value,lim=rule[key==='axis'?'tr':key+'r'],v=playing?Math.sin(t/900):Number(slider.value)/100,d=v>=0?v*lim[1]:-v*lim[0];apply(r,{[joint.value]:anatomy.angleAxis(rule[key],d)});info.textContent=joint.value+' · '+d.toFixed(1)+'° · 67본 · V1 안무 미변경';renderer.render(scene,camera);raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){dispose();throw e;}
 }
 return {character,apply,fixture,verify,preview};
}
