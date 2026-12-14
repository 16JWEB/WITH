import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765';
const b=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']});
const urls={motion:'firestarter-shared.motion?',support:'firestarter-support.bin?',audio:'FIRESTARTER_reextract_20261212.m4a?'};
const paths=Object.values(urls),pcm=process.env.FIRESTARTER_PCM_FIXTURE;
try{
 for(const [mode,kind] of [['public','world'],['admin','world'],['admin','preview']]){
  const admin=mode==='admin';
  const ctx=await b.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await ctx.addInitScript(()=>{
   const AudioType=window.Audio,play=HTMLMediaElement.prototype.play;
   window.fsAudios=[];window.fsPlayCalls=[];
   window.Audio=function(...args){const a=new AudioType(...args);window.fsAudios.push(a);return a;};
   window.Audio.prototype=AudioType.prototype;
   HTMLMediaElement.prototype.play=function(...args){
    if(this.src.includes('FIRESTARTER_reextract_20261212.m4a'))window.fsPlayCalls.push({active:navigator.userActivation.isActive,muted:this.muted,volume:this.volume});
    return play.apply(this,args);
   };
  });
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}});
  await ctx.route(origin+'/__firestarter_world__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
  if(pcm)await ctx.route(/FIRESTARTER_reextract_20261212\.m4a\?/,r=>r.fulfill({contentType:'audio/wav',path:pcm}));
  if(kind==='preview')await ctx.route(/(?:firestarter-shared|leni-arrest2)\.motion\?/,async r=>{await new Promise(resolve=>setTimeout(resolve,1300));await r.continue();});
  const page=await ctx.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(paths.some(p=>r.url().includes(p)))requests.push(r.url());});
  await page.goto(origin+'/__firestarter_world__');
  await page.evaluate(async({admin})=>{
   const {createWorldWallet,createAdminWallet}=await import('/world/with-coin.js'),w=(admin?createAdminWallet:createWorldWallet)({canAccess:()=>true});
   if(admin){await w.provisionAdminTestCoins();}else{const e=await w.earn({source:'event',id:'first-use-browser-test',amount:2000});if(!e.ok)throw Error(JSON.stringify(e));}
   const p=await w.purchaseDance('firestarter',2000);if(!p.ok)throw Error(JSON.stringify(p));w.dispose();
   const key=admin?'WITH.admin.world.checkpoint.v1':'WITH.public.world.checkpoint.v1';localStorage.setItem(key,JSON.stringify({version:1,map:'meadow',house:'motion-academy',position:{x:0,z:-2.4,heading:Math.PI},camera:null}));
  },{admin});
  await page.locator('#world').evaluate((el,admin)=>{el.src='/world/?map=meadow&house=motion-academy&ui=2&firestarterVerify=1&pmxVerify=1'+(admin?'&admin=1':'');},admin);
  const f=page.frameLocator('#world');
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  assert.deepEqual(requests,[],'World boot must not request FIRESTARTER assets');
  if(admin){
   const pmx=f.locator('#localPmxPanel');
   await pmx.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();await pmx.getByRole('button',{name:'레니 테스트',exact:true}).click();
   await f.locator('#localPmxPanel[data-character="leni"][data-motion-state="대기"]').waitFor({timeout:90000});
   await pmx.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();
   assert.deepEqual(requests,[],'Selecting a PMX avatar cannot request FIRESTARTER assets');
  }
  if(kind==='preview'){
   await f.locator('canvas[aria-label="우사기 3D 월드"]').focus();await page.keyboard.press('f');
   const shop=f.locator('#motionAcademyDialog');await shop.waitFor({state:'visible',timeout:20000});await shop.locator('[data-tab="dance"]').click();
   assert.deepEqual(requests,[],'Opening dance shop is not yet a preview request');
   const preview=async id=>{
    const button=shop.locator('button[data-dance-preview="'+id+'"]');
    const phases=[];
    const label=async (name,timeout=8000)=>{
     await shop.locator('button[data-dance-preview="'+id+'"]').filter({hasText:new RegExp('^'+name+'$')}).waitFor({timeout});
     phases.push(name);
    };
    await label('미리보기');await button.click();await label('불러오는 중…');
    await label('재생 중',90000);
    const transport=shop.locator('.dance-transport button');
    await transport.filter({hasText:'일시정지'}).waitFor({timeout:90000});
    await shop.locator('.dance-transport input').evaluate(async input=>{for(let i=0;i<80;i++){if(Number(input.value)>.2)return;await new Promise(r=>setTimeout(r,50));}throw Error('Preview transport did not advance');});
    await transport.click();await label('일시정지');await transport.click();await label('재생 중');
    console.log(id,'shop states',phases.join(' → '));
   };
   await preview('firestarter');
   await preview('arrest2');
   const firestarter=shop.locator('button[data-dance-preview="firestarter"]');
   assert.equal(await firestarter.textContent(),'미리보기');
   await shop.locator('[data-close]').click();await shop.waitFor({state:'hidden'});
   const state=await f.locator('html').evaluate(()=>({plays:window.fsPlayCalls,last:window.fsAudios.map(a=>({src:a.src,paused:a.paused})).filter(a=>a.src.includes('FIRESTARTER_reextract'))}));
   assert(state.plays[0]?.active&&state.plays[0].muted,JSON.stringify(state));
   assert(state.last.every(a=>a.paused),'Closing preview must pause Firestarter');
  }else{
   const play=async()=>{
    await f.locator('#worldMenuToggle').click();await f.locator('#avatarToggle').click();const inv=f.locator('#avatarInventory');
    await inv.getByRole('button',{name:'모션',exact:true}).click();await inv.locator('[data-tab="dance"]').click();
    await inv.locator('[data-dance-id="firestarter"]').getByRole('button',{name:'춤추기',exact:true}).click();
   };
   const verify=async()=>{
    const rt=f.locator('html[data-firestarter-state="playing"]');
    await rt.waitFor({timeout:90000}).catch(async e=>{throw Error((await f.locator('html').evaluate(el=>JSON.stringify({...el.dataset})))+' '+e.message);});
    const sample=await rt.evaluate(async el=>{
     for(let i=0;i<180;i++){
      const audio=window.fsAudios.find(a=>a.src.includes('FIRESTARTER_reextract')),t=Number(el.dataset.firestarterTime);
      if(t>.3&&audio&&!audio.paused&&!audio.muted&&Math.abs(audio.currentTime-t)<.24)return {t,audio:audio.currentTime,plays:window.fsPlayCalls};
      await new Promise(r=>setTimeout(r,50));
     }
     return null;
    });
    assert(sample&&sample.plays[0]?.active&&sample.plays[0].muted,JSON.stringify(sample));
    return sample;
   };
   await play();const first=await verify();console.log(mode,'first clock',first.t,first.audio);
   await page.keyboard.press('ArrowUp');await f.locator('html[data-firestarter-state="stopped"]').waitFor({timeout:20000});
   assert(await f.locator('html').evaluate(()=>window.fsAudios.find(a=>a.src.includes('FIRESTARTER_reextract'))?.paused),'Stopping dance pauses Firestarter');
   await play();await verify();
  }
  for(const target of paths)assert.equal(requests.filter(url=>url.includes(target)).length,1,JSON.stringify(requests));
  assert.deepEqual(errors,[]);console.log(mode,kind,'passed: no boot assets, single trusted tap, shared media clock and one load per asset');
  await ctx.close();
 }
}finally{await b.close();}
