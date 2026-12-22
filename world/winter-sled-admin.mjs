export const SLED_SECONDS=30,SLED_COIN_CAP=15;
export const SLED_STATION=Object.freeze({x:-50.5,z:-58,topX:-65,topZ:-85,topFloor:7.2,landingX:-62.7,landingZ:-80.8,seconds:12});
const lanes=[-.62,0,.62];
export function newSledRun(id){
 let seed=[...id].reduce((a,b)=>(Math.imul(a,33)+b.charCodeAt(0))|0,5381);
 const pick=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>16)%3;};
 const objects=Array.from({length:15},(_,i)=>{const lane=pick(),mound=(lane+1+(pick()%2))%3;return [{at:3+i*1.8,x:lanes[lane],coin:true},{at:3+i*1.8,x:lanes[mound],coin:false}];}).flat();
 return {id,t:0,x:0,coins:0,hits:0,stun:0,done:false,objects};
}
export function stepSled(s,dt,steer){
 if(s.done||!Number.isFinite(dt)||dt<=0)return;
 const prior=s.t;s.t=Math.min(SLED_SECONDS,s.t+dt);s.stun=Math.max(0,s.stun-dt);
 s.x=Math.max(-1,Math.min(1,s.x+Math.sign(steer)*(s.stun?.65:1.55)*(s.t-prior)));
 for(const o of s.objects)if(prior<o.at&&s.t>=o.at&&Math.abs(s.x-o.x)<(o.coin?.23:.28)){
  o.hit=true;if(o.coin)s.coins++;else{s.hits++;s.stun=.65;}
 }
 s.done=s.t===SLED_SECONDS;
}
export function completedSledReward(s){
 return s.done&&s.t===SLED_SECONDS?Math.max(0,Math.min(SLED_COIN_CAP,s.coins-s.hits)):0;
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
export function mountWinterSled({eligible,wallet,onClose=()=>{},onPhase=()=>{}}){
 const d=document.createElement('dialog');
 d.id='with-winter-sled';d.setAttribute('aria-label','별빛 눈썰매');
 d.style.cssText='box-sizing:border-box;width:min(850px,96vw);max-height:94dvh;overflow:auto;color:#eef8ff;background:#14233e;border:1px solid #87aacf;border-radius:17px;padding:12px;font:600 15px system-ui';
 const style=document.createElement('style');style.textContent='#with-winter-sled::backdrop{background:#070b20bd}#with-winter-sled button{font:700 15px system-ui;color:#fff;background:#305782;border:1px solid #7ca7cf;padding:10px 16px;border-radius:10px;min-height:44px;touch-action:none}#with-winter-sled button:disabled{opacity:.6}#with-winter-sled button[hidden]{display:none}#with-winter-sled[data-world-view]{position:fixed;top:12px;bottom:auto;margin:0 auto;background:#14233edb;width:min(380px,88vw);padding:8px 12px}#with-winter-sled[data-world-view]::backdrop{background:transparent}#with-winter-sled[data-world-view] canvas{display:none!important}body:has(#with-winter-sled[open][data-world-view]) #touchControls{visibility:hidden}';
 d.innerHTML='<header style="display:flex;justify-content:space-between;align-items:center;gap:8px"><strong>❄ 별빛 눈썰매</strong><button type="button" data-exit>나가기</button></header><div data-status style="padding:7px 0"></div><canvas width="900" height="520" aria-label="설원 썰매 코스" style="display:block;width:100%;max-height:57dvh;object-fit:contain;background:#0e1935;border-radius:11px"></canvas><p data-note role="status" style="margin:8px 0"></p><footer style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap"><button type="button" data-left aria-label="왼쪽">◀ 왼쪽</button><button type="button" data-action></button><button type="button" data-right aria-label="오른쪽">오른쪽 ▶</button></footer>';
 d.append(style);document.body.append(d);
 const q=s=>d.querySelector(s),canvas=q('canvas'),g=canvas.getContext('2d'),status=q('[data-status]'),note=q('[data-note]'),action=q('[data-action]'),left=q('[data-left]'),right=q('[data-right]');
 let phase='boarding',raf=0,previous=0,age=0,round=null,payment=null;
 const held=new Set(),keys=new Map([['a',-1],['ArrowLeft',-1],['d',1],['ArrowRight',1]]),pointers=new Map();
 const reset=()=>{held.clear();pointers.clear();};
 function display(){
  status.textContent=phase==='run'?'남은 시간 '+Math.ceil(SLED_SECONDS-round.t)+'초 · 코인 '+round.coins+' · 충돌 '+round.hits:caption[phase];
  action.hidden=['run','ascent'].includes(phase);left.hidden=right.hidden=phase!=='run';
  action.disabled=phase==='result'&&payment===null||phase==='summit'&&age<1.55;
  action.textContent=phase==='boarding'?'곤돌라 타기':phase==='summit'?'내려가기':'다시 타기';
  if(phase==='boarding')note.textContent='곤돌라로 정상에 올라 30초간 달려요.';
  if(phase==='ascent')note.textContent='설원을 따라 정상까지 이동 중';
  if(phase==='summit')note.textContent='A / D 또는 ← / →, 휴대폰은 아래 버튼. 눈더미를 피해 코인을 모으세요.';
  if(phase==='run')note.textContent='완주하면 모은 코인에서 충돌 횟수를 뺀 만큼 지급돼요.';
  if(phase==='result')note.textContent='코인 '+round.coins+'개 · 충돌 '+round.hits+'회 · '+(payment===null?'정산 중':payment);
 }
 function go(next){phase=next;age=0;reset();d.toggleAttribute('data-world-view',next==='boarding'||next==='ascent'||next==='summit');onPhase(next);display();if(!action.hidden&&!action.disabled)action.focus({preventScroll:true});}
 function poly(color,...coords){g.fillStyle=color;g.beginPath();g.moveTo(coords[0],coords[1]);for(let i=2;i<coords.length;i+=2)g.lineTo(coords[i],coords[i+1]);g.closePath();g.fill();}
 function circle(color,x,y,r){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
 function draw(){
  const bg=g.createLinearGradient(0,0,0,520);bg.addColorStop(0,'#0c1430');bg.addColorStop(1,'#48678b');g.fillStyle=bg;g.fillRect(0,0,900,520);
  for(let i=0;i<48;i++)circle(i%7?'#acc0e4':'#f8e1a5',(197*i+49)%900,(79*i+9)%179,i%7?.8:1.6);
  circle('#f7eacd',710,87,31);circle('#dcdbe5',720,95,5);
  poly('#35486c',0,190,125,115,247,196,377,118,534,217,658,129,900,192,900,520,0,520);
  poly('#d8e9f5',0,222,150,177,341,229,499,192,685,227,900,173,900,520,0,520);
  const z=phase==='run'?round.t:0;
  poly('#eef7ff',408,210,492,210,828,520,72,520);
  for(let i=0;i<14;i++){
   const p=((i/14+z*.42)%1),y=211+309*p*p,w=42+337*p,x=450;
   circle('#deb97b',x-w,y,2+3*p);circle('#deb97b',x+w,y,2+3*p);
  }
  for(const side of [-1,1])for(let i=0;i<11;i++){
   const p=((i/11+z*.27)%1),x=450+side*(64+432*p),y=216+300*p*p,h=16+125*p;
   poly('#345b70',x,y-h,x-h*.36,y,x+h*.36,y);poly('#d0e7f1',x,y-h,x-h*.23,y-h*.43,x+h*.21,y-h*.43);
  }
  if(phase==='boarding'||phase==='ascent'||phase==='summit'){
   const p=phase==='ascent'?Math.min(1,age/4):phase==='summit'?1:0,x=210+p*410,y=342-p*166,k=1-p*.28;
   g.strokeStyle='#dbdeef';g.lineWidth=2;g.beginPath();g.moveTo(0,366);g.lineTo(900,2);g.stroke();
   g.save();g.translate(x,y);g.scale(k,k);g.fillStyle='#70566a';g.fillRect(-3,-69,6,37);g.fillStyle='#9b423e';g.beginPath();g.roundRect(-52,-34,104,75,14);g.fill();g.fillStyle='#9edcf4';g.fillRect(-40,-21,80,36);g.fillStyle='#6d4665';g.fillRect(-2,-21,4,36);g.restore();
  }
  if(phase==='run'||phase==='result'){
   if(round)for(const o of [...round.objects].reverse()){
    const diff=o.at-round.t;if(o.hit||diff<-.2||diff>5.6)continue;const p=1-Math.max(0,diff)/5.6,x=450+o.x*(38+253*p*p),y=211+238*p*p,r=3+21*p*p;
    if(o.coin){circle('#b37a28',x,y-r*.67,r);circle('#ffd369',x-1,y-r*.73,r*.78);circle('#fff5b5',x-r*.17,y-r*.82,r*.3);}
    else{g.fillStyle='#a4c2db';g.beginPath();g.ellipse(x,y,r*1.45,r*.56,0,0,Math.PI*2);g.fill();g.fillStyle='#f8fbff';g.beginPath();g.ellipse(x,y-r*.14,r*1.2,r*.52,0,0,Math.PI*2);g.fill();}
   }
   const x=450+(round?.x||0)*291,y=451;
   g.save();g.translate(x,y);if(round?.stun)g.rotate(Math.sin(round.t*35)*.065);
   poly('#3b263f',-39,23,41,23,34,30,-34,30);poly('#a64245',-42,7,43,7,34,24,-36,24);
   circle('#446087',0,0,24);circle('#f3d5bf',0,-29,15);poly('#c94c50',-18,-31,-10,-52,14,-42,18,-31);circle('#fbf9ee',-10,-50,5);g.restore();
  }
 }
 function loop(now){
  if(!d.open||!eligible()){if(d.open)d.close();return;}
  const dt=previous?Math.min(.10,(now-previous)/1000):0;previous=now;age+=dt;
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
  if(phase==='run'||phase==='result')draw();raf=requestAnimationFrame(loop);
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
  round=newSledRun(crypto.randomUUID());payment=null;go('run');q('[data-exit]').focus({preventScroll:true});
 }};
 return Object.freeze({get active(){return d.open;},get phase(){return phase;},get summitProgress(){return phase==='summit'?Math.min(1,age/1.55):0;},get ascentProgress(){return phase==='summit'?1:Math.min(1,age/SLED_STATION.seconds);},open(){if(d.open||!eligible()||document.querySelector('dialog[open]'))return false;previous=0;go('boarding');d.showModal();action.focus();raf=requestAnimationFrame(loop);return true;}});
}
