import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
import {SLED_STATION,canSledSummitWalk} from '../world/winter-sled-layout.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd();
const css='html,body,iframe{margin:0;width:100%;height:100%;border:0}';
const server=createServer(async (req,res)=>{
 try {
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/sled-test'){
   const admin=u.searchParams.has('admin');
   const pos={version:1,map:'christmas',house:null,position:{x:u.searchParams.has('blocked')?-61.1:u.searchParams.has('old')?-72:process.env.SLED_STATION_PHOTO?-40.5:-48.5,z:u.searchParams.has('blocked')?-57:process.env.SLED_STATION_PHOTO&&!u.searchParams.has('old')?-58.5:-54,heading:Math.PI},camera:process.env.SLED_STATION_PHOTO?{yaw:Math.PI/2,pitch:.29,distance:13}:{yaw:Math.PI,pitch:.28,distance:6}};
   res.setHeader('Content-Type','text/html');
   res.end('<meta charset="utf-8"><style>'+css+'</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.admin.world.test-character.v1",'+JSON.stringify(process.env.SLED_CHARACTER||'usagi')+');localStorage.setItem("WITH.'+(admin?'admin.':'')+'world.checkpoint.v1",'+JSON.stringify(JSON.stringify(pos))+');f.src="/world/?engine=1&map=christmas&sledVerify=1'+(admin?'&admin=1':'')+'"</script>');return;
  }
  const name=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
  assert.ok(name.startsWith(root+path.sep));
  const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[path.extname(name)]||'application/octet-stream';
    let data=await fs.readFile(name);
  res.setHeader('Content-Type',type);res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors']});
 const mobile=process.argv.includes('--mobile'),quick=process.argv.includes('--quick'),publicRun=process.argv.includes('--public');
 const page=await browser.newPage({viewport:mobile?{width:400,height:785}:{width:1000,height:720},hasTouch:mobile,isMobile:mobile});const errors=[];if(process.env.SLED_HIGH_COIN_FIXTURE)await page.addInitScript(()=>{Object.defineProperty(crypto,'randomUUID',{value:()=> 'browser-high-coins-7',configurable:true});});
 if(process.env.THREE_PATH)await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});}catch{}}return r.abort();});
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});page.on('console',m=>{if(m.text().includes('Winter sled'))console.error(m.text());});
 await page.goto(origin+'/sled-test'+(publicRun?'':'?admin'),{waitUntil:'domcontentloaded'});
 const frame=page.frameLocator('iframe'),start=frame.locator('#winterSledStart'),dlg=frame.locator('#with-winter-sled');
 await start.waitFor({state:'visible',timeout:55000});assert.equal(await frame.locator('#worldVersionNumber').textContent(),publicRun?WORLD_VERSION.release:WORLD_VERSION.admin);console.log(publicRun?'Public station visible':'Admin station visible');if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-base.png':'sled-pc-base.png')});const ascentStarted=Date.now();await start.click();
 await dlg.waitFor({state:'visible'});assert.match(await dlg.locator('[data-status]').textContent(),/정상으로 올라가는 중/);assert.equal(await dlg.locator('[data-action]').isVisible(),false,'Ground tap starts ascent, no extra confirmation');await page.waitForTimeout(950);
 const y=Number(await frame.locator('#stage').getAttribute('data-sled-y')),z=Number(await frame.locator('#stage').getAttribute('data-sled-z'));
 assert.ok(y>.2&&z< -58.5,'World ride must actually rise and travel north');assert.equal(await dlg.locator('canvas').isVisible(),false,'No 2D screen over the real ascent');console.log('Ascent',y,z);if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-ascent-early.png':'sled-pc-ascent-early.png')});
 const eyeBefore=Number(await frame.locator('#stage').getAttribute('data-sled-camera-x'));
 if(mobile){const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:140,y:420}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:250,y:440}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{await page.mouse.move(350,400);await page.mouse.down();await page.mouse.move(520,440,{steps:5});await page.mouse.up();}
 await page.waitForTimeout(150);const cameraYaw=Number(await frame.locator('#stage').getAttribute('data-sled-look-yaw'));assert.ok(Math.abs(cameraYaw)>.35,'Actual gondola camera drag changes yaw');assert.ok(Math.abs(Number(await frame.locator('#stage').getAttribute('data-sled-camera-x'))-eyeBefore)>.2,'Camera position changes');console.log('Camera yaw',cameraYaw);if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-ascent.png':'sled-pc-ascent.png')});
 if(process.env.SLED_SHOTS){
  const live=page.frames().find(f=>f.url().includes('/world/'));
  await live.waitForFunction(()=>Number(document.querySelector('#stage').dataset.sledY)>8.4,null,{timeout:10000});
  await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-clear-corridor.png':'sled-pc-clear-corridor.png')});
 }
 await dlg.getByRole('button',{name:'썰매 타기',exact:true}).waitFor({timeout:24000});
 console.log('Gondola arrived in',(Date.now()-ascentStarted)/1000,'s');assert.equal(SLED_STATION.seconds,2);assert.ok(Date.now()-ascentStarted>=1600&&Date.now()-ascentStarted<3500,'Gondola arrives in around two seconds');await frame.locator('#stage[data-sled-disembark="1"]').waitFor({state:'attached',timeout:15000});assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-y'))>13,'Summit rise');assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-disembark'))>.99,'Passenger disembarked');assert.ok(Math.abs(Number(await frame.locator('#stage').getAttribute('data-sled-player-z'))+100.5)<.2,'Passenger on summit landing');assert.ok(Date.now()-ascentStarted<4500,'2s gondola plus disembark');console.log('Summit passed in',(Date.now()-ascentStarted)/1000,'s');assert.ok(Math.abs(Number(await frame.locator('#stage').getAttribute('data-sled-x'))-SLED_STATION.topX)<.05);assert.ok(Math.abs(Number(await frame.locator('#stage').getAttribute('data-sled-z'))-SLED_STATION.topZ)<.05);if(process.env.SLED_SHOTS){
  const priorYaw=Number(await frame.locator('#stage').getAttribute('data-sled-look-yaw'));
  const desired=Math.PI/2-Math.atan2(-SLED_STATION.landingX,-SLED_STATION.landingZ),dx=(priorYaw-desired)/.009;
  async function drag(dx){if(mobile){const cdp=await page.context().newCDPSession(page),x=dx<0?350:50;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:440}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:440}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}else{const x=dx<0?700:300;await page.mouse.move(x,430);await page.mouse.down();await page.mouse.move(x+dx,430,{steps:5});await page.mouse.up();}}
  await drag(dx);await page.waitForTimeout(180);
  await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-upper-station.png':'sled-pc-upper-station.png')});
  await drag(-dx);await page.waitForTimeout(100);
 }
 const summitX=Number(await frame.locator('#stage').getAttribute('data-sled-player-x')),summitZ=Number(await frame.locator('#stage').getAttribute('data-sled-player-z'));
 const summitStage=frame.locator('#stage'),cameraBefore=await summitStage.evaluate(el=>({x:Number(el.dataset.sledFocusX)-Number(el.dataset.sledCameraX),z:Number(el.dataset.sledFocusZ)-Number(el.dataset.sledCameraZ)}));
 if(mobile){const bb=await dlg.locator('[data-walk-pad]').boundingBox();assert.ok(bb,'Mobile summit joystick visible');const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bb.x+bb.width/2,y:bb.y+bb.height/2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bb.x+bb.width*.82,y:bb.y+bb.height*.5}]});await page.waitForTimeout(650);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await page.keyboard.down('d');await page.waitForTimeout(650);await page.keyboard.up('d');}
 const walkedX=Number(await frame.locator('#stage').getAttribute('data-sled-player-x')),walkedZ=Number(await frame.locator('#stage').getAttribute('data-sled-player-z'));assert.ok(Math.hypot(walkedX-summitX,walkedZ-summitZ)>.7,'Actual summit movement');const screenRight=(-(walkedX-summitX)*cameraBefore.z+(walkedZ-summitZ)*cameraBefore.x)/Math.hypot(cameraBefore.x,cameraBefore.z);assert.ok(screenRight>.65,'Keyboard D/touch right must move to actual screen right');console.log('Summit walked',Math.hypot(walkedX-summitX,walkedZ-summitZ),'screen-right',screenRight);
 // Sustain input until reaching the real fenced terrace edge; never step into
 // the two station kiosks, uncovered cabin corridor or down the snow skirt.
 if(mobile){const bb=await dlg.locator('[data-walk-pad]').boundingBox(),cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:bb.x+bb.width/2,y:bb.y+bb.height/2}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:bb.x+bb.width*.88,y:bb.y+bb.height*.5}]});await page.waitForTimeout(2400);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await page.keyboard.down('d');await page.waitForTimeout(2400);await page.keyboard.up('d');}
 const edgeX=Number(await frame.locator('#stage').getAttribute('data-sled-player-x'))-SLED_STATION.landingX,edgeZ=Number(await frame.locator('#stage').getAttribute('data-sled-player-z'))-SLED_STATION.landingZ;
 // Subtracting world coordinates can leave a ~1e-14 roundoff at the exact clamp edge.
 assert.ok(canSledSummitWalk(Number(edgeX.toFixed(10)),Number(edgeZ.toFixed(10))),`Summit walk cannot enter empty lift corridor or kiosk: ${edgeX},${edgeZ}`);
 console.log('Summit guard',edgeX,edgeZ);
