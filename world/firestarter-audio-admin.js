// Admin-only soundtrack: prefer the verified bundled clip; retain local import as fallback.
const BUNDLED_URL=new URL('./assets/firestarter/FIRESTARTER_16s.m4a',import.meta.url);
// Select the 16-second audio cut from the latest user-provided reference video.
const DB='WITH.admin.firestarter.audio.v2',KEY='reference',DURATION=16,MAX_BYTES=24*1024*1024;
export function validFirestarterDuration(s){return Number.isFinite(s)&&Math.abs(s-DURATION)<=.08;}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('audio');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('blocked'));});}
async function readWrite(mode,value){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('audio',mode),store=tx.objectStore('audio'),r=mode==='readonly'?store.get(KEY):store.put(value,KEY);tx.oncomplete=()=>resolve(r.result);tx.onerror=tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export function createFirestarterAudio({canAccess,onStatus=()=>{}}){
 const audio=new Audio();audio.preload='auto';audio.loop=false;
 let url=null,ready=false,session=false,serial=0,playSerial=0,disposed=false,lastClock=0,restoring=false;
 const allowed=()=>!disposed&&canAccess();
 const report=t=>{if(allowed())onStatus(t);};
 function stop(){playSerial++;session=false;lastClock=0;audio.pause();try{audio.currentTime=0;}catch{}}
 function detach(){stop();ready=false;audio.removeAttribute('src');audio.load();if(url)URL.revokeObjectURL(url);url=null;}
 function metadata(source,id){return new Promise((resolve,reject)=>{let timer,poll,done=false;function finish(error){if(done)return;done=true;clearTimeout(timer);clearInterval(poll);audio.removeEventListener('loadedmetadata',check);audio.removeEventListener('durationchange',check);audio.removeEventListener('error',check);error?reject(error):resolve();}function check(){if(id!==serial||!allowed()){finish(Error('superseded'));return;}if(audio.currentSrc!==source)return;if(audio.error){finish(Error('media '+audio.error.code));return;}if(audio.readyState>=1&&Number.isFinite(audio.duration))finish();}audio.addEventListener('loadedmetadata',check);audio.addEventListener('durationchange',check);audio.addEventListener('error',check);timer=setTimeout(()=>{check();if(!done)finish(Error('metadata timeout'));},45000);poll=setInterval(check,250);check();});}
 async function load(blob,persist=false){
  if(!allowed()||!(blob instanceof Blob)||!blob.size||blob.size>MAX_BYTES)return false;
  const id=++serial;detach();url=URL.createObjectURL(blob);audio.src=url;const pending=metadata(url,id);report('음원 확인 중');
  try{await pending;if(!allowed()||id!==serial)return false;if(!validFirestarterDuration(audio.duration))throw Error('duration');ready=true;report('FIRESTARTER 음원 연결 완료');
   if(persist)try{await readWrite('readwrite',blob);}catch{report('음원 연결 완료 · 이번 실행만 저장');}
   return true;
  }catch(e){if(id===serial){console.warn('FIRESTARTER audio metadata',e.message);detach();report('16초 음원 확인 실패 · '+e.message);}return false;}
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
     if(blob.size===388185){expected=id+1;if(await load(blob)){report('FIRESTARTER 기본 음원 연결 완료');return true;}if(allowed()&&serial===expected){expected++;if(await load(blob)){report('FIRESTARTER 기본 음원 연결 완료');return true;}}}
    }
   }catch{}
   if(!allowed()||serial!==expected||ready)return ready;
   const fallbackId=serial;
   try{const blob=await readWrite('readonly');if(allowed()&&fallbackId===serial&&blob instanceof Blob&&await load(blob))return true;}catch{}
   if(allowed()&&!ready)report('기본 음원 미설치 · 로컬 음원 등록 가능');
   return false;
  }finally{restoring=false;}
 }
 function start(){if(!allowed()||!ready)return false;stop();const id=++playSerial;session=true;try{const p=audio.play();p?.catch(()=>{if(id===playSerial){stop();report('음원 재생이 차단됨 · 춤은 무음으로 재생');}});}catch{stop();return false;}return true;}
 function time(){if(!allowed()){if(session)stop();return null;}if(!session||!ready)return null;if(audio.error){stop();report('음원 재생 오류 · 춤은 무음으로 재생');return null;}// A valid clip may end up to 80 ms early. Map its actual end to the final pose.
  // During buffering, keep the media clock fixed rather than running the dance ahead.
  if(audio.ended){lastClock=DURATION;return lastClock;}
  if(Number.isFinite(audio.currentTime))lastClock=Math.max(lastClock,Math.min(Math.max(0,audio.currentTime),DURATION));
  return lastClock;}
 function dispose(){disposed=true;serial++;detach();}
 return {load,restore,start,stop,time,dispose,get ready(){return ready;},get restoring(){return restoring;}};
}
