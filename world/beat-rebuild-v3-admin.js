// V3 follow-up: reference-led opening, staggered palms and five beat accents.
// All time values are recording seconds. Provisional offset, not measured audio cue timing.
import {createArmReconstruction} from './arm-reconstruction-v3-admin.js?v=1';
import {createDeformationV2} from './deformation-v2-admin.js?v=2';
const D=Math.PI/180,OFFSET=1.75,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export const BEATS=[{video:8.62,side:'L',label:'삐'},{video:8.93,side:'R',label:'걱'},{video:9.28,side:'L',label:'삐'},{video:9.54,side:'L',label:'삐'},{video:9.76,side:'R',label:'꺽'}];
// Each key: time, R wrist target, L wrist target (shoulder-relative world axes), R/L palm openness,
// chest yaw/pitch/roll, independent head yaw/pitch/roll. +X is screen-right.
const lowR=[.13,-.46,-.10],lowL=[-.13,-.46,-.10];
export const PHRASE=[
 [6.0,[.20,-.34,.12],[-.22,-.35,.10],[.7,.7],[-8,2,3],[-5,1,0]],
 [6.25,[.26,-.15,.14],[-.26,-.16,.15],[.8,.8],[-14,0,-3],[0,2,1]],
 [6.5,[.14,.04,.31],[-.15,-.06,.32],[.85,.85],[3,5,4],[0,6,0]],
 [6.75,[.08,.14,.36],[-.13,-.08,.40],[1,1],[5,7,5],[0,8,1]],
 [7.0,[.05,.19,.37],[-.09,-.04,.43],[1,1],[4,8,5],[0,9,2]],
 [7.15,[-.13,.21,.34],[-.10,-.08,.42],[1,1],[4,7,5],[-3,7,1]],
 [7.30,[.06,.29,.34],[-.10,.06,.43],[1,1],[1,3,4],[0,3,0]],
 [7.50,[-.02,.49,.17],[.02,.48,.20],[.9,.9],[0,-4,3],[0,-4,0]],
 [7.65,[.05,.49,.12],[-.06,.48,.10],[.85,.85],[0,-4,1],[0,-3,0]],
 [7.85,[.14,-.30,.29],[-.14,-.30,.29],[.75,.75],[0,3,0],[0,0,0]],
 [8.05,[.12,-.43,.15],[-.12,-.43,.15],[.7,.7],[0,2,0],[0,0,0]],
 [8.25,lowR,[-.16,-.34,.18],[.7,.7],[-9,0,3],[0,-2,1]],
 [8.40,lowR,[-.17,-.18,.22],[.85,.85],[-15,-2,3],[0,-3,0]],
 [8.62,lowR,[.03,.03,.25],[.9,1],[-19,-4,4],[0,-5,-2]],
 [8.76,[.18,-.31,-.14],[-.18,-.32,.09],[.9,.9],[-36,-2,2],[0,-3,1]],
 [8.93,[.20,.06,.10],lowL,[1,.8],[-57,-3,1],[-5,-3,1]],
 [9.08,[.18,-.25,-.12],[-.16,-.31,.10],[.9,.8],[-53,1,-2],[-4,0,0]],
 [9.28,lowR,[-.09,.045,.26],[.85,1],[-54,-3,2],[-4,-4,1]],
 [9.40,lowR,[-.13,-.10,.23],[.85,.9],[-54,1,0],[-4,0,1]],
 [9.54,lowR,[-.07,.10,.24],[.85,1],[-54,-3,3],[-4,-3,1]],
 [9.65,[.19,-.21,.08],[-.16,-.29,.10],[.9,.85],[-54,0,1],[-4,0,0]],
 [9.76,[.22,.10,.12],lowL,[1,.8],[-55,-4,1],[-3,-4,0]],
 [9.95,[.21,-.17,.10],[-.14,-.36,.12],[.8,.8],[-48,1,0],[-3,1,0]],
 [10.15,[.24,.02,.20],[-.22,-.20,.15],[.8,.8],[-42,-2,0],[0,-2,0]],
 [10.30,[.17,-.20,.12],[-.19,-.25,.12],[.7,.7],[-35,0,0],[0,0,0]]
];
export function createBeatRebuild(T){
 const prior=createArmReconstruction(T),deform=createDeformationV2(T),V=a=>new T.Vector3(...(a||[0,0,0])),Q=()=>new T.Quaternion(),pos=b=>b.getWorldPosition(V()),wq=b=>b.getWorldQuaternion(Q());
 const setWorld=(b,q)=>{b.quaternion.copy(wq(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 const orient=a=>Q().setFromEuler(new T.Euler(a[1]*D,a[0]*D,a[2]*D,'YXZ'));
 const names=['spine','spine2','chest','upperChest','neck','head','eyeL','eyeR','clavicleL','clavicleR','upperArmL','upperArmR','forearmL','forearmR','handL','handR',...['L','R'].flatMap(s=>['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>f+k+s)))];
 function sample(t){let i=0;while(i<PHRASE.length-2&&t>PHRASE[i+1][0])i++;const a=PHRASE[i],b=PHRASE[i+1],u=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,k)=>v.map((x,j)=>x+(b[k+1][j]-x)*u));}
 // Plane-based IK: explicit elbow pole and twist frame, rather than independent Euler angles.
 function ik(r,s,goal,pole,amount,palmOpen,history,returnWeight){
  const b=r.bones,U=b['upperArm'+s],E=b['forearm'+s],H=b['hand'+s],sign=s==='R'?1:-1,o=pos(U),e=pos(E),h=pos(H),l1=e.distanceTo(o),l2=h.distanceTo(e),axis=V([sign,0,0]),origU=wq(U),origE=wq(E),origH=wq(H);
  const wanted=h.clone().lerp(goal,amount),dir=wanted.clone().sub(o),distance=clamp(dir.length(),Math.abs(l1-l2)+.006,l1+l2-.006);if(dir.lengthSq()<1e-10)dir.copy(h).sub(o);dir.normalize();wanted.copy(o).addScaledVector(dir,distance);
  const projected=e.clone().sub(o).lerp(pole,amount);projected.addScaledVector(dir,-projected.dot(dir));if(projected.lengthSq()<1e-8)projected.copy(V([0,-1,0])).addScaledVector(dir,dir.y);if(projected.lengthSq()<1e-8)projected.copy(V([0,0,1])).addScaledVector(dir,-dir.z);projected.normalize();
  const prev=history[s],ref=prev?prev.pole.clone().applyQuaternion(Q().setFromUnitVectors(prev.dir,dir)):projected.clone();ref.addScaledVector(dir,-ref.dot(dir)).normalize();if(ref.lengthSq()<.5)ref.copy(projected);
  const angle=Math.atan2(dir.dot(ref.clone().cross(projected)),clamp(ref.dot(projected),-1,1));projected.copy(ref).applyAxisAngle(dir,clamp(angle,-20*D,20*D)).normalize();
  const a=(l1*l1-l2*l2+distance*distance)/(2*distance),elbow=o.clone().addScaledVector(dir,a).addScaledVector(projected,Math.sqrt(Math.max(0,l1*l1-a*a))),du=elbow.clone().sub(o).normalize(),df=wanted.clone().sub(elbow).normalize();
  function align(b,old,d,key){const base=Q().setFromUnitVectors(axis.clone().applyQuaternion(old),d).multiply(old),ref=prev?prev[key].clone():old.clone();const q=Q().setFromUnitVectors(axis.clone().applyQuaternion(ref),d).multiply(ref).slerp(base,returnWeight);setWorld(b,q);}
  align(U,origU,du,'u');align(E,origE,df,'e');
  // Palm mesh thickness is local Z. Use a stable palm plane with fingers pointing up for the frame and wrist relaxed elsewhere.
  const up=V([0,1,0]),forward=V([0,0,1]),palmX=up.clone().multiplyScalar(sign),palmY=forward.clone().cross(palmX).normalize(),palm=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(palmX,palmY,forward));
  const transport=prev?prev.h.clone():origH.clone(),relaxed=Q().setFromUnitVectors(axis.clone().applyQuaternion(transport),df).multiply(transport);
  const palmFacing=smooth((goal.y-o.y+.22)/.22)*smooth((goal.z-o.z+.04)/.12);setWorld(H,relaxed.slerp(palm,palmOpen*amount*palmFacing).slerp(origH,returnWeight));
  // Open fingers with the existing 30-bone hand structure. Thumb retains a small natural spread.
  for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++){const n=b[f+k+s],target=Q().setFromAxisAngle(V([0,0,1]),(s==='R'?-1:1)*(f==='thumb'?8:4)*D);n.quaternion.slerp(target,palmOpen*amount);}
  history[s]={dir:dir.clone(),pole:projected.clone(),u:wq(U),e:wq(E),h:wq(H)};
  return {error:pos(H).distanceTo(wanted),wrist:pos(H).toArray(),target:wanted.toArray(),palm:new T.Vector3(0,0,1).applyQuaternion(wq(H)).toArray()};
 }
 function createPair(){const pair=prior.createPair(),r=pair.b,b=r.bones,frames=[],history={};
  function solve(t){const video=t+OFFSET,base=pair.apply(t,true);let weight=0,wr,wl,opens,torso,head,phase='baseline',returnWeight=0;
   if(video<2.98){phase='opening';weight=smooth((2.98-video)/.25);const wave=Math.sin((video-1.75)*Math.PI*4.2),p=pos(b.pelvis),q=wq(b.pelvis);
    // Pelvis-local asymmetric waist anchors, not free swinging hands.
    wr=p.clone().add(V([.14,.075,-.045+wave*.025]).applyQuaternion(q));wl=p.clone().add(V([-.15,.025,.11-wave*.025]).applyQuaternion(q));opens=[.1,.1];torso=[wave*4,0,-wave*4];head=[0,0,wave*1.5];returnWeight=smooth((video-2.68)/.30);
   }else if(video>=3.08&&video<=3.85){phase='brush';weight=smooth((video-3.08)/.16)*smooth((3.85-video)/.18);const rise=Math.exp(-(((video-3.30)/.11)**2)),drop=Math.exp(-(((video-3.51)/.10)**2)),n=b.clavicleL;
    // Target shoulder rises then drops as crossing hand brushes its edge.
    n.quaternion.multiply(Q().setFromAxisAngle(V([0,0,1]),(5*rise-5*drop)*D*weight));r.group.updateMatrixWorld(true);const shoulder=pos(b.upperArmL);wr=shoulder.add(V([.02,.035,.10]));wl=pos(b.handL);opens=[.45,0];torso=[-15,-1,2];head=[-14,0,1];returnWeight=smooth((video-3.64)/.21);
   }else if(video>6&&video<10.30){phase=video<7.3?'palms':video<8.4?'kick':'beats';weight=smooth((video-6)/.22)*smooth((10.30-video)/.32);const [R,L,open,C,H]=sample(video);wr=V(R);wl=V(L);opens=open;torso=C;head=H;returnWeight=smooth((video-9.98)/.32);
   }
   if(weight<=1e-8){delete history.L;delete history.R;return {phase,weight:0,arms:[]};}
   for(const [n,share] of [['spine',.12],['spine2',.28],['chest',.55],['upperChest',1]])setWorld(b[n],wq(b[n]).slerp(orient(torso),weight*share));
   setWorld(b.neck,wq(b.neck).slerp(orient(head),weight*.55));setWorld(b.head,wq(b.head).slerp(orient(head),weight));r.group.updateMatrixWorld(true);
   if(phase!=='opening'&&phase!=='brush'){wr.add(pos(b.upperArmR));wl.add(pos(b.upperArmL));}
   const armR=ik(r,'R',wr,V([.20,-.19,.12]),weight,opens[0],history,returnWeight),armL=ik(r,'L',wl,V([-.20,-.19,.12]),weight,opens[1],history,returnWeight);
   r.group.updateMatrixWorld(true);r.skeleton.update();return {phase,weight,arms:[armR,armL]};
  }
  // 60 Hz deterministic pose data. Lower body and all existing prior V3 data are untouched.
  const end=8.55,N=Math.round(end*60);for(let i=0;i<=N;i++){const t=i/60,info=solve(t);frames.push({info,q:Object.fromEntries(names.map(n=>[n,b[n].quaternion.clone()]))});}
  function apply(t,mode='next'){const a=pair.apply(t,mode!=='v2');if(mode!=='next'||t<0||t>end)return {...a,phase:'baseline',arms:[]};const k=clamp(t*60,0,N),i=Math.floor(k+1e-8),j=Math.min(N,i+1),u=clamp(k-i,0,1),x=frames[i],y=frames[j];if(x.info.weight<=0&&y.info.weight<=0)return {...a,phase:'baseline',arms:[]};for(const n of names)b[n].quaternion.copy(x.q[n]).slerp(y.q[n],u).normalize();r.group.updateMatrixWorld(true);r.skeleton.update();deform.update(r,true,{strength:1,groundY:0});return {frame:t*30,phase:x.info.phase,weight:x.info.weight,arms:['R','L'].map((s,z)=>{const A=x.info.arms[z],B=y.info.arms[z],w=pos(b['hand'+s]),target=A&&B?V(A.target).lerp(V(B.target),u):A?V(A.target):B?V(B.target):w.clone();return {error:w.distanceTo(target),target:target.toArray()};})};}
  return {...pair,apply,frames};
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),bar=document.createElement('div'),seek=document.createElement('input'),angle=document.createElement('input'),mode=document.createElement('select'),play=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');d.id='v3BeatDialog';d.style.cssText='width:min(820px,94vw);max-height:93dvh;background:#142637;color:#eaf7ff;border:1px solid #7891aa;border-radius:12px;padding:12px;overflow:auto';wrap.style.cssText='height:min(48dvh,420px);width:100%';bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap';for(const [n,label] of [['next','V3 후속 안무'],['v3','V3 기존'],['v2','V2 기존']])mode.add(new Option(label,n));mode.id='v3BeatMode';play.textContent='구간 반복 재생';close.textContent='닫기';bar.append(mode,play,close);seek.id='v3BeatSeek';seek.type='range';seek.min='0';seek.max='8550';seek.step='10';seek.value='0';seek.style.width='100%';angle.id='v3BeatOrbit';angle.type='range';angle.min='0';angle.max='360';angle.step='1';angle.value='0';angle.style.width='100%';
  const views=document.createElement('div');views.style.cssText='display:flex;gap:5px;flex-wrap:wrap';for(const [deg,label] of [[0,'정면'],[90,'우측'],[180,'후면'],[270,'좌측']]){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{angle.value=String(deg);dirty=true;};views.append(b);}
  const cues=document.createElement('div');cues.style.cssText='display:flex;gap:4px;flex-wrap:wrap';for(const [t,label] of [[2.2,'워킹'],[3.4,'어깨 털기'],[7.0,'손바닥'],...BEATS.map(b=>[b.video,b.label+' '+(b.side==='L'?'A':'B')])]){const btn=document.createElement('button');btn.textContent=label;btn.onclick=()=>{playing=false;play.textContent='구간 반복 재생';time=t-OFFSET;dirty=true;};cues.append(btn);}d.append('MASTER MOTION V3 · 시작·손바닥·삐걱 5박자',wrap,'영상 구간 1.75~10.30초 (음원 오프셋 추정)',seek,'카메라 0~360°',angle,views,cues,bar,status);document.body.append(d);
  let pair,renderer,observer,grid,raf=0,done=false,playing=false,time=0,last=0,dirty=true,frames=0;const intervals=[],times=[];const p95=a=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*.95)]:0;
  const cleanup=()=>{if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();pair?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();};function hide(){if(document.hidden)cleanup();}
  try{pair=createPair();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.01,20);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xeaf7ff,0x526477,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,4,5);scene.add(sun);grid=new T.GridHelper(6,24);scene.add(grid,pair.b.group);
   close.onclick=()=>d.close();play.onclick=()=>{playing=!playing;play.textContent=playing?'일시정지':'구간 반복 재생';last=0;dirty=true;};seek.oninput=()=>{playing=false;play.textContent='구간 반복 재생';time=Number(seek.value)/1000;dirty=true;};angle.oninput=()=>{dirty=true;};mode.onchange=()=>{dirty=true;};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();
   const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   function tick(now){if(!canAccess()||!d.open){cleanup();return;}if(playing&&last){intervals.push(now-last);if(intervals.length>120)intervals.shift();time+=Math.min(.08,(now-last)/1000);if(time>8.55)time-=8.55;dirty=true;}last=now;
    if(dirty){const begin=performance.now(),a=pair.apply(time,mode.value);times.push(performance.now()-begin);if(times.length>120)times.shift();const target=pos(pair.b.bones.pelvis);target.y=.98;const theta=Number(angle.value)*D;cam.position.copy(target).add(V([Math.sin(theta)*3.7,.32,Math.cos(theta)*3.7]));cam.lookAt(target);renderer.render(scene,cam);seek.value=String(Math.round(time*1000));status.textContent='녹화 기준 '+(time+OFFSET).toFixed(2)+'초 · '+Number(angle.value)+'° · '+(a.phase||'baseline')+' · 추정 3D / 무음 검수';d.dataset.frames=String(++frames);d.dataset.angle=angle.value;d.dataset.time=String(time);d.dataset.mode=mode.value;d.dataset.phase=a.phase||'baseline';d.dataset.error=String(Math.max(0,...a.arms.map(v=>v.error)));d.dataset.cpuP95=String(p95(times));d.dataset.frameP95=String(p95(intervals));dirty=false;}raf=requestAnimationFrame(tick);}
   raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {createPair,sample,preview};
}
