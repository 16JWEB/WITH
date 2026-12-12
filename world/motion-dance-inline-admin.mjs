// Shared current-character Arrest2 pose; isolated preview, no additional WebGL renderer.
import {createMojiriDance} from './mojiri-dance-admin.js';
import {FIRESTARTER_AUDIO,FIRESTARTER_DURATION as REEXTRACT_DURATION,loadFirestarterMotion,createNativeFirestarterDriver} from './firestarter-motion.mjs?v=shared-clearance1';
import {firestarterDancePose,FIRESTARTER_DURATION} from './firestarter-dance-admin.js';
export const tracks={firestarter:{duration:FIRESTARTER_DURATION,audio:'./assets/firestarter/FIRESTARTER_16s.m4a'},arrest:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'},arrest2:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'}};
export function createInlineDance(T,{scene,rig,prepare,reset,host,canAccess,dirty,status,currentCharacter}){
 const bar=document.createElement('div');bar.className='dance-transport';bar.hidden=true;
 const toggle=document.createElement('button'),seek=document.createElement('input'),time=document.createElement('span');
 toggle.type='button';toggle.textContent='재생';seek.type='range';seek.min='0';seek.step='.01';seek.value='0';seek.setAttribute('aria-label','춤 재생 위치');bar.append(toggle,seek,time);host.append(bar);
 const audio=new Audio();audio.preload='auto';let selected=null,controller=null,arrest=null,arrest2=null,nativeFirestarter=null,playing=false,at=0,last=0,serial=0,loading=false,silent=false,fit=null,mediaAttempt=0;
 let characterLabel='우사기',activeTrack=null;
 const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 const update=()=>{toggle.textContent=playing?'일시정지':'재생';seek.value=String(at);time.textContent=fmt(at)+' / '+fmt(activeTrack?.duration??0);};
 function pause(){mediaAttempt++;playing=false;audio.pause();update();}
 function clear(){serial++;loading=false;pause();audio.removeAttribute('src');audio.load();controller?.stop(true);controller=null;if(arrest){scene.remove(arrest.usagi.group);arrest.usagi.dispose();arrest.trial.dispose();arrest=null;}if(arrest2){arrest2.dispose();arrest2=null;}if(nativeFirestarter){nativeFirestarter.dispose();nativeFirestarter=null;}rig.visible=true;selected=null;activeTrack=null;fit=null;at=0;characterLabel='우사기';bar.hidden=true;dirty();}
 function apply(t){if(!selected||loading)return;if(selected==='firestarter'){if(nativeFirestarter){nativeFirestarter.apply(t);}else{if(!controller.active)controller.start();controller.tick(.016,0,t);}}else if(arrest2){arrest2.apply(t);}else if(arrest){const frame=Math.min(1235,Math.max(0,t*30));arrest.trial.apply(frame);arrest.usagi.apply(arrest.trial.target,frame);}dirty();}
 function requestAudio(){
  const attempt=++mediaAttempt,token=serial;silent=false;audio.muted=false;audio.volume=1;
  return audio.play().then(()=>{if(token===serial&&attempt===mediaAttempt){silent=false;status(characterLabel+' · 음원 연결');}},e=>{if(token===serial&&attempt===mediaAttempt){silent=true;status('음원 재생 실패 · 재생 버튼으로 다시 시도');last=performance.now();}});
 }
 function play(){if(!selected||loading||!canAccess())return;if(at>=activeTrack.duration-.001){at=0;apply(0);}last=performance.now();playing=true;try{audio.currentTime=at;}catch{}void requestAudio();update();}
 toggle.onclick=()=>playing?pause():play();
 seek.oninput=()=>{if(!selected||loading)return;at=Number(seek.value);try{audio.currentTime=at;}catch{}last=performance.now();apply(at);update();};
 audio.addEventListener('error',()=>{if(selected){silent=true;status('음원 연결 실패 · 무음 미리보기');}});
 async function select(id){
  if(!tracks[id]||!canAccess())return;clear();const token=serial;selected=id;loading=true;silent=false;bar.hidden=false;activeTrack=tracks[id];seek.max=String(activeTrack.duration);toggle.disabled=seek.disabled=true;status('안무 불러오는 중');update();
  // Begin audio in the click event to preserve browser user activation.
  let fireTarget=null;
  try{
   if(id==='firestarter'){
    fireTarget=currentCharacter?.();
    if(!fireTarget)throw Error('현재 캐릭터 미리보기 연결 실패');
    if(fireTarget.id!=='usagi'){activeTrack={duration:REEXTRACT_DURATION,audio:FIRESTARTER_AUDIO};seek.max=String(activeTrack.duration);update();}
   }
   audio.src=new URL(activeTrack.audio,import.meta.url).href;
   const activation=requestAudio();
   if(id==='firestarter'){
    const target=fireTarget;
    if(!target)throw Error('현재 캐릭터 미리보기 연결 실패');
    characterLabel=target.label;
    if(target.id==='usagi'){
     const p=prepare();reset(p);
     controller=createMojiriDance(T,{rig,limbs:p.bridge.limbs,ears:p.pe,heightAt:()=>0,pose:firestarterDancePose,duration:tracks[id].duration,advancedContact:true,oneShot:false});
     if(!controller.start())throw Error('우사기 관절 연결 실패');
    }else{
     let pose;
     try{
      const clip=await loadFirestarterMotion();
      if(token!==serial||!canAccess()){target.dispose();return;}
      pose=createNativeFirestarterDriver(T,{mesh:target.original,group:target.original.parent,clip,canAccess:()=>token===serial&&canAccess()});
      nativeFirestarter={id:target.id,group:target.group,apply(t){pose.sampleAt(t);},dispose(){try{pose.dispose();}finally{target.dispose();}}};
     }catch(e){pose?.dispose();target.dispose();throw e;}
    }
   }else if(id==='arrest2'){
    const {createArrest2Pose}=await import('./arrest2-world-admin.js?v=shared-preview4');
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
   status(silent?'음원 재생 실패 · 일시정지 후 재생으로 재시도':(id==='arrest'||id==='arrest2')?characterLabel+' 41.2초 · 음원 연결':characterLabel+' 16초 · 음원 연결');update();dirty();
  }catch(e){if(token!==serial)return;clear();status('안무 미리보기 실패: '+e.message);}
 }
 function step(now){if(!selected)return;if(!canAccess()){clear();return;}if(!playing||loading)return;
  const end=activeTrack.duration;at=Math.min(end,silent?at+Math.max(0,(now-last)/1000):audio.ended?end:audio.currentTime);last=now;apply(at);if(at>=end-.001)pause();update();
 }
 return {select,clear,step,framing(){if(!fit)return null;const target=nativeFirestarter?.group??arrest2?.group??arrest?.usagi.group??rig;return {radius:fit.radius,y:fit.y,x:target.position.x+fit.dx,z:target.position.z+fit.dz};},get renderedCharacter(){return nativeFirestarter?.group.parent===scene?nativeFirestarter.id:arrest2?.group.parent===scene?arrest2.id:arrest?.usagi.group.parent===scene?'usagi':rig.visible?'usagi':null;},get active(){return !!selected;}};
}
