import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const root='http://127.0.0.1:8765',dir='artifacts/human-recovery-integrated';
await mkdir(dir,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const summary=[];
try{
 for(const [device,viewport] of [['desktop',{width:960,height:540}],['mobile',{width:390,height:844}]]){
  for(const mode of ['v4floor']){
   const ctx=await browser.newContext({viewport,isMobile:device==='mobile',hasTouch:device==='mobile',...(device==='desktop'?{recordVideo:{dir:dir+'/video',size:viewport}}:{})});
   const page=await ctx.newPage(),video=page.video(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   try{
    await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
    await page.route(root+'/recovery-compare.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script><style>body{margin:0;background:#17212c;color:white;font:14px system-ui}#header{height:48px;padding:5px 12px;box-sizing:border-box}#labels{display:flex;justify-content:space-around;font-weight:bold}canvas{display:block}</style><div id="header"><div id="clock"></div><div id="labels"><span>Original V4 baked</span><span>Integrated candidate</span></div></div><div id="stage"></div>'}));
    await page.goto(root+'/recovery-compare.html');
    await page.evaluate(async({mode,device})=>{
     const T=await import('three'),{createShellDance}=await import('/world/human-shell-dance-v1-admin.js'),{createBakedPlayback}=await import('/world/human-recovery-baked-admin.js');
     const pairs=[createShellDance(T).createPair(),createShellDance(T).createPair()],width=innerWidth,height=innerHeight-48,vertical=device==='mobile';
     const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(width,height);renderer.setScissorTest(true);document.querySelector('#stage').append(renderer.domElement);
     const views=await Promise.all(pairs.map(async(p,i)=>{
      const base='/artifacts/human-recovery-integrated/'+mode+(i?'-repaired':'');
      const get=async ext=>{const r=await fetch(base+ext);if(!r.ok)throw Error(base+ext+' '+r.status);return r;};
      const meta=await (await get('.json')).json(),poses=new Float32Array(await (await get('.bin')).arrayBuffer()),floor=new Float32Array(await (await get('-floor.bin')).arrayBuffer());
      const scene=new T.Scene();scene.background=new T.Color(0x243544);
      const aspect=vertical?width/(height/2):(width/2)/height,half=Math.max(1.55,1.65/aspect);const camera=new T.OrthographicCamera(-half*aspect,half*aspect,half,-half,.01,40);
      scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2),p.target.group);
      const grid=new T.GridHelper(8,16,0x6f8292,0x405161);scene.add(grid);
      return {scene,camera,grid,pelvis:p.target.rig.bones.pelvis,play:createBakedPlayback(T,p.target,{...meta,poses,floor})};
     }));
     const audio=new Audio('/world/assets/firestarter/FIRESTARTER_16s.m4a');audio.preload='auto';
     await new Promise((resolve,reject)=>{if(audio.readyState>=2)return resolve();audio.addEventListener('loadeddata',resolve,{once:true});audio.addEventListener('error',reject,{once:true});});
     function draw(t,angle=0,speed=1){
      let maxError=0;
      for(let i=0;i<views.length;i++){
       const {scene,camera,play}=views[i],a=play.apply(t);maxError=Math.max(maxError,Math.abs(a.time-t));
       const center=views[0].pelvis.getWorldPosition(new T.Vector3());const look=new T.Vector3(center.x,.85,center.z);camera.position.copy(look).add(new T.Vector3(Math.sin(angle)*5,2.0,Math.cos(angle)*5));camera.lookAt(look);
       const w=vertical?width:Math.floor(width/2),h=vertical?Math.floor(height/2):height,x=vertical?0:i*w,y=vertical?(1-i)*h:0;
       renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.render(scene,camera);
      }
      document.querySelector('#clock').textContent=mode+' | '+t.toFixed(3)+' s | '+speed+'x | '+(angle?'side':'front')+(vertical?' | top: original / bottom: repair':'');
      return maxError;
     }
     const stats=a=>{a.sort((x,y)=>x-y);return {p95:a[Math.floor((a.length-1)*.95)]??0,max:a.at(-1)??0};};
     window.recovery={
      draw,
      async play(speed){
       audio.pause();audio.playbackRate=speed;audio.currentTime=0;draw(0,0,speed);await audio.play();
       const start=performance.now(),gaps=[];let frames=0,last=0,maxClockError=0;
       await new Promise((resolve,reject)=>{function tick(now){try{
        if(last)gaps.push(now-last);last=now;maxClockError=Math.max(maxClockError,draw(audio.currentTime,0,speed));frames++;
        if(audio.ended){resolve();return;}if(now-start>40000)throw Error('audio replay timeout');requestAnimationFrame(tick);
       }catch(e){reject(e);}}requestAnimationFrame(tick);});
       audio.pause();return {speed,frames,elapsedMs:performance.now()-start,frame:stats(gaps),maxClockError,ended:audio.ended,audioTime:audio.currentTime};
      },
      dispose(){audio.pause();for(const v of views){v.grid.geometry.dispose();v.grid.material.dispose();}for(const p of pairs)p.dispose();renderer.dispose();renderer.forceContextLoss();}
     };
     draw(0);
    },{mode,device});
    const rows=[];
    for(const speed of device==='desktop'?[1,.5]:[1]){
     const row=await page.evaluate(speed=>window.recovery.play(speed),speed);
     rows.push(row);assert(row.ended&&row.maxClockError<.01&&row.frames>0,'whole audio must replay without pose clock drift');
    }
    for(const t of [6.45,7.53,7.85,12.45,13.45,13.78,13.85,13.92,14.35,14.65,16,17.5]){
     for(const angle of [0,Math.PI/2]){
      await page.evaluate(({t,angle})=>window.recovery.draw(t,angle),{t,angle});
      await page.screenshot({path:dir+'/'+device+'-'+mode+'-'+t+'-'+(angle?'side':'front')+'.png'});
     }
    }
    if(device==='desktop'){
     for(const [label,start,end] of [['beat',7,8.6],['floor',13.3,17.5]]){
      const out=dir+'/fixed-'+label;await mkdir(out,{recursive:true});
      const n=Math.round((end-start)*30);
      for(let f=0;f<=n;f++){const t=start+f/30;await page.evaluate(t=>window.recovery.draw(t,0),t);await page.screenshot({path:out+'/'+String(f).padStart(4,'0')+'.png'});}
     }
    }
    assert.deepEqual(errors,[]);summary.push({device,mode,rows});console.log('REPAIRED A/B '+JSON.stringify({device,mode,rows}));
    await page.evaluate(()=>window.recovery.dispose());
   }finally{await ctx.close();if(video)await video.saveAs(dir+'/'+device+'-'+mode+'-comparison.webm');}
  }
 }
}finally{await browser.close();await writeFile(dir+'/browser-ab-summary.json',JSON.stringify(summary,null,2));}
