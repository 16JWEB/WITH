// One audio clock, independently bound member poses. No character-specific retarget math here.
export async function createArrest2FormationSession({members,bindMember,audio,canPlay,onError=()=>{},onStop=()=>{},schedule=setTimeout,cancel=clearTimeout,primedPlay=null}){
 const drivers=[];let active=true,timer=null,gap=false,lastTime=null;
 function stop(){
  if(!active)return;active=false;cancel(timer);timer=null;
  audio.onended=audio.onerror=null;
  try{audio.pause();audio.removeAttribute?.('src');audio.load?.();}catch(e){console.warn('Arrest2 audio cleanup',e);}
  for(const driver of drivers.splice(0).reverse()){try{driver.dispose();}catch(e){console.warn('Arrest2 member cleanup',e);}}
  try{onStop();}catch(e){console.warn('Arrest2 world cleanup',e);}
 }
 function fail(error){stop();onError(error?.message||String(error));}
 function ensure(){if(!active||!canPlay())throw Error('체포2 재생 취소');}
 function apply(time){
  if(!Number.isFinite(time))throw Error('체포2 음원 시간 오류');
  for(const driver of drivers)driver.apply(Math.max(0,Math.min(time,driver.duration)));
  lastTime=time;
 }
 try{
  if(!members.length||members.length>5)throw Error('체포2 군무 인원 오류');
  for(const member of members){
   ensure();
   const driver=await bindMember(member);
   drivers.push(driver);
   ensure();
   if(!Number.isFinite(driver.duration)||driver.duration<=0)throw Error('체포2 안무 길이 오류');
  }
  const duration=drivers[0].duration;
  if(drivers.some(d=>Math.abs(d.duration-duration)>.06))throw Error('체포2 캐릭터별 안무 길이 불일치');
  audio.onended=()=>{
   if(!active)return;
   gap=true;
   timer=schedule(async()=>{
    timer=null;
    try{ensure();audio.currentTime=0;lastTime=null;await audio.play();ensure();gap=false;}catch(e){fail(e);}
   },1000);
  };
  audio.onerror=()=>fail(Error('체포2 음원 재생 실패'));
  if(primedPlay){const error=await primedPlay;if(error)throw error;ensure();audio.currentTime=0;audio.volume=1;if(audio.paused)await audio.play();}else await audio.play();
  ensure();apply(audio.currentTime);
  return {get active(){return active;},get time(){return Math.min(duration,Math.max(0,Number(audio.currentTime)||0));},get gap(){return gap;},get count(){return members.length;},tick(beforePose=()=>{},afterPose=()=>{}){
   if(!active)return false;
   try{ensure();if(!gap&&audio.currentTime!==lastTime){beforePose();apply(audio.currentTime);afterPose();}return true;}catch(e){fail(e);return false;}
  },stop};
 }catch(e){stop();throw e;}
}
