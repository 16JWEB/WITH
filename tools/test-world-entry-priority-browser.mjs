
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
const deps=process.env.WITH_BROWSER_DEPS;
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const repo=process.cwd(),origin='http://127.0.0.1:18799';
const old='21a8428346115d9bbf8a57fac58ac4a034ad4371';
const baselineFiles=new Set(['world/index.html','world/arrest-world-dance-admin.mjs','world/with-world-version.mjs']);
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.m4a':'audio/mp4'};
const initialOptional=/motion-dance-inline-admin\.mjs|arrest-41s\.m4a|firestarter-shared\.motion|ITSME_S\.m4a|FIRESTARTER\.rotation|itsme-new\/[A-E]\.rotation/;
const results=[];const outdoor=process.argv.includes('--outdoor');
try{
 for(const mobile of [false,true])for(const mode of outdoor?['candidate']:['baseline','candidate']){
  const ctx=await browser.newContext(mobile?{viewport:{width:400,height:785},hasTouch:true,isMobile:true,deviceScaleFactor:1}:{viewport:{width:1100,height:800}});
  const requests=[],errors=[];
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin===origin&&u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;'+(outdoor?'localStorage.setItem("WITH.admin.world.test-character.v1","leni");document.getElementById("world").src="/world/?admin=1&map='+(mobile?'christmas':'meadow')+'&pmxVerify=1";':'document.getElementById("world").src="/world/?admin=1&map=meadow&house=motion-academy";')+'</script>'});
   let file,rel;
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/'))file=path.join(deps,'three',u.pathname.split('three@0.170.0/')[1]);
   else if(u.origin===origin){rel=decodeURIComponent(u.pathname).slice(1)+(u.pathname.endsWith('/')?'index.html':'');file=path.resolve(repo,rel);if(!file.startsWith(repo+path.sep))return r.abort();}
   else return r.abort();
   try{
    let b=mode==='baseline'&&baselineFiles.has(rel)?execFileSync('git',['show',old+':'+rel],{maxBuffer:3*1024*1024}):await fs.readFile(file);
    if(rel==='world/index.html'){
     let s=b.toString('utf8');const marker=" touchInteract.addEventListener('click',()=>{";
     assert(s.includes(marker));
     s=s.replace(marker,"window.__entryProbe=()=>({x:player.position.x,z:player.position.z,firstFrame,character:originalPmxTest?.selected??'usagi',loading:loading.hidden,version:document.getElementById('worldVersionNumber').textContent});window.__entryNear=()=>{player.position.set(0,groundHeightAt(0,-2.5),-2.5);};"+marker);
     b=Buffer.from(s);
    }
    if(/\.m?js$/.test(file))await new Promise(r=>setTimeout(r,65));
    const range=r.request().headers()['range'];
    if(range&&file.endsWith('.m4a')){const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],z=m[2]?Math.min(+m[2],b.length-1):b.length-1;if(a<=z)return r.fulfill({status:206,contentType:'audio/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+z+'/'+b.length},body:b.subarray(a,z+1)});}}
    return r.fulfill({contentType:mime[path.extname(file)]??'application/octet-stream',body:b});
   }catch(e){return r.fulfill({status:404,body:String(e)});}
  });
  const start=Date.now();await page.goto(origin+'/host',{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('#world');await frame.locator('#loading').waitFor({state:'hidden',timeout:90000});
  const ms=Date.now()-start;const f=page.frames().find(x=>x.url().includes('/world/'));
  const state=await f.evaluate(()=>({probe:window.__entryProbe(),gpu:document.documentElement.dataset.worldGpuWarmup,ms:document.documentElement.dataset.worldGpuWarmupMs}));
  const initial=[...requests],optional=initial.filter(x=>initialOptional.test(x)).map(x=>new URL(x).pathname);
  const item={mobile,mode,ms,requests:initial.length,optional,state};console.log(JSON.stringify(item));results.push(item);
  assert(state.probe.loading&&!state.probe.firstFrame);
  if(mode==='candidate'){
   assert.equal(optional.length,0,'No motion preview module or optional dance media at entry');
   assert.equal(state.probe.version,'4.46');if(outdoor)assert.equal(state.probe.character,'leni','Restore the saved character before first frame');
   // Actual player movement on desktop; on touch, UI open/close and preview entry still function.
   if(!mobile){await frame.locator('#stage canvas').first().focus();await page.keyboard.down('ArrowUp');await page.waitForTimeout(420);await page.keyboard.up('ArrowUp');const after=await f.evaluate(()=>window.__entryProbe());assert(Math.hypot(after.x-state.probe.x,after.z-state.probe.z)>.05,'World movement is available after first render');}
   if(outdoor){assert.deepEqual(errors,[]);await ctx.close();continue;}
   await f.evaluate(()=>window.__entryNear());
   if(mobile)await frame.locator('#touchInteract').tap();else await frame.locator('#academyNpcAction').click();
   const shop=frame.locator('#motionAcademyDialog');await shop.locator('[data-tab="dance"]').click();
   await shop.locator('[data-dance-preview="itsme-new-A"]').click();
   await shop.locator('.dance-transport input[type=range]').evaluate(async el=>{for(let i=0;i<100;i++){if(Number(el.value)>.2)return;await new Promise(r=>setTimeout(r,100));}throw Error('lazy dance did not advance');});
   assert(requests.some(u=>u.includes('motion-dance-inline-admin.mjs')));
   assert(requests.some(u=>u.includes('itsme-new/A.rotation')));
   await shop.locator('[data-close]').click();
   assert.deepEqual(errors,[]);
  }
  await ctx.close();
 }
 console.log('RESULTS '+JSON.stringify(results));
}finally{await browser.close();}

