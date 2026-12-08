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
  const stage=frame.locator('#stage');
  await frame.locator('#stage[data-dual-rendered="true"]').waitFor();
  assert.equal(await stage.getAttribute('data-human-frame'),'364');
  assert.equal(await stage.getAttribute('data-usagi-frame'),'364');
  assert(Math.abs(Number(await stage.getAttribute('data-usagi-sole'))-.012)<1e-4);
  assert(await frame.locator('#humanLabel').isVisible()&&await frame.locator('#usagiLabel').isVisible());
  await frame.locator('#modelView').selectOption('human');
  await frame.locator('#stage[data-view="human"]').waitFor();
  assert(!(await frame.locator('#usagiLabel').isVisible()));
  await frame.locator('#modelView').selectOption('usagi');
  await frame.locator('#stage[data-view="usagi"]').waitFor();
  assert(!(await frame.locator('#humanLabel').isVisible()));
  await frame.locator('#modelView').selectOption('both');
  await frame.locator('#stage[data-dual-rendered="true"]').waitFor();
  await frame.locator('#side').click();
  await page.screenshot({path:'arrest-evidence/'+name+'-side.png'});
  await frame.locator('#front').click();
  await frame.locator('#speed').selectOption('0.25');
  await frame.locator('#play').click();
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#clock').dataset.frame)>364);
  await frame.locator('#pause').click();
  const stopped=await frame.locator('#clock').getAttribute('data-frame');
  assert.equal(await stage.getAttribute('data-human-frame'),stopped);
  assert.equal(await stage.getAttribute('data-usagi-frame'),stopped);
  await page.waitForTimeout(180);assert.equal(await frame.locator('#clock').getAttribute('data-frame'),stopped);
  await frame.locator('#dataFile').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await frame.locator('#status[data-error="true"]').waitFor();
  await frame.locator('#defaultData').click();
  await frame.locator('#status:not([data-error])').waitFor();
  await frame.locator('#sourceFile').setInputFiles({name:'bad.mp4',mimeType:'video/mp4',buffer:Buffer.from('bad')});
  await frame.locator('#sourceStatus').filter({hasText:'크기 불일치'}).waitFor();
  assert(await frame.locator('#app').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:'arrest-evidence/'+name+'-front.png'});
  // Full-length synthetic timeline exercising both real character adapters in Chromium.
  const full=await frame.locator('#stage').evaluate(async()=>{
   const T=await import('three'),{createArrestQuick}=await import('/world/human-arrest-quick-admin.mjs'),{createArrestUsagi}=await import('/world/human-arrest-usagi-dual-admin.mjs');
   const fs=Array.from({length:412},(_,i)=>i*3).concat([349,350,1235]).sort((a,b)=>a-b);
   const base=[[250,200],[200,270],[245,300],[350,200],[400,270],[355,300],[270,350],[255,455],[230,580],[330,350],[345,455],[370,580]];
   const d={schema:'WITH_ARREST_QUICK_V1',source_sha256:'7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb',source_fps:30,source_frames:1236,primary:'M3',cut_frame:350,frames:fs.map(f=>({frame:f,points:base.map(([x,y],i)=>[x+15*Math.sin(f/20+i),y+10*Math.cos(f/25+i)]),flags:Array(12).fill(0)}))};
   const h=createArrestQuick(T,d),u=createArrestUsagi(T);let frames=0,max=0,change=0,prev=null;
   try{for(const f of [0,3,270,349.75,350,480,660,1043,1235,1236]){
    const a=h.apply(f),b=u.apply(h.target,f);if(a.frame!==b.frame||!Number.isFinite(b.sole))throw Error('timeline mismatch');
    max=Math.max(max,Math.abs(b.sole-.012));const qs=[];u.group.traverse(o=>{if(o.isBone)qs.push(o.quaternion.toArray());});
    if(prev)change=Math.max(change,...qs.map((v,i)=>new T.Quaternion().fromArray(v).angleTo(new T.Quaternion().fromArray(prev[i]))));prev=qs;frames++;
   }return {frames,max,change};}finally{u.dispose();h.dispose();}
  });
  assert.equal(full.frames,10);assert(full.max<1e-4&&full.change>.01);console.log(name+' dual full timeline synthetic '+JSON.stringify(full));
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: WebGL 67-bone trial, seek, play/pause, views, file rejection and responsive width');
  await page.close();
 }
}finally{await browser.close();}
