export const SLED_SECONDS=30,SLED_COIN_CAP=60,SLED_MOUND_COUNT=15;
export const SLED_STATION=Object.freeze({x:-50.5,z:-58,topX:-65,topZ:-85,topFloor:7.2,landingX:-62.7,landingZ:-80.8,seconds:12});
const lanes=[-.62,0,.62];
export function newSledRun(id,{fast=false}={}){
 let seed=[...id].reduce((a,b)=>(Math.imul(a,33)+b.charCodeAt(0))|0,5381);
 const pick=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>16)%3;};
 // Four staggered coins per segment; alternate lanes instead of stacking coins.
 const objects=[],rows=[];let previousLane=-1;
 for(let section=0;section<SLED_MOUND_COUNT;section++){
  const side=pick()%2===0?0:2,pair=section%5===4?[0,2]:[1,side],first=pair[pick()%2],a=first===previousLane?pair.find(v=>v!==first):first,b=pair.find(v=>v!==a);
  for(let j=0;j<4;j++){
   const lane=j%2===0?a:b;rows.push({lane,mound:j===1?3-a-b:null});
   previousLane=lane;
  }
 }
 // Across-lane jumps get more time, so collecting every coin remains physically possible.
 const gaps=rows.slice(1).map((r,i)=>Math.abs(r.lane-rows[i].lane)===2?.72:.40),scale=27/gaps.reduce((a,b)=>a+b,0);let at=1.8;
 rows.forEach((r,i)=>{if(i)at+=scale*gaps[i-1];objects.push({at,x:lanes[r.lane],coin:true});if(!fast&&r.mound!==null)objects.push({at,x:lanes[r.mound],coin:false});});
 return {id,t:0,x:0,coins:0,hits:0,stun:0,done:false,objects,fast};
}
export function stepSled(s,dt,steer){
 if(s.done||!Number.isFinite(dt)||dt<=0)return;
 const prior=s.t,priorX=s.x;s.t=Math.min(SLED_SECONDS,s.t+dt*(s.fast?10:1));s.stun=Math.max(0,s.stun-dt);
 s.x=Math.max(-1,Math.min(1,s.x+Math.sign(steer)*(s.fast?2.4:s.stun?.65:1.55)*(s.fast?(s.t-prior)/10:s.t-prior)));
 for(const o of s.objects)if(prior<o.at&&s.t>=o.at&&Math.abs((s.fast?priorX+(s.x-priorX)*(o.at-prior)/(s.t-prior):s.x)-o.x)<(o.coin?.23:.28)){
  o.hit=true;if(o.coin)s.coins++;else{s.hits++;s.stun=.65;}
 }
 s.done=s.t===SLED_SECONDS;
}
export function completedSledReward(s){
 return s.done&&s.t===SLED_SECONDS?Math.max(0,Math.min(SLED_COIN_CAP,s.coins)):0;
}

