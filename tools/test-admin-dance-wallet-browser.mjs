import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const deps=process.env.WITH_TEST_DEPS;
if(!deps)throw Error('Set WITH_TEST_DEPS to local Playwright and three dependency folder');
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
const origin='http://with-dance-wallet.local',root=process.cwd();
const baseline=process.argv.includes('--baseline');
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
try{
 for(const failure of baseline?['ceiling']:['ceiling','wallet']){
  const ctx=await browser.newContext({viewport:{width:412,height:915},isMobile:true,deviceScaleFactor:1,hasTouch:true});
  try{
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());
    let f;
    if(u.origin==='https://cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/')){
     f=path.join(deps,'three',u.pathname.split('three@0.170.0/')[1]);
    }else if(u.origin!==origin)return route.abort();
    else if(u.pathname==='/host')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const f=document.querySelector("#world");window.withWorldAccess=w=>w===f.contentWindow;</script>'});
    else{
     if((failure==='ceiling'&&u.pathname==='/world/housing-ceiling-runtime.mjs')||
       (failure==='wallet'&&u.pathname==='/world/with-coin.js'&&/world-home-footsteps|admin-entry-coins-426/.test(u.search)))return route.fulfill({status:503});
     f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
     if(!f.startsWith(root+path.sep))return route.abort();
    }
    try{
     let body=await fs.readFile(f);
     if(u.pathname==='/world/'){
      const html=baseline?execFileSync('git',['show','39443fe:world/index.html'],{encoding:'utf8',maxBuffer:10e6}):body.toString();
      const marker=" touchInteract.addEventListener('click',()=>{";
      assert(html.includes(marker));
      body=html.replace(marker,"window.__openAcademy=()=>openMotion(true);"+marker);
     }
     return await route.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
    }catch{return route.fulfill({status:404});}
   });
   const page=await ctx.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   page.on('dialog',d=>d.accept());
   await page.goto(origin+'/host');
   const seed=await page.evaluate(async()=>{
    const m=await import('/world/with-coin.js'),w=m.createAdminWallet({canAccess:()=>true});
    try{await w.provisionAdminTestCoins();return (await w.readDanceOwnership()).balance;}finally{w.dispose();}
   });
   assert.equal(seed,1_000_000);
   await page.locator('#world').evaluate(el=>el.src='/world/?map=meadow&house=motion-academy&admin=1');
   const f=page.frameLocator('#world');
   await f.locator('#loading').waitFor({state:'attached'});
   await f.locator('#loading').waitFor({state:'hidden',timeout:90000});
   const frame=page.frames().find(x=>x.url().includes('/world/'));
   const shop=f.locator('#motionAcademyDialog');
   const openShop=async()=>{await frame.evaluate(()=>window.__openAcademy());await shop.locator('[data-tab="dance"]').tap();};
   const buy=shop.locator('.dance-product-row').filter({hasText:'FIRESTARTER'}).locator('.dance-buy');
   const ownership=()=>frame.evaluate(async()=>{
    const m=await import('/world/with-coin.js'),a=m.createAdminWallet({canAccess:()=>true}),p=m.createWorldWallet({canAccess:()=>true});
    try{return {admin:await a.readDanceOwnership(),official:await p.readDanceOwnership()};}finally{a.dispose();p.dispose();}
   });
   await openShop();
   if(failure==='wallet'){
    await buy.waitFor();assert.equal(await buy.isDisabled(),true);assert.equal((await ownership()).admin.balance,seed);
   }else{
    await buy.tap();
    if(baseline){
     await shop.getByText("구매 실패: Cannot read properties of null (reading 'purchaseDance')",{exact:true}).waitFor();
     assert.equal((await ownership()).admin.balance,seed);
    }else{
     await f.locator('#withGameConfirmAccept').tap();
     await shop.locator('.dance-product-row').filter({hasText:'FIRESTARTER'}).getByText('보유 중').waitFor();
     const first=await ownership();
     assert.deepEqual(first.admin.ids,['firestarter']);assert.equal(first.admin.balance,seed-2000);assert.deepEqual(first.official.ids,[]);
     await shop.locator('[data-close]').tap();
     const inv=f.locator('#avatarInventory');
     const openInventory=async()=>{await f.locator('#worldMenuToggle').tap();await f.locator('#avatarToggle').tap();await inv.getByRole('button',{name:'모션',exact:true}).tap();await inv.locator('[data-tab="dance"]').tap();await inv.locator('[data-dance-id="firestarter"]').getByRole('button',{name:'춤추기',exact:true}).waitFor();};
     await openInventory();
     await frame.evaluate(()=>location.reload()).catch(()=>{});
     await f.locator('#loading').waitFor({state:'hidden',timeout:90000});
     await openInventory();
     assert.deepEqual(await ownership(),first);
    }
   }
   assert.deepEqual(errors,[]);
   console.log((baseline?'Baseline':'Patched')+' mobile test: '+failure);
  }finally{await ctx.close();}
 }
}finally{await browser.close();}
