
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(),origin='http://127.0.0.1:18848';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.svg':'image/svg+xml'};
try{
 const results=[];
 const {pathToFileURL}=await import('node:url');
 const T=await import(pathToFileURL(path.join(three,'three','build','three.module.js')).href);
 const {buildHousingViewWindow}=await import('../world/housing-window-view.mjs');
 const {HOUSING_WINDOWS}=await import('../world/housing-placement.mjs');
 for(const product of HOUSING_WINDOWS){
  const model=buildHousingViewWindow(T,{...product,wall:'west',offset:0,roomHalf:12});
  assert.equal(model.root.children.filter(c=>c.name==='Thin central bronze mullion').length,product.fullWall||product.id==='glass-window-large'?0:1);
  assert.equal(model.root.children.filter(c=>c.name==='Window frame').length,4);
  assert.equal(model.root.children.filter(c=>c.name==='Live exterior glass').length,1);
 }
 for(const [label,size,touch] of [['desktop',{width:1100,height:800},false],['mobile',{width:400,height:785},true]]){
  const ctx=await browser.newContext({viewport:size,hasTouch:touch,isMobile:touch,deviceScaleFactor:1});
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());let f;
   try{
    if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/'))f=path.join(three,'three',u.pathname.split('three@0.170.0/')[1]);
    else if(u.origin!==origin)return r.abort();
    else if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.admin.world.checkpoint.v1",JSON.stringify({version:1,map:"christmas",house:"east-south",position:{x:-9.1,z:9.35,heading:Math.PI},camera:null}));f.src="/world/?engine=1&map=christmas&house=east-south&admin=1";</script>'});
    else f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    let body=await fs.readFile(f);
    if(u.pathname==='/world/'){
     const needle='function tryBenchTap(e){';
     const html=body.toString('utf8');assert(html.includes(needle));
     body=html.replace(needle,'window.__nearBot=()=>{player.position.set(housingManager.x+1.15,0,housingManager.z-.7);};'+needle);
    }
    return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
   }catch(e){return r.fulfill({status:404,body:e.message});}
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/host');const frame=page.frames().find(f=>f.url().includes('/world/'));
  await frame.waitForFunction(()=>document.querySelector('#loading')?.hidden,{},{timeout:120000});
  await frame.evaluate(()=>window.__nearBot());
  const action=frame.locator(touch?'#touchInteract':'#housingManagerAction');
  await action.waitFor({state:'visible',timeout:30000});await action.click();
  const tab=frame.locator('#housingTabShop'),other=frame.locator('#housingTabManage');
  await tab.click();
  const paint=async loc=>loc.evaluate(b=>({bg:getComputedStyle(b).backgroundColor,color:getComputedStyle(b).color,pressed:b.getAttribute('aria-pressed'),selected:b.getAttribute('aria-selected')}));
  assert.equal((await paint(tab)).bg,'rgb(112, 84, 146)');
  assert.notEqual((await paint(other)).bg,(await paint(tab)).bg);
  const shopSelection=await paint(tab);
  const wind=frame.locator('[data-housing-interior=windows]');assert.equal((await paint(wind)).selected,'true');assert.equal((await paint(wind)).bg,'rgb(112, 84, 146)');
  const large=frame.locator('[data-window-sku="glass-window-large"][data-window-action="preview"]');
  const small=frame.locator('[data-window-sku="glass-window"][data-window-action="preview"]');
  const preview=frame.locator('#housingWindowPreview');
  await large.click();assert.equal((await paint(large)).pressed,'true');assert.equal((await paint(large)).bg,'rgb(112, 84, 146)');assert(await preview.isVisible());
  await page.screenshot({path:path.join(process.env.TEMP,'with-ui-selection-'+label+'.png')});
  await large.click();assert.equal((await paint(large)).pressed,'false');assert(!(await preview.isVisible()));
  await small.click();await large.click();assert.equal((await paint(small)).pressed,'false');
  const floors=frame.locator('[data-housing-interior=floors]');await floors.click();assert(!(await preview.isVisible()));assert.equal((await paint(large)).pressed,'false');
  const finish=frame.locator('#housingFinishChoices [data-finish-id]').first();await finish.click();assert.equal((await paint(finish)).pressed,'true');await finish.click();assert.equal((await paint(finish)).pressed,'false');
  await other.click();await tab.click();assert.equal((await paint(floors)).selected,'true');
  await frame.locator('#housingTabFurniture').click();
  const furn=frame.locator('[data-furniture-preview]').first();await furn.click();assert.equal((await paint(furn)).pressed,'true');await furn.click();assert.equal((await paint(furn)).pressed,'false');
  await tab.click();await frame.locator('[data-housing-interior=lights]').click();
  const light=frame.locator('[data-ceiling-preview]').first();await light.click();assert.equal((await paint(light)).pressed,'true');await light.click();assert.equal((await paint(light)).pressed,'false');
  await frame.locator('#housingClose').click();
  await frame.locator('#worldMenuToggle').click();await frame.locator('#avatarToggle').click();
  const inv=frame.locator('#avatarInventory');await inv.getByRole('button',{name:'\uBAA8\uC158',exact:true}).click();
  const walk=inv.locator('[data-motion-preview-kind=walk]');await walk.click();assert.equal((await paint(walk)).pressed,'true');assert.equal((await paint(walk)).bg,'rgb(112, 84, 146)');await walk.click();assert.equal((await paint(walk)).pressed,'false');
  const dance=inv.locator('[data-tab=dance]');await dance.click();assert.equal((await paint(dance)).pressed,'true');assert.equal((await paint(dance)).bg,'rgb(112, 84, 146)');
  assert.equal(errors.length,0,errors.join('\n'));
  results.push({label,selected:shopSelection,previewToggle:true,largeWindow:true,categorySwitch:true});await ctx.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close();}
