// Administrator quest progression, independent from appearance, coins and checkpoint saves.
export const SPELLBOOK_KEY='WITH.admin.portal-spellbook.v1';
export function createPortalBook({canAccess,storage=()=>globalThis.localStorage}){
 let state='none';
 function reload(){if(!canAccess())return 'none';try{const raw=storage().getItem(SPELLBOOK_KEY);state=raw==='learned'||raw==='received'?raw:'none';}catch{}return state;}
 function advance(from,to){if(!canAccess())return false;const current=reload();if(current===to||current==='learned')return true;if(current!==from)return false;try{storage().setItem(SPELLBOOK_KEY,to);state=to;return true;}catch{return false;}}
 return {get state(){return reload();},get unlocked(){return reload()==='learned';},receive:()=>advance('none','received'),read:()=>advance('received','learned')};
}
