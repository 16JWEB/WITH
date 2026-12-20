import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createFootstepsStore,detectPriorWorld,footprintDay} from '../world/with-footsteps.mjs';
const data=new Map(),storage=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
const old=Date.UTC(2026,11,17,16),now=Date.UTC(2026,11,20,12);
const store=createFootstepsStore({storage,clock:()=>now});
assert.equal(detectPriorWorld(storage,false),false);
data.set('WITH.world.portal-spellbook.v1','learned');
assert.equal(detectPriorWorld(storage,false),true);
assert.equal(detectPriorWorld(storage,true),false);
store.noteFirstWorld({prior:true});store.noteFirstWorld();
assert.deepEqual(await store.read({portalLearned:true,wallet:{readCloneLessonDates:async()=>({ok:true,learnedDates:[old]})}}),[
 {kind:'clone',title:'분신술 1단계를 배웠다',at:old},{kind:'visit',title:'처음 WITH에 도착했다',at:null},{kind:'portal',title:'순간이동을 배웠다',at:null}
]);
assert.equal(footprintDay(old),'2026.12.18');
const admin=createFootstepsStore({admin:true,storage,clock:()=>now});admin.noteFirstWorld();admin.notePortal();
assert.equal((await admin.read({portalLearned:true})).every(r=>r.at===now),true);
data.set(store.key,'bad');assert.equal(store.noteFirstWorld(),false);assert.equal(data.get(store.key),'bad');
if(!process.env.WITH_TEST_DEPS){console.log('Footstep storage model passed');process.exit(0);}
const deps=process.env.WITH_TEST_DEPS,root=process.cwd(),origin='http://with-footsteps.local';
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const mime={'.html':'text/html','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.png':'image/png'};
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11']});
try{
 for(const {legacy,touch} of [{legacy:true,touch:false},{legacy:false,touch:true}]){
  const c=await b.newContext({viewport:touch?{width:390,height:760}:{width:1100,height:760},hasTouch:touch,isMobile:touch});
  await c.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin==='https://cdn.jsdelivr.net'&&u.pathname.includes('/npm/three@0.170.0/')){
    const rel=u.pathname.split('three@0.170.0/')[1],file=path.resolve(deps,'three',rel);
    if(!file.startsWith(path.join(deps,'three')+path.sep))return r.abort();
    try{return r.fulfill({contentType:'text/javascript',body:await fs.readFile(file)});}catch{return r.abort();}
   }
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/fixture')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body,iframe{margin:0;width:100%;height:100dvh;border:0}</style><iframe id="world"></iframe><script>'+(legacy?'localStorage.setItem("WITH.world.portal-spellbook.v1","learned");':'')+'document.querySelector("iframe").src="/world/?map=meadow&house=motion-academy";</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(!f.startsWith(root+path.sep))return r.abort();
   try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404});}
  });
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(origin+'/fixture');
  const f=p.frameLocator('#world');await f.locator('#loading').waitFor({state:'attached',timeout:60000});await f.locator('#loading').waitFor({state:'hidden',timeout:60000});
  if(legacy){
   // Independent synthetic wallet; seed a genuinely dated unlock and a purchased-only second book.
   const dates=await f.locator('#stage').evaluate(async()=>{const m=await import('/world/with-coin.js?v=footsteps-256');const w=m.createWorldWallet({canAccess:()=>true,canUseCloneLessons:()=>true});try{
    const fund=await w.earn({source:'event',id:'footsteps-fixture',amount:5500});
    const a=await w.purchaseCloneLesson(1,2000),u=await w.useCloneBook(1),p=await w.purchaseCloneLesson(2,3000),hist=await w.readCloneLessonDates();
    return {ok:fund.ok&&a.ok&&u.ok&&p.ok,dates:hist.learnedDates,states:hist.states};
   }finally{w.dispose();}});
   assert.equal(dates.ok,true);assert.equal(dates.dates.length,1);assert(Number.isSafeInteger(dates.dates[0]));assert.deepEqual(dates.states.slice(0,2),['learned','owned']);
  }
  const use=e=>touch?e.tap():e.click();
  await use(f.locator('#worldMenuToggle'));await use(f.locator('#worldSettingsToggle'));await use(f.locator('[data-footsteps]'));
  const d=f.locator('#withFootsteps');await d.getByRole('heading',{name:'위드 발자국',exact:true}).waitFor();await d.getByText('처음 WITH에 도착했다').waitFor();
  assert.equal(await d.locator('[data-kind=portal]').count(),legacy?1:0);assert.equal(await d.locator('[data-kind=clone]').count(),legacy?1:0);if(legacy)assert.equal(await d.locator('[data-kind=clone]').textContent().then(t=>t.includes('분신술 1단계')),true);
  assert.equal(await d.getByRole('heading',{name:'날짜 미기록'}).count(),legacy?1:0);
  const fits=await d.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;});assert.equal(fits,true);
  await use(d.getByRole('button',{name:'닫기'}));assert.equal(await d.isVisible(),false);assert.equal(await f.locator('#playerSettings').isVisible(),true);
  assert.deepEqual(errs,[]);await c.close();console.log((legacy?'PC historical record':'Mobile new visitor')+' passed');
 }
}finally{await b.close();}
