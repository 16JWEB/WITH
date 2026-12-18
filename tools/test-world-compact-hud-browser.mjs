import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin=process.env.HUD_ORIGIN||'http://127.0.0.1:8765',target=process.env.HUD_TARGET||'portrait',admin=process.env.HUD_SERVER==='admin';
const viewport=target==='landscape'?{width:915,height:412}:target==='tablet'?{width:800,height:1100}:{width:412,height:915};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}});
 await context.route(origin+'/__hud_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;let direction=innerWidth>innerHeight?"landscape":"portrait";window.withWorldDirection=w=>window.withWorldAccess(w)?direction:null;window.withWorldOrientation=(w,t)=>{if(!window.withWorldAccess(w))return false;direction=t;return true;};document.getElementById("world").src="/world/?map=meadow'+(admin?'&admin=1':'')+'";</script>'}));
 await page.goto(origin+'/__hud_test__');
 const f=page.frameLocator('#world'),toggle=f.locator('#worldHelpToggle'),panel=f.locator('#worldHelpPanel'),stage=f.locator('#stage');
 await toggle.waitFor({state:'visible',timeout:120000});
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 assert(await panel.isHidden());
 const activeDirection=await f.locator('#worldOrientation [aria-pressed=true]').getAttribute('data-world-orientation');
 const otherDirection=activeDirection==='portrait'?'landscape':'portrait';
 const style=async selector=>f.locator(selector).evaluate(el=>{
  const c=getComputedStyle(el);
  return Object.fromEntries(['backgroundColor','backgroundImage','color','fontSize','fontWeight','borderColor','borderRadius','borderWidth','outlineColor','paddingBlockStart','paddingBlockEnd','paddingInlineStart','paddingInlineEnd','touchAction'].map(k=>[k,c[k]]).concat([['height',el.getBoundingClientRect().height]]));
 });
 const helpStyle=()=>style('#worldHelpToggle'),orientationStyle=pressed=>style('#worldOrientation [aria-pressed='+pressed+']');
 assert.deepEqual(await helpStyle(),await orientationStyle('false'),'closed help style matches unselected orientation control');
 const headerOrder=await toggle.evaluate(el=>{const row=el.parentElement,orientation=document.getElementById('worldOrientation');return row.parentElement.tagName==='HEADER'&&row.nextElementSibling===orientation&&el.getBoundingClientRect().right<=orientation.getBoundingClientRect().left;});assert(headerOrder,'Help must sit immediately left of orientation buttons');
 const refresh=f.locator('#worldPageRefresh');
 assert.equal(await refresh.count(),admin?1:0,'Page refresh is available only in the authenticated test world');
 if(admin){
  assert(await refresh.isVisible());
  assert(await refresh.evaluate(el=>{const help=document.getElementById('worldHelpToggle');return el.nextElementSibling===help&&el.getBoundingClientRect().right<=help.getBoundingClientRect().left;}),'Refresh must be immediately left of Help');
  await refresh.evaluate(()=>{window.__oldWorldDocument=true;});
  const refreshed=page.waitForEvent('framenavigated',{predicate:frame=>frame.parentFrame()===page.mainFrame()&&new URL(frame.url()).searchParams.get('admin')==='1',timeout:30000});
  await refresh.click();await refreshed;
  await toggle.waitFor({state:'visible',timeout:120000});
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  assert.equal(await refresh.evaluate(()=>window.__oldWorldDocument),undefined,'Refresh replaces the test-world document');
 }
 assert(await f.locator('.bar .mobile-help').isHidden());
 const fit=await stage.evaluate(el=>({bottom:el.getBoundingClientRect().bottom,height:innerHeight,top:el.getBoundingClientRect().top,scroll:document.documentElement.scrollHeight}));
 assert.ok(fit.bottom<=fit.height-8,JSON.stringify(fit));
 assert.ok(fit.scroll<=fit.height+1,JSON.stringify(fit));
 await toggle.click();assert(await panel.isVisible());assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 assert(await panel.locator('.world-help-mobile').isVisible());
 assert.deepEqual(await helpStyle(),await orientationStyle('true'),'open help matches the selected orientation visually');
 assert.equal(await f.locator('#worldOrientation [aria-pressed=true]').getAttribute('data-world-orientation'),activeDirection);
 await f.locator('#worldOrientation [data-world-orientation='+otherDirection+']').click();
 assert.equal(await f.locator('#worldOrientation [aria-pressed=true]').getAttribute('data-world-orientation'),otherDirection);
 assert(await panel.isHidden());
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await f.locator('#worldOrientation [data-world-orientation='+activeDirection+']').click();
 assert.equal(await f.locator('#worldOrientation [aria-pressed=true]').getAttribute('data-world-orientation'),activeDirection);
 await toggle.click();
 assert(await panel.isVisible());
 const bounds=await panel.evaluate(el=>{const p=el.getBoundingClientRect(),s=document.getElementById('stage').getBoundingClientRect(),b=document.getElementById('worldHelpToggle').getBoundingClientRect();return {below:p.top>=b.bottom,inside:p.bottom<=s.bottom&&p.right<=s.right};});
 assert.deepEqual(bounds,{below:true,inside:true});
 await toggle.click();assert(await panel.isHidden());
 await toggle.click();await panel.evaluate(()=>window.withCloseWorldControls());assert(await panel.isHidden());
 // The absolute help panel may overlap this HUD control on narrow screens.
 // A keyboard activation still exercises the existing hide-UI handler.
 await toggle.click();await f.locator('#adminUiToggle').press('Enter');assert(await panel.isHidden());assert(await toggle.isHidden());
 await f.locator('#adminUiToggle').click();assert(await toggle.isVisible());
 await toggle.click();await f.locator('#worldMenuToggle').click();assert(await panel.isHidden());await f.locator('#worldMenuToggle').click();
 assert.deepEqual(errors,[]);
 if(process.env.HUD_CAPTURE!=='0'){
  await fs.mkdir('hud-evidence',{recursive:true});
  const evidence='hud-evidence/'+(admin?'admin':'release')+'-'+target;
  await f.locator('body > main > header').screenshot({path:evidence+'-closed-header.png',timeout:30000});
  await toggle.click();
  await page.screenshot({path:evidence+'.png',timeout:30000});
 }
 console.log('compact HUD passed:',admin?'admin':'release',target);
}finally{await browser.close();}
