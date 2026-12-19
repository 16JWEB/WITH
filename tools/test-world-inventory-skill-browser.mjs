import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
const out=process.env.INVENTORY_SKILL_EVIDENCE,repo=process.cwd();
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.m4a':'audio/mp4'};
const server=http.createServer(async(req,res)=>{
 try{
  let url=new URL(req.url,'http://127.0.0.1'),name=decodeURIComponent(url.pathname);
  if(name.endsWith('/'))name+='index.html';
  const file=path.resolve(repo,'.'+name);
  if(!file.startsWith(repo+path.sep))throw Error('outside workspace');
  const body=await fs.readFile(file);res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(body);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--disable-software-rasterizer']});
try{
 for(const {label,viewport,hasTouch,admin,house} of [
  {label:'desktop',viewport:{width:1320,height:860},hasTouch:false,admin:true,house:'motion-academy'},
  {label:'portrait',viewport:{width:390,height:844},hasTouch:true,admin:true,house:null},
  {label:'official',viewport:{width:1280,height:840},hasTouch:false,admin:false,house:null},
  {label:'landscape',viewport:{width:844,height:390},hasTouch:true,admin:true,house:null},
 ]){
  const context=await browser.newContext({viewport,isMobile:hasTouch,hasTouch,deviceScaleFactor:1});
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
   const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
   if(!rel||rel.includes('..'))return r.abort();
   try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}
  });
  await context.route(origin+'/__inventory_skill__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>localStorage.setItem("WITH.admin.portal-spellbook.v1","learned");localStorage.setItem("WITH.portal-spellbook.v1","learned");window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin+'/__inventory_skill__');
  const nav=page.waitForRequest(r=>r.isNavigationRequest()&&new URL(r.url()).pathname==='/world/');
  await page.locator('#world').evaluate((e,{admin,house})=>{e.src='/world/?map=meadow&ui=2'+(admin?'&admin=1':'')+(house?'&house='+house:'');},{admin,house});await nav;
  const f=page.frameLocator('#world'), inv=f.locator('#avatarInventory'), menu=f.locator('#worldMenuToggle'), skill=f.locator('#skillToggle'),panel=f.locator('#skillPanel');
  const use=locator=>hasTouch?locator.tap({timeout:20000}):locator.click({timeout:20000});
  await f.locator('#loading').waitFor({state:'attached',timeout:120000});
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  await use(menu);await use(f.locator('#avatarToggle'));await inv.waitFor({state:'visible'});
  assert.equal(await inv.evaluate(e=>e.matches(':modal')),false);
  if(!admin){
   assert.equal(await inv.evaluate(e=>e.parentElement===e.ownerDocument.body),true);
   await menu.evaluate(e=>e.click());
   assert.equal(await menu.getAttribute('aria-expanded'),'false','official modal policy changed');
   assert(await inv.isVisible());
   assert.deepEqual(errors,[]);
   console.log('official inventory remains on its existing routing');
   await context.close();continue;
  }
  const original=await inv.boundingBox();
  await use(menu);
  assert.equal(await menu.getAttribute('aria-expanded'),'true');
  assert(await inv.isVisible(),'Opening the menu closed inventory');
  await use(skill);await panel.waitFor({state:'visible'});
  assert(await inv.isVisible(),'Opening skills closed inventory');
  assert.equal(await skill.getAttribute('aria-expanded'),'true');
  const portal=panel.locator('#portalSkill');
  if(await portal.isVisible()){
   await use(portal);await f.locator('#destinationPanel').waitFor({state:'visible'});
   assert(await inv.isVisible(),'Opening destinations closed inventory');
   await use(f.locator('#destinationBack'));await panel.waitFor({state:'visible'});
  }
  if(out){await fs.mkdir(out,{recursive:true});await page.screenshot({path:path.join(out,label+'-both.png')});}
  if(!hasTouch){
   await inv.locator('[data-close]').focus();await page.keyboard.press('Escape');
   await panel.waitFor({state:'hidden'});assert(await inv.isVisible(),'Escape dismissed both panels');
   await page.keyboard.press('k');await panel.waitFor({state:'visible'});
   await page.keyboard.press('k');await panel.waitFor({state:'hidden'});
   const head=await inv.locator('.avatar-head h2').boundingBox();
   await page.mouse.move(head.x+head.width/2,head.y+head.height/2);await page.mouse.down();
   await page.mouse.move(head.x-100,head.y-200,{steps:8});await page.mouse.up();
   const dragged=await inv.boundingBox(), toolbar=await f.locator('#worldMenuButtons').boundingBox();
   assert(dragged.x<original.x-10,'Inventory drag no longer moves the window');
   assert(dragged.y>=toolbar.y+toolbar.height,'Dragged window covers toolbar');
   await use(menu);await page.keyboard.press('Escape');
   assert.equal(await menu.getAttribute('aria-expanded'),'false');assert(await inv.isVisible());
   await page.keyboard.press('Escape');await inv.waitFor({state:'hidden'});
  }else{
   await use(menu);await panel.waitFor({state:'hidden'});
   await use(f.locator('#avatarToggle'));await inv.waitFor({state:'hidden'});
  }
  assert.deepEqual(errors,[]);
  console.log(label, 'inventory/menu/skills coexistence, hit targets, close order and routing verified');
  await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
