import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:8866',root=process.cwd();
const html=(await fs.readFile('world/index.html','utf8')).replace('   photo.addEventListener',`   window.photoTest=()=>({photo:photoFrame,camera:camera.position.toArray(),yaw,pitch,distance,player:player.position.toArray(),heading:player.rotation.y});
   photo.addEventListener`);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [mobile,admin] of [[true,false],[false,true]]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:915}:{width:1100,height:750},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const p=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',p))});});
  await ctx.route(u=>u.origin===origin,async r=>{
   const p=new URL(r.request().url()).pathname;
   if(p==='/test')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=>"portrait";w.src="/world/?map=meadow'+(admin?'&admin=1':'')+'";</script>'});
   if(p==='/world/')return r.fulfill({contentType:'text/html',body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(p));if(!file.startsWith(root+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
   try{return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return r.fulfill({status:404,body:'not found'});}
  });
  const page=await ctx.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto(origin+'/test',{waitUntil:'commit'});
  const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas'),menu=f.locator('#worldMenuToggle'),panel=stage.locator('#worldPhotoMode');
  await f.locator('#loading').waitFor({state:'hidden',timeout:100000});
  const read=()=>stage.evaluate(()=>window.photoTest()),before=await read();
  const use=button=>mobile?button.tap():button.click();
  await use(menu);await use(f.locator('#worldPhotoToggle'));await panel.waitFor();assert(await menu.isHidden());
  const first=await read();assert(Math.abs(Math.atan2(Math.sin(first.photo.yaw-first.heading),Math.cos(first.photo.yaw-first.heading)))<1e-6);
  assert.deepEqual(first.player,before.player);assert(first.photo.distance<before.distance);
  const bounds=await canvas.boundingBox(),x=Math.round(bounds.x+bounds.width*.43),y=Math.round(bounds.y+bounds.height*.43);
  if(mobile){
   const cdp=await ctx.newCDPSession(page);
   const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))});
   await touch('touchStart',[[x,y,1]]);await touch('touchMove',[[x+49,y+20,1]]);await touch('touchEnd',[]);
   const orbited=await read();assert(Math.abs(orbited.photo.yaw-first.photo.yaw)>.1);
   await touch('touchStart',[[x-28,y,1],[x+28,y,2]]);await touch('touchMove',[[x-40,y+30,1],[x+72,y+30,2]]);await touch('touchEnd',[]);
   const both=await read();assert(both.photo.distance<orbited.photo.distance*.8);assert(Math.hypot(both.photo.panX,both.photo.panY,both.photo.panZ)>.02);
   await touch('touchStart',[[x,y,1]]);await touch('touchMove',[[x+32,y,1]]);await touch('touchEnd',[]);
   assert.notEqual((await read()).photo.yaw,both.photo.yaw);
  }else{
   await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+80,y+35);await page.mouse.up();
   const orbited=await read();assert(Math.abs(orbited.photo.yaw-first.photo.yaw)>.1);
   await page.mouse.move(x,y);await page.mouse.down({button:'right'});await page.mouse.move(x+70,y+35);await page.mouse.up({button:'right'});
   const panned=await read();assert(Math.hypot(panned.photo.panX,panned.photo.panY,panned.photo.panZ)>.02);assert.equal(panned.photo.yaw,orbited.photo.yaw);
   await page.mouse.wheel(0,-200);
   await page.waitForFunction(()=>document.activeElement!==null);
   await panel.locator('[data-photo-field=distance]').evaluate((node,d)=>{if(+node.value>=d)throw Error('wheel did not zoom');},panned.photo.distance);
  }
  const changed=await read();assert.notDeepEqual(changed.camera,first.camera);assert.deepEqual(changed.player,before.player);
  const pending=page.waitForEvent('download',{timeout:50000});await use(panel.locator('[data-photo-action=capture]'));
  const download=await pending, png=await fs.readFile(await download.path());assert.match(download.suggestedFilename(),/^WITH-.*\.png$/);assert(png.length>2000);assert.equal(png.subarray(1,4).toString(),'PNG');
  assert.equal(png.readUInt32BE(16),await canvas.evaluate(e=>e.width));assert.equal(png.readUInt32BE(20),await canvas.evaluate(e=>e.height));
  await use(panel.locator('[data-photo-action=reset]'));assert.deepEqual((await read()).photo,first.photo);
  await use(panel.locator('[data-photo-action=exit]'));assert(await panel.isHidden());assert(await menu.isVisible());
  const after=await read();assert.equal(after.photo,null);for(const k of ['yaw','pitch','distance'])assert.equal(after[k],before[k]);
  assert.deepEqual(errs,[]);
  console.log(mobile?'mobile release touch orbit, pinch, pan':'desktop test orbit, right pan, wheel','PNG, HUD and gameplay-camera restoration passed');
  await ctx.close();
 }
}finally{await browser.close();}
