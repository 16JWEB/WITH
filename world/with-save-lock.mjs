// Shared game session vs exclusive backup/restore lock, per same-origin browser.
export const SAVE_LOCK='WITH-public-save-v1';
export const PENDING_KEY='WITH.backup.restore-pending.v1';
export function acquireGameLock(locks){if(!locks)return Promise.resolve(()=>{});return new Promise((resolve,reject)=>{locks.request(SAVE_LOCK,{mode:'shared',ifAvailable:true},lock=>{if(!lock){resolve(null);return;}return new Promise(release=>resolve(release));}).catch(reject);});}
export async function withExclusiveSave(fn,locks=globalThis.navigator?.locks){if(!locks)throw Error('이 브라우저는 안전한 복원 잠금을 지원하지 않습니다. Chrome에서 다시 이용하세요.');return locks.request(SAVE_LOCK,{mode:'exclusive',ifAvailable:true},lock=>{if(!lock)throw Error('다른 창에서 게임 또는 백업이 실행 중입니다. 모두 종료한 뒤 다시 시도하세요.');return fn();});}
function marker(storage){try{return storage.getItem(PENDING_KEY)==='1';}catch{return true;}}
export async function enterPublicGame({locks=globalThis.navigator?.locks,storage=localStorage,win=window}={}){
 if(marker(storage))return false;
 const release=await acquireGameLock(locks);if(!release)return false;
 if(marker(storage)){release();return false;}
 win.addEventListener('pagehide',()=>release(),{once:true});
 win.addEventListener('pageshow',e=>{if(e.persisted)win.location.reload();});
 return true;
}
