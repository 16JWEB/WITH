import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const label=process.env.INVENTORY_TARGET||'portrait', viewport=label==='landscape'?{width:915,height:412}:{width:412,height:915}, origin='http://127.0.0.1:8765',out='inventory-evidence';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
const page=await context.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{const rel=new URL(route.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return route.abort();try{await route.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await route.abort();}});
await context.route(origin+'/__inventory_test__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>localStorage.setItem("WITH.admin.portal-spellbook.v1","learned");window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;document.getElementById("world").src="/world/?admin=1&map=meadow&ui=2";</script>'}));
let report={label,ok:false};
try{
 await page.goto(origin+'/__inventory_test__');const frame=page.frameLocator('#world'),dialog=frame.locator('#avatarInventory');
 await frame.locator('#avatarToggle').waitFor({state:'attached',timeout:120000});
 await frame.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await frame.locator('#avatarToggle').evaluate(b=>b.click());await dialog.waitFor({state:'visible',timeout:30000});
 const preview=dialog.locator('.avatar-preview'),canvas=preview.locator('canvas'),list=dialog.locator('.avatar-scroll');
 await canvas.waitFor({state:'visible',timeout:30000});
 await dialog.locator('[data-clear]').evaluate(b=>b.click());
 const snapshot=()=>dialog.evaluate(d=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom};};const p=d.querySelector('.avatar-preview'),l=d.querySelector('.avatar-scroll');return {preview:rect(p),dialog:rect(d),list:rect(l),scrollTop:l.scrollTop,scrollHeight:l.scrollHeight,clientHeight:l.clientHeight,outerScroll:d.scrollTop,clearHeight:d.querySelector('[data-clear]').getBoundingClientRect().height};});
 const side=await dialog.evaluate(d=>{const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};return {view:rect(d.querySelector('.avatar-preview')),tools:rect(d.querySelector('.preview-side-tools')),buttons:[...d.querySelectorAll('.preview-side-tools button')].map(rect)};});assert(side.tools[0]>=side.view[0]+side.view[2]-1&&side.buttons.length===5&&side.buttons.every((b,i)=>i===0||b[1]>side.buttons[i-1][1]),JSON.stringify(side));
 const geometry=()=>dialog.evaluate(d=>{const r=d.getBoundingClientRect();return [r.width,r.height];});
 const avatarSize=await geometry();
 assert.equal(await dialog.locator('.avatar-bag').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),8);
 const before=await snapshot();assert(before.preview.h>=50&&before.clientHeight>0,JSON.stringify(before));assert(before.preview.bottom<=before.dialog.bottom+1,JSON.stringify(before));assert(before.scrollHeight>before.clientHeight,JSON.stringify(before));assert(before.clearHeight<=32,JSON.stringify(before));
 await list.evaluate(el=>el.scrollTop=el.scrollHeight);const after=await snapshot();assert(after.scrollTop>0,JSON.stringify(after));assert(Math.abs(after.preview.y-before.preview.y)<1&&Math.abs(after.preview.h-before.preview.h)<1,JSON.stringify({before,after}));assert.equal(after.outerScroll,0);
 await list.evaluate(el=>el.scrollTop=0);
 const item=dialog.locator('.avatar-bag [data-item-id="gamst-watergun"]'),other=dialog.locator('.avatar-bag [data-item-id="gamst-goggles"]'),slot=dialog.locator('[data-equipment-slot="hands"]'),label=item.locator('[data-bag-label]');
 assert(await label.isHidden());assert.equal(await item.getAttribute('data-avatar-set'),'gamst');
 assert.equal(await item.evaluate(b=>getComputedStyle(b).backgroundColor),await other.evaluate(b=>getComputedStyle(b).backgroundColor));
 const rect=()=>item.evaluate(b=>{const r=b.getBoundingClientRect();return [r.width,r.height]});
 const size=await rect();
 await item.evaluate(b=>b.click());assert(await label.isVisible());assert.equal(await item.getAttribute('aria-pressed'),'false');assert(await slot.isDisabled());assert.deepEqual(await rect(),size);
 await other.evaluate(b=>b.click());assert(await label.isHidden());assert(await other.locator('[data-bag-label]').isVisible());
 await item.evaluate(b=>b.click());assert(await label.isVisible());assert.equal(await item.getAttribute('aria-pressed'),'false');
 await item.evaluate(b=>b.click());assert.equal(await slot.isEnabled(),true);assert.equal(await item.getAttribute('aria-pressed'),'true');
 await slot.evaluate(b=>b.click());assert.equal(await slot.isDisabled(),true);assert.equal(await item.getAttribute('aria-pressed'),'false');assert(await label.isHidden());
 await item.evaluate(b=>b.click());assert.equal(await item.getAttribute('aria-pressed'),'false');
 await item.evaluate(b=>b.click());assert.equal(await item.getAttribute('aria-pressed'),'true');
 await other.evaluate(b=>b.click());assert(await label.isHidden());assert(await other.locator('[data-bag-label]').isVisible());
 await item.evaluate(b=>b.click());assert.equal(await item.getAttribute('aria-pressed'),'false');assert(await label.isHidden());assert.deepEqual(await rect(),size);
 const set=dialog.locator('.avatar-set-button:visible').first();if(await set.count()){await set.evaluate(b=>b.click());assert.equal(await set.getAttribute('aria-pressed'),'true');assert.equal(await set.evaluate(b=>getComputedStyle(b).color),'rgb(255, 255, 255)');await set.evaluate(b=>b.click());assert.equal(await set.getAttribute('aria-pressed'),'false');}
 const saved=await dialog.evaluate(()=>JSON.parse(localStorage.getItem('WITH.admin.world.avatar.v1')||'{}'));assert(!saved.hands);
 await dialog.getByRole('button',{name:/^일반 아이템/}).evaluate(b=>b.click());assert(await dialog.locator('#avatarGeneralItems').isVisible());const general=dialog.locator('#avatarGeneralItems'),status=general.locator('.spellbook-status');assert((await geometry()).every((v,i)=>Math.abs(v-avatarSize[i])<2),'General inventory size changed');
 await general.locator('.spellbook-card:visible').count().then(n=>assert.equal(n,0,'Learned book or unowned item is visible'));
 assert.equal((await dialog.getByRole('button',{name:/^일반 아이템/}).textContent()).trim(),'일반 아이템 (0)','Empty inventory count mismatch');
 const msg=(await status.textContent()).trim();assert.equal(msg,'','Redundant idle guidance returned');assert(await status.isHidden(),'Empty status occupies screen space');
 await page.screenshot({path:out+'/'+label+'-general.png',timeout:60000});
 await dialog.getByRole('button',{name:'아바타',exact:true}).evaluate(b=>b.click());await canvas.waitFor({state:'visible',timeout:30000});
 await page.screenshot({path:out+'/'+label+'-avatar.png',timeout:60000});
 await dialog.getByRole('button',{name:'모션',exact:true}).evaluate(b=>b.click());
 const motionTabs=dialog.locator('.inventory-motion-tabs'),motionRects=()=>dialog.evaluate(d=>{const rect=e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};return {window:rect(d),primary:rect(d.querySelector('.avatar-item-tabs')),tabs:rect(d.querySelector('.inventory-motion-tabs')),preview:rect(d.querySelector('.avatar-preview')),buttons:[...d.querySelectorAll('.inventory-motion-tabs button')].map(rect)};});
 await motionTabs.waitFor({state:'visible'});assert((await geometry()).every((v,i)=>Math.abs(v-avatarSize[i])<2),'Motion inventory size changed');const motionBefore=await motionRects();
 assert(motionBefore.tabs[1]>=motionBefore.primary[1]+motionBefore.primary[3]-1,'Motion tabs must follow main tabs');
 assert(motionBefore.preview[1]>=motionBefore.tabs[1]+motionBefore.tabs[3]-1,'Preview must be below motion tabs');
 assert(motionBefore.preview[2]>0&&motionBefore.preview[3]>0,'Preview is not visible');
 assert(motionBefore.buttons.length>=3&&motionBefore.buttons.every(b=>Math.abs(b[1]-motionBefore.buttons[0][1])<1),'Motion tabs wrapped');
 for(const name of ['이펙트','춤','분신술','이동']){const tab=motionTabs.getByRole('button',{name,exact:true});if(!await tab.count())continue;await tab.evaluate(b=>b.click());const next=await motionRects();for(const key of name==='춤'?['window','tabs']:['window','tabs','preview'])assert(next[key].every((v,i)=>Math.abs(v-motionBefore[key][i])<2),JSON.stringify({name,key,before:motionBefore[key],after:next[key]}));if(name==='춤')assert(await canvas.isHidden(),'Owned dance tab should play in world without preview');}
 await page.screenshot({path:out+'/'+label+'-motion.png',timeout:60000});
 await dialog.getByRole('button',{name:'아바타',exact:true}).evaluate(b=>b.click());

 await list.evaluate(el=>el.scrollTop=el.scrollHeight);await page.screenshot({path:out+'/'+label+'-scrolled.png',timeout:60000});
 const holdResult=await page.evaluate(async()=>{const {bindPreviewHold}=await import('/world/preview-camera-controls.mjs?v=1');const b=document.createElement('button');document.body.append(b);let steps=0,repeats=0;bindPreviewHold(b,repeat=>{steps++;if(repeat)repeats++;});const emit=type=>b.dispatchEvent(new PointerEvent(type,{pointerId:91,pointerType:'touch',isPrimary:true,button:0,bubbles:true,cancelable:true}));emit('pointerdown');emit('pointerup');const tap=steps;emit('pointerdown');await new Promise(r=>setTimeout(r,650));emit('pointerup');const released=steps;await new Promise(r=>setTimeout(r,250));const stopped=steps===released;emit('pointerdown');emit('pointercancel');const cancelled=steps;await new Promise(r=>setTimeout(r,400));const cancelStopped=steps===cancelled;b.remove();return {tap,repeats,stopped,cancelStopped};});assert(holdResult.tap===1&&holdResult.repeats>=2&&holdResult.stopped&&holdResult.cancelStopped,JSON.stringify(holdResult));
 assert(!errors.length,errors.join('\n'));report={label,ok:true,before,after,msg,errors};
}catch(e){report={...report,error:String(e),stack:e?.stack||null,errors};await page.screenshot({path:out+'/'+label+'-failure.png',timeout:10000}).catch(()=>{});}
finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
assert(report.ok,JSON.stringify(report));
