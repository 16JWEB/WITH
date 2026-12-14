// Local V005 upper-body review data, separate from the V006 knee candidate.
// Never load these experimental deltas for the public world.
import {arrestV006Enabled} from './arrest2-v006-review.mjs';
export const UPPER_BODY_REVISION='v006-upper-review1';
const SHA='0fb9d2a2785e1026fec66bd1bdd46cfe632f0ef5e2d08e0ff6298c5829c19044';
const BASE='WITH 0a4689401877ab33ce26b1625c8f4de81739a04e';
const expected={leni:716,usagi:747};
let request;
export function validateArrestUpperBody(p){
 if(p?.baseline!==BASE||p.fps!==60||p.frameCount!==2472||Object.keys(p.characters??{}).length!==2)throw Error('Arrest upper-body source mismatch');
 for(const [id,n] of Object.entries(expected)){
  const track=p.characters[id];if(!track||Object.keys(track).length!==n)throw Error('Arrest upper-body frame count mismatch: '+id);
  for(const [key,arms] of Object.entries(track)){
   const f=Number(key);if(!Number.isInteger(f)||f<0||f>=2472||String(f)!==key||!Array.isArray(arms)||arms.length!==2||arms.every(a=>a===null))throw Error('Invalid upper-body frame');
   for(const arm of arms)if(arm!==null){
    if(!Array.isArray(arm)||arm.length!==3||arm.some(q=>!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>1e-5))throw Error('Invalid upper-body quaternion');
   }
  }
 }
 return p;
}
export async function loadArrestUpperBody(id){
 if(!arrestV006Enabled()||!(id in expected))return null;
 if(!request)request=(async()=>{
  const res=await fetch(new URL('./assets/motion/arrest-v006-upper-body-candidate.json?v='+UPPER_BODY_REVISION,import.meta.url),{cache:'no-cache'});
  if(res.status===404){console.warn('Arrest upper-body review asset not uploaded; using V006 runtime-only candidate');return null;}
  if(!res.ok)throw Error('Arrest upper-body review unavailable');
  const bytes=await res.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==SHA)throw Error('Arrest upper-body asset hash mismatch');
  return validateArrestUpperBody(JSON.parse(new TextDecoder().decode(bytes)));
 })().catch(e=>{request=null;throw e;});
 const patch=await request;if(!patch)request=null;return patch;
}
// Match the uploaded V005 arm ordering and multiply local deltas only after
// a fresh baseline pose. Do not transfer Leni's local quaternions to Felix.
export function bindArrestUpperBody(T,original,limbs,id,patch){
 if(!patch)return null;
 const track=patch.characters[id],normal=name=>name.normalize('NFKC');
 const chains=id==='leni'?['右','左'].map(letter=>['腕','ひじ','手首'].map(end=>original.skeleton.bones.find(b=>normal(b.name)===letter+end))):id==='usagi'?limbs?.map(({arm})=>arm.bones):null;
 if(!track||chains?.length!==2||chains.some(chain=>chain.length!==3||chain.some(b=>!b)))throw Error('Arrest upper-body arm binding incomplete');
 const identity=[0,0,0,1],q=new T.Quaternion(),next=new T.Quaternion(),saved=new Map();
 function clear(){for(const [bone,rotation] of saved)bone.quaternion.copy(rotation);if(saved.size){saved.clear();original.updateWorldMatrix(true,true);}}
 function apply(seconds){
  clear();
  const sample=Math.min(patch.frameCount-1,Math.max(0,seconds*patch.fps));
  const f=Math.floor(sample),blend=f===699?0:sample-f;
  let changed=false;
  for(const [i,chain] of chains.entries()){
   const a=track[f]?.[i],b=track[f+1]?.[i];
   if(!a&&(!blend||!b))continue;
   chain.forEach((bone,j)=>{
    q.fromArray(a?.[j]??identity).normalize();
    if(blend)q.slerp(next.fromArray(b?.[j]??identity).normalize(),blend);
    saved.set(bone,bone.quaternion.clone());bone.quaternion.multiply(q).normalize();
   });
   changed=true;
  }
  if(changed){original.updateWorldMatrix(true,true);original.skeleton?.update();}
 }
 return {apply,clear};
}
