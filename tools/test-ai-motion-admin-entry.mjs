// Exercise the actual parent admin router with a test-only PIN digest.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const root='http://127.0.0.1:8765';
const html=await readFile('index.html','utf8');
const fixture=html.replace(/if\(hex==='[0-9a-f]{64}'\)/,"if(hex==='"+createHash('sha256').update('7319').digest('hex')+"')");
assert.notEqual(fixture,html);
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(u=>u.origin===root&&u.pathname==='/index.html',r=>r.fulfill({contentType:'text/html',body:fixture}));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
  await page.goto(root+'/index.html?motionV2=2#admin-world');
  await page.locator('#adminLoginView').waitFor();
  assert.equal(await page.locator('#adminWorldSlot iframe').count(),0);
  await page.locator('#adminPin').fill('7319');await page.locator('#adminSubmit').click();
  await page.locator('#adminWorldView').waitFor();
  const f=page.frameLocator('#adminWorldSlot iframe');await f.locator('#aiCompare').click();
  await f.locator('#aiMotionCompare[data-rendered="true"]').waitFor();
  await f.locator('#aiChoose:enabled').waitFor();
  await f.locator('#aiFile').setInputFiles('lab-evidence/unified/preview.jsonl');
  await f.locator('#aiMotionCompare[data-available="true"]').waitFor();
  await f.locator('#aiClose').click();await f.locator('#aiMotionCompare').waitFor({state:'detached'});
  await f.locator('#back').click();await page.locator('#adminTestsView').waitFor();
  await page.locator('#adminTestsView a[href*="motionV2=2"]').click();await f.locator('#aiCompare').waitFor();
  await f.locator('#aiCompare').click();await f.locator('#aiMotionCompare[data-rendered="true"]').waitFor();
  await page.evaluate(()=>location.hash='home');await page.locator('#homeView').waitFor();
  assert.equal(await page.locator('#adminWorldSlot iframe').count(),0);
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: actual admin route, test PIN, AI menu, private data load, back without repeated login, exit cleanup');
  await page.close();
 }
}finally{await browser.close();}
