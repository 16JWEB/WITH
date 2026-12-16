import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8859';
const source=await fs.readFile('world/index.html','utf8');
const needle=" touchInteract.addEventListener('click',()=>{";
assert.equal(source.split(needle).length,2);
const hook=` window.santaReview=async()=>{
 const w=meadowWizard;if(!w)return false;
 if(!await w.ready)return false;
 const staff=await w.staffReady;
 const p=w.root.position,theta=w.root.rotation.y;
 player.position.set(p.x+Math.sin(theta)*2.45,groundHeightAt(p.x+Math.sin(theta)*2.45,p.z+Math.cos(theta)*2.45),p.z+Math.cos(theta)*2.45);
 player.visible=false;
 const render=renderer.render.bind(renderer);
 renderer.render=(s,c)=>{if(s===scene&&c===camera){
 const rot=theta+.26;
 c.position.set(p.x+Math.sin(rot)*6.55,p.y+2.58,p.z+Math.cos(rot)*6.55);
 c.lookAt(p.x+Math.cos(theta)*.27,p.y+1.55,p.z-Math.sin(theta)*.27);
 }return render(s,c);};
 return {staff,prop:w.root.userData.santaStaff,appearance:w.root.userData.santaAppearance,near:w.near(player.position),pos:[p.x,p.y,p.z]};
 };
 `;
const html=source.replace(needle,hook+needle);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const [mobile,admin] of [[true,false],[true,true]]){
  if(process.env.SANTA_SKIP_MOBILE==="1"&&mobile)continue;
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:870}:{width:1120,height:760},isMobile:mobile,hasTouch:mobile});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
   const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
   try{await r.fulfill({contentType:'text/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}
  });
  await ctx.route(u=>new URL(u).origin===origin,async r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/world/'&&u.searchParams.has('npcFixture'))return r.fulfill({contentType:'text/html',body:html});
   const safe=path.resolve('.'+u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(!safe.startsWith(process.cwd()+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
   try{await r.fulfill({contentType:mime[path.extname(safe)]||'application/octet-stream',body:await fs.readFile(safe)});}catch{return r.fulfill({status:404,body:'not found'});}
  });
  await ctx.route(origin+'/__santa_review__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>w.contentWindow===v;window.withWorldDirection=v=>window.withWorldAccess(v)?(innerWidth>innerHeight?"landscape":"portrait"):null;w.src="/world/?map=meadow&npcFixture=1'+(admin?'&admin=1':'')+'";</script>'}));
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Santa appearance unavailable'))errors.push(m.text());});
  const want=page.waitForResponse(r=>r.ok()&&r.url().endsWith('/winter-mage-santa-npc-v2.glb'),{timeout:90000});
  await page.goto(origin+'/__santa_review__',{waitUntil:'commit'});
  const frame=page.frameLocator('#world');
  await frame.locator('#loading').waitFor({state:'hidden',timeout:90000});
  const stage=frame.locator('#stage');
  const seen=await stage.evaluate(()=>window.santaReview());await want;
  assert.equal(seen.appearance,'upright-v2');assert.equal(seen.near,true);assert.equal(seen.staff,true);assert.equal(seen.prop,'polaris-a');
  assert.equal((await frame.locator('#worldVersionNumber').textContent()).trim(),admin?(process.env.TEST_VERSION||'3.32'):(process.env.RELEASE_VERSION||'2.25'));
  const button=frame.locator(mobile?'#touchInteract':'#wizardNpcAction');
  await button.waitFor({state:'visible',timeout:30000});
  assert.equal((await button.textContent()).trim(),'대화하기');
  if(mobile&&process.env.SANTA_SCREENSHOT)await page.screenshot({path:process.env.SANTA_SCREENSHOT.replace(/\.jpg$/,admin?"-test.jpg":"-release.jpg"),quality:90,type:'jpeg'});
  await (mobile?button.tap():button.press('f'));
  const dialog=frame.locator('#wizardDialog[open]');
  await dialog.waitFor({state:'visible',timeout:20000});assert.match(await dialog.locator('h2').textContent(),/마법사|산타/);
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({mobile,admin,seen,dialog:await dialog.locator('h2').textContent()}));
  await ctx.close();
 }
}finally{await browser.close();}
