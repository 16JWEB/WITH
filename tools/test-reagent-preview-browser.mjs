import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';

const deps=process.env.WITH_BROWSER_DEPS, vendor=process.env.WITH_TEST_DEPS;
if(!deps||!vendor)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11']});
const origin='http://127.0.0.1:18789',root=process.cwd();
const fixture=String.raw`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:8px}#shop{width:min(100%,420px)}#inventory{position:fixed;right:10px;top:10px}</style>
<div id="shop"><button id="leni">Leni</button><button id="felix">Felix</button><div id="preview"></div></div>
<div id="inventory">Inventory</div>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as three from '/three/build/three.module.js';
import {createReagentPreview} from '/world/polymorph-reagent-preview-admin.mjs';
let frames=0,disposed=0;
class Renderer extends three.WebGLRenderer {
 constructor(options){super(options);const render=this.render,dispose=this.dispose;this.render=(scene,camera)=>{
  render.call(this,scene,camera);const [x,y,z]=camera.position.toArray();window.sample={x,y,z,d:camera.position.length(),aspect:camera.aspect,offsetX:camera.view.offsetX,offsetY:camera.view.offsetY,count:++frames};};
  this.dispose=()=>{disposed++;dispose.call(this);};
 }
}
const preview=createReagentPreview({...three,WebGLRenderer:Renderer},{host:document.querySelector('#preview'),canAccess:()=>true});
for(const id of ['leni','felix']){const b=document.getElementById(id);b.onclick=()=>void preview.select(id,b);}
window.disposed=()=>disposed;
</script>`;
async function context(options){
 const ctx=await browser.newContext(options);
 await ctx.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture});
  const dir=u.pathname.startsWith('/three/')?path.resolve(vendor):root,f=path.resolve(dir,'.'+decodeURIComponent(u.pathname));
  if(!f.startsWith(dir+path.sep))return route.abort();
  try{return await route.fulfill({contentType:/\.(?:mjs|js)$/.test(f)?'application/javascript':'application/octet-stream',body:await fs.readFile(f)});}
  catch(e){return route.fulfill({status:404,body:e.message});}
 });
 return ctx;
}
const canvas='.reagent-preview-view canvas';
const panel='.reagent-preview-panel';
const view='.reagent-preview-view';
const close=p=>p.locator(panel).getByRole('button',{name:'변신 시약 미리보기 닫기',exact:true});
const sample=p=>p.evaluate(()=>window.sample);
const next=(p,last)=>p.waitForFunction(n=>window.sample?.count>n,last.count);
async function open(p,id){
 const last=await sample(p);
 await p.locator('#'+id).click();await p.locator(canvas).waitFor({timeout:40000}).catch(async e=>{console.log(await p.locator(panel).allTextContents());throw e;});
 await p.waitForFunction(n=>window.sample?.count>n,last?.count||0);
 const box=await p.locator(canvas).boundingBox(),camera=await sample(p);
 assert.ok(Math.abs(camera.aspect-box.width/box.height)<.02,'camera aspect matches the canvas');
 assert.ok(box.height<=156&&box.width>box.height,'compact landscape viewport');
 return {box,camera};
}
try{
 const desktop=await context({viewport:{width:1100,height:800}});
 const page=await desktop.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);
 const {box,camera}=await open(page,'leni');
 const x=box.x+box.width/2,y=box.y+box.height/2;
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+35,y+10);await page.mouse.up();await next(page,camera);
 let moved=await sample(page);
 assert.ok(moved.x<camera.x-.5&&moved.y>camera.y,'matches avatar right/down drag');
 await page.mouse.wheel(0,-120);await next(page,moved);assert.ok((await sample(page)).d<moved.d-.2,'wheel zooms in');
 moved=await sample(page);await page.keyboard.down('Shift');await page.mouse.down();await page.mouse.move(x+60,y+20);await page.mouse.up();await page.keyboard.up('Shift');await next(page,moved);
 assert.ok((await sample(page)).offsetX<0,'shift drag pans right');
 const motions=page.locator(panel+' button[aria-pressed]');
 assert.equal(await motions.count(),3);
 for(const motion of await motions.all()){await motion.click();assert.equal(await motion.getAttribute('aria-pressed'),'true');}
 await close(page).click();await page.locator(panel).waitFor({state:'hidden'});
 assert.equal(await page.locator(canvas).count(),0);assert.equal(await page.evaluate(()=>window.disposed()),1);
 assert.equal(await page.evaluate(()=>document.activeElement.id),'leni');assert(await page.locator('#inventory').isVisible());
 await open(page,'leni');await close(page).click();
 // An in-flight model load must not reopen its closed preview.
 await page.route('**/Leni.zip',async r=>{await new Promise(resolve=>setTimeout(resolve,300));await r.fallback();});
 await page.locator('#leni').click();await close(page).click();
 await open(page,'felix');await page.waitForTimeout(400);
 assert.equal(await page.locator(canvas).count(),1);assert.deepEqual(errors,[]);
 await desktop.close();

 const mobile=await context({viewport:{width:360,height:640},hasTouch:true,isMobile:true,deviceScaleFactor:2});
 const phone=await mobile.newPage();await phone.goto(origin);
 const m=await open(phone,'felix');
 const cdp=await mobile.newCDPSession(phone);
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
 const mx=Math.round(m.box.x+m.box.width/2),my=Math.round(m.box.y+m.box.height/2);
 await touch('touchStart',[{x:mx,y:my,id:1}]);await touch('touchMove',[{x:mx+40,y:my,id:1}]);await touch('touchEnd',[]);await next(phone,m.camera);
 const drag=await sample(phone);assert.ok(drag.x<m.camera.x-.5,'touch swipe matches avatar drag');
 await touch('touchStart',[{x:mx-20,y:my,id:1},{x:mx+20,y:my,id:2}]);await touch('touchMove',[{x:mx-45,y:my,id:1},{x:mx+45,y:my,id:2}]);await touch('touchEnd',[]);await next(phone,drag);
 assert.ok((await sample(phone)).d<drag.d-.2,'pinch out zooms in');
 await close(phone).tap();await phone.locator(panel).waitFor({state:'hidden'});assert.equal(await phone.locator(canvas).count(),0);
 console.log('PASS real Chrome/WebGL: Leni+Felix; desktop and phone aspect, mouse drag/wheel/pan, touch swipe/pinch, motion buttons, close/reopen, late-load cancellation.');
}finally{await browser.close();}
