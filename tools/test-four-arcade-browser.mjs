import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const target=process.env.ARCADE_TARGET||'portrait',mobile=target!=='desktop',viewport=target==='portrait'?{width:412,height:915}:target==='landscape'?{width:915,height:412}:{width:1440,height:900};
const origin='http://127.0.0.1:8765',out='arcade-evidence';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report=[];
try{
 for(const publicRelease of [false,true]){
 const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 await context.route(origin+'/world/__arcade_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;font:16px system-ui}button{font:inherit}</style><main>Arcade integration harness</main>'}));
 for(const [kind,mod,fn,id] of [['catch','word-catch-ui','createWordCatchUI','wordCatchDialog'],['alchemist','word-alchemist-ui','createWordAlchemistUI','wordAlchemistDialog'],['matching','word-matching-ui','createWordMatchingUI','wordMatchingDialog'],['beat','abc-arcade-ui','createArcadeUI','abcArcadeDialog']]){
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push('Unexpected native browser dialog: '+d.type());void d.dismiss();});
 try{
 await page.goto(origin+'/world/__arcade_test__');
 await page.evaluate(async({mod,fn,publicRelease})=>{window.calls=[];const wallet={snapshot:{balance:0},readGamePlay:async()=>({ok:true,count:0}),settleGamePlay:async(...args)=>{calls.push(['complete',...args]);return {ok:true,count:1,amount:0}},earn:async(...args)=>{calls.push(['earn',...args]);return {ok:true,balance:0}},settleAbc:async(...args)=>{calls.push(['abc',...args]);return {ok:true,balance:0}}};const m=await import('/world/'+mod+'.js');window.ui=m[fn]({wallet,publicRelease,canAccess:()=>true,onOpen:()=>{},onClose:()=>{},avatar:null});if(!ui.open())throw Error('open failed');},{mod,fn,publicRelease});
 const d=page.locator('#'+id);await d.waitFor({state:'visible'});
 const snap=async label=>{await page.screenshot({path:out+'/'+target+'-'+(publicRelease?'public':'admin')+'-'+kind+'-'+label+'.png'});};
 await snap('menu');
 if(kind==='catch'){await d.locator('[data-book]').click();await d.locator('button[data-book-grade]').first().waitFor({state:'visible',timeout:60000});assert.equal(await d.locator('button[data-book-grade]').count(),4);const grade=d.locator('button[data-book-grade=elementary]');await grade.click();assert.equal(await grade.getAttribute('aria-pressed'),'true');await d.locator('[data-menu-back]').click();}
 if(kind==='beat'){
 await d.locator('[data-mode=normal]').click();
 const f=d.frameLocator('iframe');await f.locator('#start').waitFor({state:'visible',timeout:30000});await snap('ready');
 await f.locator('#start').click();await f.locator('#start').waitFor({state:'hidden'});await snap('play');
 await f.locator('#arcadeReturn').click();await f.locator('#withGameConfirmCancel').click();await f.locator('#arcadeReturn').click();await f.locator('#withGameConfirmAccept').click();await d.locator('[data-picker]').waitFor({state:'visible'});assert.equal(await d.locator('iframe').count(),0);
 }else{
 await d.locator('[data-start]').click();const ready=d.locator(kind==='catch'?'[data-ready]':'[data-ready-start]');await ready.waitFor({state:'visible',timeout:60000});await snap('ready');
 await ready.click();await ready.waitFor({state:'hidden'});await d.locator('[data-play]').waitFor({state:'visible'});
 if(kind==='matching'){const first=d.locator('[data-left] .wm-card').first();await first.waitFor();const key=await first.getAttribute('data-id');await first.click();await d.locator('[data-right] .wm-card').evaluateAll((nodes,k)=>nodes.find(n=>n.dataset.id===k).click(),key);assert.equal(await d.locator('[data-score]').textContent(),'1');}
 await snap('play');await d.locator('[data-quit]').evaluate(b=>b.click());await page.locator('#withGameConfirmCancel').click();assert.equal(await d.locator('[data-play]').isVisible(),true);await d.locator('[data-quit]').evaluate(b=>b.click());await page.locator('#withGameConfirmAccept').click();await d.locator('[data-result]').waitFor({state:'visible'});await d.locator(kind==='catch'?'[data-result-menu]':'[data-back]').waitFor({state:'visible'});await d.locator(kind==='catch'?'[data-result-menu]':'[data-back]').click({timeout:30000});await d.locator('[data-menu]').waitFor({state:'visible'});
 }
 assert.deepEqual(await page.evaluate(()=>calls),[],'Abort must not credit coins or completion');
 assert.deepEqual(errors,[],'Unexpected browser errors');report.push({kind,publicRelease,ok:true});
 }catch(err){report.push({kind,publicRelease,ok:false,error:String(err),errors});await page.screenshot({path:out+'/'+target+'-'+kind+'-failure.png'}).catch(()=>{});}finally{await page.close();}
 }await context.close();
 }
}finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
assert.equal(report.length,8);assert(report.every(r=>r.ok),JSON.stringify(report));console.log('Arcade UI browser smoke passed',target);
