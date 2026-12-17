import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:8866',root=process.cwd();
const html=(await fs.readFile('world/index.html','utf8')).replace('last=performance.now();requestAnimationFrame(frame);',`window.wheelQA=()=>{
 const id='wheel',spec=parkRides.specs[id],shape=spec.stairs.obstacle;
 const errors=[];
 const start=new T.Vector3(spec.entry.x,0,spec.entry.z);
 player.position.copy(start);
 const started=beginParkRide(id);
 if(!started)return {started,clear:checkpointClear(start),blocked:blocked(start.x,start.z),shape};
 let tm=t,height=0;
 for(let i=0;i<900&&rideState.phase!=='riding';i++){tm+=.09;parkRides.advance(tm);updateParkRide(.04);height=Math.max(height,player.position.y);}
 if(rideState.phase!=='riding')return {started,phase:rideState.phase,height};
 const quant=()=>[...rig.position,...rig.quaternion,...rig.scale,...articulatedRig.limbs.flatMap(l=>[...l.arm.bones,...l.leg.bones].flatMap(b=>b.quaternion.toArray()))];
 const seated=quant();
 for(let i=0;i<45;i++){tm+=.09;t+=.04;parkRides.advance(tm);updateParkRide(.04);if(quant().some((v,k)=>Math.abs(v-seated[k])>1e-10))errors.push('seated pose delta');}
 const riding=parkRides.sample(id,rideState.index),endStart=player.position.clone();
 const requested=requestParkExit(),firstAngle=player.rotation.y;
 let exitFrames=0;
 for(let i=0;i<1400&&rideState;i++){tm+=.09;parkRides.advance(tm);updateParkRide(.04);if(rideState?.phase==='exiting')exitFrames++;}
 const end=player.position.clone(),sideZ=shape.z+shape.halfZ+1.1;
 return {started,mode:adminWorld,height,requested,exitFrames,end:end.toArray(),exit:spec.exit,ground:groundHeightAt(end.x,end.z),endBlocked:blocked(end.x,end.z),
 moved:riding.y>2.8,errors,centerBlocked:blocked(shape.x,shape.z),frontBlocked:!segmentClear(end,{x:shape.x,z:shape.z},obstacles),
 sideBlocked:!segmentClear({x:shape.x,z:sideZ},{x:shape.x,z:shape.z},obstacles),jumpBlocked:vaultContact(end,{x:shape.x,z:shape.z}).solid};
 };last=performance.now();requestAnimationFrame(frame);`);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [mobile,admin] of [[true,process.env.ADMIN==='1']]){
  const ctx=await browser.newContext({viewport:mobile?{width:412,height:915}:{width:1100,height:750},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,acceptDownloads:true});
  await ctx.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const p=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',p))});});
  await ctx.route(u=>u.origin===origin,async r=>{
   const p=new URL(r.request().url()).pathname;
   if(p==='/test')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>const w=document.querySelector("iframe");localStorage.setItem("WITH.world.portal-spellbook.v1","learned");window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=>"portrait";w.src="/world/?map=christmas'+(admin?'&admin=1':'')+'";</script>'});
   if(p==='/world/')return r.fulfill({contentType:'text/html',body:html});
   const file=path.resolve(root,'.'+decodeURIComponent(p));if(!file.startsWith(root+'/'))return r.abort();
   const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.webp':'image/webp'};
   try{return r.fulfill({contentType:mime[path.extname(file)]||'application/octet-stream',body:await fs.readFile(file)});}catch{return r.fulfill({status:404,body:'not found'});}
  });
  const page=await ctx.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));
  await page.goto(origin+'/test',{waitUntil:'commit'});
  const f=page.frameLocator('#world'),stage=f.locator('#stage'),canvas=stage.locator(':scope > canvas'),menu=f.locator('#worldMenuToggle'),panel=stage.locator('#worldPhotoMode');
  await f.locator('#loading').waitFor({state:'hidden',timeout:100000});
  const result=await stage.evaluate(()=>window.wheelQA());
  console.log(JSON.stringify({result,errs}));
  assert(result.started&&result.requested&&result.exitFrames>25&&result.height>2.8&&result.moved);
  assert(Math.abs(result.end[0]-result.exit.x)<1e-7&&Math.abs(result.end[2]-result.exit.z)<1e-7&&Math.abs(result.end[1]-result.ground)<1e-7);
  assert(result.centerBlocked&&result.frontBlocked&&result.sideBlocked&&result.jumpBlocked&&!result.endBlocked);
  assert.deepEqual(result.errors,[]);assert.deepEqual(errs,[]);
 }
}finally{await browser.close();}
