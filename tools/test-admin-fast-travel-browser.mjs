import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
const deps=path.resolve(process.env.WITH_TEST_NODE_MODULES||'node_modules');
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg'};
const host='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.querySelector("iframe").contentWindow;</script>';
const server=http.createServer(async(req,res)=>{
 try{
  let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(p==='/fixture'){res.setHeader('Content-Type','text/html');return res.end(host);}
  const f=path.resolve('.','.'+(p.endsWith('/')?p+'index.html':p));
  if(!f.startsWith(process.cwd()+path.sep))throw Error('outside root');
  const data=await fs.readFile(f);res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--mute-audio','--enable-gpu','--use-angle=d3d11']});
 const origin='http://127.0.0.1:'+server.address().port;
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
  const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
  try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(deps,'three',rel))});}catch{return r.abort();}
 });
 await page.goto(origin+'/fixture');
 await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname==='/world/'),page.locator('iframe').evaluate(e=>{e.src='/world/?map=meadow&ui=2&admin=1';})]);
 const f=page.frameLocator('iframe'),toggle=f.locator('button[aria-controls="adminFastTravel"]').filter({hasText:'구역 이동'}),dialog=f.locator('#adminFastTravel'),zones=dialog.locator('#adminFastTravelZones');
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await toggle.tap();
 const garden=dialog.getByRole('button',{name:/바람의 정원/}),christmas=dialog.getByRole('button',{name:/크리스마스 마을/});
 assert.equal(await garden.getAttribute('aria-pressed'),'true');
 assert(await zones.getByRole('button',{name:'풍차 언덕'}).isVisible());
 let navigations=0;page.on('request',r=>{if(r.isNavigationRequest()&&new URL(r.url()).pathname==='/world/')navigations++;});
 await christmas.tap();
 assert.equal(navigations,0);
 assert(await dialog.isVisible());
 assert.equal(await christmas.getAttribute('aria-pressed'),'true');
 assert(!(await zones.getByRole('button',{name:'풍차 언덕'}).count()));
 for(const name of ['시작 지점','눈썰매장','아이스링크','4번 · 별빛 운하'])assert(await zones.getByRole('button',{name,exact:true}).isVisible());
 await garden.tap();assert(await zones.getByRole('button',{name:'풍차 언덕'}).isVisible());assert.equal(navigations,0);
 await christmas.tap();
 const arrival=page.waitForRequest(r=>{const u=new URL(r.url());return r.isNavigationRequest()&&u.searchParams.get('map')==='christmas'&&u.searchParams.get('adminZone')==='눈썰매장';});
 await zones.getByRole('button',{name:'눈썰매장',exact:true}).tap();await arrival;
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 await toggle.tap();assert.equal(await christmas.getAttribute('aria-pressed'),'true');assert(await zones.getByRole('button',{name:'아이스링크'}).isVisible());await zones.getByRole('button',{name:'아이스링크'}).tap();await dialog.waitFor({state:'hidden'});
 await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname==='/world/'&&!new URL(r.url()).searchParams.has('admin')),page.locator('iframe').evaluate(e=>{e.src='/world/?map=meadow&ui=2';})]);
 await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
 assert.equal(await dialog.count(),0);
 console.log('Test-world Christmas category and destination navigation passed; official menu absent.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
