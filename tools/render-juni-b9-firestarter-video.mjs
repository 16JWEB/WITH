import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const root='http://127.0.0.1:8765',out='artifacts/juni-b9-video';
await mkdir(out+'/frames',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/**',r=>r.fulfill({path:'node_modules/three/examples/jsm/'+r.request().url().split('/examples/jsm/')[1],contentType:'text/javascript'}));
 await page.route(root+'/video-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script>window.withWorldAccess=w=>document.querySelector("iframe").contentWindow===w;<\/script><iframe style="width:100%;height:96vh;border:0" src="/world/master-motion-v2-preview.html?admin=1&amp;panel=juni"></iframe>'}));
 await page.goto(root+'/video-fixture.html');const f=page.frameLocator('iframe'),d=f.locator('#shellDanceDialog'),stage=f.locator('#shellDanceStage');
 await f.locator('#shellDanceDialog[data-rendered="1"][data-model^="ANIME-B"][data-mode="wristturn"]').waitFor({timeout:120000});
 await d.evaluate(el=>{el.style.width='1000px';el.style.height='810px';el.style.maxHeight='810px';const s=el.querySelector('#shellDanceStage');s.style.height='540px';s.style.width='960px';s.style.alignSelf='center';el.querySelector('#shellDanceSeek').step='any';});
 await d.locator('#shellDanceZoom').selectOption('large');
 const stats=[];let lastTicks=-1;
 for(let i=0;i<=480;i++){
  const ms=i*1000/30;
  await d.locator('#shellDanceSeek').evaluate((el,ms)=>{el.value=String(ms);el.dispatchEvent(new Event('input',{bubbles:true}));},ms);
  // Wait for the rendered frame rather than recording wall-clock playback.
  await f.locator('#shellDanceDialog[data-frame="'+(i*4)+'"]').waitFor({timeout:30000});
  const a=await d.evaluate(el=>({...el.dataset}));
  assert.equal(a.model,'ANIME-B9-preview');assert.equal(Number(a.visibleMeshes),244);
  assert(Math.abs(Number(a.time)-i/30)<.001,'frame time mismatch');
  assert(Number.isFinite(Number(a.visibleMinY)));assert(Number(a.ticks)>lastTicks,'stale rendered frame');lastTicks=Number(a.ticks);
  stats.push({frame:i,time:Number(a.time),minY:Number(a.visibleMinY),vertices:Number(a.visibleVertices),mode:a.mode});
  if(i<480)await stage.screenshot({path:out+'/frames/'+String(i).padStart(4,'0')+'.png',animations:'disabled',timeout:30000});
  else await stage.screenshot({path:out+'/endpoint.png'});
  if(i%60===0)console.log('Rendered source frame',i,a.model,a.visibleMinY);
 }
 await writeFile(out+'/report.json',JSON.stringify({model:'ANIME-B9-preview',motion:'wristturn recovery (not R17)',sourceFps:30,poseSamples:481,videoFrames:480,duration:16,minY:Math.min(...stats.map(s=>s.minY)),stats,errors},null,2));
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
