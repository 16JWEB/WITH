// Presentation only; no wallet mutations. Coordinates are viewport-relative, including future field pickups.
export const COIN_ICON=new URL('./with-coin-admin.svg?v=1',import.meta.url).href;
export const coinTier=n=>Number.isSafeInteger(n)&&n>=100?'rare':'gold';
export function createBalanceCounter(el,{win=window,format=n=>n.toLocaleString('ko-KR')}={}){
 let value=null,target=null,raf=0,epoch=0;
 function cancel(){epoch++;if(raf)win.cancelAnimationFrame(raf);raf=0;}
 function set(next,{animate=true,duration=650}={}){
  if(animate&&raf&&target===next&&!win.document.hidden&&!win.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  cancel();target=next;if(!Number.isSafeInteger(next)||next<0){value=null;el.textContent='—';return;}
  const start=value;
  if(!animate||start===null||next<=start||win.document.hidden||win.matchMedia('(prefers-reduced-motion: reduce)').matches){value=next;el.textContent=format(next);return;}
  const t=win.performance.now(),token=epoch;
  function frame(now){if(token!==epoch)return;const p=duration>0?Math.max(0,Math.min(1,(now-t)/duration)):1;value=p===1?next:Math.min(next,start+Math.floor((next-start)*(1-(1-p)**3)));el.textContent=format(value);if(p<1)raf=win.requestAnimationFrame(frame);else raf=0;}
  raf=win.requestAnimationFrame(frame);
 }
 return {set,cancel,get value(){return value;}};
}
export function createCoinEffects({root,win=window,doc=root.ownerDocument}){
 let items=[],sounds=[],generation=0;
 function cancel(){generation++;for(const {el,animation} of items){try{animation.cancel();}catch{}el.remove();}items=[];for(const {osc,gain} of sounds){try{osc.stop();}catch{}try{osc.disconnect();gain.disconnect();}catch{}}sounds=[];}
 function sound(ctx,rare){
  if(!ctx||ctx.state!=='running')return;
  try{const t=ctx.currentTime+.025;for(const [i,f] of (rare?[659.25,880,1046.5,1318.51]:[783.99,1046.5,1318.51]).entries()){
   const osc=ctx.createOscillator(),gain=ctx.createGain(),start=t+i*.073,end=start+.17;osc.type='sine';osc.frequency.value=f;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.095,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,end);osc.connect(gain);gain.connect(ctx.destination);const record={osc,gain};sounds.push(record);
   osc.onended=()=>{try{osc.disconnect();gain.disconnect();}catch{}sounds=sounds.filter(v=>v!==record);};osc.start(start);osc.stop(end+.01);
  }}catch{}
 }
 function play({amount,from,to,audioContext=null}={}){
  if(!Number.isSafeInteger(amount)||amount<=0||!from||!to||![from.x,from.y,to.x,to.y].every(Number.isFinite))return false;
  cancel();const token=generation,rare=coinTier(amount)==='rare';if(!doc.hidden)sound(audioContext,rare);
  if(doc.hidden||win.matchMedia('(prefers-reduced-motion: reduce)').matches||!root.isConnected)return true;
  const compact=win.matchMedia('(any-pointer: coarse)').matches||(win.navigator.deviceMemory||8)<=4;
  const box=root.getBoundingClientRect(),sx=from.x-box.left,sy=from.y-box.top,dx=to.x-from.x,dy=to.y-from.y,n=compact?3:5,sp=compact?4:8,glow=rare?'#d69bff':'#ffdd80';
  function add(el,frames,options){root.append(el);let animation;try{animation=el.animate(frames,options);}catch{el.remove();return;}const record={el,animation};items.push(record);animation.finished.then(()=>{if(token===generation){el.remove();items=items.filter(v=>v!==record);}},()=>{});}
  const position=(x,y,s,r=0)=>'translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+s+') rotate('+r+'deg)';
  for(let i=0;i<n;i++){
   const el=doc.createElement('img');el.src=COIN_ICON;el.alt='';el.setAttribute('aria-hidden','true');Object.assign(el.style,{position:'absolute',left:sx+'px',top:sy+'px',width:'42px',height:'42px',pointerEvents:'none',filter:'drop-shadow(0 0 5px '+glow+')'});
   const bend=(i-(n-1)/2)*22;add(el,[{transform:position(0,0,.55),opacity:0},{transform:position(bend,-32,1.1,-12),opacity:1,offset:.25},{transform:position(dx*.55+bend,dy*.55-45,.85,22),opacity:1,offset:.65},{transform:position(dx,dy,.18,50),opacity:0}],{duration:600,delay:i*58,easing:'ease-in-out',fill:'both'});
  }
  for(let i=0;i<sp;i++){
   const el=doc.createElement('span');el.textContent='✦';el.setAttribute('aria-hidden','true');Object.assign(el.style,{position:'absolute',left:sx+'px',top:sy+'px',fontSize:(i%2?13:20)+'px',color:glow,pointerEvents:'none',textShadow:'0 0 5px '+glow});const a=i*2*Math.PI/sp,r=35+(i%3)*13,x=Math.cos(a)*r,y=Math.sin(a)*r;
   add(el,[{transform:position(0,0,.25),opacity:0},{transform:position(x,y,1),opacity:1,offset:.5},{transform:position(x*1.25,y*1.25,.15),opacity:0}],{duration:420,delay:i*12,fill:'both'});
  }return true;
 }
 return {play,cancel,get active(){return items.length;}};
}
