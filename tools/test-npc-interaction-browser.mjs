import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin=process.env.INTERACTION_ORIGIN||'http://127.0.0.1:8858';
const source=process.env.INTERACTION_SOURCE||'world/index.html',out=process.env.INTERACTION_EVIDENCE||null;
const program=await fs.readFile(source,'utf8');
const needle=" touchInteract.addEventListener('click',()=>{";
assert.equal(program.split(needle).length,2);
const probe= ` // Test harness only: replace walking to an existing interaction anchor with moving the actual player's position.
 window.interactionTestApproach=kind=>{
  let p=null,face=null;
  if(kind==='wizard')p=meadowWizard&&{x:meadowWizard.x,z:meadowWizard.z+1.7};
  if(kind==='coach')p=academyCoach&&{x:academyCoach.x,z:academyCoach.z+1.55};
  if(kind==='apprentice')p=academyApprentice&&{x:academyApprentice.x,z:academyApprentice.z+1.6};
  if(kind==='fashion')p=fashionClerk&&{x:fashionClerk.x,z:fashionClerk.z+1.4};
  if(kind==='gift')p=christmasGift&&{x:christmasGift.x,z:christmasGift.z+1.1};
  if(kind==='enter'||kind==='exit'){const d=kind==='enter'?doors.find(d=>d.id==='motion-academy')||doors.find(d=>d.id==='east-south'):doors[0];p=d?.front;face=d?.heading;}
  if(kind==='bench')p=benches.find(b=>b.kind==='sofa'||b.kind==='stool')?.front||benches[0]?.front;
  if(kind==='game'){const c=matchingArcade||catchArcade||arcade;p=c?.front;}
  if(!p||!Number.isFinite(p.x+p.z))return false;
  player.position.set(p.x,groundHeightAt(p.x,p.z),p.z);
  if(Number.isFinite(face)){heading=face;player.rotation.y=face;yaw=face+Math.PI;}
  followCamera(0,true);camera.updateMatrixWorld();
  return true;
 };
 `;
