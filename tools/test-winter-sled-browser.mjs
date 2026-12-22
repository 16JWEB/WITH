import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd();
const css='html,body,iframe{margin:0;width:100%;height:100%;border:0}';
const server=createServer(async (req,res)=>{
 try {
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/sled-test'){
   const admin=u.searchParams.has('admin');
   const pos={version:1,map:'christmas',house:null,position:{x:u.searchParams.has('old')?-72:-50.5,z:-54,heading:Math.PI},camera:{yaw:Math.PI,pitch:.28,distance:6}};
   res.setHeader('Content-Type','text/html');
   res.end('<meta charset="utf-8"><style>'+css+'</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.admin.world.test-character.v1",'+JSON.stringify(process.env.SLED_CHARACTER||'usagi')+');localStorage.setItem("WITH.'+(admin?'admin.':'')+'world.checkpoint.v1",'+JSON.stringify(JSON.stringify(pos))+');f.src="/world/?engine=1&map=christmas&sledVerify=1'+(admin?'&admin=1':'')+'"</script>');return;
  }
  const name=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
  assert.ok(name.startsWith(root+path.sep));
  const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[path.extname(name)]||'application/octet-stream';
  const data=await fs.readFile(name);res.setHeader('Content-Type',type);res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors']});
 const mobile=process.argv.includes('--mobile'),quick=process.argv.includes('--quick');
 const page=await browser.newPage({viewport:mobile?{width:400,height:785}:{width:1000,height:720},hasTouch:mobile,isMobile:mobile});const errors=[];
 if(process.env.THREE_PATH)await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});}catch{}}return r.abort();});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.text().includes('Winter sled'))console.error(m.text());});
 await page.goto(origin+'/sled-test?admin',{waitUntil:'domcontentloaded'});
 const frame=page.frameLocator('iframe'),start=frame.locator('#winterSledStart'),dlg=frame.locator('#with-winter-sled');
 await start.waitFor({state:'visible',timeout:55000});console.log('Station visible');if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-base.png':'sled-pc-base.png')});await start.click();
 await dlg.locator('[data-action]').click();await page.waitForTimeout(3000);
 const y=Number(await frame.locator('#stage').getAttribute('data-sled-y')),z=Number(await frame.locator('#stage').getAttribute('data-sled-z'));
 assert.ok(y>.2&&z< -58,'World ride must actually rise and travel north');assert.equal(await dlg.locator('canvas').isVisible(),false,'No 2D screen over the real ascent');console.log('Ascent',y,z);if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-ascent.png':'sled-pc-ascent.png')});
 await dlg.getByRole('button',{name:'내려가기',exact:true}).waitFor({timeout:24000});
 await frame.locator('#stage[data-sled-disembark="1"]').waitFor({state:'attached',timeout:15000});assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-y'))>7,'Summit rise');assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-disembark'))>.99,'Passenger disembarked');assert.ok(Math.abs(Number(await frame.locator('#stage').getAttribute('data-sled-player-z'))+80.8)<.2,'Passenger on summit landing');console.log('Summit passed');if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-summit.png':'sled-pc-summit.png')});
 await dlg.locator('[data-action]').click();
 await frame.locator('#stage[data-sled-run-time]').waitFor({state:'attached'});
 assert.equal(await dlg.locator('canvas').count(),0,'No fake 2D gameplay canvas');
 await page.waitForTimeout(1300);
 const firstY=Number(await frame.locator('#stage').getAttribute('data-sled-run-y')),firstZ=Number(await frame.locator('#stage').getAttribute('data-sled-run-z'));
 if(mobile){
  const left=dlg.locator('[data-left]'),b=await left.boundingBox();assert.ok(b.y>500&&b.x<100,'Touch steering button at bottom');
  const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await page.waitForTimeout(800);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{await page.keyboard.down('ArrowLeft');await page.waitForTimeout(800);await page.keyboard.up('ArrowLeft');}
 await page.waitForTimeout(2500);
 const laterY=Number(await frame.locator('#stage').getAttribute('data-sled-run-y')),laterZ=Number(await frame.locator('#stage').getAttribute('data-sled-run-z'));
 const lane=Number(await frame.locator('#stage').getAttribute('data-sled-lane'));
 assert.ok(laterZ>firstZ+.4&&laterY<firstY+.02,'Rider physically travels downhill');
 assert.ok(lane<-.25,'Steering actually moves rider');
 assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-course-length'))>45,'Full course length');assert.equal(await frame.locator('#stage').getAttribute('data-sled-coin-face'),'true','Original WITH COIN face rasterized');assert.equal(await frame.locator('#stage').getAttribute('data-sled-coin-total'),'60');if(process.env.SLED_CHARACTER)assert.equal(await frame.locator('#stage').getAttribute('data-sled-rider'),process.env.SLED_CHARACTER);
 console.log('Actual downhill',firstY,firstZ,laterY,laterZ,lane);
 if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-run.png':'sled-pc-run.png')});
 await dlg.locator('[data-exit]').click();
 await start.waitFor({state:'visible'});assert.equal(await dlg.isVisible(),false);
 if(!quick){await start.click();await dlg.locator('[data-action]').click();await dlg.getByRole('button',{name:'내려가기',exact:true}).click({timeout:24000});
 await dlg.getByRole('button',{name:'다시 타기',exact:true}).waitFor({timeout:65000});await page.waitForTimeout(1000);assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-run-y'))<.15,'Finish on the real ground');
 assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-coin-count'))>=0);
 await dlg.locator('[data-exit]').click();await dlg.waitFor({state:'hidden'});
 await page.waitForTimeout(400);
 const checkpoint=await page.evaluate(()=>JSON.parse(localStorage.getItem('WITH.admin.world.checkpoint.v1')));
 assert.ok(Math.hypot(checkpoint.position.x+94,checkpoint.position.z+44.5)<1.5,'Completed rider exits on the real bottom landing');
 console.log('Finished checkpoint',checkpoint.position); }
 const walletCheck=await page.frames().find(f=>f.url().includes('/world/')).evaluate(async()=>{const {createAdminWallet,createWorldWallet}=await import('/world/with-coin.js');const a=createAdminWallet({canAccess:()=>true}),p=createWorldWallet({canAccess:()=>true});try{const op={source:'sled',id:'sled-cap-fixture',amount:60};const awarded=await a.earn(op),duplicate=await a.earn(op),tooMany=await a.earn({...op,id:'sled-cap-invalid',amount:61}),guest=await p.earn(op);return {awarded,duplicate,tooMany,guest};}finally{a.dispose();p.dispose();}});
 assert.ok(walletCheck.awarded.ok);assert.equal(walletCheck.duplicate.duplicate,true);assert.equal(walletCheck.duplicate.balance,walletCheck.awarded.balance);assert.equal(walletCheck.tooMany.ok,false);assert.equal(walletCheck.guest.ok,false);
 await page.goto(origin+'/sled-test?admin&old',{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});await start.waitFor({state:'attached'});assert.equal(await start.isVisible(),false);
 await page.goto(origin+'/sled-test',{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});assert.equal(await start.count(),0);
 assert.deepEqual(errors,[]);
 console.log('Local test-world integration: station → gondola → summit → keyboard sled, abort, finish, retry; public world has no sled.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
