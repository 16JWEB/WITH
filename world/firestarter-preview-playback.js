// Strict soundtrack session for Usagi FIRESTARTER only. The shared audio controller
// and human backdancer retain their existing behavior. Audio time is authoritative.
export function createFirestarterPlayback(audio,{onError=()=>{},now=()=>performance.now(),stallMs=10000,duration=16}={}){
 let active=false,last=0,advancedAt=0;
 function stop(){active=false;last=0;advancedAt=0;audio.stop();}
 function fail(message){const t=last;stop();onError(message);return t;}
 function start(){stop();if(!audio.ready)return false;if(!audio.start()){stop();return false;}active=true;advancedAt=now();return true;}
 function time(){
  if(!active)return null;
  const t=audio.time();
  if(!Number.isFinite(t)||t<0)return fail('FIRESTARTER 음원 재생이 중단되었습니다. 다시 시도해 주세요.');
  const next=Math.min(duration,Math.max(last,t));
  if(next>last){last=next;advancedAt=now();}
  if(last<duration&&now()-advancedAt>=stallMs)return fail('FIRESTARTER 음원 재생이 지연되어 안무를 중단했습니다. 다시 시도해 주세요.');
  return last;
 }
 return {start,stop,time,get active(){return active;}};
}
