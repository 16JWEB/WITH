// Reference-led V3 early-phrase prototype. Inferred 3D, not multi-view capture.
import {createV2FirestarterComparison} from './firestarter-v2-comparison-admin.js?v=6';
import {createDeformationV2} from './deformation-v2-admin.js?v=2';
const D=Math.PI/180,OFFSET=1.75,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// video time, chest yaw/pitch/roll, head yaw/pitch/roll, screen-right wrist & elbow pole, screen-left wrist & elbow pole, wrist flex R/L.
// Metres relative to shoulder in the reference camera-aligned coordinate system (+X screen-right, +Z toward camera).
const downR=[.035,-.52,.025],downL=[-.035,-.52,.025],poleR=[.14,-.24,.10],poleL=[-.14,-.24,.10];
export const KEYS=[
 [2.9,[0,0,4],[0,0,-4],downR,poleR,downL,poleL,[0,0]],
 [3.1,[-5,0,3],[0,0,-2],[-.12,-.25,.23],[.10,-.24,.16],downL,poleL,[5,0]],
 [3.2,[-8,0,1],[-5,0,0],[-.14,.015,.26],[.02,-.23,.18],[-.045,-.51,.03],poleL,[10,0]],
 [3.3,[-12,0,-1],[-12,0,1],[-.24,.035,.25],[-.02,-.20,.23],[-.04,-.50,.04],poleL,[12,-3]],
 [3.4,[-18,0,-2],[-22,0,2],[-.35,.08,.24],[-.13,-.19,.19],[-.05,-.51,.02],poleL,[18,-3]],
 [3.5,[-26,0,-2],[-40,0,4],[-.42,.075,.22],[-.16,-.12,.23],[-.04,-.52,.03],poleL,[14,0]],
 [3.6,[-28,2,-2],[-42,5,4],[-.46,.025,.20],[-.19,-.10,.21],[-.03,-.52,.01],poleL,[28,0]],
 [3.7,[-29,2,0],[-38,10,3],[-.44,-.035,.21],[-.16,-.14,.22],[-.05,-.51,.01],poleL,[34,0]],
 [3.8,[-22,3,0],[-30,12,2],[-.36,-.18,.20],[-.10,-.22,.19],[-.04,-.52,.02],poleL,[22,0]],
 [3.9,[-10,2,3],[-12,5,0],[-.18,-.44,.12],[.08,-.25,.13],downL,poleL,[8,0]],
 [4.0,[0,0,4],[0,0,-3],[.17,-.47,.03],[.15,-.23,.08],downL,poleL,[-8,0]],
 [4.2,[0,0,2],[0,0,-2],downR,poleR,[-.12,-.48,.06],poleL,[0,-8]],
 [4.3,[0,0,2],[0,0,-2],downR,poleR,[-.25,-.35,.12],[-.24,-.12,.12],[0,-10]],
 [4.4,[3,0,0],[0,0,0],[.04,-.48,-.09],poleR,[-.49,-.17,.08],[-.27,-.09,.06],[0,-5]],
 [4.5,[8,0,-1],[5,0,0],[.04,-.46,-.12],poleR,[-.48,-.13,.12],[-.25,-.08,.12],[0,0]],
 [4.6,[22,0,-2],[32,0,-2],[.04,-.45,-.12],poleR,[.39,.08,.25],[.14,-.05,.23],[0,12]],
 [4.7,[29,0,-2],[43,0,0],[.04,-.45,-.10],poleR,[.36,.12,.23],[.09,-.05,.25],[0,22]],
 [4.8,[25,0,-2],[35,3,2],[.04,-.46,-.09],poleR,[.25,.16,.24],[.02,.06,.26],[0,20]],
 [4.9,[15,-2,0],[15,-4,2],[.04,-.47,-.08],poleR,[.12,.32,.17],[-.04,.15,.23],[0,12]],
 [5.0,[4,-3,3],[0,-6,2],[.04,-.46,-.08],poleR,[-.06,.44,.12],[-.15,.15,.20],[0,8]],
 [5.1,[-12,-2,7],[-25,0,5],[.04,-.46,-.10],poleR,[-.27,.45,.05],[-.20,.20,.10],[0,-5]],
 [5.2,[-18,0,9],[-34,4,5],[.05,-.46,-.10],poleR,[-.29,.44,.05],[-.19,.21,.10],[0,-8]],
 [5.4,[-22,0,9],[-38,12,5],[.05,-.46,-.10],poleR,[-.28,.45,.04],[-.19,.21,.09],[0,-6]],
 [5.6,[-23,1,8],[-32,14,5],[.05,-.46,-.08],poleR,[-.35,.38,.06],[-.24,.15,.09],[0,0]],
 [5.7,[-20,1,6],[-22,12,4],[.02,-.36,.15],poleR,[-.48,.10,.10],[-.27,.02,.13],[6,10]],
 [5.8,[-10,0,4],[-12,8,2],[-.08,-.26,.20],poleR,[-.40,-.27,.06],[-.22,-.15,.10],[8,0]],
 [6.0,[0,0,0],[0,0,0],downR,poleR,downL,poleL,[0,0]]
];
export function createArmReconstruction(T){
 const engine=createV2FirestarterComparison(T),deform=createDeformationV2(T),V=a=>new T.Vector3(...(a||[0,0,0])),Q=()=>new T.Quaternion(),world=b=>b.getWorldPosition(V()),wq=b=>b.getWorldQuaternion(Q());
 const setWorld=(b,q)=>{b.quaternion.copy(wq(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 const orientation=a=>Q().setFromEuler(new T.Euler(a[1]*D,a[0]*D,a[2]*D,'YXZ'));
 function sample(t){let i=0;while(i<KEYS.length-2&&t>KEYS[i+1][0])i++;const a=KEYS[i],b=KEYS[i+1],u=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,k)=>v.map((x,j)=>x+(b[k+1][j]-x)*u));}
 function align(b,child,target){const from=world(child).sub(world(b)),to=target.clone().sub(world(b));if(from.lengthSq()<1e-10||to.lengthSq()<1e-10)return;setWorld(b,Q().setFromUnitVectors(from.normalize(),to.normalize()).multiply(wq(b)));}
 function arm(r,s,offset,pole,flex,weight){
  const b=r.bones,u=b['upperArm'+s],e=b['forearm'+s],h=b['hand'+s],o=world(u),oldE=world(e),oldH=world(h),l1=oldE.distanceTo(o),l2=oldH.distanceTo(oldE),target=oldH.clone().lerp(o.clone().add(V(offset)),weight);
  const delta=target.clone().sub(o),distance=clamp(delta.length(),Math.abs(l1-l2)+.004,l1+l2-.004),dir=delta.normalize();target.copy(o).addScaledVector(dir,distance);
  const projected=oldE.clone().sub(o).lerp(V(pole),weight);projected.addScaledVector(dir,-projected.dot(dir));if(projected.lengthSq()<1e-8)projected.set(0,0,1).addScaledVector(dir,-dir.z);if(projected.lengthSq()<1e-8)projected.set(0,1,0).addScaledVector(dir,-dir.y);projected.normalize();
  const a=(l1*l1-l2*l2+distance*distance)/(2*distance),elbow=o.clone().addScaledVector(dir,a).addScaledVector(projected,Math.sqrt(Math.max(0,l1*l1-a*a)));
  align(u,e,elbow);align(e,h,target);
  const handAxis=V([s==='R'?1:-1,0,0]),fore=world(h).sub(world(e)).normalize(),desired=fore.clone().applyAxisAngle(V([0,0,1]),(s==='R'?1:-1)*flex*D*weight);
  const current=wq(h),flat=Q().setFromUnitVectors(handAxis.clone().applyQuaternion(current),desired).multiply(current);setWorld(h,current.slerp(flat,weight));
  return {error:world(h).distanceTo(target),target:target.toArray(),elbow:world(e).toArray(),wrist:world(h).toArray(),lengths:[l1,l2]};
 }
 function createPair(){const pair=engine.createPair({final:true});function apply(t,enabled=true){const f=pair.apply(t),r=pair.b,video=t+OFFSET,weight=enabled?smooth((video-2.9)/.16)*smooth((6.0-video)/.20):0;if(weight<=0)return {frame:f,weight,arms:[]};const [torso,head,wr,er,wl,el,flex]=sample(video),b=r.bones;
  // World-space targets, distributed spine orientation; pelvis/root/feet untouched.
  const target=orientation(torso),oldChest=wq(b.upperChest);
  for(const [name,share] of [['spine',.12],['spine2',.25],['chest',.55],['upperChest',1]]){const bone=b[name];setWorld(bone,wq(bone).slerp(target,weight*share));}
  const headTarget=orientation(head);setWorld(b.neck,wq(b.neck).slerp(headTarget,weight*.55));setWorld(b.head,wq(b.head).slerp(headTarget,weight));
  for(const s of ['L','R'])b['eye'+s].quaternion.slerp(Q(),weight*.7);
  r.group.updateMatrixWorld(true);const arms=[arm(r,'R',wr,er,flex[0],weight),arm(r,'L',wl,el,flex[1],weight)];r.group.updateMatrixWorld(true);r.skeleton.update();deform.update(r,true,{strength:1,groundY:0});return {frame:f,weight,arms,head:wq(b.head).toArray(),chest:wq(b.upperChest).toArray(),oldChest:oldChest.toArray()};}
  return {...pair,apply};
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),bar=document.createElement('div'),seek=document.createElement('input'),angle=document.createElement('input'),mode=document.createElement('select'),play=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');d.id='v3ArmDialog';d.style.cssText='width:min(820px,94vw);max-height:93dvh;background:#142637;color:#eaf7ff;border:1px solid #7891aa;border-radius:12px;padding:12px;overflow:auto';wrap.style.cssText='height:min(48dvh,420px);width:100%';bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap';for(const [n,label] of [['v3','V3 궤적 후보'],['v2','V2 기존']])mode.add(new Option(label,n));mode.id='v3ArmMode';play.textContent='구간 반복 재생';close.textContent='닫기';bar.append(mode,play,close);seek.id='v3ArmSeek';seek.type='range';seek.min='1150';seek.max='4250';seek.step='10';seek.value='1150';seek.style.width='100%';angle.id='v3Orbit';angle.type='range';angle.min='0';angle.max='360';angle.step='1';angle.value='0';angle.style.width='100%';
  const views=document.createElement('div');views.style.cssText='display:flex;gap:5px;flex-wrap:wrap';for(const [deg,label] of [[0,'정면'],[90,'우측'],[180,'후면'],[270,'좌측']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{angle.value=String(deg);dirty=true;};views.append(b);}
  d.append('MASTER MOTION V3 · 팔·몸통·시선 360° 재구성 후보',wrap,'영상 구간 2.90~6.00초 (음원 오프셋 추정)',seek,'카메라 0~360°',angle,views,bar,status);document.body.append(d);
  let pair,renderer,observer,grid,raf=0,done=false,playing=false,time=1.15,last=0,dirty=true,frames=0;const intervals=[],times=[];const p95=a=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*.95)]:0;
  const cleanup=()=>{if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();pair?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();};function hide(){if(document.hidden)cleanup();}
  try{pair=createPair();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.01,20);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xeaf7ff,0x526477,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,4,5);scene.add(sun);grid=new T.GridHelper(6,24);scene.add(grid,pair.b.group);
   close.onclick=()=>d.close();play.onclick=()=>{playing=!playing;play.textContent=playing?'일시정지':'구간 반복 재생';last=0;dirty=true;};seek.oninput=()=>{playing=false;play.textContent='구간 반복 재생';time=Number(seek.value)/1000;dirty=true;};angle.oninput=()=>{dirty=true;};mode.onchange=()=>{dirty=true;};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();
   const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   function tick(now){if(!canAccess()||!d.open){cleanup();return;}if(playing&&last){intervals.push(now-last);if(intervals.length>120)intervals.shift();time+=Math.min(.08,(now-last)/1000);if(time>4.25)time=1.15+(time-4.25);dirty=true;}last=now;
    if(dirty){const begin=performance.now(),a=pair.apply(time,mode.value==='v3');times.push(performance.now()-begin);if(times.length>120)times.shift();const target=world(pair.b.bones.pelvis);target.y=.98;const theta=Number(angle.value)*D;cam.position.copy(target).add(V([Math.sin(theta)*3.7,.32,Math.cos(theta)*3.7]));cam.lookAt(target);renderer.render(scene,cam);seek.value=String(Math.round(time*1000));status.textContent='녹화 기준 '+(time+OFFSET).toFixed(2)+'초 · '+Number(angle.value)+'° · 추정 3D 깊이 / 무음 자세 검수';d.dataset.frames=String(++frames);d.dataset.angle=angle.value;d.dataset.time=String(time);d.dataset.mode=mode.value;d.dataset.error=String(Math.max(0,...a.arms.map(v=>v.error)));d.dataset.cpuP95=String(p95(times));d.dataset.frameP95=String(p95(intervals));dirty=false;}raf=requestAnimationFrame(tick);}
   raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {createPair,sample,preview};
}