export function buildSledStation(T,ground){
 const spec=SLED_STATION,root=new T.Group();root.position.set(spec.x,ground,spec.z);root.name='East sled gondola station';
 const red=new T.MeshStandardMaterial({color:0x994344}),wood=new T.MeshStandardMaterial({color:0x553233}),ice=new T.MeshStandardMaterial({color:0xcee6fa}),glass=new T.MeshStandardMaterial({color:0x8edfff,transparent:true,opacity:.24,depthWrite:false,roughness:.18});
 function box(parent,w,h,d,x,y,z,m){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=true;parent.add(o);return o;}
 for(const x of [-3,3])box(root,.2,3.8,.24,x,1.9,0,wood);
 box(root,6.6,.27,3.2,0,3.8,0,red);box(root,6.5,.1,3.3,0,3.96,0,ice);
 const cabin=new T.Group();cabin.name='Moving winter gondola';root.add(cabin);
 box(cabin,3.25,.18,2.75,0,-.09,0,red);box(cabin,3.3,.20,2.8,0,3.22,0,red);
 for(const x of [-1.52,1.52])for(const z of [-1.24,1.24])box(cabin,.15,3.05,.15,x,1.57,z,wood);
 for(const x of [-1.55,1.55]){box(cabin,.14,.65,2.65,x,.33,0,red);box(cabin,.045,1.7,2.55,x,1.53,0,glass);}
 box(cabin,3.15,.65,.14,0,.33,-1.3,red);box(cabin,3.05,1.7,.045,0,1.53,-1.3,glass); // open front entrance
 box(cabin,.12,.55,.12,0,3.55,0,wood);
 const dx=spec.topX-spec.x,dz=spec.topZ-spec.z,dy=spec.topFloor-ground;
 const cable=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0,3.85,0),new T.Vector3(dx,dy+3.65,dz)]),new T.LineBasicMaterial({color:0x71829f}));root.add(cable);
 // Raised snow-covered landing terrain. The cabin floor meets the terrace at its north end.
 const landX=spec.landingX-spec.x,landZ=spec.landingZ-spec.z,top=dy-.18;
 const vertices=[],indices=[];
 for(const [h,wx,wz] of [[0,8.3,7.4],[top,6.3,5.2]])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])vertices.push(landX+x*wx,h,landZ+z*wz);
 indices.push(4,6,5,4,7,6,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7);
 const landGeo=new T.BufferGeometry();landGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));landGeo.setIndex(indices);landGeo.computeVertexNormals();
 const snowLand=new T.Mesh(landGeo,new T.MeshStandardMaterial({color:0xe8f4ff,roughness:.9,flatShading:true}));snowLand.name='Snowy summit landing terrace';snowLand.castShadow=true;snowLand.receiveShadow=true;root.add(snowLand);
 // Short side railings frame the lookout without obstructing the village panorama.
 for(const side of [-1,1]){const x=landX+side*5.9;for(let z=landZ-2;z<=landZ+4;z+=2)box(root,.16,.92,.16,x,top+.46,z,wood);box(root,.13,.13,6,x,top+.82,landZ+1,wood);}
 box(root,3.6,.12,2.9,dx,top-.06,dz,wood);
 root.userData.cabin=cabin;
 root.userData.setProgress=(p)=>{p=Math.max(0,Math.min(1,p));cabin.position.set(dx*p,.20+(dy-.20)*p,dz*p);return {x:spec.x+cabin.position.x,y:ground+cabin.position.y,z:spec.z+cabin.position.z};};
 root.userData.setProgress(0);
 return root;
}
const caption={boarding:'곤돌라 탑승',ascent:'정상으로 올라가는 중',summit:'정상 도착',run:'눈썰매 하강',result:'하강 완료'};
export function mountWinterSled({eligible,wallet,fast=false,onClose=()=>{},onPhase=()=>{}}){
 const d=document.createElement('dialog');
 d.id='with-winter-sled';d.setAttribute('aria-label','별빛 눈썰매');
 d.style.cssText='box-sizing:border-box;width:min(850px,96vw);max-height:94dvh;overflow:auto;color:#eef8ff;background:#14233e;border:1px solid #87aacf;border-radius:17px;padding:12px;font:600 15px system-ui';
 const style=document.createElement('style');style.textContent='#with-winter-sled::backdrop{background:#070b20bd}#with-winter-sled button{font:700 15px system-ui;color:#fff;background:#305782;border:1px solid #7ca7cf;padding:10px 16px;border-radius:10px;min-height:44px;touch-action:none}#with-winter-sled button:disabled{opacity:.6}#with-winter-sled button[hidden]{display:none}#with-winter-sled[data-world-view]{position:fixed;top:12px;bottom:auto;margin:0 auto;background:#14233edb;width:min(380px,88vw)!important;padding:8px 12px!important}#with-winter-sled[data-world-view]::backdrop{background:transparent}#with-winter-sled[data-world-view] canvas{display:none!important}#with-winter-sled[data-sled-run]{overflow:visible}#with-winter-sled[data-sled-run] [data-left],#with-winter-sled[data-sled-run] [data-right]{position:fixed;bottom:clamp(26px,10vh,90px);width:clamp(92px,25vw,145px);height:62px;background:#233e66e8;font-size:17px;box-shadow:0 3px 12px #091b3c66}#with-winter-sled[data-sled-run] [data-left]{left:5vw}#with-winter-sled[data-sled-run] [data-right]{right:5vw}body:has(#with-winter-sled[open][data-world-view]) #touchControls{visibility:hidden}';
 d.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong>❄ 별빛 눈썰매</strong><button type="button" data-exit>나가기</button></header><div style="display:flex;align-items:center;gap:6px;padding:7px 0"><img data-coin-icon src="./with-coin-admin.svg?v=1" alt="WITH COIN" width="24" height="24" hidden><div data-status></div></div><p data-note role="status" style="margin:8px 0"></p><footer style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap"><button type="button" data-left aria-label="왼쪽">◀ 왼쪽</button><button type="button" data-action></button><button type="button" data-right aria-label="오른쪽">오른쪽 ▶</button></footer>';
 d.append(style);document.body.append(d);
 const q=s=>d.querySelector(s),coinIcon=q('[data-coin-icon]'),status=q('[data-status]'),note=q('[data-note]'),action=q('[data-action]'),left=q('[data-left]'),right=q('[data-right]');
 let phase='boarding',raf=0,previous=0,age=0,round=null,payment=null;
 const held=new Set(),keys=new Map([['a',-1],['ArrowLeft',-1],['d',1],['ArrowRight',1]]),pointers=new Map();
 const reset=()=>{held.clear();pointers.clear();};
 function display(){
  coinIcon.hidden=phase!=='run'&&phase!=='result';
  status.textContent=phase==='run'?'남은 시간 '+Math.ceil((SLED_SECONDS-round.t)/(fast?10:1))+'초 · 코인 '+round.coins+' / '+SLED_COIN_CAP+(fast?'':' · 충돌 '+round.hits):caption[phase];
  action.hidden=['run','ascent'].includes(phase);left.hidden=right.hidden=phase!=='run';
  action.disabled=phase==='result'&&payment===null||phase==='summit'&&age<1.55;
  action.textContent=phase==='boarding'?'곤돌라 타기':phase==='summit'?'내려가기':'다시 타기';
  if(phase==='boarding')note.textContent=fast?'곤돌라로 정상에 올라 3초간 달려요.':'곤돌라로 정상에 올라 30초간 달려요.';
  if(phase==='ascent')note.textContent='설원을 따라 정상까지 이동 중';
  if(phase==='summit')note.textContent='A / D 또는 ← / →, 휴대폰은 아래 버튼. '+(fast?'코인을 모으세요.':'눈더미를 피해 코인을 모으세요.');
  if(phase==='run')note.textContent=fast?'완주하면 실제로 모은 코인만큼 지급돼요.':'완주하면 실제로 모은 코인만큼 지급돼요. 충돌하면 조작이 느려져요.';
  if(phase==='result')note.textContent='코인 '+round.coins+'개'+(fast?' · ':' · 충돌 '+round.hits+'회 · ')+(payment===null?'정산 중':payment);
 }
 function go(next){phase=next;age=0;reset();d.setAttribute('data-world-view','');d.toggleAttribute('data-sled-run',next==='run');onPhase(next);display();if(!action.hidden&&!action.disabled)action.focus({preventScroll:true});}
 function loop(now){
  if(!d.open||!eligible()){if(d.open)d.close();return;}
  const dt=previous?Math.min(fast&&phase==='run'?1:.10,(now-previous)/1000):0;previous=now;age+=dt;
  if(phase==='ascent'&&age>=SLED_STATION.seconds)go('summit');
  if(phase==='summit'&&action.disabled&&age>=1.55)display();
  if(phase==='run'){
   const values=[...held].map(k=>keys.get(k)).concat([...pointers.values()]);stepSled(round,dt,values.reduce((a,b)=>a+b,0));display();
   if(round.done){
    const finished=round,amount=completedSledReward(finished);go('result');
    Promise.resolve().then(()=>amount&&wallet?wallet.earn({source:'sled',id:finished.id,amount}):null).then(
     receipt=>receipt?.ok?amount+' WITH 코인 지급':amount?'코인을 지급하지 못했습니다':'보상 0코인',
     ()=> '코인을 지급하지 못했습니다').then(message=>{if(round!==finished||!d.open)return;payment=message;display();action.focus({preventScroll:true});});
   }
  }
  raf=requestAnimationFrame(loop);
 }
 for(const [button,dir] of [[left,-1],[right,1]]){
  button.addEventListener('pointerdown',e=>{if(phase!=='run')return;e.preventDefault();button.setPointerCapture(e.pointerId);pointers.set(e.pointerId,dir);});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,e=>pointers.delete(e.pointerId));
 }
 d.addEventListener('keydown',e=>{if(phase==='run'&&keys.has(e.key)){e.preventDefault();e.stopPropagation();held.add(e.key);}});
 d.addEventListener('keyup',e=>held.delete(e.key));window.addEventListener('blur',reset);
 document.addEventListener('visibilitychange',()=>{previous=0;reset();});
 q('[data-exit]').onclick=()=>d.close();
 d.addEventListener('close',()=>{cancelAnimationFrame(raf);reset();round=null;payment=null;previous=0;onClose();});
 action.onclick=()=>{if(phase==='boarding'||phase==='result')go('ascent');else if(phase==='summit'){
  round=newSledRun(crypto.randomUUID(),{fast});payment=null;go('run');q('[data-exit]').focus({preventScroll:true});
 }};
 return Object.freeze({get active(){return d.open;},get phase(){return phase;},get round(){return round;},get phaseAge(){return age;},get summitProgress(){return phase==='summit'?Math.min(1,age/1.55):0;},get ascentProgress(){return phase==='summit'?1:Math.min(1,age/SLED_STATION.seconds);},open(){if(d.open||!eligible()||document.querySelector('dialog[open]'))return false;previous=0;go('boarding');d.showModal();action.focus();raf=requestAnimationFrame(loop);return true;}});
}
