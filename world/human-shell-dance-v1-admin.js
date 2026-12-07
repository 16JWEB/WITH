// Admin-only HUMAN SHELL V1 stage 3. Reuse the existing three motion modes;
// no changes to choreography source, production world or audio asset.
import {createConnectedShell} from './human-shell-connected-v1-admin.js?v=1';
import {createBeatRebuild,BEATS} from './beat-rebuild-v3-admin.js?v=1';
import {createBeatRebuildV4} from './beat-rebuild-v4-admin.js?v=1';
import {createReferenceLower} from './human-reference-lower-v4-admin.js?v=1';
import {createReferenceHands} from './human-reference-hands-v4-admin.js?v=1';
import {createReferenceKicks} from './human-reference-kicks-v4-admin.js?v=1';
import {createReferenceFloor,FLOOR_DURATION} from './human-reference-floor-v4-admin.js?v=1';
import {createFullTrack} from './human-reference-full-v4-admin.js?v=1';
import {createReferenceFloorStable} from './human-reference-floor-stable-admin.js?v=1';
import {createStableTrack} from './human-reference-stable-v4-admin.js?v=1';
export const MODES=['v2','v3','next','v4','v4plus','v4hands','v4kicks','v4floor','v4sync','v5stable'],DURATION=16,OFFSET=1.75;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createShellDance(T){
 const shell=createConnectedShell(T),motion=createBeatRebuild(T),motionV4=createBeatRebuildV4(T),referenceLower=createReferenceLower(T),referenceHands=createReferenceHands(T),referenceKicks=createReferenceKicks(T),referenceFloor=createReferenceFloor(T),stableFloor=createReferenceFloorStable(T),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 function createPair(){
  const legacy=motion.createPair();let v4=null,active=legacy,plant=null,stablePlant=null,full=null,stable=null;const source={get b(){return active.b;},activateFull(){active=v4??=motionV4.createPair();return active.b;},apply(t,mode){if(mode==='v4sync')return (full??=createFullTrack(T,source)).apply(t);if(mode==='v5stable')return (stable??=createStableTrack(T,source)).apply(t);const isStable=mode==='v5base',floor=isStable||mode==='v4floor',kicks=floor||mode==='v4kicks',hands=kicks||mode==='v4hands',enhanced=hands||mode==='v4plus',newMode=enhanced||mode==='v4';active=newMode?(v4??=motionV4.createPair()):legacy;if(floor&&!plant){active.apply(13.85,'next');plant=referenceFloor.anchors(active.b);}if(isStable&&!stablePlant){active.apply(13.85,'next');stablePlant=stableFloor.anchors(active.b);}const info=active.apply(Math.min(t,DURATION),newMode?'next':mode);if(enhanced){const lower=referenceLower.apply(active.b,t);const hand=hands?referenceHands.apply(active.b,t):null,kick=kicks?referenceKicks.apply(active.b,t):null;const floorState=isStable?stableFloor.apply(active.b,t,stablePlant):floor?referenceFloor.apply(active.b,t,plant):null;return {...info,lower,hand,kick,floor:floorState,phase:(floorState?.weight>0?floorState.phase+' · ':'')+(kick?.applied?'v4-kick '+kick.index+' · ':'')+(hands?'v4-hands · ':'')+(lower.applied?'v4-knee-hip · '+info.phase:info.phase)};}return info;},dispose(){legacy.dispose();v4?.dispose();}};let target;
  try{target=shell.character();const a=source.b,b=target.rig,mesh=target.mesh;
   // V2 body-isolation moves the scapular pivot to the shoulder. Match
   // its actual rest hierarchy and inverse bind, not just bone names.
   for(const n of b.skeleton.bones){const rest=a.rest[n.name];if(!rest||!a.bones[n.name]||n.parent.name!==a.bones[n.name].parent.name&&n.name!=='root')throw Error('Rig mismatch '+n.name);n.position.copy(rest);n.quaternion.identity();}
   target.group.updateMatrixWorld(true);b.skeleton.calculateInverses();b.mesh.bind(b.skeleton);mesh.bind(b.skeleton);
   const p=mesh.geometry.attributes.position,v=V();
   const update=()=>{target.group.updateMatrixWorld(true);b.skeleton.update();};
   function apply(time,mode='next'){
    if(!Number.isFinite(time)||!MODES.includes(mode))throw Error('Invalid shell dance request');
    const t=clamp(time,0,(mode==='v4floor'||mode==='v4sync'||mode==='v5stable')?FLOOR_DURATION:DURATION),info=source.apply(t,mode),a=source.b;
    target.group.position.copy(a.group.position);target.group.quaternion.copy(a.group.quaternion);target.group.scale.copy(a.group.scale);
    for(const bone of b.skeleton.bones){const from=a.bones[bone.name];bone.position.copy(from.position);bone.quaternion.copy(from.quaternion);bone.scale.copy(from.scale);}
    update();
    // Check the actual weighted surface, including fingers and shoes.
    // Only vertical root clearance is changed; no alteration of the
    // authored local poses or horizontal root path.
    let low=Infinity,shoe=Infinity;
    for(let i=0;i<p.count;i++){mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(mesh.matrixWorld);if(!Number.isFinite(v.y))throw Error('Nonfinite shell surface');low=Math.min(low,v.y);}
    for(const side of ['L','R'])for(const i of target.shoes[side]){mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(mesh.matrixWorld);shoe=Math.min(shoe,v.y);}
    const floorWeight=(mode==='v4floor'||mode==='v4sync'||mode==='v5stable')?(info.floor?.weight||0):0;const lift=low<0?-low:-Math.min(low,.10)*floorWeight;if(Math.abs(lift)>1e-8){target.group.position.y+=lift;update();}
    return {time:t,frame:['v4sync','v5stable'].includes(mode)?t*120:t*30,phase:info.phase||'baseline',lift,low:low+lift,sole:shoe+lift,floor:info.floor||null};
   }
   return {source,target,apply,dispose(){target.dispose();source.dispose();}};
  }catch(e){target?.dispose();source.dispose();throw e;}
 }
 function verify(){
  const pair=createPair(),{source,target}=pair,b=target.rig.bones,g=target.mesh.geometry,p=g.attributes.position,v=V(),w=V(),checks=[],check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);};
  const cpu=[],stats={},fingers=['L','R'].flatMap(s=>['thumb','index','middle','ring','pinky'].flatMap(f=>[1,2,3].map(k=>f+k+s)));
  let totalSamples=0,maxPoseError=0,maxBoneError=0,maxRootError=0,maxFloor=0,maxLift=0,maxEdgeRatio=0,edgeWorst=null;
  const edges=new Map();for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),c=g.index.getX(i+1),d=g.index.getX(i+2);for(const [u,z] of [[a,c],[c,d],[d,a]]){const x=Math.min(u,z),y=Math.max(u,z),id=x+':'+y;if(edges.has(id))continue;const len=v.fromBufferAttribute(p,x).distanceTo(w.fromBufferAttribute(p,y));if(len>.004)edges.set(id,[x,y,len]);}}
  const positions=new Float32Array(p.count*3);
  function surface(){let low=Infinity;for(let i=0;i<p.count;i++){target.mesh.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(target.mesh.matrixWorld);if(!Number.isFinite(v.x+v.y+v.z))throw Error('Nonfinite displayed vertex');v.toArray(positions,i*3);low=Math.min(low,v.y);}totalSamples+=p.count;return low;}
  try{
   check(target.mesh.skeleton.bones.length===67,'same 67 named bones');check(target.bodyTopology.components===1&&target.bodyTopology.boundary===0&&target.bodyTopology.nonManifold===0,'one closed continuous main body');
   for(const mode of ['v2','v3','next']){let maxStep=0,minY=Infinity,peakKick=-Infinity,prev=null,maxModeLift=0,floorFrames=0,soleMin=Infinity;const moved=new Set();
    for(let f=0;f<=480;f++){const t=f/30,start=performance.now(),state=pair.apply(t,mode);cpu.push(performance.now()-start);maxModeLift=Math.max(maxModeLift,state.lift);maxLift=Math.max(maxLift,state.lift);soleMin=Math.min(soleMin,state.sole);
     for(const bone of target.rig.skeleton.bones){const a=source.b.bones[bone.name];maxPoseError=Math.max(maxPoseError,bone.quaternion.angleTo(a.quaternion));maxBoneError=Math.max(maxBoneError,bone.position.distanceTo(a.position));const A=a.getWorldPosition(V()),B=bone.getWorldPosition(V());B.y-=state.lift;maxRootError=Math.max(maxRootError,A.distanceTo(B));if(prev){const d=bone.quaternion.angleTo(prev[bone.name])*180/Math.PI;maxStep=Math.max(maxStep,d);if(d>.001)moved.add(bone.name);}}
     prev=Object.fromEntries(target.rig.skeleton.bones.map(n=>[n.name,n.quaternion.clone()]));const low=surface();minY=Math.min(minY,low);maxFloor=Math.max(maxFloor,-low);if(f>=408&&low<.015)floorFrames++;
     if(f>=186&&f<=204)peakKick=Math.max(peakKick,b.footR.getWorldPosition(V()).y-b.pelvis.getWorldPosition(V()).y);
     for(const [x,y,d] of edges.values()){const ratio=Math.hypot(positions[x*3]-positions[y*3],positions[x*3+1]-positions[y*3+1],positions[x*3+2]-positions[y*3+2])/d;if(ratio>maxEdgeRatio){maxEdgeRatio=ratio;edgeWorst={mode,f,x,y};}}
    }
    stats[mode]={frames:481,maxStep,minY,peakKick,maxModeLift,floorFrames,soleMin,movingBones:moved.size};check(peakKick>.25,'high kick '+mode);check(floorFrames>0,'floor phrase surface '+mode);
   }
   const accents=[];for(const beat of BEATS){pair.apply(beat.video-OFFSET,'next');const active=beat.side,other=active==='L'?'R':'L',offset=s=>b['hand'+s].getWorldPosition(V()).sub(b['upperArm'+s].getWorldPosition(V())),a=offset(active),c=offset(other);accents.push({side:active,heightDifference:a.y-c.y,counterZ:c.z});}
   check(accents.every(x=>x.heightDifference>.28&&x.counterZ<-.06),'five accents and independent counter arms');
   const palm=[];pair.apply(7-OFFSET,'next');for(const s of ['L','R'])palm.push(V().set(0,0,1).applyQuaternion(b['hand'+s].getWorldQuaternion(Q())).z);check(palm.every(x=>x>.8),'forward palms');
   pair.apply(7-OFFSET,'next');surface();const saved=positions.slice();pair.apply(16,'v2');pair.apply(7-OFFSET,'next');surface();check(saved.every((x,i)=>x===positions[i]),'deterministic seek');
   check(maxPoseError<1e-6&&maxBoneError<1e-8&&maxRootError<1e-5,'same local pose and world joints except measured vertical clearance');check(maxFloor<1e-5,'actual mesh does not penetrate floor');check(maxLift<.25,'bounded floor clearance');if(maxEdgeRatio>=6){const ids=g.attributes.skinIndex,w=g.attributes.skinWeight;console.log('edge diagnostic',JSON.stringify({maxEdgeRatio,edgeWorst,ends:[edgeWorst.x,edgeWorst.y].map(i=>({p:[p.getX(i),p.getY(i),p.getZ(i)],weights:Array.from({length:4},(_,k)=>[target.rig.skeleton.bones[ids.getComponent(i,k)].name,w.getComponent(i,k)])}))}));}check(maxEdgeRatio<6,'no gross skin edge explosion');
   cpu.sort((a,b)=>a-b);const cpuP95=cpu[Math.floor(cpu.length*.95)];check(cpuP95<100,'CPU runner budget');
   return {checks,stats,accents,palm,bodyTopology:target.bodyTopology,vertices:p.count,triangles:g.index.count/3,totalSamples,maxPoseError,maxBoneError,maxRootError,maxFloor,maxLift,maxEdgeRatio,edgeWorst,cpuP95};
  }finally{pair.dispose();}
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),bar=document.createElement('div'),seek=document.createElement('input'),orbit=document.createElement('input'),mode=document.createElement('select'),view=document.createElement('select'),speed=document.createElement('select'),play=document.createElement('button'),pause=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p'),cues=document.createElement('div');d.id='shellDanceDialog';d.style.cssText='width:min(900px,96vw);max-height:94dvh;background:#142637;color:#eaf7ff;border:1px solid #7891aa;border-radius:12px;padding:10px;overflow:auto';wrap.style.cssText='height:min(54dvh,460px);width:100%';bar.style.cssText=cues.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
  seek.id='shellDanceSeek';seek.type='range';seek.min=0;seek.max=16000;seek.step=10;seek.value=0;seek.style.width='100%';orbit.id='shellDanceOrbit';orbit.type='range';orbit.min=0;orbit.max=360;orbit.value=0;orbit.style.width='100%';mode.id='shellDanceMode';for(const [v,l] of [['next','V3 양손 후속'],['v4','V4 사람 0.5배속 기반 후보'],['v4plus','V4+ 무릎·골반 보정 후보'],['v4hands','V4+ 손가락·손목 정밀 후보'],['v4kicks','V4+ 두 발차기 정밀 후보'],['v4floor','V4+ 바닥·마지막 회전 후보 (17.5초)'],['v4sync','V4 전체 120Hz 연결 후보'],['v5stable','V5 안정화 · 전체 안무 (17.5초)'],['v3','V3 기존'],['v2','V2 최종']])mode.add(new Option(l,v));view.id='shellDanceView';view.add(new Option('인간형 외형','shell'));view.add(new Option('기존 관절 검수형','rig'));speed.id='shellDanceSpeed';for(const [v,l] of [['1','1배속'],['0.5','0.5배속'],['0.25','0.25배속']])speed.add(new Option(l,v));play.textContent='처음부터 재생';pause.textContent='이어서 재생';close.textContent='닫기';bar.append(play,pause,mode,view,speed,close);
  for(const [t,label] of [[0,'워킹'],[1.65,'어깨 털기'],[5.25,'손바닥'],[6.10,'발차기'],[6.55,'V4 첫 발차기'],[12.45,'V4 두 번째 발차기'],...BEATS.map((b,i)=>[b.video-OFFSET,b.label+' '+(i+1)]),[8.2,'V4+ 무릎 반동'],[9.2,'V4 원형 팔'],[10.6,'V4 팔 상승'],[13.6,'바닥 안무'],[13.85,'V4 양손 지지'],[14.65,'V4 다리 수직'],[16,'마지막'],[17.35,'V4 마지막 회전']]){const btn=document.createElement('button');btn.textContent=label;btn.onclick=()=>seekTo(t);cues.append(btn);}
  const views=document.createElement('div');views.style.cssText='display:flex;gap:4px;flex-wrap:wrap';for(const [a,l] of [[0,'정면'],[90,'우측'],[180,'후면'],[270,'좌측']]){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{orbit.value=String(a);dirty=true;};views.append(b);}
  d.append('HUMAN SHELL V1 · FIRESTARTER · 연결형',wrap,status,'재생 위치',seek,'360° 회전',orbit,views,cues,bar);document.body.append(d);
  let pair,renderer,grid,observer,raf=0,done=false,playing=false,media=false,starting=false,time=0,last=0,serial=0,dirty=true,err='',ticks=0,lastRender=-1;const cpu=[],frameTimes=[],renderTimes=[];const p95=a=>a.length?a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*.95)]:0;
  // The small original M4A is loaded once as a local Blob. This provides
  // byte-addressable media even when a static host ignores HTTP Range.
  // Never substitute another recording or simulate the media clock.
  const audioURL=new URL('./assets/firestarter/FIRESTARTER_16s.m4a',import.meta.url),audio=new Audio(),audioAbort=new AbortController();let blobURL=null,audioLoading=true;
  audio.preload='auto';audio.id='shellDanceAudio';audio.hidden=true;d.append(audio);play.disabled=pause.disabled=true;
  fetch(audioURL,{signal:audioAbort.signal}).then(async response=>{if(!response.ok)throw Error('HTTP '+response.status);const bytes=await response.arrayBuffer();if(bytes.byteLength<1024)throw Error('Empty source audio');if(done)return;blobURL=URL.createObjectURL(new Blob([bytes],{type:'audio/mp4'}));audio.src=blobURL;audio.load();}).catch(e=>{if(done)return;audio.src=audioURL.href;audio.load();err='음원 직접 연결';}).finally(()=>{if(done)return;audioLoading=false;play.disabled=pause.disabled=false;dirty=true;});
  function stop(){serial++;playing=media=starting=false;audio.pause();last=0;pause.textContent='이어서 재생';dirty=true;}
  const length=()=>['v4floor','v4sync','v5stable'].includes(mode.value)?FLOOR_DURATION:DURATION;
  function seekTo(t){stop();time=clamp(t,0,length());try{audio.currentTime=Math.min(time,DURATION);}catch{}dirty=true;}
  function start(t){if(audioLoading)return;stop();time=clamp(t,0,length());err='';if(time>=DURATION&&length()>DURATION){playing=true;media=false;last=0;pause.textContent='일시정지';dirty=true;return;}const id=++serial;starting=true;audio.playbackRate=Number(speed.value);try{audio.currentTime=time;audio.play().then(()=>{if(id!==serial||done)return;starting=false;media=true;playing=true;last=0;pause.textContent='일시정지';dirty=true;}).catch(e=>{if(id!==serial||done)return;starting=false;playing=true;media=false;err='음원 재생 실패 · 무음 시연';last=0;pause.textContent='일시정지';dirty=true;});}catch(e){starting=false;playing=true;media=false;err='음원 재생 실패 · 무음 시연';pause.textContent='일시정지';dirty=true;}}
  function cleanup(){if(done)return;done=true;stop();audioAbort.abort();cancelAnimationFrame(raf);observer?.disconnect();audio.removeAttribute('src');audio.load();if(blobURL)URL.revokeObjectURL(blobURL);pair?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();}function hide(){if(document.hidden)cleanup();}
  try{pair=createPair();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,40);scene.background=new T.Color(0x243544);scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2));const sun=new T.DirectionalLight(0xfff2e6,2.2);sun.position.set(3,4,5);const fill=new T.DirectionalLight(0xbdd7ff,1);fill.position.set(-3,3,-2);scene.add(sun,fill);grid=new T.GridHelper(7,28);scene.add(grid,pair.target.group);close.onclick=()=>d.close();play.onclick=()=>start(0);pause.onclick=()=>{if(playing||starting)stop();else start(time>=length()?0:time);};seek.oninput=()=>seekTo(Number(seek.value)/1000);orbit.oninput=view.onchange=()=>{dirty=true;};mode.onchange=()=>{stop();seek.max=String(length()*1000);time=Math.min(time,length());dirty=true;};speed.onchange=()=>{audio.playbackRate=Number(speed.value);};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();
   const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   function tick(now){if(!canAccess()||!d.open){cleanup();return;}if(playing){if(media){if(audio.ended){time=DURATION;if(length()>DURATION){media=false;last=now;}else stop();}else if(audio.error){media=false;err='음원 오류 · 무음 시연';}else if(!audio.seeking)time=clamp(audio.currentTime,0,DURATION);}else if(last)time=clamp(time+(now-last)/1000*Number(speed.value),0,length());if(time>=length())stop();dirty=true;}last=now;
    if(dirty){const begin=performance.now(),a=pair.apply(time,mode.value);cpu.push(performance.now()-begin);pair.target.showRig(view.value==='rig');const p=pair.target.rig.bones.pelvis.getWorldPosition(V()),look=V().set(p.x,.89,p.z),theta=Number(orbit.value)*Math.PI/180,dist=Math.max(3.6,3.6/Math.max(.75,camera.aspect));camera.position.copy(look).add(V().set(Math.sin(theta)*dist,.30,Math.cos(theta)*dist));camera.lookAt(look);const renderStart=performance.now();renderer.render(scene,camera);renderTimes.push(performance.now()-renderStart);if(playing&&lastRender>=0)frameTimes.push(now-lastRender);lastRender=now;for(const a of [cpu,frameTimes,renderTimes])if(a.length>180)a.shift();seek.value=String(Math.round(time*1000));status.textContent=time.toFixed(2)+' / '+length()+'초 · '+(audioLoading||starting?'음원 준비':playing&&media?'원본 음원 시계':playing?(time>=DURATION&&length()>DURATION?'원본 음원 종료 · 무음 후속':'무음 시계'):'정지')+' · '+(err||(['v5stable','v4sync'].includes(mode.value)?'음원 비교: 1배속 +7.3초 / 0.5배속 +9.8초 (0.1초 해상도)':'후속 영상 오프셋은 추정'))+' · '+a.phase+(mode.value==='v4'?' · 120Hz 후보 보간 (후반 팔 구간)':'');Object.assign(d.dataset,{rendered:'1',ticks:String(++ticks),time:String(time),frame:String(Math.round(a.frame)),mode:mode.value,view:view.value,angle:orbit.value,audio:playing&&media?'media':'silent',audioTime:String(audio.currentTime),audioSeeking:String(audio.seeking),audioRate:String(audio.playbackRate),audioReady:String(audio.readyState),audioSource:blobURL?'original-blob':'direct',audioError:String(audio.error?.code||0),lift:String(a.lift),cpuP95:String(p95(cpu)),frameP95:String(p95(frameTimes)),renderP95:String(p95(renderTimes))});dirty=false;}raf=requestAnimationFrame(tick);}
   raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {createPair,verify,preview};
}
