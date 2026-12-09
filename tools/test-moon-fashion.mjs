import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765', out='moon-evidence';
await fs.mkdir(out,{recursive:true});
const target=process.env.MOON_TARGET||'all';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const results=[];
try{
 for(const [label,viewport,mobile] of [['desktop',{width:1366,height:900},false],['mobile',{width:412,height:915},true]]){
  if(target!=='all'&&target!==label)continue;
  console.log('Starting Moon fitting',label);
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1});
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{
   const rel=new URL(route.request().url()).pathname.split('three@0.170.0/')[1];
   if(!rel||rel.includes('..'))return route.abort();
   try{await route.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await route.abort();}
  });
  // Ephemeral browser-only harness: never published, no production auth changes.
  await context.route(origin+'/__moon_test__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;document.getElementById("world").src="/world/?admin=1&map=meadow&ui=2";</script>'}));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/Moon costume unavailable|Avatar inventory unavailable/.test(m.text()))errors.push(m.text());});
  await page.goto(origin+'/__moon_test__');
  const frame=page.frameLocator('#world');
  try{
   await frame.locator('#avatarToggle').waitFor({state:'attached',timeout:90000});
   await frame.locator('#loading').waitFor({state:'hidden',timeout:90000});
   // The inventory button can be in the collapsed world menu. I is the existing shortcut.
   await frame.locator('body').press('i');
   const dialog=frame.locator('#avatarInventory');
   if(!await dialog.isVisible())await frame.locator('#avatarToggle').evaluate(b=>b.click());
   await dialog.waitFor({state:'visible',timeout:15000});
   const set=dialog.getByRole('button',{name:/세일러문 세트/});
   await dialog.locator('[data-clear]').click();
   const canvas=dialog.locator('.avatar-preview canvas');
   await canvas.waitFor({state:'visible',timeout:15000});
   const count=()=>canvas.evaluate(c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let blue=0,yellow=0,red=0;for(let i=0;i<a.length;i+=4){const [r,g,b]=[a[i],a[i+1],a[i+2]];if(b>r+25&&b>g*1.48&&b>70)blue++;if(r>130&&g>110&&b<g-25)yellow++;if(r>g*1.55&&r>b*1.35&&r>90)red++;}return {blue,yellow,red,width:c.width,height:c.height};});
   // Read the actual composited preview pixels directly. This avoids Playwright's
   // layout-stability requirement on a live, software-rendered world.
   const png=()=>canvas.evaluate(c=>c.toDataURL('image/png'));
   const save=async name=>{const data=await png();assert.ok(data.startsWith('data:image/png;base64,'));await fs.writeFile(out+'/'+label+'-'+name+'.png',Buffer.from(data.split(',')[1],'base64'));return data;};
   const waitChanged=async before=>{for(let i=0;i<30;i++){const next=await png();if(next!==before)return next;await page.waitForTimeout(500);}throw Error('Preview pixels did not change');};
   await dialog.locator('[data-preview=reset]').click();
   await page.waitForTimeout(700);
   const baseline=await count();
   await save('baseline');
   await set.click();assert.equal(await set.getAttribute('aria-pressed'),'true');assert.match(await set.textContent(),/5\/5/);
   // Software WebGL can take multiple seconds per full world frame. Wait for actual changed pixels, not elapsed time.
   let pixels=await count();
   const changed=()=>pixels.blue>baseline.blue+8&&pixels.yellow>baseline.yellow+20&&pixels.red>baseline.red+8;
   for(let attempt=0;attempt<30&&!changed();attempt++){await page.waitForTimeout(1000);pixels=await count();}
   await save('front');console.log(label,'front captured',pixels);
   assert.ok(changed(),JSON.stringify({pixels,baseline}));
   for(const [view,steps] of [['side',4],['back',4]]){const before=await png();for(let i=0;i<steps;i++)await dialog.locator('[data-preview=right]').click();await waitChanged(before);await page.waitForTimeout(2500);await save(view);}
   await dialog.locator('[data-preview=reset]').click();
   await dialog.locator('[data-clear]').click();
   assert.equal(await set.getAttribute('aria-pressed'),'false');
   await set.click();assert.equal(await set.getAttribute('aria-pressed'),'true');
   await dialog.locator('[data-close]').click();
   await page.waitForTimeout(500);
   let worldCapture=true,worldCaptureError=null;
   try{await page.screenshot({path:out+'/'+label+'-world.png',timeout:60000});}catch(e){worldCapture=false;worldCaptureError=String(e);console.warn(label,'world screenshot failed',worldCaptureError);}
   assert.ok(!errors.some(x=>/Moon|WebGL|Avatar inventory unavailable/i.test(x)),errors.join('\n'));
   results.push({label,ok:worldCapture,pixels,baseline,errors,worldCapture,worldCaptureError});
  }catch(e){results.push({label,ok:false,error:String(e),errors});await page.screenshot({path:out+'/'+label+'-failure.png'}).catch(()=>{});}
  await context.close();
 }
}finally{await browser.close();await fs.writeFile(out+'/report.json',JSON.stringify(results,null,2));}
assert.ok(results.length===(target==='all'?2:1)&&results.every(r=>r.ok),JSON.stringify(results));
