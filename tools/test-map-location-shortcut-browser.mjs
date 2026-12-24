
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/location-test'){
   const admin=u.searchParams.has('admin'),map=u.searchParams.get('map')==='christmas'?'christmas':'meadow';
   res.setHeader('Content-Type',types['.html']);return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.world.portal-spellbook.v1","learned");f.src="/world/?engine=1&map='+map+(admin?'&admin=1':'')+'";</script>');
  }
  const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors']});
 for(const mobile of [false,true])for(const admin of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:400,height:785}:{width:1200,height:850},hasTouch:mobile,isMobile:mobile});
  try{
  if(process.env.THREE_PATH)await context.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});}catch{}}return r.abort();});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const map of ['meadow','christmas']){
   await page.goto(origin+'/location-test?map='+map+(admin?'&admin=1':''),{waitUntil:'domcontentloaded'});
   const frame=page.frameLocator('iframe');await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:90000});const game=page.frames().find(f=>f.url().includes('/world/?engine'));assert(game);
   const label=frame.locator('#worldLocationMapToggle'),menu=frame.locator('#worldMapToggle'),dialog=frame.locator('#withWorldMap'),current=dialog.locator('[data-map="'+map+'"]');
   assert.match(await label.textContent(),map==='meadow'?/바람의 정원/:/크리스마스/);assert.equal(await label.getAttribute('aria-controls'),'withWorldMap');assert.equal(await label.getAttribute('aria-expanded'),'false');
   const click=async l=>mobile?l.tap():l.click();
   async function opened(){await dialog.waitFor({state:'visible'});assert.equal(await current.getAttribute('aria-pressed'),'true');assert.equal(await label.getAttribute('aria-expanded'),'true');assert.equal(await menu.getAttribute('aria-expanded'),'true');await dialog.locator('.wm-player-pulse').waitFor({state:'attached',timeout:30000});}
   async function closed(){await dialog.waitFor({state:'hidden'});await frame.locator('#worldLocationMapToggle[aria-expanded=false]').waitFor({state:'attached'});await frame.locator('#worldMapToggle[aria-expanded=false]').waitFor({state:'attached'});}
   await click(label);await opened();await click(dialog.locator('[data-map="'+(map==='meadow'?'christmas':'meadow')+'"]'));assert.equal(await current.getAttribute('aria-pressed'),'false');await click(dialog.locator('[data-close]'));await closed();
   await click(label);await opened();await click(dialog.locator('[data-close]'));await closed();
   if(!mobile){await label.focus();await label.press('Enter');await opened();await click(dialog.locator('[data-close]'));await closed();await label.focus();await label.press('Space');await opened();await click(dialog.locator('[data-close]'));await closed();}
   await click(frame.locator('#worldMenuToggle'));await click(menu);await opened();await click(dialog.locator('[data-close]'));await closed();
   if(admin){const fast=frame.locator('#hud button[aria-controls="adminFastTravel"]');await click(fast);await frame.locator('#adminFastTravel').waitFor({state:'visible'});assert.equal(await dialog.isVisible(),false);await frame.locator('#adminFastTravel button').first().click();}
   await game.evaluate(()=>{const d=document.createElement('dialog');d.id='fixtureModal';document.body.append(d);d.showModal();document.getElementById('worldLocationMapToggle').click();});assert.equal(await dialog.isVisible(),false);await game.evaluate(()=>document.getElementById('fixtureModal').close());
   await game.evaluate(()=>{const loading=document.getElementById('loading');loading.hidden=false;document.getElementById('worldLocationMapToggle').click();loading.hidden=true;});assert.equal(await dialog.isVisible(),false);
   console.log(map,admin?'test':'official',mobile?'mobile':'desktop','actual location / current pin / close-reopen / menu / modal guards passed');
  }
  assert.deepEqual(errors,[]);
  }finally{await context.close();}
 }
}finally{await browser?.close();server.closeAllConnections();server.close();}
