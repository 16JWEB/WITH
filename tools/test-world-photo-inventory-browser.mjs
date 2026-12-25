import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),origin='http://127.0.0.1:18949',vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const mobile=process.argv.includes('--mobile')||process.argv.includes('--landscape'),landscape=process.argv.includes('--landscape'),admin=process.argv.includes('--admin')||!mobile;
const tag=admin?'admin-PC':landscape?'public-landscape':'public-mobile',viewport=landscape?{width:915,height:412}:mobile?{width:412,height:915}:{width:1100,height:750};
const source=await fs.readFile('world/index.html','utf8'),needle='   photo.addEventListener(\'click\',()=>photoMode.enter());';assert.ok(source.includes(needle));
const html=source.replace(needle,`   window.__photoQA=()=>({photo:photoFrame?{...photoFrame}:null,camera:camera.position.toArray(),player:player.position.toArray(),keys:[...keys],yaw,pitch,distance,dance:arrest2TestDance?.danceId??null,time:arrest2TestDance?.time??0,state:document.documentElement.dataset.duetState});window.__stopQA=()=>stopMojiriDance(true);window.__photoTapLog=[];for(const type of ['pointerdown','pointerup','pointercancel','click','touchstart','touchend'])document.addEventListener(type,e=>{window.__photoTapLog.push({type,target:e.target?.outerHTML?.slice(0,180),prevented:e.defaultPrevented});if(window.__photoTapLog.length>40)window.__photoTapLog.shift();},true);\n${needle}`);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors','--autoplay-policy=user-gesture-required']});
try{
 const ctx=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  try{
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(vendor,u.pathname.split('three@0.170.0/')[1]))});}
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>'+(admin?'true':'false')+'&&v===w.contentWindow;window.withWorldDirection=()=>"'+(landscape?'landscape':'portrait')+'";w.src="/world/?map=meadow&engine=1'+(admin?'&admin=1':'')+'";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));const body=await fs.readFile(file),range=r.request().headers().range;
   if(range&&/\.(m4a|mp3|ogg)$/.test(file)){const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;if(a<=b)return r.fulfill({status:206,contentType:mime[path.extname(file)],headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}}
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Unexpected native modal '+d.type());void d.dismiss();});
 await page.goto(origin+'/host',{waitUntil:'commit'});
 const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas'),menu=f.locator('#worldMenuToggle'),panel=f.locator('#worldPhotoMode'),inv=f.locator('#avatarInventory'),inventoryToggle=panel.locator('[data-photo-action=inventory]');
 const use=el=>mobile?el.tap():el.click();
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 let frame=page.frames().find(q=>q.url().includes('/world/'));
 if(!admin){
  // Seed a real paid receipt in this isolated browser wallet only, then reload so the ordinary ownership path is used.
  const paid=await frame.evaluate(async()=>{const m=await import('/world/with-coin.js?v=itsme-shop-476');const wallet=m.createWorldWallet({canAccess:()=>true});try{const a=await wallet.earn({source:'event',id:'photo-inventory-qa-fixture',amount:3500});if(!a.ok)return a;return await wallet.purchaseDance('itsme-hands',3000);}finally{wallet.dispose();}});assert.equal(paid.ok,true);assert.equal(paid.balance,500);
  await frame.evaluate(()=>location.reload()).catch(()=>{});await f.locator('#loading').waitFor({state:'hidden',timeout:120000});frame=page.frames().find(q=>q.url().includes('/world/'));
 }
 assert.equal(await f.locator('#worldVersionNumber').textContent(),admin?WORLD_VERSION.admin:WORLD_VERSION.release);
 const read=()=>frame.evaluate(()=>window.__photoQA());const before=await read();
 // Ordinary world inventory works first, without exposing photo mode.
 await use(menu);await use(f.locator('#avatarToggle'));await inv.waitFor({state:'visible'});assert.equal((await read()).photo,null);await use(inv.locator('[data-close]'));await inv.waitFor({state:'hidden'});
 await use(menu);await use(f.locator('#worldPhotoToggle'));await panel.waitFor({state:'visible'});assert.ok(await menu.isHidden());const first=await read();assert.ok(first.photo);assert.deepEqual(first.player,before.player);
 await use(inventoryToggle);await inv.waitFor({state:'visible'});assert.ok(await panel.isVisible());assert.equal(await inventoryToggle.getAttribute('aria-expanded'),'true');
 const bounds=await frame.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect();return {top:q('.photo-top').bottom,bottom:q('.photo-controls').top,controlsLeft:q('.photo-controls').left,footer:q('.photo-bottom').top,invTop:q('#avatarInventory').top,invBottom:q('#avatarInventory').bottom,invRight:q('#avatarInventory').right};});
 assert.ok(bounds.invTop>=bounds.top-1&&(bounds.invBottom<=bounds.bottom+1||bounds.invRight<=bounds.controlsLeft+1&&bounds.invBottom<=bounds.footer+1),JSON.stringify(bounds));
 const cameraBeforeInventory=await read();
 if(!mobile){const save=inv.getByRole('button',{name:'\uCF54\uB514 1 \uC800\uC7A5'});await save.click();await save.click();const confirm=f.locator('#withGameConfirm');await confirm.waitFor({state:'visible'});assert.ok((await read()).photo);await frame.evaluate(()=>window.withWorldBackAction());await confirm.waitFor({state:'hidden'});assert.ok(await inv.isVisible());assert.ok((await read()).photo);}
 await use(inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}));await use(inv.locator('[data-tab="dance"]'));const row=inv.locator('[data-dance-id="itsme-hands"]');await row.waitFor({state:'visible',timeout:45000});assert.equal(await row.count(),1);assert.equal(await inv.locator('[data-dance-id="itsme-new"]').count(),0);
 // Drag the inventory header; pointer events remain with the inventory, and keyboard movement must not escape it.
 const head=await inv.locator('.avatar-head').boundingBox();const hx=Math.round(head.x+Math.min(60,head.width/4)),hy=Math.round(head.y+head.height/2);
 if(mobile){const cdp=await ctx.newCDPSession(page);await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:hx,y:hy}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:hx+12,y:hy+15}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(450);}
 else{await page.mouse.move(hx,hy);await page.mouse.down();await page.mouse.move(hx-35,hy+20,{steps:3});await page.mouse.up();await inv.locator('.avatar-preview').focus();await page.keyboard.down('w');await page.waitForTimeout(250);await page.keyboard.up('w');await page.keyboard.press('ArrowLeft');}
 const afterInteraction=await read();assert.deepEqual(afterInteraction.photo,cameraBeforeInventory.photo);assert.deepEqual(afterInteraction.player,cameraBeforeInventory.player);assert.deepEqual(afterInteraction.keys,[]);
 // PNG capture while the inventory is actually visible captures only the world canvas.
 assert.ok(await inv.isVisible());console.log(tag,'capture hit target',await panel.locator('[data-photo-action=capture]').evaluate(b=>{const r=b.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {button:b.outerHTML,target:t?.outerHTML?.slice(0,500)}}));const pending=page.waitForEvent('download',{timeout:45000});await use(panel.locator('[data-photo-action=capture]'));console.log(tag,'capture status',await panel.locator('[role=status]').textContent());let download;try{download=await pending;}catch(error){console.log(tag,'capture failure',await panel.locator('[role=status]').textContent(),await read(),errors,await frame.evaluate(()=>window.__photoTapLog));if(process.env.PHOTO_QA_OUTPUT){await fs.mkdir(process.env.PHOTO_QA_OUTPUT,{recursive:true});await page.screenshot({path:path.join(process.env.PHOTO_QA_OUTPUT,tag+'-capture-failure.png')});}throw error;}const png=await fs.readFile(await download.path());assert.match(download.suggestedFilename(),/^WITH-.*\.png$/);assert.equal(png.subarray(1,4).toString(),'PNG');assert.ok(png.length>2000);assert.equal(png.readUInt32BE(16),await canvas.evaluate(e=>e.width));assert.equal(png.readUInt32BE(20),await canvas.evaluate(e=>e.height));assert.ok(await inv.isVisible());assert.ok((await read()).photo);
 if(process.env.PHOTO_QA_OUTPUT){await fs.mkdir(process.env.PHOTO_QA_OUTPUT,{recursive:true});await page.screenshot({path:path.join(process.env.PHOTO_QA_OUTPUT,tag+'-with-inventory.png')});await fs.writeFile(path.join(process.env.PHOTO_QA_OUTPUT,tag+'-captured-without-UI.png'),png);}
 // Both the inventory's own close and photo toggle/back close inventory without leaving photo mode.
 await use(inv.locator('[data-close]'));await inv.waitFor({state:'hidden'});assert.equal(await inventoryToggle.getAttribute('aria-expanded'),'false');assert.ok((await read()).photo);
 await use(inventoryToggle);await inv.waitFor({state:'visible'});if(mobile)await frame.evaluate(()=>window.withWorldBackAction());else await page.keyboard.press('Escape');await inv.waitFor({state:'hidden'});assert.ok((await read()).photo);
 if(!mobile){await page.keyboard.press('i');await inv.waitFor({state:'visible'});await page.keyboard.press('i');await inv.waitFor({state:'hidden'});assert.ok((await read()).photo);}
 // Photo camera controls remain operational; reset restores camera state.
 const yaw=panel.locator('[data-photo-field=yaw]');await yaw.fill((await yaw.inputValue())==='60'?'90':'60');assert.notDeepEqual((await read()).photo,first.photo);await use(panel.locator('[data-photo-action=reset]'));assert.deepEqual((await read()).photo,first.photo);
 // Preserve the original camera drag/wheel or pinch gestures when no inventory is open.
 const worldBox=await canvas.boundingBox(),cx=Math.round(worldBox.x+worldBox.width*.40),cy=Math.round(worldBox.y+worldBox.height*.40);
 if(mobile){const cdp=await ctx.newCDPSession(page),touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))});await touch('touchStart',[[cx,cy,1]]);await touch('touchMove',[[cx+40,cy+18,1]]);await touch('touchEnd',[]);const orbited=await read();assert.ok(Math.abs(orbited.photo.yaw-first.photo.yaw)>.1);await touch('touchStart',[[cx-20,cy,1],[cx+20,cy,2]]);await touch('touchMove',[[cx-42,cy+15,1],[cx+60,cy+15,2]]);await touch('touchEnd',[]);const pinched=await read();assert.ok(pinched.photo.distance<orbited.photo.distance*.85);assert.ok(Math.hypot(pinched.photo.panX,pinched.photo.panY,pinched.photo.panZ)>.02);}
 else{await page.mouse.move(cx,cy);await page.mouse.down();await page.mouse.move(cx+75,cy+25);await page.mouse.up();const orbited=await read();assert.ok(Math.abs(orbited.photo.yaw-first.photo.yaw)>.1);await page.mouse.move(cx,cy);await page.mouse.down({button:'right'});await page.mouse.move(cx+42,cy+30);await page.mouse.up({button:'right'});const panned=await read();assert.ok(Math.hypot(panned.photo.panX,panned.photo.panY,panned.photo.panZ)>.02);await page.mouse.wheel(0,-180);await frame.waitForFunction(d=>window.__photoQA().photo.distance<d,panned.photo.distance);}
 await use(panel.locator('[data-photo-action=reset]'));assert.deepEqual((await read()).photo,first.photo);
 // Use the newly released actual paid Its Me inventory row from photo mode, normal behavior closes the inventory and starts dancing.
 await use(inventoryToggle);await inv.waitFor({state:'visible'});await use(inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}));await use(inv.locator('[data-tab="dance"]'));await row.getByRole('button',{name:'\uC787\uCE20\uBBF8 A \uCDA4\uCD94\uAE30'}).click();await inv.waitFor({state:'hidden'});await frame.waitForFunction(()=>{const q=window.__photoQA();return q.photo&&q.dance==='itsme-hands-A'&&q.state==='playing'&&q.time>.05;},null,{timeout:45000});assert.ok((await read()).photo);console.log(tag,'actual Its Me dance starts without exiting photo mode');
 await frame.evaluate(()=>window.__stopQA());await use(inventoryToggle);await inv.waitFor({state:'visible'});await use(panel.locator('[data-photo-action=exit]'));await panel.waitFor({state:'hidden'});await inv.waitFor({state:'hidden'});assert.equal((await read()).photo,null);assert.ok(await menu.isVisible());assert.equal(await menu.getAttribute('aria-expanded'),'false','Exiting photo must not click the menu underneath');
 // Normal inventory still opens after photo mode exits and original gameplay camera is restored.
 await use(menu);try{await f.locator('#avatarToggle').waitFor({state:'visible',timeout:5000});}catch(error){console.log(tag,'normal menu after exit',await menu.getAttribute('aria-expanded'),await frame.evaluate(()=>window.__photoTapLog));throw error;}await use(f.locator('#avatarToggle'));await inv.waitFor({state:'visible'});assert.equal((await read()).photo,null);await use(inv.locator('[data-close]'));await inv.waitFor({state:'hidden'});for(const k of ['yaw','pitch','distance'])assert.equal((await read())[k],before[k]);
 assert.deepEqual(errors,[]);console.log(tag,'photo inventory toggle/close/back, bounded layout, movement isolation, UI-free capture, reset, dance, exit and ordinary inventory passed');
 await ctx.close();
}finally{await browser.close();}
