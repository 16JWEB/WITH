// A06d: pure motion/audio clock mapping, tempo anchors and transport; no audio device or media access.
export function createMotionSync({duration,audioOffset=0,audioScale=1,audioDuration=null,events=[],beats=[]}={}){
 if(!Number.isFinite(duration)||duration<=0||!Number.isFinite(audioOffset)||!Number.isFinite(audioScale)||audioScale<=0||audioDuration!==null&&(!Number.isFinite(audioDuration)||audioDuration<=0)||!Array.isArray(events)||!Array.isArray(beats))throw Error("invalid synchronization settings");
 const ids=new Set();
 const timeline=events.map(e=>{
  if(!e||typeof e.id!=="string"||!e.id.trim()||ids.has(e.id)||typeof e.type!=="string"||!e.type.trim()||!Number.isFinite(e.time)||e.time<0||e.time>duration)throw Error("invalid event");
  ids.add(e.id);return {id:e.id,type:e.type,time:e.time};
 }).sort((a,b)=>a.time-b.time||(a.id<b.id?-1:a.id>b.id?1:0));
 const grid=beats.map((b,i)=>{
  if(!b||!Number.isFinite(b.time)||b.time<0||b.time>duration||!Number.isFinite(b.beat)||i&&(b.time<=beats[i-1].time||b.beat<=beats[i-1].beat))throw Error("invalid beat anchor");
  return {time:b.time,beat:b.beat};
 });
 const validTime=t=>{if(!Number.isFinite(t)||t<0||t>duration)throw Error("motion time outside clip");};
 function audioAt(time){
  validTime(time);
  const raw=audioOffset+time*audioScale;
  return {rawTime:raw,time:Math.max(0,audioDuration===null?raw:Math.min(raw,audioDuration)),phase:raw<0?"pre-roll":audioDuration!==null&&raw>=audioDuration?"ended":"active"};
 }
 function motionAtAudio(time){
  if(!Number.isFinite(time)||time<0||audioDuration!==null&&time>audioDuration)throw Error("audio time outside media");
  const raw=(time-audioOffset)/audioScale;
  return {rawTime:raw,time:Math.max(0,Math.min(duration,raw)),withinClip:raw>=0&&raw<=duration};
 }
 function beatAt(time){
  validTime(time);
  if(!grid.length||time<grid[0].time||time>grid.at(-1).time)return null;
  if(grid.length===1)return {beat:grid[0].beat,bpm:null};
  let lo=0,hi=grid.length-1;
  while(lo<hi){const m=Math.floor((lo+hi)/2);if(grid[m].time<time)lo=m+1;else hi=m;}
  const j=Math.max(1,lo),a=grid[j-1],b=grid[j],s=(b.beat-a.beat)/(b.time-a.time);
  return {beat:a.beat+(time-a.time)*s,bpm:60*s};
 }
 function eventsBetween(from,to,{includeStart=false}={}){
  validTime(from);validTime(to);if(to<from||typeof includeStart!=="boolean")throw Error("invalid event interval");
  return timeline.filter(e=>(includeStart?e.time>=from:e.time>from)&&e.time<=to).map(e=>({...e}));
 }
 return {duration,audioScale,audioAt,motionAtAudio,beatAt,eventsBetween};
}
export function createSyncTransport(sync,{rate=1,softTolerance=.025,hardTolerance=.15,maxRateCorrection=.03,gain=.2}={}){
 const validRate=r=>Number.isFinite(r)&&r>=.1&&r<=4;
 if(!validRate(rate)||![softTolerance,hardTolerance,maxRateCorrection,gain].every(Number.isFinite)||softTolerance<0||hardTolerance<=softTolerance||maxRateCorrection<0||maxRateCorrection>.1||gain<0)throw Error("invalid transport settings");
 let last=null,time=0,playing=false,includeStart=true;
 function advance(now){
  if(!Number.isFinite(now)||last!==null&&now<last)throw Error("nonmonotonic clock");
  const old=time,wasPlaying=playing;
  if(last!==null&&playing)time=Math.min(sync.duration,time+(now-last)*rate);
  last=now;
  const events=wasPlaying?sync.eventsBetween(old,time,{includeStart}):[];
  if(wasPlaying)includeStart=false;
  if(time>=sync.duration)playing=false;
  return events;
 }
 function snapshot(events=[]){return {time,playing,rate,audio:sync.audioAt(time),beat:sync.beatAt(time),events};}
 function play(now){const events=advance(now);if(time<sync.duration)playing=true;return snapshot(events);}
 function pause(now){const events=advance(now);playing=false;return snapshot(events);}
 function seek(now,target){
  if(!Number.isFinite(target)||target<0||target>sync.duration)throw Error("invalid seek");
  advance(now);time=target;includeStart=false;if(time===sync.duration)playing=false;
  return {...snapshot(),discontinuity:true};
 }
 function setRate(now,newRate){if(!validRate(newRate))throw Error("invalid rate");const events=advance(now);rate=newRate;return snapshot(events);}
 function tick(now){return snapshot(advance(now));}
 function recommendAudio(observedTime){
  if(!Number.isFinite(observedTime)||observedTime<0)throw Error("invalid observed audio clock");
  const a=sync.audioAt(time),nominalRate=rate*sync.audioScale,error=observedTime-a.time;
  if(!playing||a.phase!=="active")return {action:"pause",targetTime:a.time,error,rate:nominalRate};
  if(Math.abs(error)>=hardTolerance)return {action:"seek",targetTime:a.time,error,rate:nominalRate};
  if(Math.abs(error)<=softTolerance)return {action:"keep",targetTime:a.time,error,rate:nominalRate};
  const delta=Math.max(-maxRateCorrection,Math.min(maxRateCorrection,-gain*error));
  return {action:"adjust-rate",targetTime:a.time,error,rate:nominalRate*(1+delta)};
 }
 return {play,pause,seek,setRate,tick,recommendAudio,state:()=>snapshot(),audioPlaybackVerified:false};
}
