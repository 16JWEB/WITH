// Shared current-character Arrest2 pose; isolated preview, no additional WebGL renderer.
import {createMojiriDance} from './mojiri-dance-admin.js';
import {FIRESTARTER_TRACK} from './dance-motion-catalog.mjs';
export const tracks={firestarter:FIRESTARTER_TRACK,arrest:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'},arrest2:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'}};
export function createInlineDance(T,{scene,rig,prepare,reset,host,canAccess,canDuetAccess=()=>false,duetTracks={},dirty,status,currentCharacter,onPlaybackState=()=>{}}){
 const isDuetDance=id=>Object.hasOwn(duetTracks,id);
 const availableTracks={...tracks,...duetTracks};
 const bar=document.createElement('div');bar.className='dance-transport';bar.hidden=true;
 const toggle=document.createElement('button'),seek=document.createElement('input'),time=document.createElement('span');
 toggle.type='button';toggle.textContent='재생';seek.type='range';seek.min='0';seek.step='.01';seek.value='0';seek.setAttribute('aria-label','춤 재생 위치');bar.append(toggle,seek,time);host.append(bar);
 const audio=new Audio();audio.preload='auto';let selected=null,controller=null,arrest=null,arrest2=null,nativeFirestarter=null,playing=false,at=0,last=0,serial=0,loading=false,silent=false,fit=null,mediaAttempt=0;
 let characterLabel='우사기';
 const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 const update=()=>{toggle.textContent=playing?'일시정지':'재생';seek.value=String(at);time.textContent=fmt(at)+' / '+fmt(selected?availableTracks[selected].duration:0);};
 function pause(phase='paused'){const wasPlaying=playing;mediaAttempt++;playing=false;audio.pause();update();if(wasPlaying&&selected&&phase)onPlaybackState(selected,phase);}
 function clear(){const previous=selected;serial++;loading=false;pause(null);if(previous)onPlaybackState(previous,'idle');audio.removeAttribute('src');audio.load();controller?.stop(true);controller=null;if(arrest){scene.remove(arrest.usagi.group);arrest.usagi.dispose();arrest.trial.dispose();arrest=null;}if(arrest2){arrest2.dispose();arrest2=null;}if(nativeFirestarter){nativeFirestarter.dispose();nativeFirestarter=null;}rig.visible=true;selected=null;fit=null;at=0;characterLabel='우사기';bar.hidden=true;dirty();}
 const allowed=()=>canAccess()&&(!isDuetDance(selected)||canDuetAccess());
 function apply(t){if(!selected||loading)return;if(nativeFirestarter){nativeFirestarter.apply(t);}else if(selected==='firestarter'){if(!controller.active)controller.start();controller.tick(.016,0,t);}else if(arrest2){arrest2.apply(t);}else if(arrest){const frame=Math.min(1235,Math.max(0,t*30));arrest.trial.apply(frame);arrest.usagi.apply(arrest.trial.target,frame);}dirty();}
 function requestAudio(priming=false){
  const attempt=++mediaAttempt,token=serial;silent=false;audio.muted=priming;audio.volume=priming?0:1;
  return audio.play().then(()=>{if(token===serial&&attempt===mediaAttempt){silent=false;if(!priming)status(characterLabel+' · 음원 연결');}},e=>{if(token===serial&&attempt===mediaAttempt){silent=true;status('음원 재생 실패 · 재생 버튼으로 다시 시도');last=performance.now();}});
 }
 function play(){if(!selected||loading||!allowed())return;if(at>=availableTracks[selected].duration-.001){at=0;apply(0);}last=performance.now();playing=true;try{audio.currentTime=at;}catch{}void requestAudio();onPlaybackState(selected,'playing');update();}
 toggle.onclick=()=>playing?pause():play();
 seek.oninput=()=>{if(!selected||loading)return;at=Number(seek.value);try{audio.currentTime=at;}catch{}last=performance.now();apply(at);update();};
 audio.addEventListener('error',()=>{if(selected){silent=true;status('음원 연결 실패 · 무음 미리보기');}});
 async function select(id){
  if(!availableTracks[id]||!canAccess()||(isDuetDance(id)&&!canDuetAccess()))return;clear();const token=serial;selected=id;loading=true;silent=false;onPlaybackState(id,'loading');bar.hidden=false;seek.max=String(availableTracks[id].duration);toggle.disabled=seek.disabled=true;status(id==='firestarter'?'불러오는 중…':'안무 불러오는 중');update();
  // Begin audio in the click event to preserve browser user activation.
  audio.src=new URL(availableTracks[id].audio,import.meta.url).href;
  const activation=requestAudio(id==='firestarter'||isDuetDance(id));
  try{
   if(id==='firestarter'){
    const target=currentCharacter?.();
    if(!target)throw Error('현재 캐릭터 미리보기 연결 실패');
    characterLabel=target.label;
    if(target.id==='usagi'){
     let pose;
     try{
      const mod=await import('./firestarter-motion.mjs?v=firestarter-kick-flow-test1-paw2'),clip=await mod.loadFirestarterMotion();
      if(token!==serial||!canAccess()){target.dispose();return;}
      pose=mod.bindLiveUsagiFirestarter(T,target.original,target.limbs,clip);
      nativeFirestarter={id:target.id,group:target.group,apply(t){pose.apply(t);},dispose(){try{pose.dispose();}finally{target.dispose();}}};
     }catch(e){pose?.dispose();target.dispose();throw e;}
    }else if(target.id==='apprentice'){
     let pose;
     try{
      const mod=await import('./firestarter-motion.mjs?v=firestarter-kick-flow-test1-paw2'),clip=await mod.loadFirestarterMotion();
      if(token!==serial||!canAccess()){target.dispose();return;}
      pose=mod.bindHumanoidFirestarter(T,target.original,clip,target.group,{rootTravel:true});
      nativeFirestarter={id:target.id,group:target.group,apply(t){pose.apply(t);},dispose(){try{pose.dispose();}finally{target.dispose();}}};
     }catch(e){pose?.dispose();target.dispose();throw e;}
    }else{
     let pose;
     try{
      const mod=await import('./leni-firestarter-retarget-admin.mjs?v=firestarter-kick-flow-test1'),clip=await mod.preloadLeniFirestarter();
      if(token!==serial||!canAccess()){target.dispose();return;}
      pose=mod.createLeniFirestarter(T,{mesh:target.original,group:target.original.parent,clip,externalClock:true,rootTravel:true,canAccess:()=>token===serial&&canAccess()});
      nativeFirestarter={id:target.id,group:target.group,apply(t){pose.sampleAt(t);},dispose(){try{pose.dispose();}finally{target.dispose();}}};
     }catch(e){pose?.dispose();target.dispose();throw e;}
    }
   }else if(isDuetDance(id)){
    const {createDuetPose}=await import('./duet-motion-admin.mjs?v=neon-023-ground1');
    if(token!==serial||!allowed())return;
    const target=currentCharacter?.();if(!target)throw Error('현재 캐릭터 미리보기 연결 실패');
    characterLabel=target.label;let pose;
    try{
     pose=await createDuetPose(T,{id,original:target.original,characterId:target.id,limbs:target.limbs,floorRoot:target.id==='apprentice'?target.group:target.original.parent,groundHeightAt:()=>0,canPlay:()=>token===serial&&allowed()});
     if(token!==serial||!allowed()){pose.dispose();target.dispose();return;}
     nativeFirestarter={id:target.id,group:target.group,apply:t=>pose.apply(t),dispose(){try{pose.dispose();}finally{target.dispose();}}};
    }catch(error){pose?.dispose();target.dispose();throw error;}
   }else if(id==='arrest2'){
    const {createArrest2Pose}=await import('./arrest2-world-admin.js?v=overhead-face1-paw2-rebound1');
    if(token!==serial||!canAccess())return;
    const target=currentCharacter?.();
    if(!target)throw Error('현재 캐릭터 미리보기 연결 실패');
    characterLabel=target.label;
    let pose;
    try{
     pose=await createArrest2Pose(T,{parent:target.parent,original:target.original,characterId:target.id,limbs:target.limbs,groundHeightAt:()=>0,canPlay:()=>token===serial&&canAccess()});
     if(token!==serial||!canAccess()){pose.dispose();target.dispose();return;}
     arrest2={id:target.id,group:target.group,apply:seconds=>pose.apply(Math.min(seconds,pose.duration)),dispose(){try{pose.dispose();}finally{target.dispose();}}};
    }catch(e){target.dispose();throw e;}
   }else{
    const [m,u,res]=await Promise.all([import('./human-arrest-reference-v2-admin.mjs?v=19'),import('./human-arrest-usagi-dual-admin.mjs'),fetch(new URL('./assets/motion/arrest-reference-10hz-v2.json',import.meta.url))]);
    if(!res.ok)throw Error('안무 파일 HTTP '+res.status);
    const data=await res.json();if(token!==serial||!canAccess())return;
    const trial=m.createArrestReference(T,data,{fullPositionLock:true});let usagi;
    try{usagi=u.createArrestUsagi(T);}catch(e){trial.dispose();throw e;}
    arrest={trial,usagi};scene.add(usagi.group);rig.visible=false;
   }
   if(token!==serial||!canAccess())return;
   loading=false;toggle.disabled=seek.disabled=false;apply(0);
   const target=nativeFirestarter?.group??arrest2?.group??arrest?.usagi.group??rig;target.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(target),v=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
   if(Number.isFinite(v.y)&&v.y>.05)fit={radius:Math.max(.2,v.y*.62,v.x*.62,v.z*.62),y:c.y,dx:c.x-target.position.x,dz:c.z-target.position.z};
   await activation;if(token!==serial||!canAccess())return;
   at=0;try{audio.currentTime=0;}catch{}last=performance.now();playing=true;
   if(id==='firestarter'||isDuetDance(id)){audio.muted=false;audio.volume=1;if(!silent&&(audio.paused||audio.ended))void requestAudio();}
   onPlaybackState(id,'playing');
   status(silent?'음원 재생 실패 · 일시정지 후 재생으로 재시도':characterLabel+' '+availableTracks[id].duration.toFixed(1)+'초 · 음원 연결');update();dirty();
  }catch(e){if(token!==serial)return;clear();status('안무 미리보기 실패: '+e.message);}
 }
 function step(now){if(!selected)return;if(!allowed()){clear();return;}if(!playing||loading)return;
  const end=availableTracks[selected].duration;at=Math.min(end,silent?at+Math.max(0,(now-last)/1000):audio.ended?end:audio.currentTime);last=now;apply(at);if(at>=end-.001)pause('idle');update();
 }
 return {select,clear,step,framing(){if(!fit)return null;const target=nativeFirestarter?.group??arrest2?.group??arrest?.usagi.group??rig;return {radius:fit.radius,y:fit.y,x:target.position.x+fit.dx,z:target.position.z+fit.dz};},get renderedCharacter(){return nativeFirestarter?.group.parent===scene?nativeFirestarter.id:arrest2?.group.parent===scene?arrest2.id:arrest?.usagi.group.parent===scene?'usagi':rig.visible?'usagi':null;},get active(){return !!selected;}};
}
