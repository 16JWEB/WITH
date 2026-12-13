import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const admin=process.env.PHOTO_SERVER!=='release';
const target=process.env.PHOTO_TARGET||'portrait',viewport=target==='desktop'?{width:1280,height:800}:target==='landscape'?{width:915,height:412}:{width:412,height:915},origin='http://127.0.0.1:8765',out='photo-evidence';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport,isMobile:target!=='desktop',hasTouch:target!=='desktop',deviceScaleFactor:1,acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.setDefaultTimeout(90000);page.on('pageerror',e=>errors.push(e.message));
 await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}});
 await context.route(origin+'/__photo_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;document.getElementById("world").src="/world/?map=meadow&ui=2'+(admin?'&admin=1':'')+'";</script>'}));
 await page.goto(origin+'/__photo_test__');const f=page.frameLocator('#world'),menu=f.locator('#worldMenuToggle'),panel=f.locator('#worldPhotoMode'),stage=f.locator('#stage');
 await menu.waitFor({state:'visible',timeout:120000});await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await menu.click();await f.locator('#worldPhotoToggle').click();await panel.waitFor({state:'visible'});assert.equal(await stage.evaluate(el=>el.classList.contains('world-photo-active')),true);
 assert(await menu.isHidden());assert(await f.locator('#stage > canvas').isVisible());
 const yaw=panel.locator('[data-photo-field=yaw]'),initial=await yaw.inputValue();await yaw.fill(initial==='60'?'90':'60');assert.notEqual(await yaw.inputValue(),initial);
 await panel.locator('[data-photo-field=pitch]').fill('25');await panel.locator('[data-photo-field=distance]').fill('8');assert.equal(await panel.locator('[data-photo-field=pitch]').inputValue(),'25');assert.equal(Number(await panel.locator('[data-photo-field=distance]').inputValue()),8);
 // A compositor screenshot is optional evidence, not a test of the in-game shutter. Verify the real download first.
 const shutter=panel.locator('[data-photo-action=capture]'),status=panel.locator('[role=status]');
 // Verify the real user click and downloaded PNG before fault injection.
 // Observe both promises together so a click failure cannot be masked by a pending download.
 let download;
 try{
  [download]=await Promise.all([page.waitForEvent('download',{timeout:120000}),shutter.click({timeout:90000})]);
 }catch(error){
  console.error('Capture diagnostic:',await status.textContent({timeout:5000}).catch(()=>'<unavailable>'), 'shutter enabled:',await shutter.isEnabled().catch(()=>false));
  throw error;
 }
 assert.match(download.suggestedFilename(),/^WITH-.*\.png$/);await download.saveAs(out+'/'+target+'-capture.png');
 const png=await fs.readFile(out+'/'+target+'-capture.png');assert.equal(png.subarray(1,4).toString(),'PNG');assert(png.length>2000,'PNG should contain the rendered world');assert(png.readUInt32BE(16)>100&&png.readUInt32BE(20)>100);
 console.log('Actual PNG downloaded:',png.length,'bytes');
 // Inject a failing encoder only after the real capture is verified.
 await f.locator('#stage > canvas').evaluate(c=>{c.__photoOriginalToBlob=c.toBlob;c.toBlob=cb=>cb(null);});
 try{
  await shutter.click({timeout:90000});
  assert.match(await status.textContent(),/저장 실패/);assert.equal(await shutter.isEnabled(),true);
 }finally{
  await f.locator('#stage > canvas').evaluate(c=>{c.toBlob=c.__photoOriginalToBlob;delete c.__photoOriginalToBlob;});
 }
 await panel.locator('[data-photo-action=reset]').click();assert.equal(await yaw.inputValue(),initial);await panel.locator('[data-photo-action=exit]').click();assert(await panel.isHidden());assert(await menu.isVisible());
 await menu.click();await f.locator('#worldPhotoToggle').click();await panel.waitFor({state:'visible'});await panel.evaluate(()=>window.withWorldBackAction());assert(await panel.isHidden());assert(await menu.isVisible());
 assert.deepEqual(errors,[]);console.log((admin?'admin':'release')+' '+target+' photo entry, encoder recovery, camera, PNG, reset, back and restored HUD passed');
 // Save optional compositor evidence only after the required game assertions. The downloaded PNG remains required.
 try{await page.screenshot({path:out+'/'+target+'-restored.png',timeout:15000});}catch(e){if(e.name!=='TimeoutError')throw e;console.warn('Optional compositor screenshot timed out; actual game PNG and all controls passed.');}
}finally{await browser.close();}
