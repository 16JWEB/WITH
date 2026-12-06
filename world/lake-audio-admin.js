// Stage 6 · original procedural nature audio, manual distance attenuation and camera-relative stereo panning. Admin meadow only.
export function lakeAudioMix(x,y,z,yaw){
 const sources=[{id:'fall',x:-84,y:5,z:51,range:82,near:12,gain:.48},{id:'shoreEast',x:-12,y:.1,z:59,range:37,near:4,gain:.20},{id:'shoreSouth',x:-49,y:.1,z:90,range:38,near:5,gain:.20},{id:'wind',x:-40,y:4,z:91,range:72,near:16,gain:.14},{id:'birdsNorth',x:-79,y:6,z:30,range:50,near:8,gain:.18},{id:'birdsSouth',x:-67,y:6,z:94,range:45,near:8,gain:.15}];
 return sources.map(s=>{const dx=s.x-x,dz=s.z-z,d=Math.hypot(dx,s.y-y,dz),q=Math.max(0,Math.min(1,(s.range-d)/(s.range-s.near))),gain=s.gain*q*q*(3-2*q),pan=Math.max(-.92,Math.min(.92,(Math.cos(yaw)*dx-Math.sin(yaw)*dz)/Math.max(5,Math.hypot(dx,dz))));return {...s,gain,pan};});
}
export function synthLakeAudio(kind,rate=24000){
 const seconds={fall:9,shore:12,wind:14,birds:24}[kind],n=Math.round(rate*seconds),fade=Math.round(rate*.30),raw=new Float32Array(n+fade);
 let seed={fall:18291,shore:7021,wind:33289,birds:98213}[kind],lo=0,mid=0,slow=0;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 const chirps=[[1.15,.28,2150,3400],[1.51,.19,2900,2450],[1.81,.32,2600,3800],[5.8,.23,1700,2450],[6.15,.32,1950,3150],[10.9,.23,3300,2400],[11.22,.25,2750,3500],[16.2,.30,1800,2900],[16.62,.22,2500,2050],[20.7,.24,2600,3400],[21.03,.32,3300,2350]];
 for(let i=0;i<raw.length;i++){const t=i/rate,w=rand();lo+=.018*(w-lo);mid+=.14*(w-mid);slow+=.002*(w-slow);const high=w-mid;
  if(kind==='fall')raw[i]=(.58*lo+.30*mid+.115*high)*(.88+.10*Math.sin(t*6.283/3)+.035*Math.sin(t*6.283/1.5));
  else if(kind==='shore'){const wave=Math.pow(.5+.5*Math.sin(t*6.283/4-.8),2);raw[i]=(.23*lo+.48*mid+.09*high)*(.16+.84*wave);}
  else if(kind==='wind'){const gust=.24+.45*Math.pow(.5+.5*Math.sin(t*6.283/7),2)+.25*Math.pow(.5+.5*Math.sin(t*6.283/3.5+.8),2);raw[i]=(.75*lo+.26*mid+.02*high+.25*slow)*gust;}
  else{let a=0;const tt=t%seconds;for(const [start,d,f0,f1] of chirps){const v=(tt-start)/d;if(v<0||v>1)continue;const u=tt-start,phase=6.2831853*(f0*u+(f1-f0)*u*u/(2*d)+9*Math.sin(v*22)),env=Math.sin(Math.PI*v)**2;a+=env*(.20*Math.sin(phase)+.035*Math.sin(phase*2));}raw[i]=a;}
 }
 const out=new Float32Array(n);for(let i=0;i<n;i++){const w=i<fade?.5-.5*Math.cos(Math.PI*i/fade):1;out[i]=i<fade?raw[n+i]*(1-w)+raw[i]*w:raw[i];}
 let peak=0,sum=0;for(const x of out){peak=Math.max(peak,Math.abs(x));sum+=x*x;}const rms=Math.sqrt(sum/n),target={fall:.22,shore:.13,wind:.10,birds:.045}[kind],scale=Math.min(target/Math.max(rms,.00001),.86/Math.max(peak,.00001));for(let i=0;i<n;i++)out[i]*=scale;
 return out;
}
export function createLakeAudio({canPlay=()=>true,storage=()=>localStorage,AudioCtor=()=>globalThis.AudioContext||globalThis.webkitAudioContext,compact=typeof matchMedia==='function'&&matchMedia('(any-pointer:coarse)').matches}={}){
 const key='with.admin.meadow.ambience.v1';let volume=.65,enabled=false,ctx=null,master=null,channels=[],disposed=false,paused=true,pending=false,last=-Infinity,lastMix=null,request=0,resumeOnReturn=false;
 try{const saved=Number(storage().getItem(key));if(storage().getItem(key)!==null&&Number.isFinite(saved))volume=Math.max(0,Math.min(1,saved));}catch{}
 function gain(param,value,time=.18){if(!ctx)return;const now=ctx.currentTime;param.cancelScheduledValues(now);param.setTargetAtTime(value,now,time);}
 function silence(){if(!master||!ctx)return;master.gain.cancelScheduledValues(ctx.currentTime);master.gain.setValueAtTime(0,ctx.currentTime);}
 function build(){
  const C=AudioCtor();if(!C)throw Error('Web Audio unavailable');ctx=new C();master=ctx.createGain();master.gain.value=0;
  const limiter=ctx.createDynamicsCompressor();limiter.threshold.value=-18;limiter.knee.value=12;limiter.ratio.value=3;limiter.attack.value=.015;limiter.release.value=.25;master.connect(limiter);limiter.connect(ctx.destination);
  const rate=compact?18000:24000,buffers={};
  for(const kind of ['fall','shore','wind','birds']){const data=synthLakeAudio(kind,rate),b=ctx.createBuffer(1,data.length,rate);b.getChannelData(0).set(data);buffers[kind]=b;}
  const defs=[['fall','fall',0],['shoreEast','shore',0],['shoreSouth','shore',4.1],['wind','wind',2.4],['birdsNorth','birds',0],['birdsSouth','birds',8.3]];
  for(const [id,kind,offset] of defs){const src=ctx.createBufferSource();src.buffer=buffers[kind];src.loop=true;const g=ctx.createGain();g.gain.value=0;const pan=ctx.createStereoPanner?.()??null;src.connect(g);if(pan){g.connect(pan);pan.connect(master);}else g.connect(master);src.start(0,offset);channels.push({id,src,g,pan});}
 }
 async function resume(){
  if(disposed||!enabled||!canPlay())return false;
  if(pending)return false;pending=true;const token=++request;
  try{if(!ctx)build();if(ctx.state!=='running'){let timer;try{const active=ctx;const started=await Promise.race([active.resume().then(()=>{if(token!==request&&ctx===active&&!disposed&&(!enabled||!canPlay()||(paused&&!pending))){silence();if(active.state==='running')void active.suspend().catch(()=>{});}return true;}),new Promise(resolve=>{timer=setTimeout(()=>resolve(false),2500);})]);if(!started){if(token===request)pause();return false;}}finally{clearTimeout(timer);}}if(token!==request||disposed)return false;pending=false;
   if(!enabled||!canPlay()){pause();return false;}if(ctx.state!=='running'){paused=true;silence();return false;}paused=false;gain(master.gain,volume,.12);if(lastMix)apply(lastMix);return true;
  }catch(e){if(token===request){pending=false;enabled=false;paused=true;silence();if(ctx){try{await ctx.close();}catch{}ctx=null;master=null;channels=[];}}return false;}
 }
 function pause(){if(paused&&!pending)return;paused=true;pending=false;request++;silence();if(ctx&&ctx.state!=='closed')void ctx.suspend().catch(()=>{});}
 async function setEnabled(v){if(disposed)return false;enabled=!!v;if(!enabled){resumeOnReturn=false;pause();return false;}return resume();}
 function setVolume(v){if(!Number.isFinite(v))return;volume=Math.max(0,Math.min(1,v));try{storage().setItem(key,String(volume));}catch{}if(master&&!paused&&enabled&&canPlay())gain(master.gain,volume,.12);}
 function apply(mix){for(let i=0;i<channels.length;i++){const s=mix[i],c=channels[i];gain(c.g.gain,s.gain,.24);if(c.pan)gain(c.pan.pan,s.pan,.19);}}
 function update(pos,yaw,now){
  if(disposed||!enabled)return;
  if(now-last<.10&&now>=last)return;last=now;
  if(!canPlay()){if(ctx&&!paused&&ctx.state==='running')resumeOnReturn=true;pause();return;}
  if(!ctx)return;lastMix=lakeAudioMix(pos.x,pos.y+1.2,pos.z,yaw);
  if(resumeOnReturn){resumeOnReturn=false;if(paused)void resume();}
  if(paused||ctx.state!=='running')return;apply(lastMix);
 }
 function dispose(){if(disposed)return;disposed=true;enabled=false;pending=false;request++;silence();for(const c of channels){try{c.src.stop();c.src.disconnect();c.g.disconnect();c.pan?.disconnect();}catch{}}channels=[];if(ctx&&ctx.state!=='closed')void ctx.close().catch(()=>{});ctx=null;master=null;}
 return {get enabled(){return enabled},get volume(){return volume},get playing(){return !!ctx&&!paused&&ctx.state==='running'},setEnabled,setVolume,update,resume,pause,dispose};
}

