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
 [8.62,[.19,-.44,-.13],[.03,.03,.25],[.9,1],[-19,-4,4],[0,-5,-2]],
 [8.76,[.18,-.31,-.14],[-.18,-.32,.09],[.9,.9],[-36,-2,2],[0,-3,1]],
 [8.93,[.20,.06,.10],[-.20,-.43,-.12],[1,.8],[-57,-3,1],[-5,-3,1]],
 [9.08,[.18,-.25,-.12],[-.16,-.31,.10],[.9,.8],[-53,1,-2],[-4,0,0]],
 [9.28,[.21,-.43,-.12],[-.09,.045,.26],[.85,1],[-54,-3,2],[-4,-4,1]],
 [9.40,[.24,-.39,-.16],[-.13,-.10,.23],[.85,.9],[-54,1,0],[-4,0,1]],
 [9.54,[.18,-.45,-.10],[-.07,.10,.24],[.85,1],[-54,-3,3],[-4,-3,1]],
 [9.65,[.19,-.21,.08],[-.16,-.29,.10],[.9,.85],[-54,0,1],[-4,0,0]],
 [9.76,[.22,.10,.12],[-.22,-.42,-.14],[1,.8],[-55,-4,1],[-3,-4,0]],
 [9.95,[.21,-.17,.10],[-.14,-.36,.12],[.8,.8],[-48,1,0],[-3,1,0]],
 [10.15,[.24,.02,.20],[-.22,-.20,.15],[.8,.8],[-42,-2,0],[0,-2,0]],
 [10.30,[.17,-.20,.12],[-.19,-.25,.12],[.7,.7],[-35,0,0],[0,0,0]]
];
// Inferred separate hand channels: normal (+local Z mesh face), finger axis,
// proximal spread, MCP curl, wrist extension emphasis. World-space directions,
// not measured hidden hand angles. Each side follows its own continuous curve.
export const HAND_DETAIL=[
 [8.25, [ .48,-.35,.80],[.30,-.92,-.10],10,10,12, [-.25,.08,.96],[-.25,-.95,.08],8,12,8],
 [8.40, [ .66,-.30,.69],[.42,-.89,-.08],13,7,22, [-.35,.05,.94],[-.12,.93,.26],11,9,13],
 [8.62, [ .70,-.25,.67],[.70,-.63,-.23],17,5,30, [-.28,.08,.96],[.30,.94,.06],12,6,20],
 [8.76, [ .47,-.12,.87],[.48,-.87,-.12],13,8,18, [-.60,-.18,.78],[-.40,-.91,-.10],12,8,18],
 [8.93, [ .28,.05,.96],[.13,.98,-.04],14,5,22, [-.72,-.30,.62],[-.62,-.73,-.18],16,6,29],
 [9.08, [ .65,-.28,.70],[.45,-.88,-.08],13,9,18, [-.55,-.20,.81],[-.43,-.89,-.09],12,9,15],
 [9.28, [ .68,-.30,.67],[.58,-.79,-.16],16,7,26, [-.25,.06,.97],[-.14,.98,.04],13,6,22],
 [9.40, [ .76,-.26,.60],[.70,-.67,-.18],18,5,30, [-.45,-.12,.88],[-.35,.89,.14],10,12,12],
 [9.54, [ .60,-.34,.72],[.51,-.85,-.10],14,8,23, [-.18,.08,.98],[-.04,.99,.02],15,5,24],
 [9.65, [ .45,-.10,.89],[.40,.90,.10],12,9,13, [-.66,-.26,.70],[-.50,-.86,-.10],14,8,22],
 [9.76, [ .30,.05,.95],[.19,.97,.02],15,5,24, [-.70,-.28,.66],[-.68,-.70,-.20],18,5,30],
 [9.95, [ .58,-.18,.80],[.42,-.88,-.12],12,10,15, [-.49,-.24,.84],[-.45,-.88,-.10],11,10,13],
 [10.15,[ .38,.08,.92],[.28,.92,.12],9,12,10, [-.35,-.12,.93],[-.35,-.92,.04],9,12,10]
];
function handDetail(t,s){if(t<8.25||t>10.15)return null;let i=0;while(i<HAND_DETAIL.length-2&&t>HAND_DETAIL[i+1][0])i++;const a=HAND_DETAIL[i],b=HAND_DETAIL[i+1],u=smooth((t-a[0])/(b[0]-a[0])),k=s==='R'?1:6,m=(x,y)=>x+(y-x)*u;return {normal:a[k].map((x,j)=>m(x,b[k][j])),fingers:a[k+1].map((x,j)=>m(x,b[k+1][j])),spread:m(a[k+2],b[k+2]),curl:m(a[k+3],b[k+3]),extension:m(a[k+4],b[k+4]),weight:smooth((t-8.25)/.17)*smooth((10.15-t)/.20)};}

