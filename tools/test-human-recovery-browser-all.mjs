import {chromium} from 'playwright';import assert from 'node:assert/strict';import {writeFile,mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';await mkdir('artifacts/human-recovery',{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try{for(const [device,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport,isMobile:device==='mobile',hasTouch:device==='mobile'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
 await page.route(root+'/recovery-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script><div id="stage"></div>'}));
 await page.goto(root+'/recovery-fixture.html');
 const result=await page.evaluate(async()=>{
  const T=await import('three'),{createShellDance}=await import('/world/human-shell-dance-v1-admin.js'),{createBakedPlayback}=await import('/world/human-recovery-baked-admin.js'),p=createShellDance(T).createPair();
  const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));renderer.setSize(Math.min(innerWidth-20,800),Math.min(innerHeight-20,460));document.querySelector('#stage').append(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,renderer.domElement.width/renderer.domElement.height,.01,40);scene.background=new T.Color(0x243544);camera.position.set(0,1.2,3.8);camera.lookAt(0,.9,0);scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2),p.target.group);
  const audio=new Audio('/world/assets/firestarter/FIRESTARTER_16s.m4a');audio.preload='auto';await new Promise((resolve,reject)=>{if(audio.readyState>=2)return resolve();audio.addEventListener('loadeddata',resolve,{once:true});audio.addEventListener('error',reject,{once:true});});
  const rows=[],summ=a=>{a.sort((x,y)=>x-y);return {p95:a[Math.floor((a.length-1)*.95)]??0,p99:a[Math.floor((a.length-1)*.99)]??0,max:a.at(-1)??0};};
  try{for(const mode of ['v2','v3','next','v4floor','v5stable']){
   const base='/artifacts/human-recovery/'+mode,meta=await fetch(base+'.json').then(r=>r.json()),poses=new Float32Array(await fetch(base+'.bin').then(r=>r.arrayBuffer())),floor=new Float32Array(await fetch(base+'-floor.bin').then(r=>r.arrayBuffer())),baked=createBakedPlayback(T,p.target,{...meta,poses,floor});
   for(const [path,apply] of [['live',t=>p.apply(t,mode)],['baked',baked.apply]])for(const speed of [1,.5]){
    audio.pause();audio.playbackRate=speed;audio.currentTime=0;await audio.play();let frames=0,last=0,first=performance.now(),maxClockError=0,maxGap=0;const gaps=[],cpu=[];
    await new Promise((resolve,reject)=>{const tick=now=>{try{const t=audio.currentTime;if(last){gaps.push(now-last);maxGap=Math.max(maxGap,now-last);}last=now;const begin=performance.now();const a=apply(t);cpu.push(performance.now()-begin);maxClockError=Math.max(maxClockError,Math.abs(a.time-t));renderer.render(scene,camera);frames++;if(audio.ended||now-first>36000){resolve();return;}requestAnimationFrame(tick);}catch(e){reject(e);}};requestAnimationFrame(tick);});
    audio.pause();rows.push({mode,path,speed,frames,elapsedMs:performance.now()-first,frame:summ(gaps),cpu:summ(cpu),maxClockError,maxGap,estimatedMissed60Hz:gaps.reduce((s,g)=>s+Math.max(0,Math.round(g/(1000/60))-1),0),ended:audio.ended,audioTime:audio.currentTime});
   }
  }return rows;}finally{audio.pause();p.dispose();renderer.dispose();renderer.forceContextLoss();}
 });
 console.log(device+' RECOVERY '+JSON.stringify(result));await writeFile('artifacts/human-recovery/'+device+'-replay.json',JSON.stringify(result,null,2));assert.deepEqual(errors,[]);assert(result.every(x=>x.ended&&x.maxClockError<.001),'whole original audio clip replayed');await page.close();
}}finally{await browser.close();}