const html=program.replace(needle,probe+needle);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report=[];
async function run(admin,mobile){
 const context=await browser.newContext({viewport:mobile?{width:412,height:870}:{width:1080,height:750},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
 await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
  const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
  if(!rel||rel.includes('..'))return r.abort();
  try{await r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH||'node_modules/three',rel))});}catch{return r.abort();}
 });
 await context.route(url=>new URL(url).origin===origin&&['/world/','/world/index.html'].includes(new URL(url).pathname),r=>r.fulfill({contentType:'text/html',body:html}));
 await context.route(origin+'/__interaction_test__*',r=>{
  const u=new URL(r.request().url()),url=u.searchParams.get('world');
  assert.ok(url.startsWith('/world/?'));
  return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>let world=document.getElementById("world");window.withWorldAccess=w=>world.contentWindow===w;window.withWorldDirection=w=>window.withWorldAccess(w)?(innerWidth>innerHeight?"landscape":"portrait"):null;world.src='+JSON.stringify(url)+';</script>'});
 });
 const page=await context.newPage(),errors=[];
 // Test-only save progress so the actual public winter travel guard allows this fixture.
 await context.addInitScript(()=>{try{localStorage.setItem('WITH.world.portal-spellbook.v1','learned');}catch{}});
 page.on('pageerror',e=>errors.push(e.message));
 const f=page.frameLocator('#world');
 async function navigate(map,house){
  const url='/world/?map='+encodeURIComponent(map)+(house?'&house='+encodeURIComponent(house):'')+(admin?'&admin=1':'');
  await page.goto(origin+'/__interaction_test__?world='+encodeURIComponent(url),{waitUntil:'commit',timeout:95000});
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  await f.locator('#worldVersionNumber').waitFor({state:'attached',timeout:120000});
 }
 const cases={
  apprentice:{label:'대화하기',id:'#academyApprenticeAction',dialog:'#academyApprenticeDialog',name:'수제자'},
  coach:{label:'대화하기',id:'#academyNpcAction',dialog:'#motionAcademyDialog',name:'루미'},
  wizard:{label:'대화하기',id:'#wizardNpcAction',dialog:'#wizardDialog',name:'산타'},
  fashion:{label:'상점',id:'#fashionNpcAction',dialog:'#fashionShop',name:'위드패션'},
  gift:{label:'열기',id:'#christmasGiftAction',dialog:'#christmasGiftDialog',name:'선물'},
  enter:{label:'들어가기',id:'#houseAction',name:'모션 아카데미'},
  exit:{label:'나가기',id:'#houseAction',name:'모션 아카데미'},
  bench:{label:'앉기',id:'#benchAction',name:/소파|의자|벤치/},
  game:{label:'게임하기',id:'#arcadeAction',dialog:'#wordMatchingDialog',name:/워드 매칭|워드 연금술사|워드 캐치|캐치캐치|Drop the Beat/},
 };
 async function test(kind,{open=true,key=false}={}){
  const data=cases[kind],selector=mobile?'#touchInteract':data.id;
  const moved=await f.locator('#stage').evaluate((_,id)=>window.interactionTestApproach(id),kind);
  assert.equal(moved,true,kind+' target available');
  const a=f.locator(selector);
  await a.waitFor({state:'visible',timeout:25000});
  const copy=await a.evaluate(e=>({text:e.textContent,aria:e.getAttribute('aria-label'),title:e.title,shortcuts:e.getAttribute('aria-keyshortcuts')}));
  assert.equal(copy.text,data.label,kind+' visible copy');
  assert.match(copy.aria,typeof data.name==='string'?new RegExp(data.name):data.name);
  if(!mobile){assert.equal(copy.shortcuts,'F');assert.ok(copy.title.endsWith('[F]'));}
  if(out&&kind==='apprentice'){await fs.mkdir(out,{recursive:true});await a.screenshot({path:path.join(out,(admin?'admin':'release')+'-'+(mobile?'mobile':'desktop')+'.png')});}
  if(open&&data.dialog){
   if(key)await a.press('f');else if(mobile)await a.tap();else await a.click();
   const d=f.locator(data.dialog+'[open]');await d.waitFor({state:'visible',timeout:15000});
   assert.ok((await d.locator('h2').first().textContent()).trim());
   await d.evaluate(el=>el.close());
  }else if(open&&(kind==='enter'||kind==='exit')){
   const expected=new RegExp(kind==='enter'?'[?&]house=motion-academy':'[?&]fromHouse=motion-academy');
   const frame=page.frames().find(frame=>expected.test(frame.url())||new URL(frame.url()).pathname==='/world/');
   // A real document request proves this button dispatched the intended
   // route. Its new scene can take longer to commit on software WebGL.
   const transition=page.waitForRequest(req=>req.isNavigationRequest()&&req.frame()===frame&&expected.test(req.url()),{timeout:45000});
   await Promise.all([transition,mobile?a.tap():a.click()]);
  }else if(open&&kind==='bench'){
   if(mobile)await a.tap();else await a.click();
   await f.locator(selector).filter({hasText:'일어나기'}).waitFor({state:'visible',timeout:12000});
  }
  report.push({world:admin?'admin':'release',surface:mobile?'mobile':'desktop',interaction:kind,...copy,activated:open});
  console.error('passed',admin?'admin':'release',mobile?'mobile':'desktop',kind,open?'activated':'caption');
 }
 try{
  await navigate('meadow','motion-academy');await test('coach',{key:!mobile});await test('apprentice');
  await test('exit');
  await navigate('meadow');await test('wizard');await test('enter');
  await navigate('christmas');await test('gift');
  await navigate('meadow','with-fashion');await test('fashion');
  await navigate('meadow','east-north');await test('game');await test('bench');
  assert.deepEqual(errors,[]);
 }catch(error){console.error('Failed:',admin,mobile,errors,report.at(-1));throw error;}
 finally{await context.close();}
}
try{
 for(const admin of [false,true])for(const mobile of [true,false]){
  if(process.env.INTERACTION_ROUTE&&(admin?'admin':'release')!==process.env.INTERACTION_ROUTE)continue;
  if(process.env.INTERACTION_SURFACE&&(mobile?'mobile':'desktop')!==process.env.INTERACTION_SURFACE)continue;
  await run(admin,mobile);
 }
 console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