// V4 candidate: 0.5x human recording 27.4–31.4s. Source/audio alignment
// is provisional (two visible high-kick landmarks), not an audio measurement.
// Screen-relative 3D wrist targets are authored estimates, not captured joints.
export const SAMPLE_HZ=120;
export const LATE=[
 // audio-time, right/left wrist offset, openness R/L, chest/head orientation
 [8.55,[.20,-.38,.03],[-.20,-.36,.05],[.55,.55],[-54,0,2],[-10,0,0]],
 [8.80,[.27,-.28,-.16],[-.25,-.22,-.11],[.65,.65],[-48,2,2],[-5,0,0]],
 [9.00,[.05,.20,.36],[-.04,.15,.32],[.75,.65],[-47,-1,4],[-8,0,0]],
 [9.20,[.36,.15,.11],[-.37,.11,.16],[.85,.85],[-45,-3,2],[-7,-2,0]],
 [9.40,[.10,-.19,.33],[-.12,-.24,.30],[.65,.65],[-52,3,-2],[-15,3,1]],
 [9.60,[.17,.46,.08],[-.14,.41,.12],[.85,.8],[-49,-4,2],[-10,-3,0]],
 [9.80,[.05,.45,.14],[-.09,.46,.13],[.85,.8],[-47,-4,2],[-10,-4,0]],
 [10.00,[.21,-.29,-.15],[-.24,-.30,-.12],[.55,.6],[-50,3,-1],[-9,1,0]],
 [10.20,[.19,-.36,-.22],[-.20,-.34,-.20],[.55,.55],[-53,4,-1],[-10,2,0]],
 [10.40,[.12,.22,.35],[-.13,.28,.30],[.8,.8],[-48,-2,2],[-8,-3,0]],
 [10.60,[.10,.46,.10],[-.10,.45,.11],[.8,.8],[-48,-4,1],[-6,-4,0]],
 [10.80,[.18,.37,.19],[-.17,.42,.12],[.75,.75],[-44,-2,1],[-5,-2,0]],
 [11.05,[.29,.08,.16],[-.30,.06,.17],[.65,.65],[-38,0,0],[-5,0,0]]
];
function lateSample(t){let i=0;while(i<LATE.length-2&&t>LATE[i+1][0])i++;const a=LATE[i],b=LATE[i+1],u=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,k)=>v.map((x,j)=>x+(b[k+1][j]-x)*u));}

