import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd();
const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/waygate-test'){
 const pub=u.searchParams.has('public'),locked=u.searchParams.has('locked'),garden=u.searchParams.has('garden'),map=garden?'meadow':'christmas',pos={version:1,map,house:null,position:{x:0,z:28,heading:0},camera:{yaw:0,pitch:.18,distance:9}};
 res.setHeader('Content-Type','text/html');res.end('<style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.'+(pub?'world':'admin')+'.portal-spellbook.v1",'+JSON.stringify(locked?'none':'learned')+');localStorage.setItem("WITH.'+(pub?'':'admin.')+'world.checkpoint.v1",'+JSON.stringify(JSON.stringify(pos))+');f.src="/world/?engine=1&map='+map+'&waygateVerify=1'+(pub?'':'&admin=1')+'"</script>');return;
 }
 const name=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));assert.ok(name.startsWith(root+path.sep));const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[path.extname(name)]||'application/octet-stream';res.setHeader('Content-Type',type);res.end(await fs.readFile(name));
 }catch{res.statusCode=404;res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--mute-audio']});
 const garden=process.argv.includes('--garden'),pub=process.argv.includes('--public'),mobile=process.argv.includes('--mobile'),page=await browser.newPage({viewport:mobile?{width:400,height:785}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile});
 await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin===origin)return r.continue();if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('three@0.170.0/')){try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});}catch{}}return r.abort();});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE',e.message)});page.on('console',m=>{if(/Waygate|Shader Error|World map unavailable|world recovery/i.test(m.text()))console.log('CONSOLE',m.text())});
 await page.goto(origin+'/waygate-test?'+(garden?'garden&':'')+(pub?'public&':'')+(process.argv.includes('--locked')?'locked':''));const f=page.frameLocator('iframe');
 await f.locator('#loading[hidden]').waitFor({state:'attached',timeout:65000});assert.equal(await f.locator('#worldVersionNumber').textContent(),pub?'2.80':'4.64');
 const sites=JSON.parse(await f.locator('#stage').getAttribute('data-waygate-sites'));console.log('SITES',JSON.stringify(sites));assert.equal(sites.length,5);
 await f.locator('#worldMenuToggle').click();await f.locator('#worldMapToggle').click();const map=f.locator('#withWorldMap');
 await map.locator('[data-waygate]').first().waitFor();assert.equal(await map.locator('[data-waygate]').count(),5);
 if(process.argv.includes('--locked')){assert.equal(await map.locator('[data-waygate][aria-disabled=true]').count(),5);const b=await map.locator('[data-waygate=plaza]').boundingBox();assert.ok(b);await page.mouse.click(b.x+b.width/2,b.y+b.height/2);assert.equal(await map.isVisible(),true);console.log('LOCKED passed');}
 else{
 if(process.env.WAYGATE_SHOTS)await page.screenshot({path:path.join(process.env.WAYGATE_SHOTS,mobile?(garden?'garden-map-mobile.png':'waygate-map-mobile.png'):(garden?'garden-map.png':'waygate-map.png'))});
 for(const id of (process.argv.includes('--all')?sites.map(s=>s.id):[process.env.WAYGATE_TARGET||(garden?'garden':'plaza')])){
 await f.locator('#stage').evaluate(el=>el.dataset.worldInstance='unchanged');const dest=sites.find(p=>p.id===id);const marker=map.locator('[data-waygate='+id+']');if(mobile)await marker.tap();else await marker.click();await page.waitForTimeout(2400);if(process.env.WAYGATE_SHOTS)await page.screenshot({path:path.join(process.env.WAYGATE_SHOTS,'waygate-cast-'+id+(mobile?'-mobile':'')+'.png')});
 await page.waitForFunction(({pub,x,z})=>{const w=document.querySelector('iframe').contentWindow;w.withSaveCheckpoint?.();const c=JSON.parse(localStorage.getItem(pub?'WITH.world.checkpoint.v1':'WITH.admin.world.checkpoint.v1'));return c&&Math.hypot(c.position.x-x,c.position.z-z)<.2},{pub,x:dest.x,z:dest.z},{timeout:20000});
 assert.equal(await f.locator('#stage').evaluate(el=>el.dataset.worldInstance),'unchanged','Same map must keep the original world document');
 await f.locator('#loading[hidden]').waitFor({state:'attached',timeout:65000});await page.waitForTimeout(1800);
 const checkpoint=await page.evaluate(pub=>{const w=document.querySelector('iframe').contentWindow;w.withSaveCheckpoint?.();return JSON.parse(localStorage.getItem(pub?'WITH.world.checkpoint.v1':'WITH.admin.world.checkpoint.v1'));},pub);console.log('ARRIVED',id,checkpoint.position);
 assert.ok(Math.hypot(checkpoint.position.x-dest.x,checkpoint.position.z-dest.z)<.2);
 if(process.env.WAYGATE_SHOTS)await page.screenshot({path:path.join(process.env.WAYGATE_SHOTS,'waygate-arrival-'+id+(mobile?'-mobile':'')+'.png')});
 await f.locator('#worldMenuToggle').click();await f.locator('#worldMapToggle').click();await map.locator('[data-waygate]').first().waitFor();
 }
 }
 if(process.argv.includes('--cross')){
  const destMap=garden?'christmas':'meadow',destId=garden?'canal':'windmill',tab=map.locator('[data-map='+destMap+']');if(mobile)await tab.tap();else await tab.click();
  const target=map.locator('[data-waygate='+destId+']');await target.waitFor();if(mobile)await target.tap();else await target.click();
  await page.waitForFunction(destMap=>document.querySelector('iframe').contentWindow?.location.search.includes('map='+destMap),destMap,{timeout:35000});await f.locator('#loading[hidden]').waitFor({state:'attached',timeout:65000});await page.waitForTimeout(1800);
  const reached=await page.evaluate(pub=>{const w=document.querySelector('iframe').contentWindow;w.withSaveCheckpoint?.();return JSON.parse(localStorage.getItem(pub?'WITH.world.checkpoint.v1':'WITH.admin.world.checkpoint.v1'));},pub);
  assert.equal(reached.map,destMap);const points=JSON.parse(await f.locator('#stage').getAttribute('data-waygate-sites'));const dest=points.find(p=>p.id===destId);assert.ok(Math.hypot(reached.position.x-dest.x,reached.position.z-dest.z)<.2);console.log('CROSS MAP arrived',destMap,destId,reached.position);
 }
 assert.deepEqual(errors,[]);
}finally{await browser?.close();server.closeAllConnections();server.close();}
