import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';
await mkdir('artifacts/usagi-stage5',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
 const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGL|GL_INVALID|shader/i.test(m.text()))errors.push(m.text());});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',r=>r.fulfill({path:'node_modules/three/'+r.request().url().split('three@0.170.0/')[1],contentType:'text/javascript'}));
 await page.route(root+'/usagi-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script>window.allowed=true;window.withRigAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe style="width:100%;height:95vh;border:0" src="/world/rig-test.html"></iframe>'}));
 await page.goto(root+'/usagi-fixture.html');const f=page.frameLocator('iframe');
 await f.locator('#stage[data-rendered="1"]').waitFor({timeout:90000});
 await f.locator('#motionV2').click();await f.locator('#stage[data-mode="motion"]').waitFor();
 await page.screenshot({path:'artifacts/usagi-stage5/'+name+'-elastic.png'});
 await f.locator('#handV2').click();await f.locator('#stage[data-mode="hands"]').waitFor();
 for(const [left,right] of [['open','open'],['ok','point'],['cross','ok'],['neutral','open'],['neutral','neutral']]){
  await f.locator('#leftHand').selectOption(left);await f.locator('#rightHand').selectOption(right);
  const wanted=[left,right].map(n=>n==='neutral'?'0.0000':'1.0000').join(',');
  await f.locator('#stage[data-hand-amounts="'+wanted+'"]').waitFor({timeout:30000});
  await page.screenshot({path:'artifacts/usagi-stage5/'+name+'-'+left+'-'+right+'.png'});
 }
 await f.locator('#v3').click();await f.locator('#stage[data-mode="v3"][data-hand-amounts="0.0000,0.0000"]').waitFor();
 await f.locator('#retargetV2').click();await f.locator('#stage[data-mode="retarget"]').waitFor({timeout:90000});await page.waitForTimeout(1200);assert.ok(Number(await f.locator('#stage').getAttribute('data-retarget-time'))>0);await page.screenshot({path:'artifacts/usagi-stage5/'+name+'-retarget.png'});await f.locator('#v3').click();await f.locator('#stage[data-mode="v3"][data-hand-amounts="0.0000,0.0000"]').waitFor();await f.locator('#firestarterV2').click();await f.locator('#stage[data-mode="firestarter"]').waitFor();await f.locator('#fireAudio').evaluate(a=>new Promise((resolve,reject)=>{if(a.readyState>=2)resolve();else{a.addEventListener('loadeddata',resolve,{once:true});a.addEventListener('error',()=>reject(Error('original AAC failed')),{once:true});}}));await f.locator('#firePlay').click();await f.locator('#stage[data-audio-playing="true"]').waitFor({timeout:20000});await page.waitForTimeout(900);let snap=await f.locator('#stage').evaluate(el=>({t:Number(el.dataset.fireTime),a:Number(el.dataset.audioTime)}));assert.ok(snap.t>.25&&Math.abs(snap.t-snap.a)<.025);await f.locator('#firePause').click();for(const n of [48,115,194,260,350,370,419,439,480]){await f.locator('#fireSeek').fill(String(n));await page.waitForTimeout(150);await page.screenshot({path:'artifacts/usagi-stage5/'+name+'-fire-'+n+'.png'});}await f.locator('#v3').click();await f.locator('#stage[data-mode="v3"]').waitFor();assert.ok(await f.locator('#fireAudio').evaluate(a=>a.paused));await f.locator('#arrestV2').click();await f.locator('#stage[data-mode="arrest"][data-arrest-source="gesture-study"]').waitFor();for(const [n,wanted] of [[60,"1.0000,1.0000"],[120,"1.0000,1.0000"],[300,"0.0000,0.0000"]]){await f.locator('#arrestSeek').fill(String(n));await f.locator('#stage[data-hand-amounts="'+wanted+'"]').waitFor();await page.screenshot({path:'artifacts/usagi-stage5/'+name+'-arrest-study-'+n+'.png'});}await f.locator('#arrestFile').setInputFiles({name:'partial.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({status:'partial_1c4_screen_space_evidence'}))});await f.locator('#arrestInfo').filter({hasText:'M3 전신 3D 안무 검수 데이터가 필요합니다'}).waitFor();await f.locator('#v3').click();await f.locator('#stage[data-mode="v3"]').waitFor();assert.deepEqual(errors,[]);console.log(name+' actual WebGL render: elastic, independent hand gestures, neutral restoration PASS');await page.close();
}}finally{await browser.close();}
