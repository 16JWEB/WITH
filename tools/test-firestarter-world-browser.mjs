import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(new URL('..',import.meta.url).pathname),out=resolve(root,'qa-output');await mkdir(out,{recursive:true});
const world=await readFile(resolve(root,'world/index.html'),'utf8');
const marker='last=performance.now();requestAnimationFrame(frame);';
assert.equal(world.split(marker).length,2);
const hook=`
if(adminWorld&&hasAdminAccess()){
 const samples=[];let lastDraw=0;
 const originalRender=renderer.render.bind(renderer);
 renderer.render=(...args)=>{
  const active=mojiriDance?.active&&danceMode==='firestarter';
  const before=performance.now();originalRender(...args);const after=performance.now();
  if(active){const t=firestarterPlayback?.time();samples.push({t:Number.isFinite(t)?t:null,dt:lastDraw?after-lastDraw:0,renderMs:after-before,draws:renderer.info.render.calls,stopping:mojiriDance.stopping});lastDraw=after;}else lastDraw=0;
 };
 window.__firestarterQA={
  ready:()=>loading.hidden&&!!firestarterAudio?.ready&&!!firestarterPlayback,
  state:()=>({active:!!mojiriDance?.active&&danceMode==='firestarter',stopping:!!mojiriDance?.stopping,ready:!!firestarterAudio?.ready,t:firestarterPlayback?.time(),hint:skillHint.textContent,loading:loading.textContent,draws:renderer.info.render.calls,glError:renderer.getContext().getError(),floorSpace:firestarterFloorSpace(),rigFinite:rig.matrixWorld.elements.every(Number.isFinite),costumes:rig.children.filter(n=>n.visible&&n.name.startsWith('Avatar · ')).map(n=>n.name),samples:samples.slice()}),
  prepare:()=>{if(firestarterFloorSpace())return true;const old=player.position.clone();for(let z=-8;z<=8;z+=2)for(let x=-8;x<=8;x+=2){const pos={x:old.x+x,z:old.z+z};if(Math.abs(pos.x)>WORLD_LIMIT-4||Math.abs(pos.z)>WORLD_LIMIT-4||!segmentClear(pos,pos,obstacles,1))continue;player.position.set(pos.x,groundHeightAt(pos.x,pos.z),pos.z);if(firestarterFloorSpace())return true;}player.position.copy(old);return false;}
 };
}
`;
const instrumented=world.replace(marker,hook+marker);
const parent='<!doctype html><meta charset=utf-8><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><script>window.withWorldAccess=child=>document.querySelector("iframe")?.contentWindow===child;<\/script><iframe src="/world/?admin=1&ui=2&map=meadow&scarfTest=overlap9straight&pikachuTest=16"></iframe>';
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/qa-parent'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(parent);}if(u.pathname==='/world/'||u.pathname==='/world/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(instrumented);}const p=resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+sep))throw Error('path');const data=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
const reports=[];
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 for(const profile of [{name:'desktop-basic',viewport:{width:1100,height:760},outfit:{}},{name:'mobile-basic',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{}},{name:'desktop-elsa',viewport:{width:1100,height:760},outfit:{costume:'elsa-dress',head:'elsa-hair',back:'elsa-cape',feet:'elsa-shoes'}},{name:'mobile-mojiri',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{head:'mojiri-hair',face:'mojiri-marker',top:'mojiri-top',bottom:'mojiri-bottom',feet:'mojiri-feet'}},{name:'mobile-pikachu',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{costume:'pikachu-outfit',back:'pikachu-tail'}}]){
  const {name,outfit,...options}=profile,context=await browser.newContext(options),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{const suffix=new URL(route.request().url()).pathname.split('/three@0.170.0/')[1];try{const p=resolve(root,'node_modules/three',suffix);assert.ok(p.startsWith(resolve(root,'node_modules/three')+sep));await route.fulfill({status:200,contentType:'text/javascript',body:await readFile(p)});}catch{await route.abort();}});
  await context.addInitScript(({outfit,origin})=>{if(location.origin===origin&&location.pathname.startsWith('/world'))localStorage.setItem('WITH.admin.world.avatar.v1',JSON.stringify(outfit));},{outfit,origin});
  try{
   await page.goto(origin+'/qa-parent');const frame=page.frames().find(f=>f!==page.mainFrame())||await page.waitForEvent('frameattached');
   await frame.waitForFunction(()=>window.__firestarterQA?.ready(),{},{timeout:120000});
   assert.ok(await frame.evaluate(()=>window.__firestarterQA.prepare()),'no clear test floor');
   await frame.locator('#skillToggle').click();await frame.locator('#firestarterDanceSkill').click();
   await frame.waitForFunction(()=>window.__firestarterQA.state().active,{}, {timeout:20000});
   for(const [name2,t] of [['arm',3],['turn',10],['floor',15]]){await frame.waitForFunction(t=>{const s=window.__firestarterQA.state();return s.active&&s.t>=t;},t,{timeout:45000});await page.screenshot({path:resolve(out,name+'-'+name2+'.png')});}
   await frame.waitForFunction(()=>!window.__firestarterQA.state().active,{}, {timeout:45000});const state=await frame.evaluate(()=>window.__firestarterQA.state());
   const timed=state.samples.filter(s=>s.t!==null&&!s.stopping);assert.ok(timed.length>10,'not enough real rendered samples');assert.ok(Math.max(...state.samples.map(s=>s.t??0))>=15.9,'audio not played to end');assert.ok(state.samples.some(s=>s.draws>0));assert.ok(state.rigFinite);assert.equal(state.glError,0);assert.equal(errors.length,0);
   const sorted=timed.map(s=>s.dt).filter(t=>t>0).sort((a,b)=>a-b);reports.push({name,ok:true,rendered:state.samples.length,intervalP95:sorted[Math.floor(sorted.length*.95)],costumes:state.costumes,softwareWebGL:true});
   await page.screenshot({path:resolve(out,name+'-recovered.png')});
  }catch(e){reports.push({name,ok:false,error:String(e),pageErrors:errors});await page.screenshot({path:resolve(out,name+'-failure.png')}).catch(()=>{});}
  finally{await context.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));}
console.log(JSON.stringify(reports,null,2));assert.ok(reports.length===5&&reports.every(r=>r.ok),'one or more browser profiles failed');
