import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

const origin='http://127.0.0.1:8878',root=path.resolve('.');
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary'};
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 await Promise.all([false,true].map(async admin=>{
  const context=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1});
  try {
   await context.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
    const p=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
    if(!p||p.includes('..'))return r.abort();
    try{return r.fulfill({contentType:'application/javascript',body:await readFile(path.join('node_modules/three',p))});}catch{return r.abort();}
   });
   const initial='/world/?map=meadow&house=motion-academy'+(admin?'&admin=1':'');
   await context.route(u=>u.origin===origin,async r=>{
    const pathname=decodeURIComponent(new URL(r.request().url()).pathname);
    if(pathname==='/test')return r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.getElementById('world');window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=>'portrait';window.marker={};localStorage.setItem('test-recovery-account','preserved');w.src='${initial}';</script>`});
    const f=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));
    if(!f.startsWith(root+path.sep))return r.abort();
    try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await readFile(f)});}catch{return r.fulfill({status:404,body:'not found'});}
   });
   const page=await context.newPage(), errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(origin+'/test',{waitUntil:'commit'});
   const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas');
   await canvas.waitFor({state:'visible',timeout:120000});
   await f.locator('#loading').waitFor({state:'hidden',timeout:140000});
   await page.evaluate(()=>window.marker.survived=true);
   const before=page.frames().find(f=>f.url().includes('house=motion-academy'));
   const checkpointKey=admin?'WITH.admin.world.checkpoint.v1':'WITH.world.checkpoint.v1';
   const checkpoint=await before.evaluate(k=>{const x=localStorage.getItem(k);if(!x)return Object.keys(localStorage).filter(a=>a.includes('checkpoint'));return JSON.parse(x);},checkpointKey);
   assert.equal(await canvas.evaluate(el=>{const ext=el.getContext('webgl2').getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;}),true);
   const btn=f.getByRole('button',{name:'월드 다시 열기',exact:true});
   await btn.waitFor({state:'visible',timeout:50000});
   assert.equal(await f.locator('#loading').textContent(),'그래픽 연결이 끊겼어요.월드 다시 열기');
   assert.equal(await btn.evaluate(b=>document.activeElement===b&&b.getBoundingClientRect().height>=44),true);
   if(!admin&&process.env.WITH_REOPEN_SCREENSHOT)await page.screenshot({path:process.env.WITH_REOPEN_SCREENSHOT,timeout:18000});
   await btn.tap({timeout:45000});
   await before.waitForURL(u=>u.searchParams.has('worldRetry'),{timeout:40000});
   await f.locator('#loading').waitFor({state:'hidden',timeout:140000});
   const result=await before.evaluate(k=>({account:localStorage.getItem('test-recovery-account'),parent:parent.marker.survived,house:new URLSearchParams(location.search).get('house'),admin:new URLSearchParams(location.search).get('admin'),checkpoint:JSON.parse(localStorage.getItem(k)||'null'),lost:document.querySelector('#stage>canvas').getContext('webgl2').isContextLost()}),checkpointKey);
   assert.deepEqual([result.account,result.parent,result.house,result.admin,result.lost],['preserved',true,'motion-academy',admin?'1':null,false]);
   assert.equal(result.checkpoint?.house,checkpoint?.house);
   assert.deepEqual(errors,[]);
   console.log((admin?'TEST':'OFFICIAL')+' touch recovery: world and parent state preserved.');
  }finally{await context.close();}
 }));
}finally{await browser.close();}