export function createBeatRebuildV4(T){
 const prior=createArmReconstruction(T),deform=createDeformationV2(T),V=a=>new T.Vector3(...(a||[0,0,0])),Q=()=>new T.Quaternion(),pos=b=>b.getWorldPosition(V()),wq=b=>b.getWorldQuaternion(Q());
 const setWorld=(b,q)=>{b.quaternion.copy(wq(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 const orient=a=>Q().setFromEuler(new T.Euler(a[1]*D,a[0]*D,a[2]*D,'YXZ'));
 const names=['spine','spine2','chest','upperChest','neck','head','eyeL','eyeR','clavicleL','clavicleR','upperArmL','upperArmR','forearmL','forearmR','forearmTwistL','forearmTwistR','handL','handR',...['L','R'].flatMap(s=>['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>f+k+s)))];
 function sample(t){let i=0;while(i<PHRASE.length-2&&t>PHRASE[i+1][0])i++;const a=PHRASE[i],b=PHRASE[i+1],u=smooth((t-a[0])/(b[0]-a[0]));return a.slice(1).map((v,k)=>v.map((x,j)=>x+(b[k+1][j]-x)*u));}
 // Plane-based IK: explicit elbow pole and twist frame, rather than independent Euler angles.
 function ik(r,s,goal,pole,amount,palmOpen,history,returnWeight,detail){
  const b=r.bones,U=b['upperArm'+s],E=b['forearm'+s],H=b['hand'+s],sign=s==='R'?1:-1,o=pos(U),e=pos(E),h=pos(H),l1=e.distanceTo(o),l2=h.distanceTo(e),axis=V([sign,0,0]),origU=wq(U),origE=wq(E),origH=wq(H);
  const wanted=h.clone().lerp(goal,amount),dir=wanted.clone().sub(o),distance=clamp(dir.length(),Math.abs(l1-l2)+.006,l1+l2-.006);if(dir.lengthSq()<1e-10)dir.copy(h).sub(o);dir.normalize();wanted.copy(o).addScaledVector(dir,distance);
  const projected=e.clone().sub(o).lerp(pole,amount);projected.addScaledVector(dir,-projected.dot(dir));if(projected.lengthSq()<1e-8)projected.copy(V([0,-1,0])).addScaledVector(dir,dir.y);if(projected.lengthSq()<1e-8)projected.copy(V([0,0,1])).addScaledVector(dir,-dir.z);projected.normalize();
  const prev=history[s],ref=prev?prev.pole.clone().applyQuaternion(Q().setFromUnitVectors(prev.dir,dir)):projected.clone();ref.addScaledVector(dir,-ref.dot(dir)).normalize();if(ref.lengthSq()<.5)ref.copy(projected);
  const angle=Math.atan2(dir.dot(ref.clone().cross(projected)),clamp(ref.dot(projected),-1,1));projected.copy(ref).applyAxisAngle(dir,clamp(angle,-10*D,10*D)).normalize();
  const a=(l1*l1-l2*l2+distance*distance)/(2*distance),elbow=o.clone().addScaledVector(dir,a).addScaledVector(projected,Math.sqrt(Math.max(0,l1*l1-a*a))),du=elbow.clone().sub(o).normalize(),df=wanted.clone().sub(elbow).normalize();
  function align(b,old,d,key){const base=Q().setFromUnitVectors(axis.clone().applyQuaternion(old),d).multiply(old),ref=prev?prev[key].clone():old.clone();const q=Q().setFromUnitVectors(axis.clone().applyQuaternion(ref),d).multiply(ref).slerp(base,returnWeight);setWorld(b,q);}
  align(U,origU,du,'u');align(E,origE,df,'e');
  // Palm mesh thickness is local Z. Use a stable palm plane with fingers pointing up for the frame and wrist relaxed elsewhere.
  const up=V([0,1,0]),forward=V([0,0,1]),palmX=up.clone().multiplyScalar(sign),palmY=forward.clone().cross(palmX).normalize(),palm=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(palmX,palmY,forward));
  const transport=prev?prev.h.clone():origH.clone(),relaxed=Q().setFromUnitVectors(axis.clone().applyQuaternion(transport),df).multiply(transport);
  const palmFacing=smooth((goal.y-o.y+.22)/.22)*smooth((goal.z-o.z+.04)/.12);
  let handQ=relaxed.slerp(palm,palmOpen*amount*palmFacing).slerp(origH,returnWeight);
  if(detail){
   const z=V(detail.normal).normalize(),finger=V(detail.fingers);finger.addScaledVector(z,-finger.dot(z)).normalize();
   const x=finger.clone().multiplyScalar(sign),y=z.clone().cross(x).normalize();
   const targetQ=Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
   const blend=amount*detail.weight*(1-returnWeight);
   // Roll the forearm about its own longitudinal axis without changing the
   // wrist target. Bound the twist; let the wrist finish the gesture.
   const currentNormal=V([0,0,1]).applyQuaternion(wq(E)),a0=currentNormal.addScaledVector(df,-currentNormal.dot(df)),a1=z.clone().addScaledVector(df,-z.dot(df));
   if(a0.lengthSq()>1e-6&&a1.lengthSq()>1e-6){a0.normalize();a1.normalize();const roll=clamp(Math.atan2(df.dot(a0.clone().cross(a1)),a0.dot(a1)),-30*D,30*D)*blend*.65;setWorld(E,Q().setFromAxisAngle(df,roll).multiply(wq(E)));const helper=b['forearmTwist'+s];if(helper)helper.quaternion.multiply(Q().setFromAxisAngle(axis,roll*.5)).normalize();}
   // Keep wrist flexion within a plausible bend relative to forearm, even
   // when an inferred palm normal requests an extreme orientation.
   const along=axis.clone().applyQuaternion(targetQ),bend=along.angleTo(df),cap=(55+detail.extension*.7)*D;
   if(bend>cap){const limited=df.clone().lerp(along,cap/bend).normalize();targetQ.premultiply(Q().setFromUnitVectors(along,limited));}
   handQ.slerp(targetQ,blend);
  }
  // The normal/finger target can pass through a 180-degree roll ambiguity.
  // Preserve the previous world orientation and limit the correction per
  // baked 60 Hz sample. Wrist position is unaffected by wrist rotation.
  // The exit fade already aims at the baseline, so keep convergence there.
  if(prev){const step=prev.h.angleTo(handQ),limit=(14+6*returnWeight)*D;handQ=prev.h.clone().slerp(handQ,Math.min(1,limit/Math.max(step,1e-10)));}
  setWorld(H,handQ.normalize());
  // Open fingers with the existing 30-bone hand structure. Thumb retains a small natural spread.
  for(const f of ['thumb','index','middle','ring','pinky'])for(let k=1;k<=3;k++){const n=b[f+k+s],index=['thumb','index','middle','ring','pinky'].indexOf(f),d=s==='R'?-1:1;let target=Q().setFromAxisAngle(V([0,0,1]),d*(f==='thumb'?8:4)*D);if(detail){const spread=k===1?(2-index)*detail.spread*.43:0,curl=detail.curl*[1,.75,.45][k-1]*(f==='thumb'?.65:1);const authored=Q().setFromEuler(new T.Euler(0,d*spread*D,d*curl*D,'ZYX'));target.slerp(authored,detail.weight);}n.quaternion.slerp(target,palmOpen*amount);}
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
   if(t>8.55&&t<11.05){phase='late-sweep-v4';weight=.78*smooth((t-8.55)/.22)*smooth((11.05-t)/.32);const [R,L,open,C,H]=lateSample(t);wr=V(R);wl=V(L);opens=open;torso=C;head=H;returnWeight=smooth((t-10.73)/.32);}
   if(weight<=1e-8){delete history.L;delete history.R;return {phase,weight:0,arms:[]};}
   for(const [n,share] of [['spine',.12],['spine2',.28],['chest',.55],['upperChest',1]])setWorld(b[n],wq(b[n]).slerp(orient(torso),weight*share));
   setWorld(b.neck,wq(b.neck).slerp(orient(head),weight*.55));setWorld(b.head,wq(b.head).slerp(orient(head),weight));r.group.updateMatrixWorld(true);
   if(phase!=='opening'&&phase!=='brush'){wr.add(pos(b.upperArmR));wl.add(pos(b.upperArmL));}
   const armR=ik(r,'R',wr,V([.20,-.19,.12]),weight,opens[0],history,returnWeight,handDetail(video,'R')),armL=ik(r,'L',wl,V([-.20,-.19,.12]),weight,opens[1],history,returnWeight,handDetail(video,'L'));
   r.group.updateMatrixWorld(true);r.skeleton.update();return {phase,weight,arms:[armR,armL]};
  }
  // 120 Hz deterministic candidate bake. The legacy V3 module is unchanged; lower body is reused.
  const end=11.05,N=Math.round(end*SAMPLE_HZ);for(let i=0;i<=N;i++){const t=i/SAMPLE_HZ,info=solve(t);frames.push({info,wrist:['R','L'].map(s=>pos(b['hand'+s]).toArray()),q:Object.fromEntries(names.map(n=>[n,b[n].quaternion.clone()]))});}
  function apply(t,mode='next'){const a=pair.apply(t,mode!=='v2');if(mode!=='next'||t<0||t>end)return {...a,phase:'baseline',arms:[]};const k=clamp(t*SAMPLE_HZ,0,N),i=Math.floor(k+1e-8),j=Math.min(N,i+1),u=clamp(k-i,0,1),x=frames[i],y=frames[j];const weight=x.info.weight+(y.info.weight-x.info.weight)*u;if(weight<=1e-8)return {...a,phase:'baseline',arms:[]};for(const n of names)b[n].quaternion.copy(x.q[n]).slerp(y.q[n],u).normalize();r.group.updateMatrixWorld(true);r.skeleton.update();deform.update(r,true,{strength:1,groundY:0});return {frame:t*30,phase:x.info.phase,weight,arms:['R','L'].map((s,z)=>{const A=x.info.arms[z],B=y.info.arms[z],w=pos(b['hand'+s]),target=V(A?A.target:x.wrist[z]).lerp(V(B?B.target:y.wrist[z]),u);return {error:w.distanceTo(target),target:target.toArray()};})};}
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
