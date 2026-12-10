/* Per-game foreground play statistics. Separate public and test data. */
export function createPlayStats({game,publicRelease=false,menu,anchor=null,doc=document,win=window,now=()=>performance.now(),getStorage=()=>win.localStorage}){
 const key='WITH.game-play.v1.'+(publicRelease?'world':'admin')+'.'+game;
 const panel=doc.createElement('p');panel.setAttribute('role','status');panel.style.cssText='margin:5px 0 8px;padding:7px 10px;border:1px solid currentColor;border-radius:9px;text-align:center;font-size:12px;line-height:1.4;font-weight:600;opacity:.9';
 if(anchor)anchor.after(panel);else menu.prepend(panel);
 let active=false,running=false,since=null,timer=null,unavailable=false;
 function read(){const raw=getStorage().getItem(key);if(raw===null)return {count:0,ms:0};const x=JSON.parse(raw);if(!Number.isSafeInteger(x.count)||x.count<0||!Number.isFinite(x.ms)||x.ms<0)throw Error('invalid play stats');return x;}
 function paint(){try{const x=read(),sec=Math.floor(x.ms/1000);panel.textContent='누적 플레이 '+x.count.toLocaleString('ko-KR')+'회 · '+Math.floor(sec/60).toLocaleString('ko-KR')+'분 '+String(sec%60).padStart(2,'0')+'초'+(unavailable?' · 일부 기록 저장 실패':'');}catch{panel.textContent='누적 플레이 기록을 불러올 수 없습니다.';}}
 function add(count,ms){try{const x=read();getStorage().setItem(key,JSON.stringify({count:x.count+count,ms:x.ms+ms}));}catch{unavailable=true;}paint();}
 function flush(){if(since===null)return;const t=now(),ms=Math.max(0,t-since);since=null;if(ms>0)add(0,ms);}
 function resume(){if(active&&running&&!doc.hidden&&since===null)since=now();}
 function setRunning(v){v=!!v;if(running===v)return;flush();running=v;resume();}
 function start(initial=true){if(active)return;active=true;running=!!initial;add(1,0);resume();timer=win.setInterval(()=>{flush();resume();},5000);}
 function stop(){flush();active=false;running=false;if(timer!==null){win.clearInterval(timer);timer=null;}paint();}
 doc.addEventListener('visibilitychange',()=>{flush();resume();});
 win.addEventListener('pagehide',flush);
 win.addEventListener('pageshow',()=>{paint();resume();});
 win.addEventListener('storage',e=>{if(e.key===key||e.key===null)paint();});
 paint();return {start,stop,setRunning,refresh:paint};
}
