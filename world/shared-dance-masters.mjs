// One cached source request per active choreography, shared across every rig.
import {decodeSharedDance} from './shared-dance-retarget.mjs?v=common-dance-368';
import {FIRESTARTER_RELEASE,danceAssetURL} from './dance-motion-catalog.mjs';
import {ARREST2_SOURCE} from './arrest2-source-metadata.mjs';
import {DUET_TRACKS} from './duet-motion-catalog.mjs?v=neon-023-ground1';

const arrest=Object.freeze({motion:ARREST2_SOURCE.asset,duration:ARREST2_SOURCE.frames/ARREST2_SOURCE.fps,audio:'./assets/motion/arrest-41s.m4a',rules:'arrest2'});
export const SHARED_DANCE_MASTERS=Object.freeze({
 firestarter:Object.freeze({...FIRESTARTER_RELEASE,rules:'firestarter'}),
 arrest2:arrest,
 ...Object.fromEntries(Object.entries(DUET_TRACKS).map(([id,track])=>[id,Object.freeze({...track,rules:id==='duet-b'?'neon-retreat':'neon'})]))
});
const cache=new Map();
export function loadDanceMaster(id){
 const entry=Object.hasOwn(SHARED_DANCE_MASTERS,id)&&SHARED_DANCE_MASTERS[id];
 if(!entry)return Promise.reject(Error('등록되지 않은 공용 안무: '+id));
 if(!cache.has(id)){
  const read=path=>fetch(id==='firestarter'?danceAssetURL(path):new URL(path,import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('공용 안무 파일 로딩 실패: '+id);return r.arrayBuffer();});
  cache.set(id,Promise.all([read(entry.motion),entry.support?read(entry.support):null]).then(([raw,support])=>{
   const clip=decodeSharedDance(raw);
   if(Math.abs(clip.count/clip.fps-entry.duration)>1/clip.fps)throw Error('공용 안무 시간축 오류: '+id);
   if(support){const h=new DataView(support);if(support.byteLength!==8+3*clip.count||h.getUint32(0)!==0x57465331||h.getUint32(4,true)!==clip.count)throw Error('공용 안무 접지 오류: '+id);}
   return {clip,raw,support};
  }).catch(e=>{cache.delete(id);throw e;}));
 }
 return cache.get(id);
}
