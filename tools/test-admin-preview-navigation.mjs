import {chromium} from 'playwright';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
const root='http://127.0.0.1:8765',html=await readFile('index.html','utf8'),fixture=html.replace(/if\(hex==='[0-9a-f]{64}'\)/,"if(hex==='"+createHash('sha256').update('7319').digest('hex')+"')");assert.notEqual(fixture,html);
const browser=await chromium.launch({headless:true});try{for(const [name,viewport] of [['desktop',{width:1280,height:800}],['portrait',{width:390,height:844}],['landscape',{width:844,height:390}]]){
const page=await browser.newPage({viewport,isMobile:name!=='desktop',hasTouch:name!=='desktop'}),errors=[];page.on('pageerror',e=>errors.push(e.message));let loads=0;
await page.route(u=>u.origin===root&&u.pathname==='/index.html',r=>{loads++;return r.fulfill({contentType:'text/html',body:fixture});});
await page.route(u=>u.origin===root&&u.pathname.startsWith('/world/'),r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html',body:'<!doctype html><p>world fixture</p>'}):r.continue());
const login=page.locator('#adminLoginView'),admin=page.locator('#adminView');
const unlock=async()=>{await login.waitFor();await page.locator('#adminPin').fill('7319');await page.locator('#adminSubmit').click();};
await page.goto(root+'/index.html#admin');await login.waitFor();await page.locator('#adminPin').fill('0000');await page.locator('#adminSubmit').click();await page.waitForFunction(()=>document.querySelector('#adminError').textContent.includes('일치하지'));await unlock();await admin.waitFor();
assert.deepEqual(await admin.locator('a.menu-card').evaluateAll(a=>a.map(x=>x.getAttribute('href'))),['#admin-world','#admin-abc']);
assert.equal(await page.locator('#adminMotionView,#adminRigView,#motionDance').count(),0);
await admin.locator('#normalAdminWorldLink').click();await page.locator('#adminWorldView').waitFor();
assert(await page.locator('#adminWorldSlot iframe').evaluate(e=>new URL(e.src).pathname.endsWith('/world/')));
assert(await page.evaluate(()=>window.withWorldAccess(document.querySelector('#adminWorldSlot iframe').contentWindow)));assert.equal(await page.evaluate(()=>window.withWorldAccess(window)),false);
await page.evaluate(()=>location.hash='admin');await admin.waitFor();assert.equal(await page.locator('#adminWorldSlot iframe').count(),0);assert.equal(loads,1);
await admin.locator('[data-admin-lock]').click();await login.waitFor();assert.equal(await page.evaluate(()=>window.withWorldAccess(window)),false);
for(const legacy of ['?arrestPreview=1#admin-world','?fsPreview=14#admin-world','?bdPreview=13#admin-world','?motionV2=2&motionPanel=lab#admin-world','?legacyTest=motion#admin-motion','?legacyTest=rig#admin-rig']){await page.goto(root+'/index.html'+legacy);await unlock();await page.locator('#adminWorldView').waitFor();assert(await page.locator('#adminWorldSlot iframe').evaluate(e=>new URL(e.src).pathname.endsWith('/world/')));assert.equal(new URL(page.url()).hash,'#admin-world');}
assert.deepEqual(errors,[]);console.log(name+' reduced admin menu, PIN gate, native world and legacy links passed');await page.close();
}}finally{await browser.close();}
