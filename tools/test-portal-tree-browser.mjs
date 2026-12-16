import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const origin=process.env.PORTAL_TEST_ORIGIN||'http://127.0.0.1:8857';
const baselineRef=process.env.PORTAL_BASELINE_REF;
const read=async file=>baselineRef?execFileSync('git',['show',baselineRef+':'+file],{encoding:'utf8',maxBuffer:2e6}):fs.readFile(file,'utf8');
const source=await read('world/index.html'),portal=await read('world/portal.js');
const marker="if(arrivalRequested){beginArrival();";
assert.equal(source.split(marker).length,2);
const html=source.replace(marker,`
 // Fixture only: make one visible group use two materials in both worlds.
 const regressionMats=[new T.MeshStandardMaterial({color:0xffffff}),new T.MeshBasicMaterial({color:0x8844ff,opacity:.45,transparent:true})];
 const regressionSlots=[...regressionMats];
 const regressionGeometry=new T.BoxGeometry(.1,.1,.1);
 regressionGeometry.groups.forEach((g,i)=>g.materialIndex=i%2);
 const regressionMesh=new T.Mesh(regressionGeometry,regressionSlots);
 regressionMesh.position.set(0,1,.7);rig.add(regressionMesh);
 window.portalReview=()=>({mode:castClock.mode,restored:regressionMesh.material===regressionSlots,opacity:regressionMats.map(m=>m.opacity),map:activeMap});
 `+marker);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const admin of baselineRef?[true]:[true,false]){
  const ctx=await browser.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
   const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
   await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});
  });
  if(!process.env.PORTAL_TEST_ORIGIN)await ctx.route(u=>u.origin===origin,async r=>{
   const url=new URL(r.request().url()),file=path.resolve('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(process.cwd()+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
   try{await r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return r.fulfill({status:404,body:'not found'});}
  });
  await ctx.route(origin+'/world/?**',r=>r.fulfill({contentType:'text/html',body:html}));
  await ctx.route(origin+'/world/portal.js?**',r=>r.fulfill({contentType:'application/javascript',body:portal}));
  await ctx.route(origin+'/__portal_review__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>w.contentWindow===v;window.withWorldDirection=v=>window.withWorldAccess(v)?"portrait":null;localStorage.setItem("WITH.'+(admin?'admin':'world')+'.portal-spellbook.v1","learned");w.src="/world/?map=meadow'+(admin?'&admin=1':'')+(baselineRef?'&arrival=portal':'')+'";</script>'}));
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&m.text().includes('material.clone'))errors.push(m.text());});
  await page.goto(origin+'/__portal_review__',{waitUntil:'commit'});
  const world=page.frameLocator('#world'),loading=world.locator('#loading'),stage=world.locator('#stage');
  if(baselineRef){
   await world.getByText(/o.material.clone is not a function/).waitFor({timeout:90000});
   console.log('Baseline: same startup error with a two-material mesh.');
   continue;
  }
  await loading.waitFor({state:'hidden',timeout:90000});
  assert.equal(await world.locator('#worldVersionNumber').textContent(),admin?'3.30':'2.23');
  const toggle=world.locator('#meadowTreeToggle'),panel=world.locator('#meadowTreeOptions');
  async function assertTreeClosed(){assert.equal(await toggle.textContent(),'나무');assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert(await panel.isHidden());}
  if(admin){
   await assertTreeClosed();await toggle.tap();await panel.waitFor();
   assert.deepEqual(await panel.locator('button').allTextContents(),['기본 나무','벚나무','단풍나무','은행나무']);
   await panel.getByRole('button',{name:'단풍나무'}).tap();await assertTreeClosed();
   await toggle.tap();assert.equal(await panel.getByRole('button',{name:'단풍나무'}).getAttribute('aria-pressed'),'true');
   await toggle.tap();await assertTreeClosed();
  }else assert.equal(await toggle.count(),0);
  for(const [id,label] of [['christmas','크리스마스 마을'],['meadow','바람의 정원']]){
   if(await world.locator('#worldMenuToggle').isVisible())await world.locator('#worldMenuToggle').tap();await world.locator('#skillToggle').tap();await world.locator('#portalSkill').tap();
   const arrived=page.waitForEvent('framenavigated',{predicate:f=>f.url().includes('map='+id)&&f.url().includes('arrival=portal'),timeout:80000});
   await world.locator('#destinationPanel').getByRole('button',{name:new RegExp(label)}).tap();
   const frame=await arrived;await loading.waitFor({state:'hidden',timeout:90000});
   await frame.waitForFunction(()=>window.portalReview?.().mode==='idle',{},{timeout:90000});
   assert.deepEqual(await stage.evaluate(()=>window.portalReview()),{mode:'idle',restored:true,opacity:[1,.45],map:id});
   assert.deepEqual(errors,[]);
   console.log(admin?'test':'release','arrived at',id,'with restored material slots');
  }
  if(admin){await assertTreeClosed();await toggle.tap();assert.equal(await panel.getByRole('button',{name:'단풍나무'}).getAttribute('aria-pressed'),'true');}
  await ctx.close();
 }
}finally{await browser.close();}
