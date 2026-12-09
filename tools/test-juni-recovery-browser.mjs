import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';await mkdir('artifacts/juni-recovery',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
try{for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
 await page.route(root+'/recovery-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script>window.allowed=true;window.withWorldAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe style="width:100%;height:95vh;border:0" src="/world/master-motion-v2-preview.html?admin=1&amp;panel=juni"></iframe>'}));
 await page.goto(root+'/recovery-fixture.html');const f=page.frameLocator('iframe'),d=f.locator('#shellDanceDialog');
 await f.locator('#shellDanceDialog[data-rendered="1"][data-mode="recovery"][data-model="JUNI V3 2E"]').waitFor({timeout:90000});
 assert.equal(await d.locator('#shellDanceSeek').getAttribute('max'),'17500');
 const layout=await d.evaluate(el=>{const stage=el.querySelector('#shellDanceStage'),controls=el.querySelector('#shellDanceControls'),transport=el.querySelector('#shellDanceTransport');const rect=n=>{const r=n.getBoundingClientRect();return [r.top,r.bottom,r.height];};const before=[rect(stage),rect(transport)];controls.scrollTop=controls.scrollHeight;const result={before,after:[rect(stage),rect(transport)],scroll:controls.scrollTop,dialogScroll:el.scrollTop,dialog:rect(el),controls:rect(controls),canvas:rect(stage.querySelector('canvas'))};controls.scrollTop=0;return result;});
 assert.deepEqual(layout.before,layout.after,'3D stage and playback controls must remain fixed while scrolling');
 assert.equal(layout.dialogScroll,0);assert(layout.before[0][0]>=layout.dialog[0]&&layout.before[0][1]<=layout.dialog[1]&&layout.canvas[2]>0,'stage visible inside dialog');assert(layout.before[1][1]<=layout.dialog[1]&&layout.controls[2]>0,'transport and controls visible');
 if(name==='mobile')assert(layout.scroll>0,'mobile controls must scroll independently');
 await d.locator('#shellDanceMode').selectOption('sourcepose');
 await d.locator('#shellDanceSeek').fill('4000');
 await f.locator('#shellDanceDialog[data-mode="sourcepose"][data-frame="480"]').waitFor();
 const src=await d.evaluate(el=>({...el.dataset}));assert(Number(src.sourceWeight)>.9);assert(Number(src.sourceArmErrorAfter)<Number(src.sourceArmErrorBefore));
 await page.screenshot({path:'artifacts/juni-recovery/'+name+'-sourcepose-4000.png'});
 await d.locator('#shellDanceMode').selectOption('palmturn');await f.locator('#shellDanceDialog[data-mode="palmturn"]').waitFor();
 for(const ms of [5250,7180,7530,7790,8010]){
  await d.locator('#shellDanceSeek').fill(String(ms));await f.locator('#shellDanceDialog[data-frame="'+Math.round(ms*.12)+'"]').waitFor();
  const a=await d.evaluate(el=>({...el.dataset}));assert.equal(a.angle,'0');
  if(ms===5250){assert(Number(a.palm)>.95);}
  else{assert(Math.abs(Number(a.pelvisYaw)+64)<2,'whole body turns to side');assert(Math.abs(Number(a.chestYaw)-Number(a.pelvisYaw))<15,'chest follows pelvis');assert(Math.abs(Number(a.headYaw)-Number(a.pelvisYaw))<20,'head follows pelvis');}
  await page.screenshot({path:'artifacts/juni-recovery/'+name+'-palmturn-'+ms+'.png'});
 }
 await d.locator('#shellDanceMode').selectOption('profileturn');
 for(const ms of [7180,7530,7900,8500,9000,10000,10800,11200]){
  await d.locator('#shellDanceSeek').fill(String(ms));await f.locator('#shellDanceDialog[data-mode="profileturn"][data-frame="'+Math.round(ms*.12)+'"]').waitFor();
  const a=await d.evaluate(el=>({...el.dataset}));
  if(ms>=7530&&ms<=10000)assert(Number(a.pelvisYaw)<0);
  if(ms===7900)assert.equal(a.wristRepair,'true');
  await page.screenshot({path:'artifacts/juni-recovery/'+name+'-profile-'+ms+'.png'});
 }
 await d.locator('#shellDanceMode').selectOption('wristturn');await f.locator('#shellDanceDialog[data-mode="wristturn"]').waitFor();
 await d.locator('#shellDanceSeek').fill('7900');await f.locator('#shellDanceDialog[data-frame="948"][data-wrist-repair="true"]').waitFor();
 const fit=Number(await d.getAttribute('data-camera-distance'));
 await d.locator('#shellDanceZoom').selectOption('left');await f.locator('#shellDanceDialog[data-zoom="left"]').waitFor();
 assert(Number(await d.getAttribute('data-camera-distance'))<fit*.3);
 await page.screenshot({path:'artifacts/juni-recovery/'+name+'-wrist-7900-close.png'});
 await d.locator('#shellDanceZoom').selectOption('large');await f.locator('#shellDanceDialog[data-zoom="large"]').waitFor();assert(Number(await d.getAttribute('data-camera-distance'))<fit);
 await page.screenshot({path:'artifacts/juni-recovery/'+name+'-wrist-7900-full.png'});
 await d.locator('#shellDanceZoom').selectOption('fit');await f.locator('#shellDanceDialog[data-zoom="fit"]').waitFor();
 await d.locator('#shellDanceMode').selectOption('recovery');await f.locator('#shellDanceDialog[data-mode="recovery"]').waitFor();
 await d.locator('#shellDanceSeek').fill('13850');await f.locator('#shellDanceDialog[data-frame="1662"]').waitFor();await page.screenshot({path:'artifacts/juni-recovery/'+name+'-floor.png'});
 await d.locator('#shellDanceSeek').fill('17500');await f.locator('#shellDanceDialog[data-frame="2100"]').waitFor();
 await d.locator('#shellDanceMode').selectOption('v4floor');await f.locator('#shellDanceDialog[data-mode="v4floor"]').waitFor();
 await d.locator('#shellDanceMode').selectOption('recovery');await f.locator('#shellDanceDialog[data-mode="recovery"]').waitFor();
 await d.getByRole('button',{name:'처음부터 재생',exact:true}).click();await f.locator('#shellDanceDialog[data-audio="media"]').waitFor({timeout:20000});
 await page.waitForTimeout(1500);const snap=await d.evaluate(el=>({t:Number(el.dataset.time),a:Number(el.dataset.audioTime),live:el.querySelector('audio').currentTime,paused:el.querySelector('audio').paused}));
 assert(snap.t>.2&&Math.abs(snap.t-snap.a)<.04&&!snap.paused);assert.equal(await d.getAttribute('data-audio-source'),'original-blob');
 await d.getByRole('button',{name:'일시정지',exact:true}).click();await d.locator('#shellDanceSeek').fill('6870');await d.locator('#shellDanceSpeed').selectOption('0.5');await d.getByRole('button',{name:'이어서 재생',exact:true}).click();
 await f.locator('#shellDanceDialog[data-audio="media"][data-audio-rate="0.5"]').waitFor();await page.waitForTimeout(500);
 const state=await d.evaluate(el=>({...el.dataset}));assert(Number(state.cpuP95)<100,'baked playback CPU budget');console.log('ADMIN RECOVERY '+name+' '+JSON.stringify(state));
 await page.evaluate(()=>window.allowed=false);await d.waitFor({state:'detached'});assert.deepEqual(errors,[]);await page.close();
}}finally{await browser.close();}
