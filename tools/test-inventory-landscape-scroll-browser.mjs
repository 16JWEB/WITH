import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),origin='http://127.0.0.1:18949',vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const small=process.argv.includes('--small'),rotated=process.argv.includes('--rotated'),landscape=rotated||process.argv.includes('--landscape'),mobile=landscape||process.argv.includes('--mobile'),admin=process.argv.includes('--admin')||!mobile;
const tag=(small?'small-':'')+(rotated?'rotated-'+(admin?'admin':'public'):admin?'admin-PC':landscape?'public-landscape':'public-mobile'),viewport=rotated?(small?{width:375,height:667}:{width:412,height:915}):landscape?(small?{width:667,height:375}:{width:915,height:412}):mobile?{width:412,height:915}:{width:1100,height:750};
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
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>'+(admin?'true':'false')+'&&v===w.contentWindow;window.withWorldDirection=()=>"'+(landscape?'landscape':'portrait')+'";w.style.cssText='+JSON.stringify(rotated?'position:absolute;left:0;top:0;width:'+viewport.height+'px;height:'+viewport.width+'px;transform:translateX('+viewport.width+'px) rotate(90deg);transform-origin:0 0;border:0':'')+';w.src="/world/?map=meadow&engine=1'+(admin?'&admin=1':'')+'";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));const body=await fs.readFile(file),range=r.request().headers().range;
   if(range&&/\.(m4a|mp3|ogg)$/.test(file)){const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;if(a<=b)return r.fulfill({status:206,contentType:mime[path.extname(file)],headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}}
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Unexpected native modal '+d.type());void d.dismiss();});
 await page.goto(origin+'/host',{waitUntil:'commit'});
 const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas'),menu=f.locator('#worldMenuToggle'),panel=f.locator('#worldPhotoMode'),inv=f.locator('#avatarInventory'),inventoryToggle=panel.locator('[data-photo-action=inventory]');
 const use=async el=>{if(!rotated)return mobile?el.tap():el.click();const b=await el.evaluate(e=>{const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);return {x,y,tag:e.outerHTML.slice(0,100),hit:hit?.outerHTML?.slice(0,100),inside:e.contains(hit)};});assert(b.inside,JSON.stringify(b));const x=viewport.width-b.y,y=b.x;const c=await ctx.newCDPSession(page);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});await page.waitForTimeout(40);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(180);};
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 let frame=page.frames().find(q=>q.url().includes('/world/'));
 if(!admin){
  // Seed a real paid receipt in this isolated browser wallet only, then reload so the ordinary ownership path is used.
  const paid=await frame.evaluate(async()=>{const m=await import('/world/with-coin.js?v=itsme-shop-476');const wallet=m.createWorldWallet({canAccess:()=>true});try{const a=await wallet.earn({source:'event',id:'photo-inventory-qa-fixture',amount:6500});if(!a.ok)return a;const x=await wallet.purchaseDance('neon-ab',3000);if(!x.ok)return x;return await wallet.purchaseDance('itsme-hands',3000);}finally{wallet.dispose();}});assert.equal(paid.ok,true);assert.equal(paid.balance,500);
  await frame.evaluate(()=>location.reload()).catch(()=>{});await f.locator('#loading').waitFor({state:'hidden',timeout:120000});frame=page.frames().find(q=>q.url().includes('/world/'));
 }
 assert.equal(await f.locator('#worldVersionNumber').textContent(),admin?WORLD_VERSION.admin:WORLD_VERSION.release);

 const read=()=>frame.evaluate(()=>window.__photoQA());
 const cdp=await ctx.newCDPSession(page),report=[];
 const pathTouch=async (x,y,dx,dy)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});for(let i=1;i<=8;i++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/8,y:y+dy*i/8}]});await page.waitForTimeout(20);}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await page.waitForTimeout(160);};
 const snap=()=>inv.evaluate(d=>{const l=d.querySelector('section.with-motion-panel>[data-list]'),r=d.getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect(),p=document.querySelector('#worldPhotoMode'),head=d.querySelector('.avatar-head').getBoundingClientRect(),rect=e=>{const a=e.getBoundingClientRect();return [a.x,a.y,a.width,a.height];};return {list:rect(l),top:l.scrollTop,scroll:l.scrollHeight,client:l.clientHeight,dialog:rect(d),head:[head.x,head.y,head.width,head.height],stage:[s.x,s.y,s.width,s.height],photo:p&&!p.hidden?[rect(p.querySelector('.photo-top')),rect(p.querySelector('.photo-bottom')),rect(p.querySelector('.photo-controls'))]:null,outer:d.scrollTop};});
 async function scroll(tab,photo){
  await use(inv.locator('[data-tab="'+tab+'"]'));
  if(tab==='dance'){
   await inv.locator('[data-dance-id="itsme-hands"]').waitFor();
   const group=inv.locator('[data-dance-id="itsme-hands"] button[data-itsme-mode]').last(),l=inv.locator('section.with-motion-panel>[data-list]');
   // Small landscape can clip the group button before expanding; scroll
   // it into the viewport with a real gesture, not scrollTop assignment.
   if(mobile)for(let i=0;i<8;i++){
    if(await group.evaluate(e=>{const r=e.getBoundingClientRect(),t=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return e.contains(t);}))break;
    const b=await l.boundingBox(),dist=Math.min(95,(rotated?b.width:b.height)*.65);
    await pathTouch(rotated?b.x+b.width*.18:b.x+b.width*.62,rotated?b.y+b.height*.5:b.y+b.height*.82,rotated?dist:0,rotated?0:-dist);
   }
   await use(group);
  }
  else{
   await inv.locator('.clone-settings-readable').waitFor();await page.waitForTimeout(850);
   const detail=inv.locator('.clone-settings-readable details'),summary=detail.locator('summary'),l=inv.locator('section.with-motion-panel>[data-list]');
   if(mobile)for(let i=0;i<8;i++){
    if(await summary.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}))break;
    const b=await l.boundingBox(),dist=Math.min(85,(rotated?b.width:b.height)*.6);
    await pathTouch(rotated?b.x+b.width*.18:b.x+b.width*.62,rotated?b.y+b.height*.5:b.y+b.height*.82,rotated?dist:0,rotated?0:-dist);
   }
   await use(summary);await detail.locator('p').waitFor({state:'visible'});await use(summary);
  }
  await page.waitForTimeout(650);
  const before=await snap(),l=inv.locator('section.with-motion-panel>[data-list]');
  if(before.scroll<=before.client){assert(!landscape,'Expected landscape overflow '+JSON.stringify(before));report.push({photo,tab,fullyVisible:true,before});return;}
  const state=await read();
  for(let i=0;i<36;i++){
   const box=await l.boundingBox(),dist=Math.min(115,(rotated?box.width:box.height)*.66);
   const x=rotated?box.x+box.width*.18:box.x+box.width*.65,y=rotated?box.y+box.height*.55:box.y+box.height*.82;
   if(mobile)await pathTouch(x,y,rotated?dist:0,rotated?0:-dist);
   else{await page.mouse.move(x,y);await page.mouse.wheel(0,300);await page.waitForTimeout(150);}
   const s=await snap();if(s.top+s.client>=s.scroll-2)break;
  }
  const after=await snap(),now=await read();assert.equal(after.outer,0);assert.equal(after.dialog[0],before.dialog[0]);assert.equal(after.dialog[1],before.dialog[1]);
  const rec={photo,tab,before,after,scrolled:after.top>0,bottom:after.top+after.client>=after.scroll-2};report.push(rec);console.log(JSON.stringify(rec));
  assert.deepEqual(now.player,state.player);assert.deepEqual(now.photo,state.photo);
  if(!process.argv.includes('--repro'))assert(rec.scrolled&&rec.bottom,'touch scroll failed');
 }
 async function drag(photo){
  const before=await snap();let box=await inv.locator('.avatar-head').boundingBox();
  const center=()=>rotated?[box.x+box.width*.5,box.y+Math.min(35,box.height*.2)]:[box.x+Math.min(55,box.width*.2),box.y+box.height*.5];
  let [x,y]=center();
  if(mobile)await pathTouch(x,y,rotated?100:0,rotated?0:-100);
  else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y-100,{steps:8});await page.mouse.up();}
  const up=await snap();box=await inv.locator('.avatar-head').boundingBox();[x,y]=center();
  if(mobile)await pathTouch(x,y,rotated?-Math.min(220,x-5):0,rotated?0:Math.min(220,viewport.height-y-5));
  else{await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x,y+220,{steps:8});await page.mouse.up();}
  const down=await snap();const range=down.dialog[1]-up.dialog[1];
  report.push({photo,drag:{before,up,down,range}});console.log(JSON.stringify({photo,dragRange:range,before:before.dialog,up:up.dialog,down:down.dialog,stage:down.stage,photoBounds:down.photo}));
  if(!process.argv.includes('--repro')&&landscape)assert(range>=40,'vertical drag range too small '+range);
  if(photo){const overlap=await frame.evaluate(()=>{const d=document.querySelector('#avatarInventory').getBoundingClientRect();return [...document.querySelectorAll('#worldPhotoMode button:not([hidden]),#worldPhotoMode input')].filter(b=>{const r=b.getBoundingClientRect();return d.left<r.right&&d.right>r.left&&d.top<r.bottom&&d.bottom>r.top;}).map(b=>b.outerHTML);});assert.deepEqual(overlap,[]);}
  assert(down.dialog[1]+down.dialog[3]<=down.stage[1]+down.stage[3]+1);assert(up.dialog[1]>=up.stage[1]-1);
 }
 async function test(photo){
  if(photo){await use(menu);await use(f.locator('#worldPhotoToggle'));await panel.waitFor({state:'visible'});await use(inventoryToggle);}
  else{await use(menu);await use(f.locator('#avatarToggle'));}
  await inv.waitFor({state:'visible'});await use(inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}));
  await scroll('dance',photo);await scroll('clone',photo);await drag(photo);
  await use(inv.locator('[data-close]'));if(await inv.isVisible()){await page.waitForTimeout(400);await use(inv.locator('[data-close]'));}await inv.waitFor({state:'hidden'});
  if(photo){await use(panel.locator('[data-photo-action=exit]'));await panel.waitFor({state:'hidden'});}
 }
 await test(false);await test(true);
 const out=process.env.SCROLL_QA_OUTPUT;if(out){await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,tag+'-'+(process.argv.includes('--repro')?'before':'after')+'.json'),JSON.stringify(report,null,2));}
 assert.deepEqual(errors,[]);
 console.log(tag,'scroll / vertical drag test complete');
}finally{await browser.close();}
