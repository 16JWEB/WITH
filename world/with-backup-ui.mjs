import {capture,validateBackup,summary,fingerprint} from './with-backup-core.mjs';
import {createDriveBackup} from './with-drive-backup.mjs';
const home=document.getElementById('homeView');if(home){
const section=document.createElement('section');section.style.cssText='margin:12px 0;padding:12px;border:1px solid #a78ce9;border-radius:14px;background:#30254f;color:#fff7ff';
section.innerHTML='<h3 style="margin:0 0 6px">💾 게임 데이터 백업</h3><p style="margin:4px 0 10px;font-size:13px">정식 서버 전용 · 코인과 구매 기록 포함</p><div style="display:flex;flex-wrap:wrap;gap:6px"><button data-export>파일 내보내기</button><button data-connect>Google Drive 연결</button><button data-save disabled>Drive 백업</button><button data-read disabled>Drive 백업 확인·다운로드</button><button data-disconnect disabled>연결 해제</button></div><p data-status role="status" style="font-size:13px;line-height:1.5;margin:8px 0 0">개발 검증용 · 복원은 아직 지원하지 않습니다.</p>';
home.append(section);const $=q=>section.querySelector(q),status=$('[data-status]'),drive=createDriveBackup({clientId:globalThis.WITH_GOOGLE_CLIENT_ID||''});let busy=false,last='',timer=null;
function available(){return !home.hidden&&home.getClientRects().length>0&&!location.hash.toLowerCase().includes('admin')&&!document.querySelector('iframe:not([hidden])');}
function sync(){for(const el of section.querySelectorAll('button'))el.disabled=busy||(['save','read','disconnect'].some(k=>el.hasAttribute('data-'+k))&&!drive.connected());}
function download(x){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(x,null,2)],{type:'application/json'}));a.href=url;a.download='with-backup-'+x.createdAt.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function task(fn){if(busy||!available())return;busy=true;sync();try{await fn();}catch(e){status.textContent=e.message||'백업 실패';}finally{busy=false;sync();}}
$('[data-export]').onclick=()=>task(async()=>{const x=await capture();download(x);status.textContent='백업 파일 생성 완료 · '+summary(x).balance.toLocaleString()+' 코인';});
$('[data-connect]').onclick=()=>task(async()=>{await drive.connect();last='';status.textContent='Google 연결 완료 · Drive 백업 버튼으로 처음 저장해 주세요.';});
$('[data-save]').onclick=()=>task(async()=>{const x=await capture(),remote=await drive.inspect();if(remote&&fingerprint(remote)!==fingerprint(x)){const s=summary(remote);if(!confirm('기존 Drive 백업: '+s.balance+' 코인, '+s.createdAt+'\n현재 기기의 데이터로 백업할까요? 기존 데이터는 history에 보관됩니다.'))return;}await drive.save(x,{confirmOverwrite:true});last=fingerprint(x);status.textContent='Google Drive / WITH / with-backup.json 저장 완료';});
$('[data-read]').onclick=()=>task(async()=>{const x=await drive.inspect();if(!x){status.textContent='Drive 백업 없음';return;}validateBackup(x);download(x);status.textContent='Drive 백업 다운로드 · '+summary(x).balance.toLocaleString()+' 코인';});
$('[data-disconnect]').onclick=()=>{drive.disconnect();last='';status.textContent='연결 해제됨';sync();};
timer=setInterval(()=>{if(!last||!drive.connected()||document.hidden||!available())return;void task(async()=>{const x=await capture(),p=fingerprint(x);if(p===last)return;await drive.save(x);last=p;status.textContent='자동 백업 완료 · '+new Date().toLocaleTimeString();});},300000);
window.addEventListener('pagehide',()=>{clearInterval(timer);drive.disconnect();});
sync();}
