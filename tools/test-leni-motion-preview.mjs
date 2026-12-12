import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await fs.mkdir('leni-preview-evidence',{recursive:true});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['portrait',{width:390,height:844}],['landscape',{width:844,height:390}]]){
 const context=await browser.newContext({viewport,hasTouch:name!=='desktop',isMobile:name!=='desktop'});
 const errors=[],page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}});
 await context.route(origin+'/__leni_review__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="review"></iframe><script>window.withWorldAccess=w=>document.querySelector("iframe").contentWindow===w;document.querySelector("iframe").src="/world/leni-motion-preview.html?admin=1&hub=1";</script>'}));
 await page.goto(origin+'/__leni_review__');const f=page.frameLocator('#review'),stage=f.locator('#stage');
 const waitReady=async()=>{try{await f.locator('#stage[data-ready="true"],#status:text-matches("레니 모션 준비 실패")').first().waitFor({timeout:60000});assert.equal(await stage.getAttribute('data-ready'),'true',await f.locator('#status').textContent());}catch(e){console.log(name+' status '+await f.locator('#status').textContent().catch(()=>'(unavailable)'),JSON.stringify(errors));await page.screenshot({path:'leni-preview-evidence/'+name+'-failure.png'}).catch(()=>{});throw e;}};

 await waitReady();assert.equal(await stage.getAttribute('data-character'),'leni');
 assert(await f.locator('canvas').isVisible());
 assert(Number(await f.locator('#seek').getAttribute('max'))>15);
 await f.locator('#seek').fill('5');assert.equal(Number(await f.locator('#seek').inputValue()),5);
 await f.locator('#side').click();await page.screenshot({path:'leni-preview-evidence/'+name+'-firestarter.png'});
 await f.locator('#dance').selectOption('arrest');
 await waitReady();
 assert(Number(await f.locator('#seek').getAttribute('max'))>41);
 await f.locator('#seek').fill('22');assert.equal(Number(await f.locator('#seek').inputValue()),22);
 await f.locator('#front').click();await page.screenshot({path:'leni-preview-evidence/'+name+'-arrest.png'});
 assert.deepEqual(errors,[]);console.log(name+' actual Leni PMX both motions ready; seek and camera passed');await context.close();
 }
 const page=await browser.newPage();await page.goto(origin+'/world/leni-motion-preview.html?admin=1');await page.waitForURL('**/index.html#admin');await page.close();
}finally{await browser.close();}
