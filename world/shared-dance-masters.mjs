// One cached source request per active choreography, shared across every rig.
import {decodeSharedDance} from './shared-dance-retarget.mjs?v=common-dance-369';
import {FIRESTARTER_RELEASE,danceAssetURL} from './dance-motion-catalog.mjs';
import {DANCE_MASTER_INTEGRITY} from './dance-master-integrity.mjs?v=neon-planted-389';
import {ARREST2_SOURCE} from './arrest2-source-metadata.mjs';
import {DUET_TRACKS} from './duet-motion-catalog.mjs?v=neon-planted-389';

const arrest=Object.freeze({motion:ARREST2_SOURCE.asset,duration:ARREST2_SOURCE.frames/ARREST2_SOURCE.fps,audio:'./assets/motion/arrest-41s.m4a',rules:'arrest2'});
export const SHARED_DANCE_MASTERS=Object.freeze({
 firestarter:Object.freeze({...FIRESTARTER_RELEASE,rules:'firestarter'}),
 arrest2:arrest,
 ...Object.fromEntries(Object.entries(DUET_TRACKS).map(([id,track])=>[id,Object.freeze({...track,rules:id==='duet-b'?'neon-retreat':'neon'})]))
});
const cache=new Map();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function requireDigest(bytes,expected,label){
 // Browser HTTPS and localhost verify exact bytes before exposing mismatched
 // master/support to the poses. Nonsecure local harnesses verify via the CLI.
 if(expected&&globalThis.crypto?.subtle&&hex(await globalThis.crypto.subtle.digest('SHA-256',bytes))!==expected){
  throw Error('Shared dance source revision mismatch: '+label);
 }
}

export function loadDanceMaster(id){
 const entry=Object.hasOwn(SHARED_DANCE_MASTERS,id)&&SHARED_DANCE_MASTERS[id];
 if(!entry)return Promise.reject(Error('등록되지 않은 공용 안무: '+id));
 if(!cache.has(id)){
  const revision=DANCE_MASTER_INTEGRITY[id];
  const read=(path,digest)=>{
   const url=id==='firestarter'?danceAssetURL(path):new URL(path,import.meta.url);
   if(digest)url.searchParams.set('master',digest);
   return fetch(url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Shared dance asset unavailable: '+id);return r.arrayBuffer();});
  };
  cache.set(id,Promise.all([read(entry.motion,revision?.motionSHA256),entry.support?read(entry.support,revision?.supportSHA256):null]).then(async ([raw,support])=>{
   await requireDigest(raw,revision?.motionSHA256,id+'/motion');
   if(support)await requireDigest(support,revision?.supportSHA256,id+'/support');
   const clip=decodeSharedDance(raw);
   if(revision&&(revision.frames!==clip.count||revision.fps!==clip.fps||revision.rules!==entry.rules||revision.seconds!==entry.duration))throw Error("Shared dance timeline/rule revision mismatch: "+id);
   if(Math.abs(clip.count/clip.fps-entry.duration)>1/clip.fps)throw Error('공용 안무 시간축 오류: '+id);
   if(support){const h=new DataView(support);if(support.byteLength!==8+3*clip.count||h.getUint32(0)!==0x57465331||h.getUint32(4,true)!==clip.count)throw Error('공용 안무 접지 오류: '+id);}
   return {clip,raw,support,revision:revision?.motionSHA256??null};
  }).catch(e=>{cache.delete(id);throw e;}));
 }
 return cache.get(id);
}
