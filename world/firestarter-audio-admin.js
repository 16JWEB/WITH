// Admin-only soundtrack: prefer the verified bundled clip; retain local import as fallback.
import {FIRESTARTER_RELEASE,danceAssetURL} from './dance-motion-catalog.mjs';
const BUNDLED_URL=danceAssetURL(FIRESTARTER_RELEASE.audio);
export const FIRESTARTER_BUNDLED_URL=BUNDLED_URL.href;
// Select the 16-second audio cut from the latest user-provided reference video.
const DB='WITH.admin.firestarter.audio.v2',KEY='reference:'+FIRESTARTER_RELEASE.revision,DURATION=FIRESTARTER_RELEASE.duration,MAX_BYTES=24*1024*1024;
export function validFirestarterDuration(s){return Number.isFinite(s)&&Math.abs(s-DURATION)<=.08;}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('audio');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));});}
async function readWrite(mode,value){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('audio',mode),store=tx.objectStore('audio'),r=mode==='readonly'?store.get(KEY):store.put(value,KEY);tx.oncomplete=()=>resolve(r.result);tx.onerror=tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export function createFirestarterAudio({canAccess,onStatus=()=>{}}){
 const audio=new Audio();audio.preload='auto';audio.loop=false;
 let url=null,ready=false,session=false,serial=0,playSerial=0,disposed=false,lastClock=0,restoring=false,primed=false;
 const allowed=()=>!disposed&&canAccess();
 const report=t=>{if(allowed())onStatus(t);};
 function stop(){playSerial++;primed=false;session=false;lastClock=0;audio.pause();audio.muted=true;audio.volume=0;try{audio.currentTime=0;}catch{}}
 function detach(){stop();ready=false;audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null;}
 function metadata(){return new Promise((resolve,reject)=>{let timer;function finish(ok){clearTimeout(timer);audio.removeEventListener('loadedmetadata',good);audio.removeEventListener('error',bad);ok?resolve():reject(Error('metadata'));}const good=()=>finish(true),bad=()=>finish(false);audio.addEventListener('loadedmetadata',good);audio.addEventListener('error',bad);timer=setTimeout(bad,12000);if(audio.readyState>=1)good();});}
 async function load(blob,persist=false){
  if(!allowed()||!(blob instanceof Blob)||!blob.size||blob.size>MAX_BYTES)return false;
  const id=++serial;detach();url=URL.createObjectURL(blob);audio.src=url;const pending=metadata();audio.load();report('음원 확인 중');
  try{await pending;if(!allowed()||id!==serial)return false;if(!validFirestarterDuration(audio.duration))throw Error('duration');ready=true;report('FIRESTARTER 음원 연결 완료');
   if(persist)try{await readWrite('readwrite',blob);}catch{report('음원 연결 완료 · 이번 실행만 저장');}
   return true;
  }catch{if(id===serial){detach();report('16초 음원 파일을 선택해 주세요.');}return false;}
 }
 async function restore(){
  if(!allowed()||restoring)return false;
  const id=serial;let expected=id;restoring=true;report('기본 음원 확인 중');
  try{
   try{
    const res=await fetch(BUNDLED_URL,{cache:'default'});
    if(!allowed()||id!==serial)return false;
    if(res.ok){
     const blob=await res.blob();
     if(!allowed()||id!==serial)return false;
     if(blob.size>0&&blob.size<=MAX_BYTES){expected=id+1;if(await load(blob)){report('FIRESTARTER 기본 음원 연결 완료');return true;}}
    }
   }catch{}
   if(!allowed()||serial!==expected||ready)return ready;
   const fallbackId=serial;
   try{const blob=await readWrite('readonly');if(allowed()&&fallbackId===serial&&blob instanceof Blob&&await load(blob))return true;}catch{}
   if(allowed()&&!ready)report('기본 음원 미설치 · 로컬 음원 등록 가능');
   return false;
  }finally{restoring=false;}
 }
 // Play from the trusted click while the unchanged motion is loading. The
 // exact same element is rewound and revealed at frame zero; it never
 // preloads or begins audibly during boot or preparation.
 async function prime(){
  if(!allowed())return false;
  stop();
  if(!ready){if(audio.src!==FIRESTARTER_BUNDLED_URL)audio.src=FIRESTARTER_BUNDLED_URL;audio.preload='auto';}
  const id=playSerial;
  const validate=metadata();
  let activePlay;
  try{activePlay=Promise.resolve(audio.play()).then(()=>true,()=>false);}catch{activePlay=Promise.resolve(false);}
  try{
   await validate;
   if(id!==playSerial||!allowed())return false;
   if(!validFirestarterDuration(audio.duration))throw Error('duration');
   ready=true;
   const started=await activePlay;
   if(id!==playSerial||!allowed())return false;
   primed=started;return ready;
  }catch{
   if(id!==playSerial||!allowed())return false;
   detach();
   // The direct bundled attempt already failed; do not download it again.
   // Registered media remains the fallback in the same user-owned slot.
   const fallbackAttempt=playSerial;
   try{
    const blob=await readWrite('readonly');
    if(!allowed()||playSerial!==fallbackAttempt||!(blob instanceof Blob))return false;
    const pending=load(blob),started=playSerial;
    const ok=await pending;
    return ok&&allowed()&&playSerial===started;
   }catch{return false;}
  }
 }
 function start(){if(!allowed()||!ready)return false;const prePlaying=primed&&!audio.ended&&!audio.paused;primed=false;lastClock=0;const id=++playSerial;session=true;try{audio.currentTime=0;audio.muted=false;audio.volume=1;const p=prePlaying?null:audio.play();p?.catch(()=>{if(id===playSerial){stop();report('음원 재생이 차단됨 · 춤은 무음으로 재생');}});}catch{stop();return false;}return true;}
 function time(){if(!allowed()){if(session)stop();return null;}if(!session||!ready)return null;if(audio.error){stop();report('음원 재생 오류 · 춤은 무음으로 재생');return null;}// A valid clip may end up to 80 ms early. Map its actual end to the final pose.
  // During buffering, keep the media clock fixed rather than running the dance ahead.
  if(audio.ended){lastClock=DURATION;return lastClock;}
  if(Number.isFinite(audio.currentTime))lastClock=Math.max(lastClock,Math.min(Math.max(0,audio.currentTime),DURATION));
  return lastClock;}
 function dispose(){disposed=true;serial++;detach();}
 return {load,restore,prime,start,stop,time,dispose,get ready(){return ready;},get restoring(){return restoring;}};
}
