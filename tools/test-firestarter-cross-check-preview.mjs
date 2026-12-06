import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(new URL('..',import.meta.url).pathname),out=resolve(root,'qa-output');await mkdir(out,{recursive:true});
const path='/world/firestarter-preview.html',url=path+'?admin=1&map=meadow&ui=2&scarfTest=overlap9straight&rotateFix=4&v=2.89-FS14&pikachuTest=16';
const preview=(await readFile(resolve(root,'.'+path),'utf8')).replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/','/node_modules/three/');
const parent='<!doctype html><meta charset=utf-8><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><script>window.withWorldAccess=child=>document.querySelector("iframe")?.contentWindow===child;<\/script><iframe src="'+url+'"></iframe>';
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.m4a':'audio/mp4','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/qa-parent'){res.writeHead(200,{'Content-Type':'text/html'});return res.end(parent);}if(u.pathname===path){res.writeHead(200,{'Content-Type':'text/html'});return res.end(preview);}const p=resolve(root,'.'+decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+sep))throw Error('path');res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(await readFile(p));}catch{if(!res.headersSent)res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser,context,page;const report={profile:process.env.QA_PROFILE||'desktop',checks:{},errors:[]};
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 const mobile=report.profile==='mobile';context=await browser.newContext({viewport:mobile?{width:412,height:820}:{width:1100,height:760},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'});page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
 await page.goto(origin+url,{waitUntil:'domcontentloaded'});await page.waitForURL('**/index.html?fsPreview=14#admin-world',{timeout:60000});await page.locator('#adminLoginView').waitFor({state:'visible'});assert.equal(await page.locator('#adminWorldSlot iframe').count(),0);report.checks.directEntryLogin=true;
 // Only the localhost QA parent grants its own iframe; never deployed, no PIN bypass in the actual app.
 await page.goto(origin+'/qa-parent',{waitUntil:'domcontentloaded'});const frame=page.frames().find(f=>f!==page.mainFrame())||await page.waitForEvent('frameattached');
 await frame.waitForFunction(()=>document.getElementById('loading')?.hidden&&document.getElementById('firestarterSoundtrack')?.textContent.includes('변경'),{},{timeout:180000});
 assert.equal(await frame.locator('#worldVersionNumber').textContent(),'2.89-FS14');report.checks.previewReady=true;
 await frame.evaluate(()=>{document.getElementById('skillToggle').click();document.getElementById('firestarterDanceSkill').click();});
 await frame.waitForFunction(()=>document.getElementById('firestarterDanceSkill')?.getAttribute('aria-pressed')==='true'||document.body.innerText.includes('최대 음원 간격'),{},{timeout:60000});
 await frame.waitForFunction(()=>document.body.innerText.includes('최대 음원 간격'),{},{timeout:60000});report.checks.diagnosticHud=true;
 await page.screenshot({path:resolve(out,'preview-playing.png')});
 await frame.waitForFunction(()=>document.getElementById('firestarterDanceSkill')?.getAttribute('aria-pressed')==='false',{},{timeout:90000});
 const storage=await frame.evaluate(()=>Object.keys(localStorage));assert.ok(storage.some(k=>k.startsWith('WITH.fsPreview14:')));assert.ok(!storage.some(k=>/^WITH\.admin\.world\.(avatar|checkpoint)/.test(k)));report.checks.previewStorage=true;report.checks.completed=true;
 await page.screenshot({path:resolve(out,'preview-finished.png')});assert.equal(report.errors.length,0);
}catch(e){report.error=String(e);await page?.screenshot({path:resolve(out,'preview-failure.png')}).catch(()=>{});throw e;}finally{console.log(JSON.stringify(report));await writeFile(resolve(out,'preview-report.json'),JSON.stringify(report,null,2));await browser?.close();await new Promise(r=>server.close(r));}
