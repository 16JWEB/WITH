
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
     body=html.replace(needle,'window.__nearBot=()=>{player.position.set(housingManager.x+1.15,0,housingManager.z-.7);};window.__glassQA=()=>{const e=housingGlass.get("glass-wall");return {mounted:!!e,renders:e?.view.renders??0,tex:!!e?.model.pane.material.map,wall:e?.model.wall,width:e?.model.width,height:e?.model.height,visible:Object.fromEntries(Object.entries(housingRoom.wallSurfaceParts).map(([k,v])=>[k,v.every(x=>x.visible)])),door:!!housingRoom.door};};window.__faceGlass=()=>{const x=housingGlass.get("glass-wall")?.model;if(!x)return;player.position.set(housingRoom.shellHalf-5,0,0);yaw=viewYaw=-Math.PI/2;pitch=viewPitch=.12;distance=viewDistance=4;followCamera(0,true);};window.__walletQA=()=>withCoinWallet.readHousingWindow("glass-wall");window.__wideGlass=()=>{const e=housingGlass.get("glass-wall"),h=housingRoom.shellHalf;const cp=camera.position.clone(),cq=camera.quaternion.clone();camera.position.set(-h+.7,6.5,-3.5);camera.lookAt(h-.1,5.7,0);camera.updateMatrixWorld(true);e.view.update(performance.now()+1000);renderer.render(scene,camera);const img=renderer.domElement.toDataURL("image/png");camera.position.copy(cp);camera.quaternion.copy(cq);camera.updateMatrixWorld(true);return img;};'+needle);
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
  const tab=frame.locator('#housingTabShop');await tab.click();
  const offer=frame.locator('[data-window-sku="glass-wall"][data-window-action="preview"]');
  const buy=frame.locator('[data-window-sku="glass-wall"][data-window-action="buy"]');
  const sell=frame.locator('[data-window-sku="glass-wall"][data-window-action="sell"]');
  const preview=frame.locator('#housingWindowPreview');
  await offer.click();assert.equal(await offer.getAttribute('aria-pressed'),'true');assert(await preview.isVisible());
  assert.equal(await offer.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(112, 84, 146)');
  await page.screenshot({path:path.join(process.env.TEMP,'with-full-wall-preview-'+label+'.png')});
  await offer.click();assert.equal(await offer.getAttribute('aria-pressed'),'false');assert(!(await preview.isVisible()));
  const before=await frame.evaluate(()=>window.__walletQA());
  assert.equal(before.owned,false);
  await buy.click();
  await frame.locator('#withGameConfirmAccept').click();
  await frame.waitForFunction(async()=> (await window.__walletQA()).owned);
  const paid=await frame.evaluate(()=>window.__walletQA());assert.equal(paid.balance,before.balance-5000);assert.equal(paid.paid,5000);assert(await buy.isDisabled());
  await frame.locator('#housingTabManage').click();
  await frame.locator('#housingPlace').click();const item=frame.locator('[data-housing-owned-item="glass-wall"]');
  await item.click();
  const choose=frame.locator('[data-housing-wall="east"]');await choose.click();
  await frame.locator('[data-housing-action=confirm]').click();
  await frame.waitForFunction(()=>window.__glassQA().mounted);
  assert.match(await frame.locator('#housingPlacementHud').textContent(),/\uC804\uBA74 \uC720\uB9AC\uBCBD\uC744 \uB193\uC558\uC5B4\uC694/);
  const state=await frame.evaluate(()=>window.__glassQA());assert.equal(state.wall,'east');assert.deepEqual(state.visible,{north:true,east:false,west:true,south:true});assert.equal(state.door,true);
  await frame.evaluate(()=>window.__faceGlass());
  await frame.waitForFunction(()=>window.__glassQA().renders>0&&window.__glassQA().tex);
  await page.screenshot({path:path.join(process.env.TEMP,'with-full-wall-installed-'+label+'.png')});
  if(!touch){const img=await frame.evaluate(()=>window.__wideGlass());await fs.writeFile(path.join(process.env.TEMP,'with-full-wall-wide-desktop.png'),Buffer.from(img.split(',')[1],'base64'));}
  const oldTime=await frame.evaluate(()=>performance.timeOrigin);await frame.evaluate(()=>location.reload()).catch(()=>{});
  await frame.waitForFunction(old=>performance.timeOrigin!==old&&document.querySelector('#loading')?.hidden&&window.__glassQA?.().mounted,oldTime,{timeout:120000});
  const restored=await frame.evaluate(()=>window.__glassQA());assert.equal(restored.wall,'east');assert.equal(restored.visible.east,false);
  await frame.evaluate(()=>window.__nearBot());await action.click();await tab.click();assert(await sell.isDisabled());
  await frame.locator('#housingTabManage').click();await frame.locator('#housingPlace').click();await item.click();
  await frame.locator('canvas').first().press('Enter');
  await frame.locator('[data-housing-action=reclaim]').click();
  await frame.waitForFunction(()=>!window.__glassQA().mounted);
  assert.deepEqual((await frame.evaluate(()=>window.__glassQA())).visible,{north:true,east:true,west:true,south:true});
  await frame.evaluate(()=>window.__nearBot());await action.click();await tab.click();
  await sell.click();await frame.locator('#withGameConfirmAccept').click();
  await frame.waitForFunction(async()=> !(await window.__walletQA()).owned);
  assert.equal((await frame.evaluate(()=>window.__walletQA())).balance,before.balance);
  assert.equal(errors.length,0,errors.join('\n'));
  results.push({label,price:5000,width:state.width,height:state.height,previewToggle:true,placed:true,live:true,reloaded:true,reclaimed:true,refund:true});await ctx.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close();}
