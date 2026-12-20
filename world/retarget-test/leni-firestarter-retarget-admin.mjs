import {loadFirestarterMotion,bindSharedLandmarkPose,FIRESTARTER_DURATION,FIRESTARTER_AUDIO} from './firestarter-motion.mjs?v=retarget-421';
import {repeatDeadline,repeatDue} from '../formation-dance-clock-admin.mjs?v=2';

export const preloadLeniFirestarter=()=>loadFirestarterMotion();
export function createLeniFirestarter(T,{mesh,group,clip,canAccess,notify=()=>{},externalClock=false,rootTravel=true,characterId='leni'}){
 if(!clip?.positions)throw Error('Shared landmark motion required');
 const pose=bindSharedLandmarkPose(T,{characterId,original:mesh,clip,floorRoot:group,rootTravel});
 const audio=externalClock?null:new Audio(FIRESTARTER_AUDIO);if(audio)audio.preload='auto';
 let active=false,gap=0,startAt=0,serial=0,media=false,wait=false,sampleTime=0,cycle=0,disposed=false,evaluations=0,hits=0,last=NaN;
 const restore=()=>{pose.dispose();last=NaN;};
 function apply(t){sampleTime=t;if(last===t){hits++;return;}pose.apply(t);last=t;evaluations++;}
 function stop(){serial++;active=false;gap=0;wait=false;media=false;audio?.pause();restore();}
 function start(repeat=false){if(disposed||externalClock||!canAccess())return false;if(!repeat)cycle=0;const token=++serial;active=true;gap=0;startAt=performance.now();wait=true;media=false;restore();try{audio.currentTime=0;audio.play().then(()=>{if(token===serial&&active){wait=false;media=true;startAt=performance.now();}},()=>{if(token===serial&&active){wait=false;media=false;startAt=performance.now();notify('FIRESTARTER · 음원 재생 실패');}});}catch{wait=false;}apply(0);return true;}
 function update(now){if(!active)return;if(!canAccess()||document.hidden){stop();return;}if(gap){if(repeatDue(now,gap)){cycle++;if(!start(true))stop();}return;}if(wait)return;let t=media&&!audio.error?(audio.ended?FIRESTARTER_DURATION:audio.currentTime):(now-startAt)/1000;if(t>=FIRESTARTER_DURATION){sampleTime=FIRESTARTER_DURATION;audio.pause();restore();gap=repeatDeadline(now);return;}apply(t);}
 return {start,stop,update,sampleAt(t){if(disposed||!externalClock||!canAccess()||!Number.isFinite(t))return false;apply(Math.min(FIRESTARTER_DURATION,Math.max(0,t)));return true;},restore,get mappedBones(){return mesh.skeleton?.bones.length??0;},get sourceStats(){return {evaluations,hits};},get active(){return active;},get sampleTime(){return sampleTime;},get gap(){return !!gap;},get ready(){return !wait&&!gap;},get cycle(){return cycle;},dispose(){if(disposed)return;stop();disposed=true;audio?.removeAttribute('src');audio?.load();}};
}
