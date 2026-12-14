import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const origin='http://127.0.0.1:8765',key=process.env.WITH_LENI_REVIEW_KEY;
assert.match(key??'',/^[A-Za-z0-9_-]{43}$/,'Set the private review key outside the repository');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const details=[];
try{
 for(const mobile of [true,false]){
  const page=await browser.newPage({viewport:mobile?{width:412,height:820}:{width:1120,height:780},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  if(process.env.DEBUG_LENI)page.on('console',m=>{if(['warning','error'].includes(m.type()))console.error(m.text().slice(0,360));});
  let assetCalls=0;
  page.on('request',r=>{if(/Leni-[AB]-review-v1\.bin/.test(r.url()))assetCalls++;});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
   const file=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
   return r.fulfill({contentType:'application/javascript',body:await fs.readFile('node_modules/three/'+file)});
  });
  await page.route(origin+'/__leni_test__',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe id="world" src="world/?admin=1&pmxVerify=1"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;window.withLeniReviewKey=w=>window.withWorldAccess(w)?window.__reviewKey:'';</script>`}));
  await page.addInitScript(k=>{window.__reviewKey=k;},key);
  await page.goto(origin+'/__leni_test__');
  const world=page.frameLocator('#world'),panel=world.locator('#localPmxPanel');
  await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click({timeout:120000});
  const rows=[];
  for(const [variant,label] of [['original','원본'],['A','부분구성'],['B','전체구성'],['original','원본']]){
   const b=panel.getByRole('button',{name:label,exact:true});
   await b.click({timeout:90000});
   if(process.env.DEBUG_LENI)console.error('clicked',label);
   try{await panel.locator('xpath=self::*[@data-leni-variant="'+variant+'"][@data-motion-state="대기"]').waitFor({timeout:process.env.DEBUG_LENI?18000:90000});}
   catch(e){throw Error(variant+': '+await panel.getByRole('status').textContent(),{cause:e});}
   assert.equal(await b.getAttribute('aria-pressed'),'true');
   assert.equal(await panel.getAttribute('data-motion-error'),null);
   if(rows.length===0){await panel.getByText('모자 숨기기',{exact:true}).click();}
   assert.match(await panel.getAttribute('data-hidden-parts'),/\bhat\b/);
   const box=await b.boundingBox();assert.ok(box.width>=44&&box.height>=44);
   rows.push({variant,label});
   if(variant==='B'){
    await panel.getByText('상의 숨기기',{exact:true}).click();await panel.getByText('하의 숨기기',{exact:true}).click();
    assert.equal(await panel.getAttribute('data-hidden-parts'),'hat,top,bottom');
    await panel.getByText('상의 숨기기',{exact:true}).click();await panel.getByText('하의 숨기기',{exact:true}).click();
   }
   if(process.env.LENI_SCREENSHOT_DIR&&rows.length<=3){
    await page.screenshot({path:process.env.LENI_SCREENSHOT_DIR+'/'+(mobile?'mobile':'desktop')+'-'+variant+'.png'});
   }
  }
  assert.equal(assetCalls,2,'Only explicitly chosen candidates fetched');
  assert.deepEqual(errors,[]);
  await page.goto(origin+'/world/');
  await page.locator('canvas').first().waitFor({state:'attached',timeout:90000});
  assert.equal(await page.getByRole('button',{name:'부분구성',exact:true}).count(),0);
  assert.equal(assetCalls,2);
  await page.goto(origin+'/#admin-world:leni:'+key);
  assert.equal(new URL(page.url()).hash,'#admin-world');
  assert.equal(await page.locator('#adminLoginForm').isVisible(),true);
  assert.equal(await page.evaluate(()=>window.withLeniReviewKey(window)), '');
  details.push({mobile,rows,releaseUnaffected:true,loginGate:true});
  await page.close();
 }
 console.log(JSON.stringify(details,null,2));
}finally{await browser.close();}
