import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765',out='camera-evidence';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [name,viewport,admin] of [['portrait',{width:412,height:915},true],['landscape',{width:915,height:412},false]]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await r.abort();}});
  await context.route(origin+'/__zoom_test__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
  await page.goto(origin+'/__zoom_test__');
  await page.locator('#world').evaluate((el,admin)=>el.src='/world/?map=meadow&house=motion-academy&ui=2&cameraVerify=1'+(admin?'&admin=1':''),admin);
  const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=f.locator('canvas[aria-label="우사기 3D 월드"]'),panel=f.locator('#localPmxPanel');
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  const zoom=async direction=>{await canvas.evaluate((el,d)=>{for(let i=0;i<8;i++)el.dispatchEvent(new WheelEvent('wheel',{deltaY:600*d,bubbles:true,cancelable:true}));},direction);};
  const sample=async pred=>{for(let i=0;i<100;i++){const d=await stage.evaluate(e=>({...e.dataset}));if(pred(d))return d;await page.waitForTimeout(100);}throw Error('Camera did not settle '+JSON.stringify(await stage.evaluate(e=>({...e.dataset}))));};
  const rows=[];
  for(const [id,label] of admin?[['usagi',null],['leni','레니 테스트'],['felix','Felix 테스트']]:[['usagi',null]]){
   if(label){if(id==='leni')await panel.getByRole('button',{name:'캐릭터 테스트',exact:true}).evaluate(b=>b.click());await panel.getByRole('button',{name:label,exact:true}).evaluate(b=>b.click());await f.locator('#localPmxPanel[data-character="'+id+'"][data-motion-state="대기"]').waitFor({timeout:90000});}
   await zoom(1);const far=await sample(d=>d.zoomCharacter===id&&Number(d.zoomRequested)>15.9);
   await zoom(-1);const near=await sample(d=>d.zoomCharacter===id&&Number(d.zoomRequested)<2.03&&Number(d.zoomBlend)>.85);
   assert(Number(near.zoomFocus)>Number(near.zoomHeight)*.65,id+' head focus missing');
   assert(Number(near.zoomFitDistance)<Number(far.zoomFitDistance),id+' did not zoom in');
   assert.equal(Number(near.zoomHeadRatio),id==='usagi'?1:.8);
   assert(Number.isFinite(Number(near.zoomCrownScreenY)));
   if(Number(near.zoomActual)>=Number(near.zoomFitDistance)*.99)assert(Number(near.zoomCrownScreenY)<1,id+' crown cropped without obstruction');
   rows.push({id,far,near});await page.screenshot({path:out+'/'+name+'-'+id+'.png',timeout:60000});
  }
  assert.deepEqual(errors,[]);console.log(JSON.stringify({name,admin,rows},null,2));await context.close();
 }
}finally{await browser.close();}
