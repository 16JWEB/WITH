import assert from 'node:assert/strict';
import * as T from 'three';
import {chromium} from 'playwright';
import {mkdir} from 'node:fs/promises';
import {createArrestDiagnostic} from '../world/human-arrest-diagnostic-admin.mjs';
const root='http://127.0.0.1:8765';
const trial=createArrestDiagnostic(T);
try{
 assert.equal(trial.target.rig.skeleton.bones.length,67);
 let max=0;
 for(let f=350;f<=378;f+=.25){const r=trial.apply(f);max=Math.max(max,r.lengthError);}
 assert(max<1e-6);assert.throws(()=>trial.apply(379));console.log(JSON.stringify({bones:67,samples:113,maxLengthError:max,diagnosticOnly:true}));
}finally{trial.dispose();}
await mkdir('arrest-evidence',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const locked=await browser.newPage();
 await locked.goto(root+'/index.html?arrestPreview=1#admin-world');
 await locked.locator('#adminLoginView').waitFor({state:'visible'});
 assert.equal(await locked.locator('#adminWorldSlot iframe').count(),0);
 await locked.goto(root+'/world/human-arrest-preview.html?admin=1');
 await locked.locator('#adminLoginView').waitFor({state:'visible'});
 await locked.close();
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',r=>r.fulfill({path:'node_modules/three/'+r.request().url().split('@0.170.0/')[1],contentType:'text/javascript',headers:{'Access-Control-Allow-Origin':'*'}}));
  await page.route(root+'/arrest-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100%;height:100dvh;border:0}</style><script>window.allowed=true;window.withWorldAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe src="/world/human-arrest-preview.html?admin=1"></iframe>'}));
  await page.goto(root+'/arrest-fixture.html');
  const frame=page.frameLocator('iframe');
  await frame.locator('#status[data-ready="true"]').waitFor({timeout:90000});
  const canvas=frame.locator('canvas');
  assert(await canvas.evaluate(el=>{const gl=el.getContext('webgl2');return !!gl&&!gl.isContextLost();}));
  await frame.locator('#seek').fill('364');
  assert.equal(Number(await frame.locator('#clock').getAttribute('data-frame')),364);
  await frame.locator('#side').click();
  await page.screenshot({path:'arrest-evidence/'+name+'-side.png'});
  await frame.locator('#front').click();
  await frame.locator('#speed').selectOption('0.25');
  await frame.locator('#play').click();
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#clock').dataset.frame)>364);
  await frame.locator('#pause').click();
  const stopped=await frame.locator('#clock').getAttribute('data-frame');
  await page.waitForTimeout(180);assert.equal(await frame.locator('#clock').getAttribute('data-frame'),stopped);
  await frame.locator('#dataFile').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await frame.locator('#status[data-error="true"]').waitFor();
  await frame.locator('#defaultData').click();
  await frame.locator('#status:not([data-error])').waitFor();
  await frame.locator('#sourceFile').setInputFiles({name:'bad.mp4',mimeType:'video/mp4',buffer:Buffer.from('bad')});
  await frame.locator('#sourceStatus').filter({hasText:'크기 불일치'}).waitFor();
  assert(await frame.locator('#app').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:'arrest-evidence/'+name+'-front.png'});
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: WebGL 67-bone trial, seek, play/pause, views, file rejection and responsive width');
  await page.close();
 }
}finally{await browser.close();}
