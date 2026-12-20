const prefix=admin=>admin?'WITH.admin.world.':'WITH.world.';
const knownTime=(t,now)=>Number.isSafeInteger(t)&&t>0&&t<=now?t:null;

export function detectPriorWorld(storage,admin){
 const p=prefix(admin);
 const keys=[...['checkpoint.v1','avatar.v1','avatar.presets.v1','player-profile.v1','christmas-gift.v1','motion-loadout.v1'].map(k=>p+k),admin?'WITH.admin.portal-spellbook.v1':'WITH.world.portal-spellbook.v1'];
 try{return keys.some(k=>storage().getItem(k)!==null);}catch{return true;}
}

export function createFootstepsStore({admin=false,storage=()=>globalThis.localStorage,canAccess=()=>true,clock=Date.now}={}){
 const key=prefix(admin)+'footsteps.v1';
 function local(){
  if(!canAccess())throw Error('denied');
  const raw=storage().getItem(key);if(raw===null)return {version:1};
  const r=JSON.parse(raw);if(!r||r.version!==1||Array.isArray(r))throw Error('unsupported footsteps record');
  return r;
 }
 function note(field,at){
  try{const r=local();if(!Object.hasOwn(r,field)){r[field]=at;storage().setItem(key,JSON.stringify(r));}return true;}catch{return false;}
 }
 return {key,noteFirstWorld:({prior=false}={})=>note('visit',prior?null:clock()),notePortal:()=>note('portal',clock()),async read({portalLearned=false,wallet}={}){
  const r=local(),now=clock(),rows=[];
  if(Object.hasOwn(r,'visit'))rows.push({kind:'visit',title:'처음 WITH에 도착했다',at:knownTime(r.visit,now)});
  if(portalLearned)rows.push({kind:'portal',title:'순간이동을 배웠다',at:knownTime(r.portal,now)});
  const result=await wallet?.readCloneLessonDates?.();
  if(result?.ok)for(let i=0;i<result.learnedDates.length;i++)rows.push({kind:'clone',title:'분신술 '+(i+1)+'단계를 배웠다',at:knownTime(result.learnedDates[i],now)});
  if(!canAccess())throw Error('denied');
  return rows.sort((a,b)=>(b.at??0)-(a.at??0));
 }};
}

const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'});
export function footprintDay(t){
 if(t===null)return '날짜 미기록';
 const p=Object.fromEntries(date.formatToParts(t).map(x=>[x.type,x.value]));
 return [p.year,p.month,p.day].join('.');
}
export function createFootstepsDialog({doc,read,onClose}){
 const d=doc.createElement('dialog');d.id='withFootsteps';d.setAttribute('aria-labelledby','withFootstepsTitle');
 d.innerHTML='<header><div>✦ WITH 기록관</div><h2 id="withFootstepsTitle">위드 발자국</h2><p>위드에서 남긴 나의 첫 순간들</p><svg class="footstep-sky" viewBox="0 0 150 90" aria-hidden="true"><path d="M9 75 49 37 80 61 116 14 144 30" fill="none" stroke="#d6bd89"/><g fill="#ffe6ac"><circle cx="9" cy="75" r="2"/><circle cx="49" cy="37" r="3"/><circle cx="80" cy="61" r="2"/><path d="M116 2q2 10 12 12-10 2-12 12-2-10-12-12 10-2 12-12Z"/><circle cx="144" cy="30" r="2"/></g></svg></header><div id="withFootstepRows" aria-live="polite"></div><footer><small>이 기기의 월드 기록 · 한국 시간</small><button type="button">닫기</button></footer>';
 const style=doc.createElement('style');style.textContent='#withFootsteps{position:fixed;inset:0;margin:auto;width:min(480px,calc(100vw - 24px));max-height:calc(100dvh - 24px);padding:0;overflow:auto;box-sizing:border-box;border:1px solid #596484;border-radius:20px;background:#141d33;color:#f3efff;box-shadow:0 14px 60px #040819b0}#withFootsteps::backdrop{background:#090f24a8}#withFootsteps>header{position:relative;display:block;padding:20px 22px 22px;background:radial-gradient(ellipse at 88% 5%,#3a416c,transparent 77%),linear-gradient(130deg,#243455,#202942);border-bottom:1px solid #536180;color:#f6f2ff}#withFootsteps>header>div{font-size:12px;color:#efd8a5;font-weight:800;letter-spacing:.1em}#withFootsteps h2{margin:6px 0 3px;font-size:clamp(22px,6vw,34px);letter-spacing:-.055em}#withFootsteps p{margin:0;color:#c9d3ed;font-size:13px}#withFootsteps .footstep-sky{position:absolute;width:28%;right:4%;top:14px;opacity:.75;pointer-events:none}#withFootstepRows{padding:17px 18px}#withFootstepRows h3{font-size:14px;color:#eacf99;margin:0 0 8px}#withFootstepRows section+section{margin-top:13px}#withFootstepRows ul{display:grid;gap:7px;padding:0;margin:0;list-style:none}#withFootstepRows li{min-height:44px;display:flex;align-items:center;gap:10px;padding:7px 9px;background:#202c48;border:1px solid #3e4e70;border-radius:11px;font-size:14px;font-weight:700}#withFootstepRows .footstep-icon{width:29px;height:29px;flex:0 0 29px;display:grid;place-items:center;border-radius:8px;background:#333859;color:#f5dba4;font-size:17px}#withFootstepRows [data-kind=portal] .footstep-icon{color:#9ce4ed;background:#24465a}#withFootstepRows [data-kind=clone] .footstep-icon{color:#d9c2ff;background:#40365e}#withFootsteps footer{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 18px;border-top:1px solid #374762;color:#bec9e3}#withFootsteps footer button{min-height:38px;padding:5px 15px;background:#283852;border:1px solid #65789e;border-radius:8px;color:white;font-weight:700}';
 doc.head.append(style);doc.body.append(d);
 const list=d.querySelector('#withFootstepRows');let revision=0;
 d.querySelector('button').onclick=()=>d.close();
 d.addEventListener('close',()=>{revision++;onClose?.();});
 for(const e of ['keydown','keyup'])d.addEventListener(e,x=>x.stopPropagation());
 return {async open(){if(d.open)return;const request=++revision;list.textContent='기록을 불러오는 중…';d.showModal();try{
  const rows=await read();if(request!==revision||!d.open)return;
  const groups=new Map();for(const row of rows){const key=footprintDay(row.at);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row);}
  list.replaceChildren();if(!groups.size){list.textContent='아직 남긴 발자국이 없어요.';return;}
  for(const [day,entries] of groups){
   const section=doc.createElement('section'),heading=doc.createElement('h3'),ul=doc.createElement('ul');
   heading.textContent=day;section.append(heading,ul);
   for(const e of entries){const li=doc.createElement('li'),icon=doc.createElement('span'),label=doc.createElement('span');li.dataset.kind=e.kind;icon.className='footstep-icon';icon.setAttribute('aria-hidden','true');icon.textContent=({visit:'✦',portal:'◉',clone:'♧'})[e.kind];label.textContent=e.title;li.append(icon,label);ul.append(li);}
   list.append(section);
  }
 }catch{if(request===revision)list.textContent='저장된 기록을 읽지 못했어요. 기존 데이터는 바꾸지 않았어요.';}}};
}
