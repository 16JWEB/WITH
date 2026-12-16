import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:18826',repo=process.cwd();
let html=await fs.readFile(repo+'/world/index.html','utf8');
html=html.replace(" touchInteract.addEventListener('click',()=>{",`
 window.review=()=>{
   const group=player.getObjectByName('Apprentice player test');
   return {approved:group?.getObjectByName('Santa apprentice · replaceable human visual')?.userData.apprenticeAppearance??null,rotation:group?.rotation.y??null,rig:rig.visible,position:[player.position.x,player.position.z]};
 };
 `+" touchInteract.addEventListener('click',()=>{");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const [admin,mobile] of [[true,true],[true,false],[false,true]]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:875}:{width:1000,height:740},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',new URL(r.request().url()).pathname.split('three@0.170.0/')[1]))}));
  await ctx.route(u=>new URL(u).origin===origin,async r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/review')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=>"portrait";w.src="/world/?map=meadow&house=motion-academy'+(admin?'&admin=1':'')+'";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:'text/html',body:html});
   const f=path.resolve(repo,'.'+u.pathname); if(!f.startsWith(repo+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
   try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404,body:'not found'});}
  });
  const page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Approved Academy apprentice unavailable'))errors.push(m.text());});
  await page.goto(origin+'/review',{waitUntil:'commit'});
  const f=page.frameLocator('#world');
  await f.locator('#loading').waitFor({state:'hidden',timeout:90000});
  const menu=f.locator('#localPmxPanel');
  if(admin){
   const use=btn=>mobile?btn.tap():btn.click();
   await use(menu.getByRole('button',{name:'캐릭터 테스트'}));
   assert.equal(await menu.locator('input[type=file]').count(),0);assert.equal(await menu.getByRole('button',{name:/ZIP/}).count(),0);
   for(const name of ['레니 테스트','Felix 테스트','부분구성','전체구성'])assert(await menu.getByRole('button',{name,exact:true}).isVisible());
   await use(menu.getByRole('button',{name:'수제자 테스트'}));
   await f.locator('#localPmxPanel[data-character=apprentice]').waitFor({timeout:45000});
   const read=()=>f.locator('#stage').evaluate(()=>window.review());
   const before=await read();assert.equal(before.approved,'approved');assert.equal(before.rig,false);
   await use(menu.getByRole('button',{name:'방향 180°'}));
   assert.equal((await read()).rotation,Math.PI);
   await page.keyboard.down('ArrowUp');await page.waitForTimeout(660);await page.keyboard.up('ArrowUp');
   assert.notDeepEqual((await read()).position,before.position);
   await use(menu.getByRole('button',{name:'우사기 복원'}));
   const after=await read();assert.equal(after.approved,null);assert.equal(after.rig,true);
   console.log(mobile?'mobile':'desktop','approved model, turn, movement, reset, no ZIP; other choices unchanged');
  }else{assert.equal(await menu.count(),0);console.log('public has no character test panel');}
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
}finally{await browser.close();}
