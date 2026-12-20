import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {ceilingPlacementLimit,snapCeilingPlacement} from '../world/housing-ceiling-editor.mjs';
const room={shellHalf:12};
assert.equal(ceilingPlacementLimit(room),11.25);
assert.equal(ceilingPlacementLimit({limit:11}),11.25);
assert.equal(ceilingPlacementLimit({},1),null);
assert.equal(ceilingPlacementLimit(room,12),null);
assert.deepEqual(snapCeilingPlacement(room,{x:12,z:-12}),{x:11.25,z:-11.25});
assert.deepEqual(snapCeilingPlacement(room,{x:.66,z:-.21}),{x:.75,z:-.25});
assert.equal(snapCeilingPlacement(room,{x:Infinity,z:0}),null);
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),deps=process.env.WITH_TEST_DEPS;
assert(deps,'set WITH_TEST_DEPS to installed dependencies');
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const origin='http://localhost:7373';
const html='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><button id="overworld">기존 게임</button><div id="stage"></div><script type="module">'+
 "import {createHousingCeilingEditor} from '/world/housing-ceiling-editor.mjs';const calls=[],notices=[];let allow=true,waiting=false,failed=false,released=null;"+
 "const editor=createHousingCeilingEditor({stage,room:{shellHalf:12},canInteract:()=>allow,onPlace:async(p,id)=>{calls.push(['place',p,id]);if(waiting)await new Promise(r=>released=r);return failed?{ok:false,message:'여기는 이미 다른 조명이 있어요.'}:{ok:true};},onReclaim:id=>{calls.push(['reclaim',id]);return {ok:true};},onExit:(...e)=>notices.push(e)});"+
 "window.fx={calls,notices,open:o=>editor.open(o),close:()=>editor.close(),dispose:()=>editor.dispose(),allowed:v=>allow=v,wait:v=>waiting=v,fail:v=>failed=v,release:()=>released?.(),active:()=>editor.active};</script>";
try{
 for(const mobile of [false,true]){
  const c=await browser.newContext({viewport:{width:mobile?390:880,height:680},hasTouch:mobile,isMobile:mobile});
  const page=await c.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await c.route('**/*',async r=>{
   const url=new URL(r.request().url());if(url.origin!==origin)return r.abort();
   if(url.pathname==='/')return r.fulfill({contentType:'text/html;charset=utf-8',body:html});
   const file=path.resolve(root,url.pathname.slice(1));if(!file.startsWith(root+path.sep))return r.abort();
   try{return r.fulfill({contentType:'text/javascript',body:await fs.readFile(file)});}catch{return r.abort();}
  });
  await page.goto(origin);await page.waitForFunction(()=>window.fx);
  const dialog=page.locator('[data-housing-ceiling-editor]'),btn=name=>page.locator('[data-ceiling-action="'+name+'"]'),map=dialog.locator('svg');
  await page.locator('#overworld').focus();
  assert.equal(await page.evaluate(()=>{fx.allowed(false);return fx.open({label:'달빛 조명'});}),false);
  assert.equal(await page.evaluate(()=>{fx.allowed(true);return fx.open({id:'moon',label:'달빛 조명',others:[{x:3,z:3,label:'기본 조명'}]});}),true);
  assert(await dialog.isVisible());assert(await btn('place').isDisabled());assert(await btn('reclaim').isHidden());
  assert.equal(await map.locator('title').textContent(),'기본 조명');
  const box=await map.boundingBox(),point={x:box.x+box.width*.99,y:box.y+box.height*.01};
  if(mobile)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
  assert(await btn('place').isEnabled());assert.equal(await page.evaluate(()=>fx.calls.length),0,'target is not a save');
  assert.match(await dialog.getByRole('status').textContent(),/11.25.*-11.25/);
  await page.keyboard.press('ArrowLeft');
  assert.match(await dialog.getByRole('status').textContent(),/11.00.*-11.25/);
  if(process.env.CEILING_QA_OUT)await page.screenshot({path:path.join(process.env.CEILING_QA_OUT,'ceiling-editor-'+(mobile?'touch':'mouse')+'.png')});
  await page.evaluate(()=>{fx.wait(true);fx.fail(true);});
  await btn('place').click();await page.waitForFunction(()=>fx.calls.length===1);
  await page.keyboard.press('Escape');
  assert(await btn('cancel').isDisabled(),'busy modal cannot cancel');
  assert.equal(await page.evaluate(()=>fx.close()),false);
  assert(await dialog.isVisible());
  assert.deepEqual(await page.evaluate(()=>fx.calls[0]),['place',{x:11,z:-11.25},'moon']);
  await page.evaluate(()=>fx.release());
  await page.waitForFunction(()=>document.querySelector('[role=status]').textContent.includes('다른 조명'));
  assert(await btn('place').isEnabled());
  await page.evaluate(()=>{fx.wait(false);fx.fail(false);});
  await btn('center').click();assert.match(await dialog.getByRole('status').textContent(),/0.00.*0.00/);
  await btn('place').click();
  await page.waitForFunction(()=>fx.notices.at(-1)?.[0]==='placed');
  assert(await dialog.isHidden());assert.equal(await page.evaluate(()=>document.activeElement.id),'overworld');
  assert.deepEqual(await page.evaluate(()=>fx.calls.at(-1)),['place',{x:0,z:0},'moon']);
  assert(await page.evaluate(()=>fx.open({id:'starter',label:'기본 조명',placement:{x:0,z:0}})));
  assert(await btn('reclaim').isEnabled());assert(await btn('place').isDisabled());
  await btn('reclaim').click();await page.waitForFunction(()=>fx.notices.at(-1)?.[0]==='reclaimed');
  assert.deepEqual(await page.evaluate(()=>fx.calls.at(-1)),['reclaim','starter']);
  await page.evaluate(()=>fx.open({id:'amber',label:'호박빛 조명'}));
  await page.keyboard.press('Escape');await page.waitForFunction(()=>fx.notices.at(-1)?.[0]==='cancelled');
  assert.equal(await page.evaluate(()=>fx.calls.length),3);
  await page.evaluate(()=>fx.dispose());assert.equal(await dialog.count(),0);
  assert.deepEqual(errors,[]);await c.close();
 }
 console.log('Desktop mouse/mobile touch, accessible keyboard, snap/clamp, starter reclaim, confirmation, retry, busy-state and focus restoration passed.');
}finally{await browser.close();}
