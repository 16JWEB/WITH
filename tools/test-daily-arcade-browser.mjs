import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/daily-test'){
   const admin=u.searchParams.has('admin');
   res.setHeader('Content-Type',types['.html']);return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.world.portal-spellbook.v1","learned");f.src="/world/?engine=1&map=christmas&house=east-north'+(admin?'&admin=1':'')+'";</script>');
  }
  const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));
  let body=await fs.readFile(file);
  if(file===path.join(root,'world','index.html')){
   // Only the local QA copy exposes fixture movement and the isolated browser wallet.
   const needle=' function tryArcadeTap(e){';const text=body.toString('utf8');assert.ok(text.includes(needle));
   body=text.replace(needle,` window.__dailyQ={diagnostic(){return {houseId,isGameHouse,adminWorld,access:worldAccess(),arcades:allArcades.map(c=>c?.kind??null),url:location.href};},near(i){const c=allArcades[i];if(!c)return false;player.position.set(c.front.x,0,c.front.z);heading=c.front.heading;player.rotation.y=heading;return true;},async settle(id,mode,correct,attempted){return withCoinWallet.settleGamePlay('word-catch',id,mode,{correct,attempted});},async balance(){return (await withCoinWallet.refresh()).balance;},async profile(){const {createPlayerProfileStore}=await import('./player-profile.mjs');return createPlayerProfileStore({storage:()=>localStorage,admin:adminWorld}).read();}};\n${needle}`);
  }
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(body);
 }catch{res.statusCode=404;res.end();}
});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors']});
 const publicRun=process.argv.includes('--public'),mobile=process.argv.includes('--mobile');
 const page=await browser.newPage({viewport:mobile?{width:400,height:785}:{width:1200,height:850},hasTouch:mobile,isMobile:mobile});
 if(process.env.THREE_PATH)await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});}catch{}}return r.abort();});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='warning'&&/arcade|cabinets|UI unavailable/i.test(m.text()))console.log(m.text());});
 await page.goto(origin+'/daily-test'+(publicRun?'':'?admin'),{waitUntil:'domcontentloaded'});
 const frame=page.frameLocator('iframe'),map=frame.locator('#withWorldMap');await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:60000});assert.equal(await frame.locator('#worldVersionNumber').textContent(),publicRun?WORLD_VERSION.release:WORLD_VERSION.admin);
 const gameFrame=page.frames().find(f=>f.url().includes('/world/?engine'));
 for(const [i,id] of ['abcArcadeDialog','wordCatchDialog','wordAlchemistDialog','wordMatchingDialog'].entries()){
  assert.equal(await gameFrame.evaluate(i=>window.__dailyQ.near(i),i),true,JSON.stringify(await gameFrame.evaluate(()=>window.__dailyQ.diagnostic())));
  const action=frame.locator(mobile?'#touchInteract':'#arcadeAction');await action.waitFor({state:'visible',timeout:10000});await action.click();
  const d=frame.locator('#'+id);await d.waitFor({state:'visible',timeout:15000});const label=d.locator('p[role=status]').filter({hasText:'일일 퀘스트'}).first();await label.waitFor({state:'visible'});assert.match(await label.textContent(),/정확도 10% 이상/);console.log(id,await label.textContent());
  await d.locator(i===0?'[data-return]':'[data-close]').click();await d.waitFor({state:'hidden'});
 }
 // Leave the game-house for the main outdoor world map, retaining the isolated browser wallet.
 await gameFrame.goto(origin+'/world/?engine=1&map=christmas'+(publicRun?'':'&admin=1'),{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:60000});
 const before=await gameFrame.evaluate(()=>window.__dailyQ.balance()),beforeExp=(await gameFrame.evaluate(()=>window.__dailyQ.profile())).totalExp;
 async function showCount(count){const toggle=frame.locator('#worldMapToggle');if(!await toggle.isVisible())await frame.locator('#worldMenuToggle').click();await toggle.click();await map.locator('.wm-quest-toggle').click();const item=map.locator('.wm-quest-item').filter({hasText:'일일 · 워드 캐치'});await item.waitFor({state:'visible',timeout:15000});await item.locator(`progress[value="${count}"]`).waitFor({state:'visible',timeout:10000});const body=await item.textContent();if(count<3)assert.match(body,/정확도 10% 이상/);else assert.match(body,/200 EXP \+ 200 위드코인 지급 완료/);console.log('Map daily count',count,body);await map.locator('[data-close]').click();}
 async function seed(id,mode,c,a){const r=await gameFrame.evaluate(([id,mode,c,a])=>window.__dailyQ.settle(id,mode,c,a),[id,mode,c,a]);assert.equal(r.ok,true);return r;}
 assert.equal((await seed('nine','normal',9,100)).growth.qualifiesDaily,false);await showCount(0);
 assert.equal((await seed('ten','normal',10,100)).growth.qualifiesDaily,true);await showCount(1);
 assert.equal((await seed('fifty','hard',50,100)).growth.qualifiesDaily,true);await showCount(2);
 assert.equal((await seed('practice','practice',50,100)).growth,null);await showCount(2);
 assert.equal((await seed('hell','hell',1,10)).growth.qualifiesDaily,true);await showCount(3);
 assert.equal(await gameFrame.evaluate(()=>window.__dailyQ.balance()),before+200);assert.equal((await gameFrame.evaluate(()=>window.__dailyQ.profile())).totalExp,beforeExp+200);
 assert.equal((await seed('hell','hell',1,10)).duplicate,true);await showCount(3);assert.equal(await gameFrame.evaluate(()=>window.__dailyQ.balance()),before+200);assert.equal((await gameFrame.evaluate(()=>window.__dailyQ.profile())).totalExp,beforeExp+200);
 assert.deepEqual(errors,[]);console.log('Actual world + all four game dialogs:',publicRun?'public':'admin',mobile?'mobile':'PC','9% fail, 10%/50% pass, practice excluded, 3+200 coin/EXP, duplicate receipt safe');
}finally{await browser?.close();server.closeAllConnections();server.close();}
