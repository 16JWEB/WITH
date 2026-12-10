import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('browser:',m.text());});page.on('requestfailed',r=>console.log('request failed',r.url(),r.failure()));
 // Use the pinned package locally, avoiding external CDN outages in CI.
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{
  const relative=new URL(route.request().url()).pathname.split('/three@0.170.0/')[1];
  await route.fulfill({path:'node_modules/three/'+relative,contentType:'application/javascript'});
 });
 await page.goto('http://127.0.0.1:8765/world/royal-usagi-preview.html');
 await mkdir('royal-evidence',{recursive:true});
 try{await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('대기'),{},{timeout:30000});}catch(e){console.log('status:',await page.locator('#status').textContent(),errors);await page.screenshot({path:'royal-evidence/error.png'});throw e;}
 await mkdir('royal-evidence',{recursive:true});
 await page.screenshot({path:'royal-evidence/01-full.png'});
 await page.locator('#robe').uncheck();await page.locator('#skip').click();
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('얼굴 부채질'),{},{timeout:10000});
 await page.screenshot({path:'royal-evidence/02-fan-only.png'});
 await page.locator('#move').click();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('취소'));
 await page.locator('#equip').uncheck();await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('미착용'));
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
