// Shared current-character Arrest2 pose; isolated preview, no additional WebGL renderer.
import {createMojiriDance} from './mojiri-dance-admin.js';
import {neonPairPlan,neonEarlyPairOffset} from './neon-pair-plan.mjs?v=neon-reveal-389';
import {FIRESTARTER_TRACK} from './dance-motion-catalog.mjs';
export const NEON_SHOP_DUET='neon-shop-duet';
export const tracks={firestarter:FIRESTARTER_TRACK,arrest:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'},arrest2:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'}};
export function createInlineDance(T,{scene,rig,prepare,reset,host,canAccess,canDuetAccess=()=>false,duetTracks={},shopPlans={},dirty,status,currentCharacter,onPlaybackState=()=>{}}){
 const isGroup=id=>id===NEON_SHOP_DUET||Object.hasOwn(shopPlans,id);
 const isDuetDance=id=>Object.hasOwn(duetTracks,id)||isGroup(id);
 const availableTracks={...tracks,...duetTracks};
 const a=duetTracks['duet-a'],b=duetTracks['duet-b'];
 if(a&&b&&a.audio===b.audio&&a.duration===b.duration)availableTracks[NEON_SHOP_DUET]=a;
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
 async function bindGroup(id,createDancePose,canPlay){
  const neon=id===NEON_SHOP_DUET;
  const plan=neon?neonPairPlan('A',1):shopPlans[id];
  const cast=[],stage=new T.Group();stage.name='Shop-only preview cast';scene.add(stage);
  function dispose(){
   for(const actor of cast.reverse())try{actor.pose?.dispose();}finally{actor.target.dispose();}
   stage.removeFromParent();
  }
  try{
   for(const [i,role] of plan.roles.entries()){
    if(!canPlay())throw Error('미리보기가 닫혔어요.');
    const target=currentCharacter?.({independent:true});if(!target)throw Error('듀엣 미리보기 골격을 연결하지 못했어요.');
    const carrier=new T.Group();stage.add(carrier);carrier.add(target.group);
    const actor={target,carrier,role,offset:i===0?[0,0]:plan.offsets[i-1],pose:null};cast.push(actor);
    actor.pose=await createDancePose(T,{id:role,original:target.original,characterId:target.id,limbs:target.limbs,parent:target.parent,floorRoot:target.floorRoot??target.original.parent,groundHeightAt:()=>0,canPlay});
   }
   if(cast.some(actor=>actor.target.id!==cast[0].target.id))throw Error('미리보기 중 캐릭터가 변경됐어요.');
   return {id:cast[0].target.id,label:cast[0].target.label,group:stage,
    get rendering(){return cast.map(({target,role})=>({id:target.id,role,group:target.group}));},
    motionActors:plan.newNeon?cast.map(({target,pose})=>pose.mapping?.pelvis??target.original):null,
    apply(t){
     for(const {carrier,pose,role,offset} of cast){
      const [dx,dz]=neon?neonEarlyPairOffset(role,t):[0,0];carrier.position.set(offset[0]+dx,0,offset[1]+dz);carrier.updateWorldMatrix(true,true);
      pose.apply(Math.min(t,pose.duration));
     }
    },dispose};
  }catch(error){dispose();throw error;}
 }
 async function select(id){
  if(!availableTracks[id]||!canAccess()||(isDuetDance(id)&&!canDuetAccess()))return;clear();const token=serial;selected=id;loading=true;silent=false;onPlaybackState(id,'loading');bar.hidden=false;seek.max=String(availableTracks[id].duration);toggle.disabled=seek.disabled=true;status(id==='firestarter'?'불러오는 중…':'안무 불러오는 중');update();
  // Begin audio in the click event to preserve browser user activation.
  audio.src=new URL(availableTracks[id].audio,import.meta.url).href;
  const activation=requestAudio(id==='firestarter'||isDuetDance(id));
  try{
   if(isGroup(id)){
    const {createDancePose}=await import('./common-dance-engine.mjs?v=neon-planted-389');
    const canPlay=()=>token===serial&&allowed();
    if(!canPlay())return;
    const group=await bindGroup(id,createDancePose,canPlay);
    if(!canPlay()){group.dispose();return;}
    nativeFirestarter=group;characterLabel=group.label+(group.rendering.length===5?' · 5인 군무':' · 듀엣');
   }else if(id==='firestarter'||id==='arrest2'||isDuetDance(id)){
    const target=currentCharacter?.();if(!target)throw Error('현재 캐릭터 미리보기 연결 실패');
    characterLabel=target.label;let pose;
    try{
     const {createDancePose}=await import('./common-dance-engine.mjs?v=neon-planted-389');
     pose=await createDancePose(T,{id,original:target.original,characterId:target.id,limbs:target.limbs,parent:target.parent,rootTravel:!id.startsWith('itsme-'),floorRoot:target.id==='apprentice'?target.group:target.original.parent,groundHeightAt:()=>0,canPlay:()=>token===serial&&allowed()});
     if(token!==serial||!allowed()){pose.dispose();target.dispose();return;}
     nativeFirestarter={id:target.id,group:target.group,motionRoot:['firestarter-new','arrest-new','neon-new-A','neon-new-B'].includes(id)?target.original:null,motionPelvis:['firestarter-new','arrest-new','neon-new-A','neon-new-B'].includes(id)?pose.mapping?.pelvis:null,rendering:[{id:target.id,role:id,group:target.group}],apply:t=>pose.apply(Math.min(t,pose.duration)),dispose(){try{pose.dispose();}finally{target.dispose();}}};
    }catch(error){pose?.dispose();target.dispose();throw error;}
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
   if(Number.isFinite(v.y)&&v.y>.05)fit={center:c.clone(),motionStart:nativeFirestarter?.motionRoot?.getWorldPosition(new T.Vector3()),pelvisStart:nativeFirestarter?.motionPelvis?.getWorldPosition(new T.Vector3()),radius:Math.max(.2,v.y*(isGroup(id)?1.00:.62),v.x*(shopPlans[id]?.roles.length===5?.83:.68),v.z*.72),y:c.y,dx:c.x-target.position.x,dz:c.z-target.position.z};
   if(fit&&nativeFirestarter?.motionActors){const pts=nativeFirestarter.motionActors.map(b=>b.getWorldPosition(new T.Vector3()));fit.motionGroupStart=pts.reduce((s,p)=>s.add(p),new T.Vector3()).multiplyScalar(1/pts.length);}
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
 return {select,clear,step,framing(){if(!fit)return null;const target=nativeFirestarter?.group??arrest2?.group??arrest?.usagi.group??rig;if(fit.motionGroupStart&&nativeFirestarter?.motionActors){const pts=nativeFirestarter.motionActors.map(b=>b.getWorldPosition(new T.Vector3())),c=pts.reduce((s,p)=>s.add(p),new T.Vector3()).multiplyScalar(1/pts.length),span=Math.max(...pts.map(p=>Math.hypot(p.x-c.x,p.z-c.z)));return {radius:Math.max(fit.radius,span*.85+fit.radius*.7),y:fit.y,x:fit.center.x+c.x-fit.motionGroupStart.x,z:fit.center.z+c.z-fit.motionGroupStart.z};}if(fit.motionStart&&nativeFirestarter?.motionRoot){const now=nativeFirestarter.motionRoot.getWorldPosition(new T.Vector3()),pelvis=nativeFirestarter.motionPelvis?.getWorldPosition(new T.Vector3());return {radius:fit.radius,y:Math.max(.32,fit.y+(fit.pelvisStart&&pelvis?Math.min(0,pelvis.y-fit.pelvisStart.y)*.7:0)),x:fit.center.x+now.x-fit.motionStart.x,z:fit.center.z+now.z-fit.motionStart.z};}return {radius:fit.radius,y:fit.y,x:target.position.x+fit.dx,z:target.position.z+fit.dz};},get renderedCharacter(){return nativeFirestarter?.group.parent===scene?nativeFirestarter.id:arrest2?.group.parent===scene?arrest2.id:arrest?.usagi.group.parent===scene?'usagi':rig.visible?'usagi':null;},get renderedActors(){return nativeFirestarter?.rendering??[];},get position(){return at;},get active(){return !!selected;}};
}
