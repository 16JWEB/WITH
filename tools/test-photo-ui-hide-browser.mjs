import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),origin='http://127.0.0.1:18949',vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const rotated=process.argv.includes('--rotated'),landscape=rotated||process.argv.includes('--landscape'),mobile=landscape||process.argv.includes('--mobile'),admin=process.argv.includes('--admin')||!mobile;
const tag=rotated?'rotated-public':admin?'admin-PC':landscape?'public-landscape':'public-mobile',viewport=rotated?{width:412,height:915}:landscape?{width:915,height:412}:mobile?{width:412,height:915}:{width:1100,height:750};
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
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>'+(admin?'true':'false')+'&&v===w.contentWindow;window.withWorldDirection=()=>"'+(landscape?'landscape':'portrait')+'";w.style.cssText='+JSON.stringify(rotated?'position:absolute;left:0;top:0;width:915px;height:412px;transform:translateX(412px) rotate(90deg);transform-origin:0 0;border:0':'')+';w.src="/world/?map=meadow&engine=1'+(admin?'&admin=1':'')+'";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));const body=await fs.readFile(file),range=r.request().headers().range;
   if(range&&/\.(m4a|mp3|ogg)$/.test(file)){const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;if(a<=b)return r.fulfill({status:206,contentType:mime[path.extname(file)],headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}}
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Unexpected native modal '+d.type());void d.dismiss();});
 await page.goto(origin+'/host',{waitUntil:'commit'});
 const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas'),menu=f.locator('#worldMenuToggle'),panel=f.locator('#worldPhotoMode'),inv=f.locator('#avatarInventory'),inventoryToggle=panel.locator('[data-photo-action=inventory]');
 const use=async el=>{if(!rotated)return mobile?el.tap():el.click();const b=await el.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,inside:e.contains(document.elementFromPoint(x,y))};});assert(b.inside,JSON.stringify(b));const x=viewport.width-b.y,y=b.x,c=await ctx.newCDPSession(page);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await page.waitForTimeout(40);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(180);};
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 let frame=page.frames().find(q=>q.url().includes('/world/'));
 if(!admin){
  // Seed a real paid receipt in this isolated browser wallet only, then reload so the ordinary ownership path is used.
  const paid=await frame.evaluate(async()=>{const m=await import('/world/with-coin.js?v=itsme-shop-476');const wallet=m.createWorldWallet({canAccess:()=>true});try{const a=await wallet.earn({source:'event',id:'photo-inventory-qa-fixture',amount:3500});if(!a.ok)return a;return await wallet.purchaseDance('itsme-hands',3000);}finally{wallet.dispose();}});assert.equal(paid.ok,true);assert.equal(paid.balance,500);
  await frame.evaluate(()=>location.reload()).catch(()=>{});await f.locator('#loading').waitFor({state:'hidden',timeout:120000});frame=page.frames().find(q=>q.url().includes('/world/'));
 }
 assert.equal(await f.locator('#worldVersionNumber').textContent(),admin?WORLD_VERSION.admin:WORLD_VERSION.release);

 const read=()=>frame.evaluate(()=>window.__photoQA());
 const hide=panel.locator('[data-photo-action=hide-ui]'),show=panel.locator('[data-photo-action=show-ui]');
 const assertHidden=async()=>{await show.waitFor({state:'visible'});assert(await panel.locator('.photo-top').isHidden());assert(await panel.locator('.photo-controls').isHidden());assert(await panel.locator('.photo-bottom').isHidden());assert(await inv.isHidden());assert(await menu.isHidden());assert.equal(await panel.locator('button:visible').count(),1);assert.ok((await read()).photo);};
 const beforeWorld=await read();await use(menu);await use(f.locator('#worldPhotoToggle'));await panel.waitFor({state:'visible'});await use(inventoryToggle);await inv.waitFor({state:'visible'});
 await use(inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}));await use(inv.locator('[data-tab=dance]'));const row=inv.locator('[data-dance-id=itsme-hands]');await row.waitFor();
 const before=await read();await use(hide);await assertHidden();assert.deepEqual((await read()).photo,before.photo);
 const bb=await canvas.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width*.35,y:r.y+r.height*.42};}),x=rotated?viewport.width-bb.y:bb.x,y=rotated?bb.x:bb.y;
 if(mobile){const c=await ctx.newCDPSession(page);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(rotated?-22:45),y:y+(rotated?45:22)}]});await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 const move=(type,points)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))});const orbited=await read();await move('touchStart',[[x-18,y,1],[x+18,y,2]]);await move('touchMove',[[x-40,y-5,1],[x+50,y+5,2]]);await move('touchEnd',[]);assert.notDeepEqual((await read()).photo,orbited.photo);}
 else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+70,y+25);await page.mouse.up();await page.mouse.wheel(0,-120);}
 assert.notDeepEqual((await read()).photo,before.photo);assert.deepEqual((await read()).player,before.player);
 await use(show);await inv.waitFor({state:'visible'});assert(await hide.isVisible());assert.equal(await inv.getAttribute('data-motion-tab'),'dance');
 await use(hide);await assertHidden();if(mobile)await frame.evaluate(()=>window.withWorldBackAction());else await page.keyboard.press('Escape');await inv.waitFor({state:'visible'});assert(await panel.isVisible());
 await use(inv.locator('[data-close]'));await inv.waitFor({state:'hidden'});await use(hide);await assertHidden();await use(show);assert(await inv.isHidden());
 await use(inventoryToggle);await inv.waitFor();await use(inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}));await use(inv.locator('[data-tab=dance]'));await use(row.getByRole('button',{name:'\uC787\uCE20\uBBF8 A \uCDA4\uCD94\uAE30'}));await inv.waitFor({state:'hidden'});await frame.waitForFunction(()=>window.__photoQA().state==='playing'&&window.__photoQA().time>.1,null,{timeout:45000});
 await use(hide);await assertHidden();const playing=await read();await frame.waitForFunction(t=>window.__photoQA().time>t+.25,playing.time,{timeout:10000});assert.equal((await read()).state,'playing');
 if(!mobile){const pending=page.waitForEvent('download',{timeout:45000});await page.keyboard.press('p');const dl=await pending;const png=await fs.readFile(await dl.path());assert.equal(png.subarray(1,4).toString(),'PNG');await assertHidden();}
 await use(show);await use(panel.locator('[data-photo-action=exit]'));await panel.waitFor({state:'hidden'});assert.equal((await read()).photo,null);assert.ok(await menu.isVisible());
 await frame.evaluate(()=>window.__stopQA());await use(menu);await use(f.locator('#worldPhotoToggle'));await panel.waitFor();assert(await hide.isVisible());assert(await show.isHidden());await use(panel.locator('[data-photo-action=exit]'));await panel.waitFor({state:'hidden'});
 assert.deepEqual(errors,[]);console.log(tag,'PASS UI hide/restore, inventory state, hidden camera/pinch, back, continuous dance, normal exit');
}finally{await browser.close();}
