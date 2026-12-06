// Stage 3-3 browser smoke test. Loopback-only parent fixture exercises the actual
// admin child world, without using or changing the deployed PIN/login code.
// Software Chromium/emulation is not a physical-device GPU performance result.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {chromium,devices} from 'playwright';
const root=process.cwd(), out=resolve(root,'backdancer-browser-results');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.wasm':'application/wasm'};
const fixture='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;overflow:hidden}</style><script>window.withWorldAccess=c=>document.getElementById("testWorld")?.contentWindow===c;</script><iframe id=testWorld src="/world/?admin=1&map=meadow&ui=2&v=2.89&pikachuTest=16"></iframe>';
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/__backdancer_fixture'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});res.end(fixture);return;}
  let p=resolve(root,'.'+decodeURIComponent(u.pathname));
  if(p!==root&&!p.startsWith(root+sep)){res.writeHead(403);res.end();return;}
  if((await stat(p)).isDirectory())p=resolve(p,'index.html');
  const data=await readFile(p);res.writeHead(200,{'Content-Type':mime[extname(p)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const results={mode:'Google Chrome software WebGL; mobile is emulated, not physical hardware',worlds:[],public:null,errors:[]};
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--enable-precise-memory-info']});
 for(const [name,options] of [['desktop',{viewport:{width:1280,height:720},deviceScaleFactor:1}],['mobile-landscape',{...devices['Pixel 7'],viewport:{width:915,height:412},screen:{width:915,height:412},deviceScaleFactor:1}]]){
  const context=await browser.newContext({...options,serviceWorkers:'block'});
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{
   const path=new URL(route.request().url()).pathname.split('/three@0.170.0/')[1];
   try{const p=resolve(root,'node_modules/three',path);if(!p.startsWith(resolve(root,'node_modules/three')+sep))throw Error('path');await route.fulfill({status:200,contentType:mime[extname(p)]||'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'},body:await readFile(p)});}catch{await route.abort();}
  });
  await context.addInitScript(()=>{
   // Observe actual HTMLMediaElements without replacing playback or its clock.
   const Native=window.Audio;window.__motionMedia=[];
   window.Audio=function(...args){const a=new Native(...args),r={audio:a,played:false,maxTime:0,ended:false,error:false};window.__motionMedia.push(r);a.addEventListener('playing',()=>{r.played=true;r.maxTime=0;r.ended=false;r.error=false;});a.addEventListener('timeupdate',()=>{r.maxTime=Math.max(r.maxTime,a.currentTime);});a.addEventListener('ended',()=>{r.maxTime=Math.max(r.maxTime,a.duration);r.ended=true;});a.addEventListener('error',()=>{r.error=true;});return a;};window.Audio.prototype=Native.prototype;
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const w={name,performances:[],audioAsset:false,errors};results.worlds.push(w);
  page.on('response',r=>{if(r.url().endsWith('/assets/firestarter/FIRESTARTER_16s.m4a')&&r.ok())w.audioAsset=true;});
  try{
   await page.goto(base+'/__backdancer_fixture',{waitUntil:'domcontentloaded',timeout:120000});
   const frame=page.frameLocator('#testWorld');
   await frame.locator('#loading').waitFor({state:'hidden',timeout:180000});
   assert.equal(await frame.locator('#worldVersionNumber').textContent(),'2.89');
   await frame.locator('#skillToggle').click();
   await frame.locator('#firestarterBackdancerCount').waitFor({state:'visible',timeout:30000});
   const child=page.frames().find(f=>f.url().includes('/world/'));assert.ok(child);w.audioSupport=await child.evaluate(()=>new Audio().canPlayType('audio/mp4; codecs="mp4a.40.2"'));assert.ok(w.audioSupport,'browser requires AAC-LC support');try{await child.waitForFunction(()=>document.getElementById('firestarterSoundtrack')?.textContent.includes('음원 변경'),{},{timeout:115000});}catch(e){w.audioState=await child.evaluate(()=>({label:document.getElementById('firestarterSoundtrack')?.textContent,note:document.getElementById('firestarterSoundtrack')?.parentElement?.innerText,media:window.__motionMedia.map(r=>({duration:Number.isFinite(r.audio.duration)?r.audio.duration:null,readyState:r.audio.readyState,networkState:r.audio.networkState,error:r.audio.error?{code:r.audio.error.code,message:r.audio.error.message}:null}))}));throw e;}
   assert.ok(w.audioAsset,'bundled source soundtrack must load');
   // Confirm the world has rendered WebGL rather than treating a DOM-only page as success.
   const canvas=frame.locator('#stage > canvas').first();
   assert.ok(await canvas.isVisible(),'world canvas visible');
   w.canvas=await canvas.evaluate(c=>({width:c.width,height:c.height}));
   assert.ok(w.canvas.width>0&&w.canvas.height>0);
   w.webgl=await canvas.evaluate(c=>{const g=c.getContext('webgl2');if(!g)return null;const e=g.getExtension('WEBGL_debug_renderer_info');return {version:g.getParameter(g.VERSION),renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):null};});
   assert.ok(w.webgl,'WebGL2 context required');
   await frame.locator('#skillToggle').click();
   w.baseline=await child.evaluate(()=>new Promise(resolve=>{let start=null,last=null,n=0,worst=0;function loop(t){if(start===null)start=t;if(last!==null){n++;worst=Math.max(worst,t-last);}last=t;if(t-start>=5000)resolve({fps:n*1000/(t-start),frames:n,worstMs:worst});else requestAnimationFrame(loop);}requestAnimationFrame(loop);}));
   const failures=[];
   for(const count of [1,2,3]){
    let started=false;
    for(const zone of [null,'중앙정원','동쪽 산책로','위드스퀘어','피크닉 정원','시작 지점']){
     if(zone){if(await frame.locator('#skillPanel').isVisible())await frame.locator('#skillToggle').click();await frame.getByRole('button',{name:'구역 이동',exact:true}).click();await frame.locator('#adminFastTravel').getByRole('button',{name:zone,exact:true}).click();await frame.locator('#adminFastTravel').waitFor({state:'hidden',timeout:15000});}
     if(!await frame.locator('#skillPanel').isVisible())await frame.locator('#skillToggle').click();
     await frame.locator('#firestarterBackdancerCount').selectOption(String(count));
     await frame.locator('#firestarterDanceSkill').click();
     try{await frame.locator('#firestarterDanceSkill[aria-pressed=true]').waitFor({state:'attached',timeout:2500});started=true;break;}catch{}
    }
    assert.ok(started,'no collision-free stage found for '+count+' dancers');
    await page.waitForTimeout(6000);
    await page.screenshot({path:resolve(out,name+'-'+count+'-performing.png')});
    await frame.locator('#firestarterDanceSkill[aria-pressed=false]').waitFor({state:'attached',timeout:120000});
    if(!await frame.locator('#skillPanel').isVisible())await frame.locator('#skillToggle').click();
    await frame.locator('#backdancerDiagnostics').click();
    const raw=await frame.locator('#backdancerStatus').getAttribute('data-report');assert.ok(raw,'diagnostics report');
    const report=JSON.parse(raw);
    const media=await child.evaluate(()=>window.__motionMedia.filter(x=>Number.isFinite(x.audio.duration)&&Math.abs(x.audio.duration-16)<=.08).map(x=>({played:x.played,maxTime:x.maxTime,ended:x.ended,error:x.error})));
    w.performances.push({count,report,media});
    await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));
    try{assert.equal(report.count,count);assert.equal(report.active,false);assert.ok(report.peakCalls>0&&report.peakTriangles>0,'rendered scene');
    assert.ok(media.some(x=>x.played&&x.maxTime>=15.7&&!x.error),'actual source media playback reached end');
    assert.ok(report.audioSamples>0,'actual audio-clock samples');
    assert.ok(report.audioMaxMs<=(report.compact?34:5),'audio/pose clock alignment');
    assert.ok(report.cameraSamples>0,'camera samples');
    assert.equal(report.minVisible,count,'all dancers framed at sampled times');
    assert.ok(report.nowGeometries<=report.baselineGeometries+2&&report.nowTextures<=report.baselineTextures+2,'render resource cleanup');
    assert.ok(report.renderScale?.restored,'performance render ratio restored after performance');assert.equal(report.renderScale.currentPixelRatio,report.renderScale.basePixelRatio,'original render ratio restored');assert.ok(report.renderScale.minPixelRatio<=report.renderScale.basePixelRatio&&report.renderScale.minPixelRatio>=Math.min(.65,report.renderScale.basePixelRatio),'bounded adaptive render scale');
    assert.ok(report.frames>=30&&report.audioSamples>=30&&report.fps>=10,'software-rendered performance gate (not physical-device target)');
    assert.ok(report.nowGeometries!==null&&report.nowTextures!==null,'real renderer resource counters');}catch(e){failures.push({count,failure:String(e)});}
    await frame.locator('#firestarterBackdancerCount').selectOption('0');
    await page.screenshot({path:resolve(out,name+'-'+count+'-report.png')});
   }
   w.performanceFailures=failures;assert.equal(errors.filter(e=>/world frame failed|Backdancer frame|월드 실행 오류|WebGL context lost/i.test(e)).length,0);assert.deepEqual(failures,[],'per-formation gates');
  }catch(e){w.failure=String(e);await page.screenshot({path:resolve(out,name+'-failure.png')}).catch(()=>{});results.errors.push(name+': '+e);}
  finally{await context.close();await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));}
 }
 // Check production UI with a separate, unprivileged context; no admin controls.
 const context=await browser.newContext({viewport:{width:1000,height:700},serviceWorkers:'block'});
 await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{try{const p=resolve(root,'node_modules/three',new URL(route.request().url()).pathname.split('/three@0.170.0/')[1]);await route.fulfill({contentType:mime[extname(p)]||'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'},body:await readFile(p)});}catch{await route.abort();}});
 try{const page=await context.newPage();await page.goto(base+'/world/?map=meadow',{waitUntil:'domcontentloaded',timeout:120000});await page.locator('#loading').waitFor({state:'hidden',timeout:180000});results.public={version:await page.locator('#worldVersionNumber').textContent(),backdancers:await page.locator('#firestarterBackdancerCount').count()};assert.equal(results.public.version,'1.93');assert.equal(results.public.backdancers,0);}catch(e){results.errors.push('public: '+e);}finally{await context.close();}
}finally{await browser?.close();await new Promise(r=>server.close(r));await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));}
console.log(JSON.stringify(results,null,2));assert.deepEqual(results.errors,[],'browser smoke failures; inspect artifacts');