export function mountLakeAudioControls(audio,{container,onOpen=()=>{},onClose=()=>{},canPlay=()=>true}){
 const controller=new AbortController(),signal=controller.signal;
 const button=document.createElement('button');button.type='button';button.textContent='환경음 OFF';button.title='호수 환경음 설정';button.setAttribute('aria-haspopup','dialog');button.style.cssText='min-height:38px;padding:6px 7px;font-size:12px;white-space:nowrap';
 const dialog=document.createElement('dialog');dialog.setAttribute('aria-label','호수 환경음 설정');dialog.style.cssText='width:min(310px,calc(100vw - 32px));max-height:calc(100dvh - 24px);overflow:auto;padding:18px;border:1px solid #a7bca7;border-radius:15px;color:#edf5ef;background:#233b35;box-sizing:border-box;z-index:30';
 const title=document.createElement('h3');title.textContent='호수 환경음';title.style.cssText='margin:0 0 14px;font-size:17px';
 const toggle=document.createElement('button');toggle.type='button';toggle.style.cssText='width:100%;min-height:44px;margin-bottom:12px;border-radius:8px';
 const retry=document.createElement('button');retry.type='button';retry.textContent='재생 다시 시작';retry.style.cssText='width:100%;min-height:38px;margin-bottom:10px;border-radius:8px';retry.hidden=true;
 const label=document.createElement('label');label.style.cssText='display:block;font-size:14px;margin:6px 0';const value=document.createElement('span');label.append('환경음 볼륨 ',value);
 const range=document.createElement('input');range.type='range';range.min='0';range.max='100';range.step='1';range.value=String(Math.round(audio.volume*100));range.setAttribute('aria-label','환경음 볼륨');range.style.cssText='width:100%;height:36px;accent-color:#93c7a1;touch-action:pan-y';label.append(range);
 const status=document.createElement('p');status.setAttribute('aria-live','polite');status.style.cssText='font-size:12px;line-height:1.55;min-height:32px;margin:10px 0;color:#c6dbd0';
 const close=document.createElement('button');close.type='button';close.textContent='닫기';close.style.cssText='width:100%;min-height:40px;border-radius:8px';
 dialog.append(title,toggle,retry,label,status,close);document.body.append(dialog);container.append(button);
 let busy=false,failed=false;
 function refresh(){const on=audio.playing&&audio.volume>0,waiting=audio.enabled&&!audio.playing;const next=on?'환경음 ON':waiting?'환경음 대기':'환경음 OFF';if(button.textContent!==next)button.textContent=next;
  const toggleText=audio.enabled?'환경음 끄기':'환경음 켜기';if(toggle.textContent!==toggleText)toggle.textContent=toggleText;toggle.setAttribute('aria-pressed',String(audio.enabled));toggle.disabled=busy;retry.hidden=!waiting;retry.disabled=busy;
  const v=Math.round(audio.volume*100)+'%';if(value.textContent!==v)value.textContent=v;
  const msg=failed?'오디오를 시작하지 못했어요. 다시 켜기를 눌러 주세요.':waiting?'재생이 대기 중이에요. 다시 시작할 수 있어요.':'폭포·물결·바람·새소리가 위치에 따라 달라져요.';if(status.textContent!==msg)status.textContent=msg;
 }
 button.addEventListener('click',()=>{onOpen();refresh();if(!dialog.open)dialog.showModal();},{signal});
 toggle.addEventListener('click',async()=>{if(busy)return;busy=true;failed=false;const wanted=!audio.enabled;refresh();try{const ok=await audio.setEnabled(wanted);failed=wanted&&!ok;}finally{busy=false;refresh();}},{signal});
 retry.addEventListener('click',async()=>{if(busy)return;busy=true;failed=false;refresh();try{failed=!(await audio.resume());}finally{busy=false;refresh();}},{signal});
 range.addEventListener('input',()=>{audio.setVolume(Number(range.value)/100);refresh();},{signal});
 close.addEventListener('click',()=>dialog.close(),{signal});dialog.addEventListener('close',onClose,{signal});
 for(const type of ['keydown','keyup'])dialog.addEventListener(type,e=>e.stopPropagation(),{signal});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)audio.pause();else if(canPlay()&&audio.enabled)void audio.resume().then(refresh);refresh();},{signal});
 window.addEventListener('pagehide',e=>{if(e.persisted)audio.pause();else{audio.dispose();controller.abort();}},{signal});
 window.addEventListener('pageshow',e=>{if(e.persisted&&canPlay()&&audio.enabled)void audio.resume().then(refresh);},{signal});
 document.addEventListener('freeze',()=>audio.pause(),{signal});
 refresh();return {refresh,dispose(){controller.abort();audio.dispose();dialog.remove();button.remove();}};
}
