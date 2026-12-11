// Existing Usagi motion candidates only. No navigation or additional WebGL renderer.
import {createMojiriDance} from './mojiri-dance-admin.js';
import {firestarterDancePose,FIRESTARTER_DURATION} from './firestarter-dance-admin.js';
export const tracks={firestarter:{duration:FIRESTARTER_DURATION,audio:'./assets/firestarter/FIRESTARTER_16s.m4a'},arrest:{duration:41.2,audio:'./assets/motion/arrest-41s.m4a'}};
export function createInlineDance(T,{scene,rig,prepare,reset,host,canAccess,dirty,status}){
 const bar=document.createElement('div');bar.className='dance-transport';bar.hidden=true;
 const toggle=document.createElement('button'),seek=document.createElement('input'),time=document.createElement('span');
 toggle.type='button';toggle.textContent='재생';seek.type='range';seek.min='0';seek.step='.01';seek.value='0';seek.setAttribute('aria-label','춤 재생 위치');bar.append(toggle,seek,time);host.append(bar);
 const audio=new Audio();audio.preload='auto';let selected=null,controller=null,arrest=null,playing=false,at=0,last=0,serial=0,loading=false,silent=false;
 const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 const update=()=>{toggle.textContent=playing?'일시정지':'재생';seek.value=String(at);time.textContent=fmt(at)+' / '+fmt(selected?tracks[selected].duration:0);};
 function pause(){playing=false;audio.pause();update();}
 function clear(){serial++;loading=false;pause();audio.removeAttribute('src');audio.load();controller?.stop(true);controller=null;if(arrest){scene.remove(arrest.usagi.group);arrest.usagi.dispose();arrest.trial.dispose();arrest=null;}rig.visible=true;selected=null;at=0;bar.hidden=true;dirty();}
 function apply(t){if(!selected||loading)return;if(selected==='firestarter'){if(!controller.active)controller.start();controller.tick(.016,0,t);}else if(arrest){const frame=Math.min(1235,Math.max(0,t*30));arrest.trial.apply(frame);arrest.usagi.apply(arrest.trial.target,frame);}dirty();}
 function play(){if(!selected||loading||!canAccess())return;if(at>=tracks[selected].duration-.001){at=0;apply(0);}last=performance.now();playing=true;try{audio.currentTime=at;}catch{}if(!silent)audio.play().catch(()=>{silent=true;status('음원 재생 실패 · 무음 미리보기');last=performance.now();});update();}
 toggle.onclick=()=>playing?pause():play();
 seek.oninput=()=>{if(!selected||loading)return;at=Number(seek.value);try{audio.currentTime=at;}catch{}last=performance.now();apply(at);update();};
 audio.addEventListener('error',()=>{if(selected){silent=true;status('음원 연결 실패 · 무음 미리보기');}});
 async function select(id){
  if(!tracks[id]||!canAccess())return;clear();const token=serial;selected=id;loading=true;silent=false;bar.hidden=false;seek.max=String(tracks[id].duration);toggle.disabled=seek.disabled=true;status('안무 불러오는 중');update();
  // Begin audio in the click event to preserve browser user activation.
  audio.src=new URL(tracks[id].audio,import.meta.url).href;
  try{
   if(id==='firestarter'){
    const p=prepare();reset(p);
    controller=createMojiriDance(T,{rig,limbs:p.bridge.limbs,ears:p.pe,heightAt:()=>0,pose:firestarterDancePose,duration:tracks[id].duration,advancedContact:true,oneShot:false});
    if(!controller.start())throw Error('우사기 관절 연결 실패');
   }else{
    const [m,u,res]=await Promise.all([import('./human-arrest-reference-v2-admin.mjs?v=19'),import('./human-arrest-usagi-dual-admin.mjs'),fetch(new URL('./assets/motion/arrest-reference-10hz-v2.json',import.meta.url))]);
    if(!res.ok)throw Error('안무 파일 HTTP '+res.status);
    const data=await res.json();if(token!==serial||!canAccess())return;
    const trial=m.createArrestReference(T,data,{fullPositionLock:true});let usagi;
    try{usagi=u.createArrestUsagi(T);}catch(e){trial.dispose();throw e;}
    arrest={trial,usagi};scene.add(usagi.group);rig.visible=false;
   }
   if(token!==serial||!canAccess())return;
   loading=false;toggle.disabled=seek.disabled=false;apply(0);status(id==='arrest'?'우사기 41.2초 · 기존 검수 후보':'우사기 16초 · 기존 안무');play();
  }catch(e){if(token!==serial)return;clear();status('안무 미리보기 실패: '+e.message);}
 }
 function step(now){if(!selected)return;if(!canAccess()){clear();return;}if(!playing||loading)return;
  const end=tracks[selected].duration;at=Math.min(end,silent?at+Math.max(0,(now-last)/1000):audio.ended?end:audio.currentTime);last=now;apply(at);if(at>=end-.001)pause();update();
 }
 return {select,clear,step,get active(){return !!selected;}};
}
