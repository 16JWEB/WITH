// Player-owned profile; no avatar or clone identity in the storage key.
export const PROFILE_VERSION = 1;
export const MAX_LEVEL = 99;
export function requiredExp(level) {
  if (!Number.isInteger(level) || level < 1 || level > MAX_LEVEL) throw new RangeError('level');
  const n = level - 1;
  return level === MAX_LEVEL ? 0 : 10 * Math.round((100 + 25*n + 0.5*n*n)/10);
}
const cap = Array.from({length:98}, (_,i)=>requiredExp(i+1)).reduce((a,b)=>a+b,0);
export function levelProgress(totalExp) {
  let exp = Math.min(cap, Math.max(0, Number.isSafeInteger(totalExp) ? totalExp : 0));
  let level = 1;
  while (level < MAX_LEVEL && exp >= requiredExp(level)) exp -= requiredExp(level++);
  return {level, exp, next:requiredExp(level), max:level===MAX_LEVEL};
}
export function profileKey(admin) {
  return admin ? 'WITH.admin.world.player-profile.v1' : 'WITH.world.player-profile.v1';
}
export function normalizeProfile(raw) {
  if (raw != null && (typeof raw !== 'object' || Array.isArray(raw) || raw.version !== PROFILE_VERSION)) throw new Error('Unsupported profile version');
  const p = raw || {};
  return {version:PROFILE_VERSION, totalExp:Math.min(cap,Math.max(0,Number.isSafeInteger(p.totalExp)?p.totalExp:0)),
    nickname:typeof p.nickname==='string'?Array.from(p.nickname.trim()).slice(0,24).join(''):'',
    showLevel:p.showLevel!==false, showNickname:p.showNickname!==false,
    eventIds:Array.isArray(p.eventIds)?[...new Set(p.eventIds.filter(x=>typeof x==='string'&&x.length>0))]:[]};
}
// Reads never write; corrupt or future-version data is not silently overwritten.
export function createPlayerProfileStore({storage, admin=false, canAccess=()=>true}) {
  const key=profileKey(admin);
  function read(){
    if(!canAccess()) throw new Error('Profile access denied');
    const raw=storage().getItem(key);
    return normalizeProfile(raw===null?null:JSON.parse(raw));
  }
  function write(p){
    if(!canAccess()) throw new Error('Profile access denied');
    storage().setItem(key,JSON.stringify(p)); return p;
  }
  return {key, read, settings(patch){
    const p=read(); for(const k of ['nickname','showLevel','showNickname']) if(Object.prototype.hasOwnProperty.call(patch,k)) p[k]=patch[k];
    return write(normalizeProfile(p));
  }, award({id,amount,actor}){
    const p=read();
    if(actor!=='player'||typeof id!=='string'||!id.trim()||!Number.isSafeInteger(amount)||amount<=0||p.eventIds.includes(id)) return {awarded:0,profile:p};
    const next=Math.min(cap,p.totalExp+amount), awarded=next-p.totalExp;
    p.totalExp=next; p.eventIds.push(id); return {awarded,profile:write(p)};
  }};
}
