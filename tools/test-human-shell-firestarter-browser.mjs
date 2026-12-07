import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';
await mkdir('artifacts/human-dance',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}],['landscape',{width:844,height:390}]]){
  const page=await browser.newPage({viewport,isMobile:name!=='desktop',hasTouch:name!=='desktop'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
  await page.route(root+'/dance-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script>window.allowed=true;window.withWorldAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe style="width:100%;height:95vh;border:0" src="/world/master-motion-v2-preview.html?admin=1"></iframe>'}));
  const audioResponse=page.waitForResponse(r=>r.url().endsWith('/FIRESTARTER_16s.m4a')&&r.ok(),{timeout:90000});
  await page.goto(root+'/dance-fixture.html');
  const f=page.frameLocator('iframe'),d=f.locator('#humanShellFirestarterDialog');
  await f.locator('#humanDance').click();await f.locator('#humanShellFirestarterDialog[data-rendered="1"]').waitFor({timeout:90000});
  await d.getByRole('button',{name:'처음부터 재생',exact:true}).click();
  await audioResponse;
  await f.locator('#humanShellFirestarterDialog[data-audio="playing"]').waitFor({timeout:30000});
  await page.waitForTimeout(1200);
  assert.ok(Number(await d.getAttribute('data-time'))>.15,'audio time advances');
  await d.getByRole('button',{name:'일시정지',exact:true}).click();await f.locator('#humanShellFirestarterDialog[data-audio="paused"]').waitFor();
  const t=Number(await d.getAttribute('data-time'));await page.waitForTimeout(350);assert.equal(Number(await d.getAttribute('data-time')),t);
  await d.locator('#humanDanceSeek').evaluate(el=>{el.value='240';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await f.locator('#humanShellFirestarterDialog[data-time="8"]').waitFor();
  await d.locator('#humanDanceOrbit').evaluate(el=>{el.value='90';el.dispatchEvent(new Event('input',{bubbles:true}));});
  await d.locator('select').first().selectOption('v2');await f.locator('#humanShellFirestarterDialog[data-mode="v2"]').waitFor();
  await d.locator('select').first().selectOption('next');await f.locator('#humanShellFirestarterDialog[data-mode="next"]').waitFor();
  await page.screenshot({path:'artifacts/human-dance/'+name+'.png'});
  await page.evaluate(()=>window.allowed=false);await d.waitFor({state:'detached'});assert.deepEqual(errors,[]);await page.close();console.log(name+' playback, seek, pause, comparison and access cleanup passed');
 }
}finally{await browser.close();}
