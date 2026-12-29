import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const origin='http://127.0.0.1:18948', root=process.cwd(),vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const rotated=process.argv.includes('--rotated'),portrait=process.argv.includes('--portrait'), desktop=process.argv.includes('--desktop');
const viewport=rotated?{width:320,height:568}:portrait?{width:375,height:667}:desktop?{width:1100,height:750}:{width:568,height:320};
const source=await fs.readFile('world/index.html','utf8'), marker=" touchInteract.addEventListener('click',()=>{";
assert(source.includes(marker));
const html=source.replace(marker," window.__nearCoach=()=>{player.position.set(0,groundHeightAt(0,-2.5),-2.5);camera.updateMatrixWorld(true);};\n"+marker);
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const browser=await chromium.launch({...(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE}:(process.env.CHROME_CHANNEL?{channel:process.env.CHROME_CHANNEL}:{})),headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--autoplay-policy=user-gesture-required','--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport,isMobile:!desktop,hasTouch:!desktop,deviceScaleFactor:1});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  try{
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/'))return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(vendor,u.pathname.split('three@0.170.0/')[1]))});
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("#world");window.withWorldAccess=()=>false;window.withWorldDirection=()=>"'+(portrait?'portrait':'landscape')+'";w.style.cssText='+JSON.stringify(rotated?'position:absolute;left:0;top:0;width:'+viewport.height+'px;height:'+viewport.width+'px;transform:translateX('+viewport.width+'px) rotate(90deg);transform-origin:0 0;border:0':'')+';w.src="/world/?map=meadow&house=motion-academy";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/host',{waitUntil:'commit'});
 const w=page.frameLocator('#world'), shop=w.locator('#motionAcademyDialog');
 await w.locator('#loading').waitFor({state:'hidden',timeout:120000});
 const frame=page.frames().find(f=>f.url().includes('/world/'));
 assert.equal(await w.locator('#worldVersionNumber').textContent(),WORLD_VERSION.release);
 await frame.evaluate(()=>window.__nearCoach());
 const cdp=await ctx.newCDPSession(page);
 const tap=async el=>{
  if(desktop)return el.click();
  if(!rotated)return el.tap();
  const b=await el.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:viewport.width-b.y,y:b.x}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 };
 await tap(w.locator(desktop?'#academyNpcAction':'#touchInteract'));
 await shop.waitFor({state:'visible'});
 await tap(shop.locator('[data-tab="dance"]'));
 const list=shop.locator('[data-list]');await list.locator('[data-dance-product="itsme-hands"]').waitFor({timeout:60000});
 const snap=()=>list.evaluate(e=>({top:e.scrollTop,client:e.clientHeight,scroll:e.scrollHeight,touch:getComputedStyle(e).touchAction,buttonTouch:getComputedStyle(e.querySelector('button')).touchAction}));
 let before=await snap();console.log('BEFORE',JSON.stringify(before));
 if(!portrait&&!desktop){assert.equal(before.touch,'none');assert.equal(before.buttonTouch,'none');if(before.scroll<=before.client){await list.evaluate(e=>e.style.maxHeight='100px');before=await snap();}}
 if(before.scroll<=before.client){assert(portrait||desktop,'Landscape dance list should overflow');console.log('Fully visible');}
 else{
  for(let i=0;i<10;i++){
   const b=await list.boundingBox(),d=Math.min(115,(rotated?b.width:b.height)*.65),x=rotated?b.x+b.width*.18:b.x+b.width*.65,y=rotated?b.y+b.height*.6:b.y+b.height*.82;
   if(desktop){await page.mouse.move(x,y);await page.mouse.wheel(0,300);}
   else{
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let k=1;k<=8;k++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(rotated?d*k/8:0),y:y-(rotated?0:d*k/8)}]});await page.waitForTimeout(20);}
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
   }
   await page.waitForTimeout(180);
   const after=await snap();if(after.top+after.client>=after.scroll-2)break;
  }
  const after=await snap();console.log('AFTER',JSON.stringify(after));assert(after.top>0&&after.top+after.client>=after.scroll-2,'Dance shop touch scroll did not reach end');
 }
 assert.equal(await frame.locator('#withGameConfirmAccept').isVisible(),false,'Unexpected purchase confirmation from swiping');
 assert.equal(await shop.isVisible(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS',rotated?'virtual rotation':portrait?'portrait':desktop?'desktop':'landscape');
}finally{await browser.close();}