if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-summit.png':'sled-pc-summit.png')});
 const readWallet=()=>page.frames().find(f=>f.url().includes('/world/')).evaluate(async pub=>{const m=await import('/world/with-coin.js'),w=(pub?m.createWorldWallet:m.createAdminWallet)({canAccess:()=>true});try{return (await w.refresh()).balance;}finally{w.dispose();}},publicRun);
 const beforeAbort=await readWallet();await dlg.locator('[data-action]').click();
 const stage=frame.locator('#stage');await frame.locator('#stage[data-sled-run-time]').waitFor({state:'attached'});
 assert.equal(await dlg.locator('canvas').count(),0,'No fake 2D gameplay canvas');
 assert.match(await dlg.locator('[data-status]').textContent(),/113/);assert.match(await dlg.locator('[data-note]').textContent(),/50%/);
 await page.waitForTimeout(450);const first=await stage.evaluate(e=>({y:+e.dataset.sledRunY,z:+e.dataset.sledRunZ}));
 if(mobile){const left=dlg.locator('[data-left]'),b=await left.boundingBox();assert.ok(b.y>500&&b.x<100,'Touch steering button at bottom');const cdp=await page.context().newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]});await page.waitForTimeout(240);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
 else{await page.keyboard.down('ArrowLeft');await page.waitForTimeout(240);await page.keyboard.up('ArrowLeft');}
 await page.waitForTimeout(400);
 const later=await stage.evaluate(e=>({...e.dataset}));assert.ok(+later.sledRunZ>first.z+.4&&+later.sledRunY<first.y+.02,'Rider physically travels downhill');assert.ok(+later.sledLane<-.25,'Steering actually moves rider');assert.ok(+later.sledRunTime<30,'First ride still in progress before abort');
 assert.ok(+later.sledCourseLength>45,'Full course length');assert.equal(later.sledCoinFace,'true');assert.equal(later.sledCoinTotal,'60');const values=later.sledValues.split(',').map(Number);assert.equal(values.length,60);assert.equal(values.filter(v=>v===10).length,2);assert.equal(values.filter(v=>v===50).length,1);assert.equal(values.filter(v=>v===100).length,1);assert.equal(values.reduce((a,b)=>a+b,0),226);if(process.env.SLED_CHARACTER&&!publicRun)assert.equal(later.sledRider,process.env.SLED_CHARACTER);
 console.log('Actual downhill',first,later.sledRunY,later.sledRunZ,later.sledLane);
 if(process.env.SLED_SHOTS)await page.screenshot({path:path.join(process.env.SLED_SHOTS,mobile?'sled-mobile-run.png':'sled-pc-run.png')});
 await dlg.locator('[data-exit]').click();await start.waitFor({state:'visible'});assert.equal(await dlg.isVisible(),false);assert.equal(await readWallet(),beforeAbort,'Abort before finish never credits half reward');
 if(!quick){const before=await readWallet();await start.click();await dlg.getByRole('button',{name:'썰매 타기',exact:true}).click({timeout:24000});
 const runStarted=Date.now();await dlg.getByRole('button',{name:'다시 타기',exact:true}).waitFor({timeout:65000});console.log('Real elapsed after start button:',(Date.now()-runStarted)/1000);assert.ok(Date.now()-runStarted>=4500&&Date.now()-runStarted<7500,'Run should finish in about 5 seconds');await page.waitForTimeout(1000);assert.ok(Number(await frame.locator('#stage').getAttribute('data-sled-run-y'))<.15,'Finish on the real ground');
 const count=Number(await frame.locator('#stage').getAttribute('data-sled-coin-count'));assert.ok(count>0);await dlg.locator('[data-action]:not(:disabled)').waitFor({state:'visible',timeout:10000});const reward=Number(await frame.locator('#stage').getAttribute('data-sled-reward'));const raw=Number(await frame.locator('#stage').getAttribute('data-sled-raw-reward'));assert.ok(raw>=count&&raw<=226);assert.equal(reward,Math.floor(raw/2));assert.ok(reward<=113);assert.match(await dlg.locator('[data-note]').textContent(),/50%/);assert.equal(await readWallet(),before+reward,'Actual completed ride credits exact collected value to selected wallet');console.log('Collected',count,'Earned',reward);
 if(process.env.SLED_HIGH_COIN_FIXTURE){const hits=(await frame.locator('#stage').getAttribute('data-sled-collected-values')).split(',').filter(Boolean).map(Number);assert.deepEqual(hits.filter(v=>v>1).sort((a,b)=>a-b),[10,10,50,100]);assert.equal(hits.reduce((a,b)=>a+b,0),raw);console.log('All special coins collected in real ride:',hits.filter(v=>v>1));}
 await dlg.locator('[data-exit]').click();await dlg.waitFor({state:'hidden'});
 await page.waitForTimeout(400);
 const checkpoint=await page.evaluate(pub=>JSON.parse(localStorage.getItem(pub?'WITH.world.checkpoint.v1':'WITH.admin.world.checkpoint.v1')),publicRun);
 assert.ok(Math.hypot(checkpoint.position.x+48.5,checkpoint.position.z+58.5)<11,'Completed rider exits on the real bottom landing');
 console.log('Finished checkpoint',checkpoint.position);await start.waitFor({state:'visible',timeout:5000}); }
 const walletCheck=await page.frames().find(f=>f.url().includes('/world/')).evaluate(async()=>{const {createAdminWallet,createWorldWallet}=await import('/world/with-coin.js');const a=createAdminWallet({canAccess:()=>true}),p=createWorldWallet({canAccess:()=>true});try{const op={source:'sled',id:'sled-cap-fixture',amount:113};const awarded=await a.earn(op),duplicate=await a.earn(op),tooMany=await a.earn({...op,id:'sled-cap-invalid',amount:114}),guest=await p.earn(op),publicTooMany=await p.earn({...op,id:'sled-cap-invalid',amount:114}),publicDuplicate=await p.earn(op),testForbidden=await p.earn({source:'test',id:'must-deny',amount:60});return {awarded,duplicate,tooMany,guest,publicTooMany,publicDuplicate,testForbidden};}finally{a.dispose();p.dispose();}});
 assert.ok(walletCheck.awarded.ok);assert.equal(walletCheck.duplicate.duplicate,true);assert.equal(walletCheck.duplicate.balance,walletCheck.awarded.balance);assert.equal(walletCheck.tooMany.ok,false);assert.equal(walletCheck.guest.ok,true);assert.equal(walletCheck.publicTooMany.ok,false);assert.equal(walletCheck.publicDuplicate.duplicate,true);assert.equal(walletCheck.testForbidden.ok,false);
 await page.goto(origin+'/sled-test?old'+(publicRun?'':'&admin'),{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});await start.waitFor({state:'attached'});assert.equal(await start.isVisible(),false);
 await page.goto(origin+'/sled-test?blocked'+(publicRun?'':'&admin'),{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});await page.waitForTimeout(500);const outside=await page.evaluate(pub=>JSON.parse(localStorage.getItem(pub?'WITH.world.checkpoint.v1':'WITH.admin.world.checkpoint.v1')),publicRun);assert.ok(Math.hypot(outside.position.x+48.5,outside.position.z+58.5)<11,'Saved walk position inside sled footprint is recovered to gondola, not far spawn');console.log('Sled walk guard recovered',outside.position);
 await page.goto(origin+'/sled-test',{waitUntil:'domcontentloaded'});await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});await start.waitFor({state:'visible',timeout:55000});assert.equal(await frame.locator('#worldVersionNumber').textContent(),WORLD_VERSION.release);
 assert.deepEqual(errors,[]);
 console.log('Local test-world integration: station → gondola → summit → keyboard sled, abort, finish, retry; public and admin world have sled with independent wallet.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
