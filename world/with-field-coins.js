// Admin field demo v1: fixed, one-time pickups per map. No automatic respawn or public changes.
import {COIN_ICON,coinTier,createCoinEffects} from './with-coin-effects.js?v=2';
// Rasterize the same SVG into fixed-size RGBA backing storage before GPU upload.
// Do not upload an SVG HTMLImageElement directly (intrinsic-size/immutable-storage errors).
export function createFieldCoinFaceTexture(T,url,{makeCanvas=()=>document.createElement('canvas'),makeImage=()=>new Image(),onError=()=>{}}={}){
 const canvas=makeCanvas();canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');
 if(!ctx)throw Error('field coin canvas unavailable');
 const texture=new T.CanvasTexture(canvas);texture.name='WITH COIN rasterized SVG';texture.colorSpace=T.SRGBColorSpace;
 const image=makeImage();let disposed=false,ready=false;
 image.onload=()=>{if(disposed)return;try{ctx.clearRect(0,0,256,256);ctx.drawImage(image,0,0,256,256);texture.needsUpdate=true;ready=true;}catch(error){onError(error);}};
 image.onerror=()=>{if(!disposed)onError(Error('WITH COIN SVG load failed'));};
 image.src=url;
 return {texture,get ready(){return ready;},dispose(){if(disposed)return;disposed=true;image.onload=image.onerror=null;texture.dispose();}};
}
export const FIELD_VALUES=Object.freeze([1,5,25,100]);
export function fieldLayout({map,spawn,limit,clear}){
 const out=[];
 for(const [i,amount] of FIELD_VALUES.entries()){
  let found=null;
  for(let j=0;j<96&&!found;j++){
   const a=(i*Math.PI/2+.36)+(j%24)*Math.PI/12,r=4.2+Math.floor(j/24)*1.6;
   const p={x:Math.round((spawn.x+Math.cos(a)*r)*100)/100,z:Math.round((spawn.z+Math.sin(a)*r)*100)/100};
   if(Math.abs(p.x)>limit-1.6||Math.abs(p.z)>limit-1.6||out.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.5)||!clear(spawn,p))continue;
   found={...p,amount,id:'field-v1-'+map+'-'+i};
  }
  if(found)out.push(found);
 }return out;
}
// Swept horizontal contact with interpolated feet height; no acquisition by flying far overhead.
export function touchesCoin(a,b,c,r=.83){
 const dx=b.x-a.x,dz=b.z-a.z,dy=(b.y||0)-(a.y||0),l=dx*dx+dz*dz;
 // Clip segment against the vertical contact band before testing horizontal distance.
 let lo=0,hi=1;const y=a.y||0;
 if(Math.abs(dy)<1e-9){if(y>1.05||y<-.2)return false;}
 else{let u=(-.2-y)/dy,v=(1.05-y)/dy;if(u>v)[u,v]=[v,u];lo=Math.max(0,u);hi=Math.min(1,v);if(lo>hi)return false;}
 const t=l?Math.max(lo,Math.min(hi,((c.x-a.x)*dx+(c.z-a.z)*dz)/l)):lo;
 return (a.x+dx*t-c.x)**2+(a.z+dz*t-c.z)**2<=r*r;
}
export function createPickupState({items,wallet,canAccess,onCollect=()=>{},onChange=()=>{},clock=()=>performance.now()}){
 let dead=false,hydrated=false,reading=false,refreshAgain=false,nextRefresh=0;
 const entries=items.map(v=>({...v,state:'loading',retryAt:0}));
 function change(e,state){if(e.state===state)return;e.state=state;try{onChange(e);}catch{}}
 async function refresh(){
  if(dead||!canAccess())return false;if(reading){refreshAgain=true;return false;}reading=true;nextRefresh=clock()+3000;
  try{
   const result=await wallet.readFieldReceipts(entries.map(e=>e.id));
   if(dead||!canAccess()||!result?.ok)return false;
   const consumed=new Set(result.ids);hydrated=true;
   for(const e of entries){if(e.state==='pending'||e.state==='collected')continue;change(e,consumed.has(e.id)?'collected':'ready');}
   return true;
  }catch{return false;}finally{reading=false;if(refreshAgain&&!dead){refreshAgain=false;void refresh();}}
 }
 async function collect(e){
  if(dead||!hydrated||!canAccess()||e.state!=='ready'||clock()<e.retryAt)return false;
  change(e,'pending');let result;try{result=await wallet.earn({source:'field',id:e.id,amount:e.amount});}catch{}
  if(dead)return false;
  if(result?.ok){change(e,'collected');if(!result.duplicate&&canAccess())try{onCollect(e,result);}catch{}return true;}
  e.retryAt=clock()+2000;change(e,'ready');return false;
 }
 function touch(a,b){if(dead||!hydrated||!canAccess())return;for(const e of entries)if(e.state==='ready'&&touchesCoin(a,b,e,e.amount>=10?1.0:.83))void collect(e);}
 const unsub=wallet.subscribe?.(s=>{if(s.available)void refresh();});
 function recover(){if(!dead&&!hydrated&&!reading&&clock()>=nextRefresh)void refresh();}
 return {entries,refresh,recover,touch,dispose(){dead=true;unsub?.();},get hydrated(){return hydrated;}};
}
export async function createFieldCoins(T,{scene,camera,canvas,stage,wallet,canAccess,map,spawn,limit,clear,compact=false,getPlayer=null,heightAt=null}){
 const layout=fieldLayout({map,spawn,limit,clear}),root=new T.Group();root.name='Admin field WITH COIN v1';
 const mats=[],geos=[],textures=[],visuals=new Map();
 const geo=g=>(geos.push(g),g),mat=m=>(mats.push(m),m);
 const gold=mat(new T.MeshStandardMaterial({color:0xe4a32c,roughness:.37,metalness:.35}));
 const rim=mat(new T.MeshStandardMaterial({color:0xffd66d,roughness:.46,metalness:.2}));
 const cloth=mat(new T.MeshStandardMaterial({color:0xc8944c,roughness:.92}));
 const tie=mat(new T.MeshStandardMaterial({color:0x994c30,roughness:.8}));
 const faceAsset=createFieldCoinFaceTexture(T,COIN_ICON,{onError:error=>console.warn('Admin field coin texture',error)}),faceTex=faceAsset.texture;
 const face=mat(new T.MeshBasicMaterial({map:faceTex,transparent:true,depthWrite:false,toneMapped:false,side:T.FrontSide}));
 const disk=geo(new T.CylinderGeometry(.36,.36,.115,compact?24:40));disk.rotateX(Math.PI/2);
 const ring=geo(new T.TorusGeometry(.334,.026,compact?6:8,compact?24:40));
 const faceGeo=geo(new T.PlaneGeometry(.72,.72));
 const bagGeo=geo(new T.LatheGeometry([[0,0],[.20,.018],[.36,.12],[.40,.28],[.34,.47],[.19,.59],[.17,.66],[.24,.72],[.18,.75],[0,.75]].map(p=>new T.Vector2(...p)),compact?14:24));
 const cordGeo=geo(new T.TorusGeometry(.185,.035,6,20));cordGeo.rotateX(Math.PI/2);
 const plane=geo(new T.PlaneGeometry(1,1));
 function mesh(g,m,parent,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
 function coin(parent,x,y,z,rotation=0,scale=1){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.z=rotation;g.scale.setScalar(scale);parent.add(g);mesh(disk,gold,g);
  for(const side of [-1,1]){mesh(ring,rim,g,0,0,side*.063);const f=mesh(faceGeo,face,g,0,0,side*.073);if(side<0)f.rotation.y=Math.PI;}return g;
 }
 function canvasTex(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.push(t);return t;}
 const glowTex=canvasTex(96,96,(g,w,h)=>{const a=g.createRadialGradient(48,48,8,48,48,48);a.addColorStop(0,'rgba(220,154,255,.40)');a.addColorStop(.48,'rgba(190,100,255,.24)');a.addColorStop(1,'rgba(180,90,255,0)');g.fillStyle=a;g.fillRect(0,0,w,h);});
 const shadowTex=canvasTex(64,64,(g,w,h)=>{const a=g.createRadialGradient(32,32,2,32,32,32);a.addColorStop(0,'rgba(30,23,16,.26)');a.addColorStop(1,'rgba(30,23,16,0)');g.fillStyle=a;g.fillRect(0,0,w,h);});
 const starTex=canvasTex(48,48,(g)=>{g.fillStyle='#ffd1f5';g.beginPath();g.moveTo(24,1);g.quadraticCurveTo(26,21,47,24);g.quadraticCurveTo(26,27,24,47);g.quadraticCurveTo(21,27,1,24);g.quadraticCurveTo(21,21,24,1);g.fill();});
 const shadowMat=mat(new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 const auraMat=mat(new T.MeshBasicMaterial({map:glowTex,transparent:true,depthWrite:false,toneMapped:false,side:T.DoubleSide}));
 const starMat=mat(new T.SpriteMaterial({map:starTex,transparent:true,depthWrite:false,toneMapped:false}));
 for(const e of layout){
  const g=new T.Group();g.position.set(e.x,heightAt?.(e.x,e.z)??0,e.z);root.add(g);g.visible=false;
  const body=new T.Group();g.add(body);const rare=coinTier(e.amount)==='rare';
  if(e.amount===1)coin(body,0,0,0);
  else if(e.amount<10){coin(body,-.19,-.07,-.14,-.23,.91);coin(body,.19,.04,-.05,.25,.91);coin(body,0,0,.16,0,1);}
  else if(!rare){mesh(bagGeo,cloth,body,0,-.36,0);mesh(cordGeo,tie,body,0,.30,0);const badge=mesh(faceGeo,face,body,0,-.05,.405);badge.scale.setScalar(.58);coin(body,.38,-.24,.15,.35,.66);}
  else{coin(body,0,.02,0,0,1.24);}
  const shade=mesh(plane,shadowMat,g,0,.024,0);shade.rotation.x=-Math.PI/2;shade.scale.set(1.38,1.38,1);
  const labelTex=canvasTex(192,72,(ctx,w,h)=>{ctx.font='900 42px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.strokeStyle=rare?'#632c98':'#6a431d';ctx.lineWidth=9;ctx.strokeText('×'+e.amount,w/2,h/2);ctx.fillStyle=rare?'#f6d9ff':'#fff1bd';ctx.fillText('×'+e.amount,w/2,h/2);});
  const labelMat=mat(new T.SpriteMaterial({map:labelTex,transparent:true,depthWrite:false,toneMapped:false}));const label=new T.Sprite(labelMat);label.position.set(0,.25,0);label.scale.set(1.28,.48,1);g.add(label);
  const stars=[];if(rare){const aura=mesh(plane,auraMat,g,0,.9,0);aura.scale.set(2.1,2.1,1);for(let j=0;j<(compact?3:5);j++){const s=new T.Sprite(starMat);s.scale.set(.19,.19,1);g.add(s);stars.push(s);}visuals.set(e.id,{g,body,stars,aura});}else visuals.set(e.id,{g,body,stars});
 }
 const layer=document.createElement('div');Object.assign(layer.style,{position:'absolute',inset:'0',overflow:'hidden',pointerEvents:'none',zIndex:'9'});layer.setAttribute('aria-hidden','true');stage.append(layer);
 const fx=createCoinEffects({root:layer}),project=new T.Vector3();let ctx=null,disposed=false;
 function unlock(){if(disposed||!canAccess()||document.hidden)return;try{ctx??=new (window.AudioContext||window.webkitAudioContext)();if(ctx.state==='suspended')ctx.resume().catch(()=>{});}catch{}}
 window.addEventListener('pointerdown',unlock,{passive:true});window.addEventListener('keydown',unlock);
 function screen(x,y,z){project.set(x,y,z).project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(project.x*.5+.5)*r.width,y:r.top+(.5-project.y*.5)*r.height,visible:project.z>=-1&&project.z<=1&&Math.abs(project.x)<=1&&Math.abs(project.y)<=1};}
 let popup=null,popupAnimation=null,queued=[],feedbackTimer=null;
 function feedback(e){queued.push(e);if(feedbackTimer===null)feedbackTimer=setTimeout(flushFeedback,90);}
 function flushFeedback(){
  feedbackTimer=null;if(disposed||!canAccess()||!queued.length){queued=[];return;}
  const batch=queued;queued=[];const e={...batch.at(-1),amount:batch.reduce((sum,v)=>sum+v.amount,0)};
  const p=screen(e.x,(heightAt?.(e.x,e.z)??0)+1.0,e.z),dest=document.querySelector('#worldCoinBalance img')?.getBoundingClientRect(),r=layer.getBoundingClientRect();
  const from=p.visible?p:{x:r.left+r.width*.5,y:r.top+r.height*.55};
  const to=dest?{x:dest.left+dest.width/2,y:dest.top+dest.height/2}:from;
  fx.play({amount:e.amount,from,to,audioContext:ctx});
  const player=getPlayer?.(),head=player?screen(player.x,(heightAt?.(player.x,player.z)??0)+(player.y||0)+2.4,player.z):null;
  const popupAt=head?.visible?head:from;
  popupAnimation?.cancel();popup?.remove();popup=null;popupAnimation=null;
  if(document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const el=document.createElement('strong');el.textContent='+'+e.amount.toLocaleString('ko-KR');Object.assign(el.style,{position:'absolute',left:(popupAt.x-r.left)+'px',top:(popupAt.y-r.top)+'px',fontSize:'24px',color:coinTier(e.amount)==='rare'?'#f0c2ff':'#ffe8a4',textShadow:'0 2px 4px #41271a,0 0 6px #41271a',pointerEvents:'none'});layer.append(el);popup=el;
  try{const a=el.animate([{transform:'translate(-50%,-50%) scale(.8)',opacity:1},{transform:'translate(-50%,-100px) scale(1.08)',opacity:0}],{duration:800,fill:'both'});popupAnimation=a;a.finished.then(()=>{el.remove();if(popup===el){popup=null;popupAnimation=null;}},()=>{});}catch{el.remove();}
 }
 const state=createPickupState({items:layout,wallet,canAccess,onChange:e=>{const v=visuals.get(e.id);v.g.visible=e.state==='ready'||e.state==='pending';},onCollect:feedback});
 scene.add(root);void state.refresh();
 function refreshVisible(){if(!document.hidden&&canAccess())void state.refresh();}
 function suspendEffects(){if(!document.hidden)return;fx.cancel();popupAnimation?.cancel();popup?.remove();popup=null;popupAnimation=null;if(feedbackTimer!==null)clearTimeout(feedbackTimer);feedbackTimer=null;queued=[];}
 window.addEventListener('focus',refreshVisible);window.addEventListener('pageshow',refreshVisible);document.addEventListener('visibilitychange',refreshVisible);document.addEventListener('visibilitychange',suspendEffects);
 function update(t){
  if(disposed)return;root.visible=canAccess();if(!root.visible)return;state.recover();
  for(const [id,v] of visuals){if(!v.g.visible)continue;v.body.position.y=.93+.09*Math.sin(t*2.4+v.g.position.x);v.body.rotation.y=t*1.35+v.g.position.z*.2;
   if(v.aura){v.aura.quaternion.copy(camera.quaternion);v.aura.position.y=v.body.position.y;v.aura.scale.setScalar(2.1+.12*Math.sin(t*2.8));}
   for(const [i,s] of v.stars.entries()){const a=t*.95+i*Math.PI*2/v.stars.length;s.position.set(Math.cos(a)*.68,v.body.position.y+.36*Math.sin(a*1.7),Math.sin(a)*.68);s.scale.setScalar(.12+.085*(.5+.5*Math.sin(t*4+i)));}
  }
 }
 function dispose(){if(disposed)return;disposed=true;state.dispose();if(feedbackTimer!==null)clearTimeout(feedbackTimer);queued=[];window.removeEventListener('focus',refreshVisible);window.removeEventListener('pageshow',refreshVisible);document.removeEventListener('visibilitychange',refreshVisible);document.removeEventListener('visibilitychange',suspendEffects);fx.cancel();popupAnimation?.cancel();popup?.remove();layer.remove();scene.remove(root);window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);try{ctx?.close().catch(()=>{});}catch{}faceAsset.dispose();for(const v of [...geos,...mats,...textures])v.dispose();}
 window.addEventListener('pagehide',e=>{if(!e.persisted)dispose();});
 return {update,touch:state.touch,dispose,layout};
}
