import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const pw=process.env.WITH_BROWSER_DEPS,three=process.env.WITH_TEST_DEPS;
if(!pw||!three)throw Error('Set WITH_BROWSER_DEPS and WITH_TEST_DEPS to the established dependencies');
const {chromium}=createRequire(path.join(pw,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--enable-gpu','--use-angle=d3d11','--autoplay-policy=user-gesture-required']});
const root=process.cwd(), origin='http://127.0.0.1:18787';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.svg':'image/svg+xml'};
try{
 for(const [mode,width,height] of [['admin',1150,780],['admin-mobile',412,915],['official',412,915],['unauth',412,915]]){
  const admin=mode.startsWith('admin');
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<500,hasTouch:width<500});
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/')){
    const f=path.join(three,'three',u.pathname.split('three@0.170.0/')[1]);
    try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404});}
   }
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>'+(admin?'w===document.querySelector("#world").contentWindow':'false')+';document.querySelector("#world").src="/world/?map=meadow'+(mode==='official'?'':'&admin=1')+'";</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(!f.startsWith(root+path.sep))return r.abort();
   try{
    const body=await fs.readFile(f),range=r.request().headers().range;
    if(range&&f.endsWith('.m4a')){
     const m=range.match(/^bytes=(\d+)-(\d*)$/);
     if(m){const a=+m[1],b=m[2]?Math.min(+m[2],body.length-1):body.length-1;
      if(a<=b)return r.fulfill({status:206,contentType:'audio/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+a+'-'+b+'/'+body.length},body:body.subarray(a,b+1)});}
    }
    return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
   }catch{return r.fulfill({status:404});}
  });
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/host');
  const w=page.frameLocator('#world');
  await w.locator('#loading').waitFor({state:'attached'});if(mode!=='unauth')await w.locator('#loading').waitFor({state:'hidden',timeout:90000});
  if(mode!=='unauth')assert.equal((await w.locator('#worldVersionNumber').textContent()).trim(),admin?'3.96':'2.49');
  if(mode==='unauth'){assert.equal(await w.locator('[data-tab="dance-review"]').count(),0);await ctx.close();console.log(mode+' passed');continue;}
  const open=async()=>{await w.locator('#worldMenuToggle').click();await w.locator('#avatarToggle').click();const inv=w.locator('#avatarInventory');await inv.getByRole('button',{name:'모션',exact:true}).click();return inv;};
  let inv=await open();
  if(!admin){assert.equal(await inv.locator('[data-tab="dance-review"]').count(),0);await ctx.close();console.log(mode+' passed');continue;}
  const tab=inv.locator('[data-tab="dance"] + [data-tab="dance-review"]');await tab.click();
  const play=inv.getByRole('button',{name:'체포 초반 발 디딤 개선 중 춤추기',exact:true});assert(await play.isDisabled(),'must not allow unvalidated rig');
  await inv.evaluate(x=>x.close());
  const panel=w.locator('#localPmxPanel');
  await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();
  await panel.getByRole('button',{name:'Felix 테스트',exact:true}).click();
  await w.locator('#localPmxPanel[data-character="felix"]').waitFor({state:'visible',timeout:45000});
  await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).click();
  inv=await open();await inv.locator('[data-tab="dance-review"]').click();
  await inv.getByRole('button',{name:'체포 초반 발 디딤 개선 중 춤추기'}).click();
  await w.locator('html[data-arrest2-state="playing"],html[data-arrest2-state="error"]').waitFor({state:'attached',timeout:50000});
  assert.equal(await w.locator('html').getAttribute('data-arrest2-state'),'playing',await w.locator('html').getAttribute('data-arrest2-error')??'');
  assert.equal(await w.locator('html').getAttribute('data-arrest2-early-pressure-review'),'candidate');
  assert.equal(await w.locator('html').getAttribute('data-arrest2-character'),'felix');
  assert.equal(await inv.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log(mode+' passed actual character playback');
  await ctx.close();
 }
}finally{await browser.close();}
