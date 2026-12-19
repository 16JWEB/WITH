import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=user-gesture-required']});
try{
 for(const admin of [false,true]){
  const context=await browser.newContext({viewport:{width:412,height:915},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{return r.abort();}});
  await context.route(origin+'/__arrest_world__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
  await page.goto(origin+'/__arrest_world__');
  if(!admin){await page.evaluate(async()=>{const {createWorldWallet}=await import('/world/with-coin.js');const w=createWorldWallet({canAccess:()=>true});const e=await w.earn({source:'event',id:'arrest-browser-test',amount:2000});if(!e.ok)throw Error(JSON.stringify(e));const p=await w.purchaseDance('arrest2',2000);if(!p.ok)throw Error(JSON.stringify(p));w.dispose();});}
  await page.locator('#world').evaluate((el,admin)=>{el.src='/world/?map=meadow&house=motion-academy&ui=2'+(admin?'&admin=1':'');},admin);
  const f=page.frameLocator('#world');
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  await f.locator('#worldMenuToggle').click();await f.locator('#avatarToggle').click();
  const inv=f.locator('#avatarInventory');await inv.getByRole('button',{name:'모션',exact:true}).click();if(!admin){
   assert.equal(await inv.locator('[data-tab="dance"]').isVisible(),false,'Release dance must remain hidden even if an older account owns it');
   assert.equal(await inv.locator('[data-dance-id="arrest2"]').count(),0);
   assert.deepEqual(errors,[]);console.log('RELEASE mobile: purchase history does not re-enable dance');
   await context.close();continue;
  }
  await inv.locator('[data-tab="dance"]').click();
  await inv.locator('[data-dance-id="arrest2"]').getByRole('button',{name:'춤추기',exact:true}).click();
  const root=f.locator('html');await f.locator('html[data-arrest2-state="playing"]').waitFor({timeout:60000}).catch(async e=>{throw Error((admin?'admin':'release')+' '+JSON.stringify(await root.evaluate(el=>({...el.dataset})))+' '+e.message);});
  let start=null,advanced=false;for(let i=0;i<120;i++){const d=await root.evaluate(el=>({...el.dataset}));assert.equal(d.arrest2State,'playing',JSON.stringify(d));const t=Number(d.arrest2Time);if(Number.isFinite(t)&&t>.05){if(start===null)start=t;else if(t>start+.2){advanced=true;break;}}await page.waitForTimeout(250);}
  assert(advanced,'Audio and world-frame clock did not advance');assert.equal(await root.getAttribute('data-arrest2-character'),'usagi');
  // Verify actual asset selection, not just a playing clock. Only the review
  // branch with the candidate asset is expected to expose a revision.
  const candidateExists=await fs.access('world/assets/motion/arrest-v006-upper-body-candidate.json').then(()=>true,()=>false);
  if(candidateExists){
   const expected=admin?'v006-upper-review1':'none';
   assert.equal(await root.getAttribute('data-arrest2-upper-body-revision'),expected,'Wrong upper-body revision in '+(admin?'admin':'release')+' world');
   console.log('Verified actual upper-body revision: '+expected);
  }
  console.log((admin?'ADMIN':'RELEASE')+' mobile real inventory click: playing and advancing');assert.deepEqual(errors,[]);await context.close();
 }
}finally{await browser.close();}
