import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:18826',repo=process.cwd();
let html=await fs.readFile(repo+'/world/index.html','utf8');
html=html.replace(" touchInteract.addEventListener('click',()=>{",`
 window.review=()=>{
   const live=originalPmxTest?.motionRig;
   const b=live?.getObjectByName('J_Bip_R_UpperArm')??live?.getObjectByName('右腕');
   const joints=[];live?.traverse(o=>{if(o.isBone)joints.push(o.quaternion.toArray());});
   return {joints,selected:originalPmxTest?.selected??'usagi',q:b?.quaternion.toArray(),fire:document.documentElement.dataset.firestarterState,ft:document.documentElement.dataset.firestarterTime,arrest:document.documentElement.dataset.arrest2State,at:document.documentElement.dataset.arrest2Time,character:[...document.querySelectorAll('canvas')].find(c=>c.dataset.renderedCharacter)?.dataset.renderedCharacter,state:document.querySelector('#localPmxPanel')?.dataset.motionState};
 };
 window.seedMotionAccounts=()=>{danceOwned.add('firestarter');danceOwned.add('arrest2');const wallet=withCoinWallet;
   // Use the actual inventory/app handlers with local fixture entitlements.
   window.fixtureOwned=async()=>{await wallet.provisionAdminTestCoins();const r=await wallet.purchaseDance('firestarter',2000);if(!r.ok&&r.code!=='owned')throw Error(JSON.stringify(r));};
 };
 window.showDanceShop=()=>openMotion(true);
 window.fixtureStop=()=>stopMojiriDance();

 `+" touchInteract.addEventListener('click',()=>{");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 for(const [admin,mobile] of [[true,true]]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:875}:{width:1000,height:740},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',new URL(r.request().url()).pathname.split('three@0.170.0/')[1]))}));
  await ctx.route(u=>new URL(u).origin===origin,async r=>{
   const u=new URL(r.request().url());
   if(u.pathname==='/review')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=>"portrait";w.src="/world/?map=meadow&house=motion-academy&firestarterVerify=1'+(admin?'&admin=1':'')+'";</script>'});
   if(u.pathname==='/world/')return r.fulfill({contentType:'text/html',body:html});
   if(process.env.DANCE_PCM_DIR&&/\.m4a$/.test(u.pathname)){
    const match=u.pathname.includes('arrest-41s')?'arrest.wav':u.pathname.includes('FIRESTARTER_reextract')?'firestarter.wav':null;
    if(match)return r.fulfill({contentType:'audio/wav',path:path.join(process.env.DANCE_PCM_DIR,match)});
   }
   const f=path.resolve(repo,'.'+u.pathname); if(!f.startsWith(repo+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.m4a':'audio/mp4','.webp':'image/webp'};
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
   const wait=async pred=>{for(let i=0;i<380;i++){const s=await read();if(pred(s))return s;await new Promise(r=>setTimeout(r,150));}throw Error(JSON.stringify(await read())+' '+JSON.stringify(errors));};
   const invoke=(fn,arg)=>f.locator('#stage').evaluate((el,[key,a])=>window[key](a),[fn,arg]);
   const angle=(a,b)=>Math.acos(Math.min(1,Math.abs(a.reduce((s,x,i)=>s+x*b[i],0))))*2;
   const still=await read();
   assert(still.joints.length>45);
   await use(menu.getByRole("button",{name:"캐릭터 테스트",exact:true}));
   await f.locator('canvas[aria-label="우사기 3D 월드"]').focus();await page.keyboard.press('j');
   const mj1=await wait(s=>s.state==='모지리');
   await page.waitForTimeout(550);
   const mj2=await read();assert(angle(mj1.q,mj2.q)>.03);
   await invoke('fixtureStop');await wait(s=>s.state==='외형 테스트');assert(angle(still.q,(await read()).q)<1e-3);
   console.log('Mojiri native rotation and exact idle restore',angle(mj1.q,mj2.q));
   await invoke('seedMotionAccounts');await f.locator('#stage').evaluate(()=>window.fixtureOwned());
   await use(f.locator('#worldMenuToggle'));
   await use(f.locator('#avatarToggle'));
   const inv=f.locator('#avatarInventory');
   await use(inv.getByRole('button',{name:'모션',exact:true}));
   await use(inv.locator('[data-tab="dance"]'));
   const play=(id)=>use(inv.locator('[data-dance-id="'+id+'"]').getByRole('button',{name:'춤추기'}));
   await play('firestarter');
   const fs1=await wait(s=>s.fire==='playing'&&+s.ft>.2);
   const fs2=await wait(s=>+s.ft>1&&s.state==='FIRESTARTER');assert(angle(fs1.q,fs2.q)>.03);
   if(process.env.DANCE_CAPTURE)await page.screenshot({path:process.env.DANCE_CAPTURE+'/firestarter.jpg',quality:88});
   await invoke('fixtureStop');await wait(s=>s.state==='외형 테스트');assert(angle(still.q,(await read()).q)<1e-3);
   console.log('FIRESTARTER media clock and moving native arm',fs1.ft,fs2.ft);
   await use(f.locator('#worldMenuToggle'));await use(f.locator('#avatarToggle'));
   await use(inv.getByRole('button',{name:'모션',exact:true}));await use(inv.locator('[data-tab="dance"]'));
   await play('arrest2');
   const ar1=await wait(s=>s.arrest==='playing'&&+s.at>.3),ar2=await wait(s=>+s.at>4&&s.state==='ARREST');const angular=Math.max(...ar1.joints.map((q,i)=>angle(q,ar2.joints[i])));assert(angular>.1,JSON.stringify({angular,at1:ar1.at,at2:ar2.at,right1:ar1.q,right2:ar2.q}));
   if(process.env.DANCE_CAPTURE)await page.screenshot({path:process.env.DANCE_CAPTURE+'/arrest.jpg',quality:88});
   await invoke('fixtureStop');await wait(s=>s.state==='외형 테스트');assert(angle(still.q,(await read()).q)<1e-3);
   console.log('ARREST media clock and moving native pose',ar1.at,ar2.at,angular);
   await invoke('showDanceShop');
   const shop=f.locator('#motionAcademyDialog');await shop.waitFor({state:'visible',timeout:15000});await use(shop.locator('[data-tab="dance"]'));
   for(const id of ['firestarter','arrest2']){
    await use(shop.locator('[data-dance-preview="'+id+'"]'));await wait(s=>s.character==='apprentice');
    await shop.locator('.dance-transport button').filter({hasText:'일시정지'}).waitFor({timeout:45000}); 
    const sec=shop.locator('.dance-transport input');await sec.evaluate(async el=>{for(let i=0;i<100;i++){if(+el.value>.2)return;await new Promise(r=>setTimeout(r,100));}throw Error('preview clock stalled');});
    if(process.env.DANCE_CAPTURE)await page.screenshot({path:process.env.DANCE_CAPTURE+'/'+id+'-preview.jpg',quality:88});
    console.log(id,'shop shows current Apprentice with playing transport');
   }

  }else{assert.equal(await menu.count(),0);console.log('public has no character test panel');}
  assert.deepEqual(errors,[]);
  await ctx.close();
 }
}finally{await browser.close();}
