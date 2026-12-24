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
   body=text.replace(needle,` window.__dailyQ={diagnostic(){return {houseId,isGameHouse,adminWorld,access:worldAccess(),arcades:allArcades.map(c=>c?.kind??null),url:location.href};},near(i){const c=allArcades[i];if(!c)return false;player.position.set(c.front.x,0,c.front.z);heading=c.front.heading;player.rotation.y=heading;return true;},async settle(id,mode,correct,attempted){return withCoinWallet.settleGamePlay('word-catch',id,mode,{correct,attempted});},async balance(){return (await withCoinWallet.refresh()).balance;},async plays(game){return withCoinWallet.readGamePlay(game);},async results(){return withCoinWallet.readGameResults();},async profile(){const {createPlayerProfileStore}=await import('./player-profile.mjs');return createPlayerProfileStore({storage:()=>localStorage,admin:adminWorld}).read();}};\n${needle}`);
  }

  // Drive actual UI round engines deterministically; settlement, wallet, rendering remain production code.
  const base=path.basename(file);
  const fixture={
   'abc.html':['async function settleArcadeReward(score){','window.__settleArcadeReward=async score=>{await settleArcadeReward(score);state="finished";arcCall("withArcadeState",false,"finished");};'],
   'word-catch-ui.js':[" async function finish(){",` window.__payoutCatch=()=>{if(phase!=='playing')throw Error('catch not playing');for(let t=0;t<=63&&!round.state.done;t+=.1){round.advance(t);for(const c of [...round.state.active])round.type(c.word.answer);}return finish();};\n`],
   'word-alchemist-ui.js':[" async function finish(aborted){",` window.__payoutAlchemy=()=>{if(phase!=='play')throw Error('alchemy not playing');for(let k=0;k<100&&round.current&&round.reward()<MODES[mode].cap;k++){const c=round.current,words=c.q.en.normalize('NFKC').replace(/[.!?,]/g,'').trim().split(/\\s+/),ids=[];for(const i of c.positions){const tile=c.tiles.find(t=>t.word.toLowerCase()===words[i].toLowerCase()&&!ids.includes(t.id));if(!tile)throw Error('fixture puzzle word');ids.push(tile.id);}if(!round.submit(ids).ok)throw Error('fixture puzzle');}return finish(false);};\n`],
   'word-matching-ui.js':[" function finish(aborted){",` window.__payoutMatching=()=>{if(phase!=='play')throw Error('matching not playing');for(let p=0;p<100;p++){for(const w of round.board.words)if(!round.board.matched.has(w.id))round.match(w.id,w.id);const s=round.state;if(rewardFor(runMode,s.score,true,s.best,s.feverHits,s.pages)>=MODES[runMode].cap)break;round.next();}return finish(false);};\n`]
  }[base];
  if(fixture){const text=body.toString('utf8');assert(text.includes(fixture[0]));body=text.replace(fixture[0],fixture[1]+fixture[0]);}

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

 const caps=[[90,124,169],[338,703,1125],[439,914,1463],[338,703,1013]];
 for(const [i,id] of ['abcArcadeDialog','wordCatchDialog','wordAlchemistDialog','wordMatchingDialog'].entries()){
  assert.equal(await gameFrame.evaluate(i=>window.__dailyQ.near(i),i),true,JSON.stringify(await gameFrame.evaluate(()=>window.__dailyQ.diagnostic())));
  const action=frame.locator(mobile?'#touchInteract':'#arcadeAction');await action.waitFor({state:'visible',timeout:10000});await action.click();
  const d=frame.locator('#'+id);await d.waitFor({state:'visible',timeout:15000});
  const buttons=['normal','hard','hell'].map(m=>d.locator(i===1?`[data-mode] button[data-value="${m}"]`:`button[data-mode="${m}"]`));
  for(let k=0;k<3;k++){const b=buttons[k];assert.match(await b.textContent(),new RegExp(String(caps[i][k])));if(i!==0){await b.click();assert.match(await d.locator('[data-reward-guide]').textContent(),new RegExp(String(caps[i][k])));}}

  if(i===0){
   const tally=await gameFrame.evaluate(()=>window.__dailyQ.plays('drop-the-beat')),start=await gameFrame.evaluate(()=>window.__dailyQ.balance());
   for(const [mode,hits,misses,best,fever,amount] of [['normal',0,26,0,0,0],['practice',26,0,26,14,5]]){
    await d.locator('button[data-mode="'+mode+'"]').click();const f=d.frameLocator('iframe');await f.locator('#start').waitFor({state:'visible',timeout:30000});await f.locator('#start').click();
    const child=page.frames().find(x=>x.url().includes('/games/test/abc.html'));
    const prior=await gameFrame.evaluate(()=>window.__dailyQ.balance());await child.evaluate(s=>window.__settleArcadeReward(s),{hits,misses,best,feverHits:fever,wrong:0});
    assert.equal(await gameFrame.evaluate(()=>window.__dailyQ.balance()),prior+amount);
    assert.equal((await gameFrame.evaluate(()=>window.__dailyQ.plays('drop-the-beat'))).count,tally.count);
    assert.equal(await gameFrame.evaluate(()=>window.withArcadeMenuReturn(document.querySelector('#abcArcadeDialog iframe').contentWindow)),true);await d.locator('[data-picker]').waitFor({state:'visible'});
   }
   assert.equal(await gameFrame.evaluate(()=>window.__dailyQ.balance()),start+5);
   console.log('ABC zero and practice 5 coin, no completed-play counter advancement.');

   // Positive completions feed the same correct/attempted receipt contract in both environments.
   for(const [hits,amount,qualifies] of [[2,0,false],[3,6,true]]){
    await d.locator('button[data-mode="normal"]').click();const f=d.frameLocator('iframe');await f.locator('#start').waitFor({state:'visible',timeout:30000});await f.locator('#start').click();
    const child=page.frames().find(x=>x.url().includes('/games/test/abc.html'));
    const prior=await gameFrame.evaluate(()=>window.__dailyQ.balance());await child.evaluate(s=>window.__settleArcadeReward(s),{hits,misses:26-hits,best:hits,feverHits:0,wrong:4});
    assert.equal(await gameFrame.evaluate(()=>window.__dailyQ.balance()),prior+amount);
    const results=(await gameFrame.evaluate(()=>window.__dailyQ.results())).results.filter(r=>r.game==='drop-the-beat'&&r.correct===hits&&r.attempted===30);
    assert.equal(results.length,1);assert.equal(results[0].qualifiesDaily,qualifies);
    assert.equal(await gameFrame.evaluate(()=>window.withArcadeMenuReturn(document.querySelector('#abcArcadeDialog iframe').contentWindow)),true);await d.locator('[data-picker]').waitFor({state:'visible'});
   }
   console.log('ABC 2/30 excluded from daily, 3/30 exactly 10% qualifies in actual receipt.');

  }

  const before=await gameFrame.evaluate(()=>window.__dailyQ.balance());
  // One genuine engine completion at NORMAL; exact other-mode caps tested exhaustively separately.
  if(i===0){
   assert.match(await d.locator('button[data-mode="practice"]').textContent(),/5/);
   await buttons[0].click();const f=d.frameLocator('iframe');await f.locator('#start').waitFor({state:'visible',timeout:30000});
   await f.locator('#start').click();const child=page.frames().find(f=>f.url().includes('/games/test/abc.html'));assert(child);
   const p=await child.evaluate(()=>window.parent.withArcadeRewardPreview(window,{hits:26,best:26,feverHits:14}));assert.equal(p.amount,caps[i][0]);
   await child.evaluate(()=>window.__settleArcadeReward({hits:26,misses:0,wrong:0,best:26,feverHits:14}));await f.locator('#arcadeReward').waitFor({state:'visible'});assert.match(await f.locator('#arcadeRewardSummary').textContent(),/90/);
   // Retry the same settlement must not pay twice.
   await child.evaluate(()=>window.__settleArcadeReward({hits:26,misses:0,wrong:0,best:26,feverHits:14}));
   assert.equal(await gameFrame.evaluate(()=>window.withArcadeMenuReturn(document.querySelector('#abcArcadeDialog iframe').contentWindow)),true);
   await d.locator('[data-picker]').waitFor({state:'visible',timeout:10000});await d.locator('[data-return]').click();
  }else{
   await buttons[0].click();await d.locator('[data-start]').click();
   const ready=d.locator(i===1?'[data-ready]':'[data-ready-start]');await ready.waitFor({state:'visible',timeout:60000});await ready.click();
   await d.locator('[data-play]').waitFor({state:'visible',timeout:15000});
   await gameFrame.evaluate(i=>[null,window.__payoutCatch,window.__payoutAlchemy,window.__payoutMatching][i](),i);
   await d.locator('[data-result]').waitFor({state:'visible',timeout:20000});assert.match(await d.locator('[data-result]').textContent(),new RegExp(String(caps[i][0])));
   await d.locator(i===1?'[data-result-menu]':'[data-back]').click({timeout:30000});
   await d.locator('[data-menu]').waitFor({state:'visible'});await d.locator('[data-close]').click();
  }
  await d.waitFor({state:'hidden'});const after=await gameFrame.evaluate(()=>window.__dailyQ.balance());assert.equal(after-before,caps[i][0]);console.log(id,'menu all 3 caps, actual wallet',before,after,'credited',caps[i][0]);
 }
 assert.deepEqual(errors,[]);console.log('Actual world cabinets and real isolated IndexedDB wallets passed',publicRun?'public':'admin',mobile?'mobile':'PC');

}finally{await browser?.close();server.closeAllConnections();server.close();}
