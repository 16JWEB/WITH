import {chromium} from 'playwright';
import fs from 'node:fs/promises';import path from 'node:path';import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),origin='http://127.0.0.1:8770';
const vendor=path.dirname(path.dirname(createRequire(import.meta.url).resolve('three')));
const results=[];
// Local fixture only: seed ownership and clone lesson state without touching a user account.
let html=await fs.readFile(path.join(root,'world/index.html'),'utf8');
html=html.replace(" touchInteract.addEventListener('click',()=>{", `
 window.motionFixture={
  setup(){refreshCloneLearned=async()=>true;danceOwned.add('firestarter');danceOwned.add('arrest2');},
  async summon(ids){applyCloneLearned(4);cloneSettings.count=ids.length;selectCloneGroup(1);const members=cloneSettings.members??cloneSettings.layouts[cloneSettings.formation-1].members;ids.forEach((id,i)=>members[i].character=id);setCloneFormation(ids.length);},
  play(id){playWorldDance(id);},stop(){stopMojiriDance(true);},shop(){openMotion(true);},
  state(){return {active:!!arrest2TestDance?.active||!!mojiriDance?.active,id:arrest2TestDance?.danceId??(arrest2TestDance?.active?'arrest2':danceMode),time:arrest2TestDance?.time??mojiriDance?.sampleTime,cloneFormation,cloneLearnedTier,fire:document.documentElement.dataset.firestarterState,arrest:document.documentElement.dataset.arrest2State,duet:document.documentElement.dataset.duetState,error:document.documentElement.dataset.arrest2Error||document.documentElement.dataset.duetError,hint:document.querySelector('#skillHint')?.textContent,clones:formationClones.map(c=>({id:c.id,ready:!!c.model||!!c.native,pose:!!c.sharedPose,visible:c.root.visible,error:c.error})),frame:formationDanceFrame};}
 };
 `+" touchInteract.addEventListener('click',()=>{");
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const ctx=await browser.newContext({viewport:{width:1100,height:780}});
await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(vendor,new URL(r.request().url()).pathname.split('three@0.170.0/')[1]))});}catch{return r.abort();}});
const requests=[];
await ctx.route(origin+'/**',async r=>{const u=new URL(r.request().url());if(u.pathname==='/review')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;window.withWorldDirection=()=>"landscape";document.getElementById("world").src="/world/?map=meadow&admin=1&firestarterVerify=1";</script>'});
 if(u.pathname==='/world/')return r.fulfill({contentType:'text/html',body:html});
 const f=path.join(root,decodeURIComponent(u.pathname));const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.m4a':'audio/mp4','.webp':'image/webp'};
 if(u.pathname.endsWith('.motion'))requests.push(u.pathname);try{return r.fulfill({contentType:mime[path.extname(f)]??'application/octet-stream',body:await fs.readFile(f)});}catch{return r.fulfill({status:404});}});
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') {const t=m.text();if(!t.includes('404')&&!t.includes('WebGL'))console.log('browser:',t.slice(0,200));}});
try{
 await page.goto(origin+'/review');const f=page.frameLocator('#world');await f.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const invoke=(name,...args)=>f.locator('#stage').evaluate((el,{name,args})=>window.motionFixture[name](...args),{name,args});
 const wait=async pred=>{for(let i=0;i<90;i++){const v=await invoke('state');if(pred(v))return v;await new Promise(r=>setTimeout(r,150));}throw Error(JSON.stringify(await invoke('state'))+' '+JSON.stringify(errors));};
 await invoke('setup');await invoke('summon',['leni','felix','apprentice','usagi']);await wait(v=>v.clones.length===4&&v.clones.every(c=>c.ready));console.log('clones ready');
 for(const id of ['arrest2','duet-a','duet-b','firestarter']){
  await invoke('play',id);const state=await wait(v=>v.active&&v.id===id&&v.time>.15&&v.frame?.id===id&&v.frame.frame>=2&&v.clones.length===4&&v.clones.every(c=>c.pose));results.push(state);console.log(id,JSON.stringify(state));await invoke('stop');await wait(v=>!v.active&&v.clones.every(c=>!c.pose));
 }
 console.log('requests',JSON.stringify(requests),'errors',JSON.stringify(errors));assert(!requests.some(x=>x.includes('leni-arrest2')));assert.equal(new Set(requests).size,requests.length);assert.equal(errors.length,0);
 const evidence=process.argv[2];if(evidence){await fs.mkdir(path.dirname(evidence),{recursive:true});await fs.writeFile(evidence,JSON.stringify({results,requests,errors},null,2));}
}finally{await browser.close();}
