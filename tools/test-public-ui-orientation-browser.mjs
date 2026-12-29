import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const origin='http://127.0.0.1:18947', root=process.cwd(),vendor=process.env.THREE_PATH||path.join(root,'node_modules','three');
const rotated=process.argv.includes('--rotated'),portrait=process.argv.includes('--portrait'), desktop=process.argv.includes('--desktop');
const viewport=rotated?{width:375,height:667}:portrait?{width:375,height:667}:desktop?{width:1100,height:750}:{width:667,height:375};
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
   if(u.pathname==='/host')return r.fulfill({contentType:mime['.html'],body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("#world");window.withWorldAccess=()=>false;window.withWorldDirection=()=>"'+(portrait?'portrait':'landscape')+'";w.style.cssText='+JSON.stringify(rotated?'position:absolute;left:0;top:0;width:'+viewport.height+'px;height:'+viewport.width+'px;transform:translateX('+viewport.width+'px) rotate(90deg);transform-origin:0 0;border:0':'')+';w.src="/world/?map=meadow";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:mime['.html'],body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(file.startsWith(root+path.sep));
   return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});
  }catch(e){return r.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage(),errors=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin+'/host',{waitUntil:'commit'});
 const w=page.frameLocator('#world'), menu=w.locator('#worldMenuToggle'),frame=page.frames().find(f=>f.url().includes('/world/'));
 await w.locator('#loading').waitFor({state:'hidden',timeout:120000});
 // Layout audit uses DOM activation after real touch reachability tests in the same workflow.
 const tap=async el=>{
  await el.waitFor({state:'visible',timeout:90000});
  await el.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!e.contains(hit))throw new Error('Element is obscured: '+e.id+' '+e.textContent);e.click();});
 };
 const results=[]; const remaining=process.argv.includes('--remaining'),menusOnly=process.argv.includes('--menus');
 async function check(label,el){
  await el.waitFor({state:'visible',timeout:20000});
  const info=await el.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,viewport:[innerWidth,innerHeight],scroll:e.scrollHeight,client:e.clientHeight};});
  const fits=info.x>=-2&&info.y>=-2&&info.x+info.w<=info.viewport[0]+2&&info.y+info.h<=info.viewport[1]+2;
  results.push({label,visible:true,fits,info});console.log('UI',JSON.stringify(results.at(-1)));
 }
 async function open(id){if(await menu.getAttribute('aria-expanded')!=='true')await tap(menu);await tap(w.locator('#'+id));}
 async function close(el){await tap(el.locator('[data-close]'));await el.waitFor({state:'hidden',timeout:20000});}
 const inv=w.locator('#avatarInventory');
 if(!remaining){
 await tap(w.locator('#worldHelpToggle'));await check('help',w.locator('#worldHelpPanel'));await tap(w.locator('#worldHelpToggle'));
 await open('avatarToggle');await check('inventory',inv);
 for(const label of ['아바타','모션','하우징']){
   const btn=inv.getByRole('button',{name:label,exact:true});if(await btn.count()&&await btn.isVisible()){await tap(btn);await check('inventory:'+label,inv);}
   else {results.push({label:'inventory:'+label,unavailable:true});console.log('UI unavailable',label);}
 }
 await close(inv);
 await open('worldMapToggle');const map=w.locator('#withWorldMap');await check('map',map);await close(map);
 await open('worldQuestToggle');await check('quest',map.locator('#wmQuestPanel'));await close(map);
 await open('worldSettingsToggle');const settings=w.locator('#playerSettings');await check('settings',settings);await close(settings);
 }
 if(!menusOnly){
 await open('avatarToggle');const general=inv.getByRole('button',{name:/^일반 아이템/});await tap(general);assert.equal(await general.getAttribute('aria-pressed'),'true');await check('inventory:일반 아이템',inv);await close(inv);
 await open('skillToggle');const skill=w.locator('#skillPanel');await check('skill',skill);
 assert.equal(await w.locator('#skillPanel').evaluate(()=>window.withWorldBackAction()),true);await skill.waitFor({state:'hidden',timeout:90000});
 await open('worldPhotoToggle');const photo=w.locator('#worldPhotoMode');await check('photo',photo);await tap(photo.locator('[data-photo-action=inventory]'));await check('photo-inventory',inv);await close(inv);
 await tap(photo.locator('[data-photo-action=exit]'));await photo.waitFor({state:'hidden'});
 }
 assert.deepEqual(errors,[]);
 console.log('UI SUMMARY',JSON.stringify(results));assert(results.every(x=>x.unavailable||x.fits),'At least one UI exceeds viewport');
}finally{await browser.close();}
