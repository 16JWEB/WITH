
import assert from 'node:assert/strict';
import {WORLD_VERSION} from '../world/with-world-version.mjs';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(),origin='http://127.0.0.1:18939';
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
    const near="window.__heldState=()=>{const collect=root=>{const rows=[];root?.traverse(n=>{if(!n.userData?.danceAttachment)return;let vis=true;for(let k=n;k;k=k.parent){if(!k.visible)vis=false;if(k===root)break;}rows.push({name:n.name,slot:n.userData.danceAttachment,visible:vis,self:n.visible});});return rows;};return {main:collect(player),clones:formationClones.map(c=>({id:c.id,props:collect(c.root),ready:!!c.pmxAvatarRuntime||!!c.avatarRuntime})),state:document.documentElement.dataset.duetState,time:arrest2TestDance?.time??0,stored:JSON.parse(localStorage.getItem(adminWorld?'WITH.admin.world.avatar.v1':'WITH.world.avatar.v1')||'{}')};};window.__mixedClones=n=>{cloneLessonReady=true;cloneLearnedTier=n;cloneSettings.count=n;for(let i=0;i<4;i++){cloneSettings.members[i].character=adminWorld?['usagi','leni','felix','usagi'][i]:'same';cloneSettings.members[i].avatarMode='custom';cloneSettings.members[i].avatar={hands:['royal-fan','moon-wand','gamst-watergun','royal-fan'][i],head:'royal-hat'};}selectCloneGroup(cloneGroup(cloneSettings.formation));setCloneFormation(n);return cloneFormation;};window.__directIts=()=>startDuetTest(\"itsme-hands-A\",null,{neonPolish:false});window.__itsGate=()=>itsmeWorldAccess(\"itsme-hands-A\");window.__itsQA=()=>({time:arrest2TestDance?.time??0,roles:formationClones.filter(c=>c.sharedPose).map(c=>c.sharedRole)});window.__itsClones=(n,tier=4)=>{cloneLessonReady=true;cloneLearnedTier=tier;cloneSettings.count=n;selectCloneGroup(cloneGroup(cloneSettings.formation));setCloneFormation(n);return cloneFormation;};window.__itsSeek=t=>{const a=window.__itsAudio;if(!a)return null;a.currentTime=t;return {duration:a.duration};};const ItsTestAudio=window.Audio;window.Audio=new Proxy(ItsTestAudio,{construct(target,args){const a=Reflect.construct(target,args);if(String(args[0]).includes('ITSME_S.m4a'))window.__itsAudio=a;return a;}});"+"window.__pikaRest=()=>{const body=rig.getObjectByName(\"Sculpted seamless head and body\"),rest=body.geometry.getAttribute(\"withRestPosition\"),position=body.geometry.getAttribute(\"position\"),shader={vertexShader:\"#include <begin_vertex>\",fragmentShader:\"#include <tonemapping_fragment>\",uniforms:{}};body.material.onBeforeCompile(shader,renderer);return {wear:body.material.customProgramCacheKey().includes(\"with-pikachu-original-shape\")&&shader.vertexShader.includes(\"vPikaRest = withRestPosition;\"),separate:!!rest&&rest!==position&&rest.array!==position.array,count:rest?.count??null,positionCount:position.count};};window.__nearCoach=()=>{ player.position.set(0,groundHeightAt(0,-2.5),-2.5); camera.updateMatrixWorld(true); };window.__stopNeon=()=>stopMojiriDance(true);window.__handsState=()=>({char:originalPmxTest?.selected||'usagi',id:arrest2TestDance?.danceId,state:document.documentElement.dataset.duetState,time:arrest2TestDance?.time??0});window.__selectTest=async id=>{stopMojiriDance(true);return id==='usagi'?originalPmxTest.restore():await originalPmxTest.select(id);};window.__directNeon=()=>playWorldDance('duet-a');";
    const marker='   startAcademyMotionPreview=()=>';
    assert(src.includes(marker));
    const probe="window.__shopActors=()=>({time:inlineDance?.position??0,worldClones:formationClones.length,active:inlineDance?.active===true,actors:(inlineDance?.renderedActors??[]).map(a=>{const items=[];let first=null;a.group.traverse(n=>{if(n.userData?.danceAttachment){let visible=true;for(let k=n;k;k=k.parent){if(!k.visible)visible=false;if(k===a.group)break;}if(visible)items.push(n.userData.danceAttachment);}if(!first&&n.isBone)first=n;});return {id:a.id,role:a.role,items,skinned:!!first};})});";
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
 const page=await ctx.newPage(),errors=[],requests=[];page.on('request',r=>requests.push(r.url()));page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log(m.text());});
 const admin=!process.argv.includes('--public');await page.goto(origin+'/host'+(admin?'?admin':''));
 const w=page.frameLocator('#world');
 await w.locator('#worldVersionNumber').waitFor({state:'attached'});
 await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const frame=page.frames().find(f=>f.url().includes('/world/'));
 const openDance=async()=>{
  await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();
  const inv=w.locator('#avatarInventory');await inv.getByRole('button',{name:'모션',exact:true}).click();
  await inv.locator('[data-tab="dance"]').click();return inv;
 };
 const openAcademy=async()=>{
  await frame.evaluate(()=>window.__nearCoach());
  if(mobile)await w.locator('#touchInteract').tap();else await w.locator('#academyNpcAction').click();
  const shop=w.locator('#motionAcademyDialog');await shop.locator('[data-tab="dance"]').click();return shop;
 };

 const initial=await frame.evaluate(async admin=>{const m=await import('/world/with-coin.js'),wallet=(admin?m.createAdminWallet:m.createWorldWallet)({canAccess:()=>true});try{
  const earn=await wallet.earn({id:'held-prop-fixture',source:'event',amount:6500});if(!earn.ok)throw Error(earn.code);
  for(const [id,price] of [['royal-fan',900],['royal-hat',500],['moon-wand',600],['gamst-watergun',500]]){const r=await wallet.purchaseFashion(id,price);if(!r.ok)throw Error(id+' '+r.code);}
  if(!admin){const r=await wallet.purchaseDance('itsme-hands',3000);if(!r.ok)throw Error(r.code);}
  const outfit={hands:'royal-fan',head:'royal-hat',royalFanStyle:'black_lacquer'};
  localStorage.setItem(admin?'WITH.admin.world.avatar.v1':'WITH.world.avatar.v1',JSON.stringify(outfit));return outfit;
 }finally{wallet.dispose();}},admin);
 await frame.evaluate(()=>location.reload()).catch(()=>{});await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const state=()=>frame.evaluate(()=>window.__heldState());
 const has=(items,slot)=>items.some(x=>x.slot===slot&&x.visible);
 await frame.waitForFunction(()=>{const s=window.__heldState();return s.main.some(n=>n.slot==='hands'&&n.visible)&&s.main.some(n=>n.slot==='head'&&n.visible);},null,{timeout:45000});
 const pre=await state();assert.deepEqual(pre.stored,initial);
 // Shop previews use an isolated replica, and must not show a hand prop.
 const shop=await openAcademy(),row=shop.locator('[data-dance-id=itsme-hands]');await row.waitFor();
 for(const id of ['itsme-hands-A','itsme-hands-shop-group']){
  await row.locator('[data-dance-preview="'+id+'"]').click();
  await frame.waitForFunction(n=>{const r=window.__shopActors();return r.actors.length===n&&r.time>.05&&r.actors.every(a=>a.skinned&&a.items.includes('head')&&!a.items.includes('hands'));},id.endsWith('group')?5:1,{timeout:45000});
  assert(has((await state()).main,'hands'),'Preview must not alter actual equipped world prop');
 }
 await shop.getByRole('button',{name:'\uB2EB\uAE30',exact:true}).click();
 const begin=async(n)=>{
  await frame.evaluate(n=>window.__mixedClones(n),n);
  await frame.waitForFunction(n=>{const q=window.__heldState();return q.clones.length===n&&q.clones.every(c=>c.ready&&c.props.some(p=>p.slot==='hands'&&p.visible));},n,{timeout:90000});
  const before=await state();assert(has(before.main,'hands'));assert(has(before.main,'head'));assert.deepEqual(before.stored,initial);
  const inv=await openDance(),row=inv.locator('[data-dance-id=itsme-hands]');await row.waitFor();
  if(!n)await row.getByRole('button',{name:'\uC787\uCE20\uBBF8 A \uCDA4\uCD94\uAE30'}).click();
  else{await row.getByRole('button',{name:n===4?'5\uC778 \uAD70\uBB34':'\uB4C0\uC5E3',exact:true}).click();await row.getByRole('button',{name:'\uD568\uAED8 \uCD94\uAE30'}).click();}
  await frame.waitForFunction(n=>{const q=window.__heldState();return q.state==='playing'&&q.time>.15&&q.clones.length===n&&!q.main.some(p=>p.slot==='hands'&&p.visible)&&q.clones.every(c=>c.props.some(p=>p.slot==='hands')&&!c.props.some(p=>p.slot==='hands'&&p.visible));},n,{timeout:45000});
  const during=await state();assert(has(during.main,'head'));assert.deepEqual(during.stored,initial);for(const c of during.clones)if(c.id==='usagi')assert(has(c.props,'head'));
  console.log('PLAY',n,'clones',during.clones.map(c=>c.id).join(','),'hand props hidden, clothes/hat retained');
  await frame.evaluate(()=>window.__stopNeon());
  await frame.waitForFunction(n=>{const q=window.__heldState();return q.main.some(p=>p.slot==='hands'&&p.visible)&&q.clones.length===n&&q.clones.every(c=>c.props.some(p=>p.slot==='hands'&&p.visible));},n,{timeout:45000});
  const after=await state();assert.deepEqual(after.stored,initial);assert(has(after.main,'head'));
  for(let i=0;i<n;i++){assert.equal(after.clones[i].id,before.clones[i].id);assert.deepEqual(after.clones[i].props.filter(p=>p.visible).map(p=>p.name).sort(),before.clones[i].props.filter(p=>p.visible).map(p=>p.name).sort());}
 };
 for(const n of (admin?[0,1,2,3,4]:[0,1]))await begin(n);
 assert.deepEqual(errors,[]);console.log((admin?'Admin':'Public')+' PASS equipped hands-slot visibility before/during/after + independent shop previews.');
}finally{await browser.close();}
