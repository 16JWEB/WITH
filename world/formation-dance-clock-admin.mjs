// One authoritative playback snapshot per world frame. No member owns an audio clock.
export function createFormationDanceClock(){
 let serial=0,cycle=0,id=null,phase='idle',time=0,frame=0,ready=false;
 const snapshot=()=>Object.freeze({serial,cycle,id,phase,time,frame,ready});
 return {
  begin(next,{repeat=false}={}){if(typeof next!=='string'||!next)throw Error('Invalid dance');if(!repeat||id!==next||phase!=='gap'){serial++;cycle=0;}else cycle++;id=next;phase='playing';time=0;frame=0;ready=false;return snapshot();},
  sample(seconds,{ready:available=true,recovering=false}={}){if(phase!=='playing'&&phase!=='recovery')return snapshot();if(Number.isFinite(seconds)&&seconds>=0)time=seconds;ready=!!available;phase=recovering?'recovery':'playing';frame++;return snapshot();},
  gap(){if(id!==null){phase='gap';ready=false;frame++;}return snapshot();},
  stop(){if(phase!=='idle'){serial++;id=null;phase='idle';time=0;frame=0;ready=false;}return snapshot();},
  snapshot
 };
}
