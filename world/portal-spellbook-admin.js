// Public and administrator spellbook progress have separate storage keys.
export const SPELLBOOK_KEY='WITH.admin.portal-spellbook.v1';
export const PUBLIC_SPELLBOOK_KEY='WITH.world.portal-spellbook.v1';
export function createPortalBook({canAccess=()=>true,storage=()=>globalThis.localStorage,admin=true,legacy=false}={}){
 const key=admin?SPELLBOOK_KEY:PUBLIC_SPELLBOOK_KEY,valid=v=>['none','received','learned'].includes(v);
 let state='none';
 // Record even the unlearned state before any first-session checkpoint is written.
 try{if(canAccess()){const st=storage(),raw=st.getItem(key);if(valid(raw))state=raw;else if(raw===null){state=!admin&&legacy?'learned':'none';st.setItem(key,state);}}}catch{}
 function reload(){if(!canAccess())return 'none';try{const raw=storage().getItem(key);if(valid(raw))state=raw;}catch{}return state;}
 function advance(from,to){if(!canAccess())return false;const current=reload();if(current===to||current==='learned')return true;if(current!==from)return false;try{storage().setItem(key,to);state=to;return true;}catch{return false;}}
 return {key,get state(){return reload();},get unlocked(){return reload()==='learned';},receive:()=>advance('none','received'),read:()=>advance('received','learned')};
}
