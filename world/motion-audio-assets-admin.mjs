// Shared motion/audio asset registry for administrator verification.
// Production dance integration can reuse this loader after distribution rights are confirmed.
export const MOTION_AUDIO=Object.freeze({
 arrest:Object.freeze({path:'./assets/motion/arrest-41s.m4a',sha256:'ba66195641b7e6370f6a6c5c6d81afbfbf149ed857f65094848ec4f040b85e89',bytes:687374,duration:41.216,timelineSeconds:41.2,mime:'audio/mp4'})
});
export async function loadMotionAudio(id,{signal}={}){
 const entry=MOTION_AUDIO[id];if(!entry)throw Error('등록되지 않은 안무 음원');
 const res=await fetch(new URL(entry.path,import.meta.url),{cache:'no-cache',signal});
 if(!res.ok)throw Error('음원 자산 HTTP '+res.status);
 const data=await res.arrayBuffer();
 if(data.byteLength!==entry.bytes)throw Error('음원 자산 크기 불일치');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
 if(sha!==entry.sha256)throw Error('음원 자산 SHA-256 불일치');
 return new Blob([data],{type:entry.mime});
}
