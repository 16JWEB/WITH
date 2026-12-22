import {decodeRotationMaster} from './rotation-master.mjs?v=firestarter-rotation-443';
// Test-only 41.2-second source master. Existing arrest2 and public catalog stay untouched.
const hash='1ce3770cf69a56f6dd56d34151a77d8622b16c2ddc6998c3e6c2177d6b037dfd';
const url=new URL('../assets/motion/arrest-new/ARREST.rotation?v='+hash.slice(0,12),import.meta.url);
export const tracks=Object.freeze({'arrest-new':Object.freeze({name:'V2 체포',audio:new URL('../assets/motion/arrest-41s.m4a',import.meta.url).href,duration:1236/30})});
let cache=null;
export function motion(id){
 if(!Object.hasOwn(tracks,id))throw Error('등록되지 않은 V2 체포 안무');
 return cache??=(async()=>{
  const response=await fetch(url);if(!response.ok)throw Error('V2 체포 안무 데이터 로드 실패');
  const buffer=await response.arrayBuffer();
  if(globalThis.crypto?.subtle){const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');if(actual!==hash)throw Error('V2 체포 안무 데이터 해시 오류');}
  return decodeRotationMaster(buffer,1236);
 })().catch(error=>{cache=null;throw error;});
}
