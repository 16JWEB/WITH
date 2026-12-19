import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {createRequire} from 'node:module';
const deps=path.resolve(process.env.WITH_TEST_NODE_MODULES||'node_modules');
const {chromium}=createRequire(path.join(deps,'fixture.cjs'))('playwright');
const types={'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg'};
const host='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>localStorage.setItem("WITH.world.portal-spellbook.v1","learned");window.withWorldAccess=w=>w===document.querySelector("iframe").contentWindow;</script>';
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
 const page=await browser.newPage({viewport:{width:1150,height:720}});
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
  const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];
  try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(deps,'three',rel))});}catch{return r.abort();}
 });
 await page.goto(origin+'/fixture');

 const html=await fs.readFile('world/index.html','utf8');
 const probe="mountAdminFastTravel();";
 const hooked=html.replace(probe,probe+"window.__outdoorQA={height:(x,z)=>groundHeightAt(x,z),blocked,where:()=>player.position.toArray(),place:(x,z,orientation)=>{player.position.set(x,groundHeightAt(x,z),z);heading=orientation;yaw=viewYaw=orientation+Math.PI;canvas.focus();}};");
 assert.notEqual(html,hooked);
 await page.route(origin+'/world/**',r=>{
  const u=new URL(r.request().url());
  return u.pathname==='/world/'?r.fulfill({contentType:'text/html',body:hooked}):r.continue();
 });
 const f=page.frameLocator('iframe');
 async function open(map,admin=true){
  await Promise.all([page.waitForRequest(r=>new URL(r.url()).pathname==='/world/'),page.locator('iframe').evaluate((e,q)=>{e.src='/world/?'+q;},'map='+map+'&ui=2&qa='+Date.now()+(admin?'&admin=1':''))]);
  await f.locator('#loading').waitFor({state:'hidden',timeout:120000});
  const frame=page.frames().find(x=>new URL(x.url()).pathname==='/world/');
  await frame.waitForFunction(()=>!!window.__outdoorQA);
  return frame;
 }
 const near=(actual,expected,tag)=>assert(Math.abs(actual-expected)<1e-6,`${tag}: expected ${expected}, got ${actual}`);
 const points=async(frame,rows)=>{
  const result=await frame.evaluate(rows=>rows.map(([x,z])=>[window.__outdoorQA.height(x,z),window.__outdoorQA.blocked(x,z)]),rows);
  rows.forEach(([, ,y,name,block],i)=>{near(result[i][0],y,name);if(block!=null)assert.equal(result[i][1],block,name);});
  return result;
 };
 const frame=await open('christmas');
 const christmasRows=[
  [0,69.75,.052,'rink'],
  [0,51.6,0,'snow outside rink'],
  [-73,-27,.071,'canal bridge',false],
  [-80,-34.95,.06,'north bank path'],
  [-80,-18.15,.06,'south bank path'],
  [-80,-27,0,'water not treated as support'],
  [-80,-32.2,0,'canal bank blocker',true],
  [72,60,.057,'square pavers'],
  [72,76,.059,'fountain excluded as support',true],
  [82,-44,.039,'ride park pavement'],
  [88,-44,.048,'ride park photo platform'],
 ];
 console.log('Christmas support:',await points(frame,christmasRows));
 const toggle=f.locator('button[aria-controls="adminFastTravel"]').filter({hasText:'구역 이동'});
 await toggle.click();await f.locator('#adminFastTravel').getByRole('button',{name:'아이스링크',exact:true}).click();
 const p=await frame.evaluate(()=>window.__outdoorQA.where());near(p[1],.052,'actual avatar height after fast travel');
 // Cross the rink perimeter with the real movement controls, then check root is on the new support.
 await frame.evaluate(()=>window.__outdoorQA.place(0,51.65,0));
 await page.keyboard.down('s');
 const cross=await frame.waitForFunction(()=>{const [x,y,z]=window.__outdoorQA.where();return z>52.26&&Math.abs(y-.052)<.01;},null,{timeout:4000}).catch(()=>null);
 await page.keyboard.up('s');
 if(!cross){
  await frame.evaluate(()=>window.__outdoorQA.place(0,51.65,0));
  await page.keyboard.down('w');await frame.waitForFunction(()=>{const [x,y,z]=window.__outdoorQA.where();return z>52.26&&Math.abs(y-.052)<.01;},null,{timeout:4000});await page.keyboard.up('w');
 }
 const garden=await open('meadow');
 const bridge=await garden.evaluate(()=>window.__outdoorQA.height(-49.5,78));assert(bridge>3.2,'existing Garden arched bridge lost its height');
 await points(garden,[[65,53,.057,'Garden WITH Square paver']]);
 const publicChristmas=await open('christmas',false);
 await points(publicChristmas,[[0,69.75,0,'Public rink retains prior gameplay height'],[-73,-27,.071,'Public canal bridge',false],[-80,-34.95,.06,'Public north bank'],[-80,-18.15,.06,'Public south bank'],[-80,-27,0,'Public canal water is not a support surface'],[-80,-32.2,0,'Public canal bank blocker',true]]);
 console.log('Outdoor support and collision regression passed, including local avatar crossing onto the rink.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
