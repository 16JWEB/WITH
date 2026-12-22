import {decodeRotationMaster} from './rotation-master.mjs?v=firestarter-rotation-443';
import {FIRESTARTER_TRACK} from '../dance-motion-catalog.mjs';
const hash='bd6cfe6a17888572257d0d7ee7d961312aa36c055ab0d1819f7cb2b768574cef';
const url=new URL('../assets/motion/firestarter-new/FIRESTARTER.rotation?v='+hash.slice(0,12),import.meta.url);
export const tracks=Object.freeze({'firestarter-new':Object.freeze({name:'V2 파이어스타터',audio:FIRESTARTER_TRACK.audio,duration:481/30})});
let cache=null;
export function motion(id){
 if(!Object.hasOwn(tracks,id))throw Error('등록된 신규 파이어스타터 안무가 아닙니다.');
 return cache??=(async()=>{
  const response=await fetch(url);if(!response.ok)throw Error('V2 파이어스타터 원본 데이터를 불러오지 못했습니다.');
  const buffer=await response.arrayBuffer();
  if(globalThis.crypto?.subtle){
   const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),x=>x.toString(16).padStart(2,'0')).join('');
   if(actual!==hash)throw Error('V2 파이어스타터 데이터 검증 실패');
  }
  return {...decodeRotationMaster(buffer,481),bodyContact:true};
 })().catch(error=>{cache=null;throw error;});
}
