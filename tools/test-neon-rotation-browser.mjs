
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(),origin='http://127.0.0.1:18788';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.svg':'image/svg+xml'};
try{
 const mobile=process.argv.includes('--mobile');
 const ctx=await browser.newContext(mobile?{viewport:{width:400,height:785},hasTouch:true,isMobile:true,deviceScaleFactor:1}:{viewport:{width:1100,height:800}});
 const route=async r=>{
  const u=new URL(r.request().url());
  const send=async (f)=>{
   let body=await fs.readFile(f);
   if(u.pathname==='/world/'){
    const src=body.toString('utf8'),start=" touchInteract.addEventListener('click',()=>{";
    assert(src.includes(start));
    const near="window.__itsQA=()=>({time:arrest2TestDance?.time??0,roles:formationClones.filter(c=>c.sharedPose).map(c=>c.sharedRole)});window.__itsClones=n=>{cloneLessonReady=true;cloneLearnedTier=4;cloneSettings.count=n;selectCloneGroup(cloneGroup(cloneSettings.formation));setCloneFormation(n);return cloneFormation;};window.__itsSeek=t=>{const a=window.__itsAudio;if(!a)return null;a.currentTime=t;return {duration:a.duration};};const ItsTestAudio=window.Audio;window.Audio=new Proxy(ItsTestAudio,{construct(target,args){const a=Reflect.construct(target,args);if(String(args[0]).includes('NEON-upload-audio-aligned-candidate-1486f.m4a'))window.__itsAudio=a;return a;}});"+"window.__pikaRest=()=>{const body=rig.getObjectByName(\"Sculpted seamless head and body\"),rest=body.geometry.getAttribute(\"withRestPosition\"),position=body.geometry.getAttribute(\"position\"),shader={vertexShader:\"#include <begin_vertex>\",fragmentShader:\"#include <tonemapping_fragment>\",uniforms:{}};body.material.onBeforeCompile(shader,renderer);return {wear:body.material.customProgramCacheKey().includes(\"with-pikachu-original-shape\")&&shader.vertexShader.includes(\"vPikaRest = withRestPosition;\"),separate:!!rest&&rest!==position&&rest.array!==position.array,count:rest?.count??null,positionCount:position.count};};window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__directNeon=()=>playWorldDance('duet-a');window.__neonFreeSpot=(id,lead=null)=>{const plan=lead?neonNew.plan(lead,cloneFormation):null;for(const x of [0,-2.5,2.5,-4,4])for(const z of [0,-2.5,2.5,-4,4]){player.position.set(x,groundHeightAt(x,z),z);if(neonRouteSpace(id,plan))return true;}return false;};window.__firestarterQA=()=>({char:originalPmxTest?.selected||'usagi',id:arrest2TestDance?.danceId,state:document.documentElement.dataset.duetState,error:document.documentElement.dataset.duetError,time:arrest2TestDance?.time||0,floor:firestarterFloorSpace(),hint:skillHint.textContent});window.__selectTest=async id=>{stopMojiriDance(true);return id==='usagi'?originalPmxTest.restore():await originalPmxTest.select(id);};window.__freeSpot=()=>{for(const [x,z] of [[0,0],[0,-2.5],[0,-4],[0,2.5],[0,4],[-2.5,0],[2.5,0],[-4,0],[4,0]]){player.position.set(x,groundHeightAt(x,z),z);if(firestarterFloorSpace(6.3,cloneFormation?rotateFormationOffsets(cloneOffsets(cloneSettings,cloneFormation),heading):[]))return true;}return false;};";
    const marker='   startAcademyMotionPreview=()=>';
    assert(src.includes(marker));
    const probe="window.__shopActors=()=>({time:inlineDance?.position??0,worldClones:formationClones.length,active:inlineDance?.active===true,actors:(inlineDance?.renderedActors??[]).map(a=>{const items=[];let first=null;a.group.traverse(n=>{if(n.visible&&n.userData?.danceAttachment)items.push(n.userData.danceAttachment);if(!first&&n.isBone)first=n;});return {id:a.id,role:a.role,items,skinned:!!first};})});";
    body=src.replace(start,near+start).replace(marker,probe+marker);
   }
   const range=r.request().headers().range;
   if(range&&f.endsWith('.m4a')){
    const m=range.match(/^bytes=(\d+)-(\d*)$/);if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;
     if(a<=b)return r.fulfill({status:206,contentType:mime['.m4a'],headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}
   }
   return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
  };
  try {
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/'))return await send(path.join(three,'three',u.pathname.split('three@0.170.0/')[1]));
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const f=document.querySelector("#world"),admin=location.search.includes("admin");window.withWorldAccess=w=>admin&&w===f.contentWindow;localStorage.setItem(admin?"WITH.admin.world.avatar.v1":"WITH.world.avatar.v1",JSON.stringify({head:"santa-hat"}));f.src="/world/?map=meadow&house=motion-academy"+(admin?"&admin=1":"");</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));if(!f.startsWith(root+path.sep))return r.abort();return await send(f);
  }catch(e){return r.fulfill({status:404,body:e.message});}
 };
 await ctx.route('**/*',route);
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text());});

 const w=page.frameLocator('#world');
 async function open(admin){
  await page.goto(origin+'/host'+(admin?'?admin':''));
  await w.locator('#worldVersionNumber').waitFor({state:'attached'});
  await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
  return page.frames().find(f=>f.url().includes('/world/'));
 }
 async function inv(){
  await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();
  const d=w.locator('#avatarInventory');await d.getByRole('button',{name:'모션',exact:true}).click();
  await d.locator('[data-tab="dance"]').click();return d;
 }
 const row=d=>d.locator('[data-dance-id="neon-new"]');
 let frame=await open(false);
 assert.equal(await w.locator('#worldVersionNumber').textContent(),'2.70');
 let d=await inv();assert.equal(await row(d).count(),0);await d.evaluate(el=>el.close());
 frame=await open(true);assert.equal(await w.locator('#worldVersionNumber').textContent(),'4.50');
 await frame.evaluate(()=>window.__nearCoach());
 if(mobile)await w.locator('#touchInteract').tap();else await w.locator('#academyNpcAction').click();
 const shop=w.locator('#motionAcademyDialog');await shop.locator('[data-tab="dance"]').click();
 assert.equal(await row(shop).locator('strong').textContent(),'V2 네온');
 for(const [id,roles] of [['neon-new-A',['neon-new-A']],['neon-new-B',['neon-new-B']],['neon-new-shop-duet',['neon-new-A','neon-new-B']]]){
  await row(shop).locator('[data-dance-preview="'+id+'"]').click();
  await frame.waitForFunction(r=>JSON.stringify(window.__shopActors().actors.map(a=>a.role))===JSON.stringify(r)&&window.__shopActors().time>.1,roles,{timeout:60000});
  for(const time of [7.85,17.2,23.4]){
   await shop.locator('.dance-transport input[type=range]').evaluate((el,t)=>{el.value=String(t);el.dispatchEvent(new Event('input',{bubbles:true}));},time);
   await frame.waitForFunction(t=>window.__shopActors().time>=t-.1,time,{timeout:10000});
  }
  assert.equal((await frame.evaluate(()=>window.__shopActors())).worldClones,0);
  console.log('SHOP',id,'PASS');
 }
 await shop.getByRole('button',{name:'닫기',exact:true}).click();
 for(const char of ['usagi','leni','felix','apprentice']){
  if(char!=='usagi'){const yes=await frame.evaluate(id=>window.__selectTest(id),char);assert(yes!==false);await frame.waitForFunction(id=>window.__firestarterQA().char===id,char,{timeout:90000});}
  for(const role of ['A','B']){
   const id='neon-new-'+role;
   assert(await frame.evaluate(id=>window.__neonFreeSpot(id),id),'floor space test fixture '+id);
   d=await inv();await row(d).getByRole('button',{name:'V2 네온 '+role+' 춤추기'}).click();
   await frame.waitForFunction(()=>['playing','error'].includes(window.__firestarterQA().state),null,{timeout:60000});
   const initial=await frame.evaluate(()=>window.__firestarterQA());assert.equal(initial.state,'playing',JSON.stringify(initial));assert.equal(initial.id,id);
   for(const time of [7.85,17.2,23.4]){const seek=await frame.evaluate(t=>window.__itsSeek(t),time);assert(seek?.duration>=23.4);await frame.waitForFunction(t=>window.__firestarterQA().time>=t-.1,time,{timeout:15000});}
   console.log(mobile?'MOBILE':'PC',char,id,'PASS');await frame.evaluate(()=>window.__stopNeon());await page.waitForTimeout(100);
  } assert.deepEqual(errors,[]);
 }
 await frame.evaluate(()=>window.__selectTest('leni'));
 await frame.waitForFunction(()=>window.__firestarterQA().char==='leni',null,{timeout:90000});
 d=await inv();await row(d).getByRole('button',{name:'V2 네온 듀엣 춤추기'}).click();assert.match(await d.locator('[data-error]').first().textContent(),/분신/);
 assert.equal(await frame.evaluate(()=>window.__itsClones(1)),1);await page.waitForTimeout(500);
 for(const lead of ['A','B']){
  const id='neon-new-'+lead;
  assert(await frame.evaluate(([id,lead])=>window.__neonFreeSpot(id,lead),[id,lead]),'duet floor space');
  await row(d).getByRole('button',{name:'V2 네온 듀엣 춤추기'}).click();await row(d).getByRole('button',{name:'본체 '+lead,exact:true}).click();
  await frame.waitForFunction(()=>['playing','error'].includes(window.__firestarterQA().state),null,{timeout:60000});
  assert.equal((await frame.evaluate(()=>window.__firestarterQA())).state,'playing');
  await frame.evaluate(()=>window.__itsSeek(23.4));await frame.waitForFunction(()=>window.__itsQA().time>23.3&&window.__itsQA().roles.length===1,null,{timeout:15000});
  assert.deepEqual((await frame.evaluate(()=>window.__itsQA())).roles,['neon-new-'+(lead==='A'?'B':'A')]);
  await frame.evaluate(()=>window.__stopNeon());d=await inv();
 }
 assert.deepEqual(errors,[]);console.log('PASS all profiles, two duet leads, old official preserved');
}finally{await browser.close();}
