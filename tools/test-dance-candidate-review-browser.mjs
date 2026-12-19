import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
const dep=process.env.WITH_TEST_DEPS;
if(!dep)throw Error('Set the existing WITH_TEST_DEPS');
const root=process.cwd(),origin='http://127.0.0.1:18787';
const {chromium}=createRequire(path.join(dep,'fixture.cjs'))('playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.mp4':'video/mp4','.svg':'image/svg+xml'};
try{
 for(const [label,width,height,auth] of [['admin-mobile',412,915,true],['admin-desktop',1150,780,true],['public-route',760,600,false]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<500,isMobile:width<500});
  await context.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/three@0.170.0/')){
    const f=path.join(dep,'three',u.pathname.split('three@0.170.0/')[1]);
    try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404});}
   }
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.querySelector("#world").contentWindow;document.querySelector("#world").src="/world/?map=meadow'+(auth?'&admin=1':'')+'";</script>'});
   const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
   if(!f.startsWith(root+path.sep))return r.abort();
   try{return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404});}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/host');
  const w=page.frameLocator('#world');const load=w.locator('#loading');await load.waitFor({state:'attached'});await load.waitFor({state:'hidden',timeout:90000});
  const control=w.getByRole('button',{name:'안무 비교',exact:true});
  if(auth){
   await control.waitFor({state:'visible'});const visible=await control.boundingBox();assert(visible&&visible.x>=0&&visible.x+visible.width<=width+1,label+' offscreen button');
   await control.click();const dialog=w.getByRole('dialog',{name:'안무 비교'});await dialog.waitFor({state:'visible'});
   assert(await dialog.getByText('검수 화면입니다. 기존 춤은 바뀌지 않습니다.').isVisible());
   await dialog.locator('video').evaluate(v=>new Promise((resolve,reject)=>{if(v.readyState>=1)resolve();else{v.addEventListener('loadedmetadata',resolve,{once:true});v.addEventListener('error',()=>reject(Error('Review video failed')), {once:true});setTimeout(()=>reject(Error('Review video timed out')),8000);}}));
   await dialog.getByRole('button',{name:'NEON B 4인 듀엣',exact:true}).click();
   const img=dialog.locator('img');await img.evaluate(i=>i.decode());
   const box=await dialog.boundingBox();assert(box&&box.x>=-1&&box.x+box.width<=width+1&&box.y+box.height<=height+1,label+' clipped dialog');
   await dialog.getByRole('button',{name:'닫기',exact:true}).click();assert(await dialog.isHidden());
  }else assert.equal(await control.count(),0,'Review control must not be in public route');
  assert.deepEqual(errors,[]);console.log(label+' passed');await context.close();
 }
}finally{await browser.close();}
