import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('lab-evidence/browser',{recursive:true});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGL|GL_INVALID|shader/i.test(m.text()))errors.push(m.text());});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
  await page.route(root+'/ai-compare-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100%;height:100dvh;border:0}</style><script>window.allowed=true;window.withWorldAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe src="/world/master-motion-v2-preview.html?admin=1"></iframe>'}));
  await page.goto(root+'/ai-compare-fixture.html');
  const frame=page.frameLocator('iframe');await frame.locator('#aiCompare').click();
  const d=frame.locator('#aiMotionCompare');
  await d.locator('canvas').waitFor();
  assert.equal(await d.getAttribute('data-usagi-shell'),'true','reference body, ears and tail mounted');
  await frame.locator('#aiMotionCompare[data-rendered="true"]').waitFor();
  await d.locator('#aiFile').setInputFiles(process.argv[2]||'lab-evidence/two-person/motion.jsonl');
  await frame.locator('#aiMotionCompare[data-available="true"]').waitFor();
  assert.equal(await d.locator('#aiTrack option').count(),2);
  if(process.argv[2]?.includes('unified/preview.jsonl')){
   await d.locator('summary').click();
   await d.locator('#aiReport').setInputFiles('lab-evidence/unified/pipeline-report.json');
   await d.locator('#aiVideo').setInputFiles('/tmp/ai-motion-lab/fixture.mp4');
   await d.locator('#aiSourceStatus').filter({hasText:'해시 불일치'}).waitFor();
   assert.equal(await d.getAttribute('data-source-verified'),'false');
   await d.locator('#aiVideo').setInputFiles('/tmp/ai-motion-lab/two-person-browser.webm');
   await frame.locator('#aiMotionCompare[data-source-verified="true"]').waitFor();
   await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#aiOriginal')?.readyState>=1);
   assert((await d.locator('#aiOriginal').getAttribute('src')).startsWith('blob:'));
   await d.locator('summary').click();
  }
  const collisionRows=[];
  for(let i=0;i<8;i++){
   await d.locator('#aiSeek').fill(String(i));
   await frame.locator('#aiMotionCompare[data-frame="'+i+'"]').waitFor();
   const m=await d.evaluate(el=>({frame:Number(el.dataset.frame),samples:Number(el.dataset.collisionSamples),hits:Number(el.dataset.collisionHits),depth:Number(el.dataset.collisionDepth)}));
   assert(m.samples>0&&Number.isFinite(m.depth)&&m.depth>=0&&m.hits>=0&&m.hits<=m.samples);
   collisionRows.push(m);
  }
  console.log(name+' Usagi conservative distal-body collision candidates '+JSON.stringify(collisionRows));
  await d.locator('#aiSeek').fill('4');
  await frame.locator('#aiMotionCompare[data-frame="4"]').waitFor();
  await d.locator('#aiNext').click();await frame.locator('#aiMotionCompare[data-frame="5"]').waitFor();
  await d.locator('#aiPrev').click();await frame.locator('#aiMotionCompare[data-frame="4"]').waitFor();
  const canvas=d.locator('canvas');
  const pixels=await canvas.evaluate(el=>{const g=el.getContext('webgl2');return !!g&&!g.isContextLost();});assert(pixels);
  await page.screenshot({path:'lab-evidence/browser/'+name+'-front.png'});
  await d.locator('#aiCamera').selectOption('side');
  await d.locator('#aiZoom').selectOption('left');
  await d.locator('#aiBones').check();
  assert.equal(await d.getAttribute('data-bones'),'true');
  await page.waitForTimeout(200);
  await page.screenshot({path:'lab-evidence/browser/'+name+'-hand.png'});
  await d.locator('#aiZoom').selectOption('right');await d.locator('#aiCamera').selectOption('back');
  await d.locator('#aiTrack').selectOption({index:1});
  await frame.locator('#aiMotionCompare[data-frame="0"]').waitFor();
  await d.locator('#aiSpeed').selectOption('.25');
  await d.locator('#aiPlay').click();
  await frame.locator('#aiMotionCompare[data-playing="true"]').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#aiMotionCompare')?.dataset.time)>0);
  await d.locator('#aiPlay').click();
  const paused=await d.getAttribute('data-time');await page.waitForTimeout(150);assert.equal(await d.getAttribute('data-time'),paused);
  const layout=await d.evaluate(el=>{const c=el.querySelector('.controls'),v=el.querySelector('.views');const y=v.getBoundingClientRect().y;c.scrollTop=0;const top=v.getBoundingClientRect().y;c.scrollTop=c.scrollHeight;return {before:top,after:v.getBoundingClientRect().y,scroll:c.scrollTop,overflow:c.scrollHeight-c.clientHeight,width:el.scrollWidth,client:el.clientWidth};});
  assert(Math.abs(layout.before-layout.after)<1,'3D viewport remains fixed while controls scroll');
  if(name==='mobile')assert(layout.overflow>0&&layout.scroll>0,'mobile controls scroll');
  assert(layout.width<=layout.client+1,'no horizontal overflow');
  await frame.locator('#aiClose').click();await d.waitFor({state:'detached'});
  await frame.locator('#aiCompare').click();await d.locator('canvas').waitFor();
  await page.evaluate(()=>window.allowed=false);await d.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: WebGL context, source data load, seek, two tracks, speed, play/pause, camera/hand controls, fixed viewport, access revocation');
  await page.close();
 }
}finally{await browser.close();}
