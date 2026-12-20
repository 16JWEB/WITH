import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
const repo=process.cwd();
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
const server=createServer(async(req,res)=>{
 try{
 const u=new URL(req.url,'http://localhost'),rel=decodeURIComponent(u.pathname);
 if(rel==='/housing-test'){
  const admin=u.searchParams.has('admin'),outside=u.searchParams.has('outside'),academy=u.searchParams.has('academy');
  const position=outside?{x:-63.6,z:-38.1,heading:Math.PI}:{x:-9.1,z:9.35,heading:Math.PI};
  const house=outside?null:academy?'motion-academy':'east-south';
  const ck={version:1,map:'christmas',house,position,camera:outside?{yaw:0,pitch:.28,distance:6}:null};
  const query='/world/?engine=1&map=christmas'+(admin?'&admin=1':'')+(house?'&house='+house:'')+(u.searchParams.has('floor2')?'&housingFloor=2':'');
  const prefix=admin?'WITH.admin.':'WITH.';
  res.setHeader('Content-Type',types['.html']);
  return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>localStorage.setItem('+JSON.stringify(admin?'WITH.admin.portal-spellbook.v1':'WITH.world.portal-spellbook.v1')+',"learned");'+(u.searchParams.has('fresh')?'':'localStorage.setItem('+JSON.stringify(prefix+'world.checkpoint.v1')+','+JSON.stringify(JSON.stringify(ck))+');')+'window.withWorldAccess=w=>w===document.querySelector("iframe").contentWindow;document.querySelector("iframe").src='+JSON.stringify(query)+';</script>');
 }
 const file=path.resolve(repo,'.'+rel+(rel.endsWith('/')?'index.html':''));
 assert(file.startsWith(repo+path.sep));
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
 let bytes=await fs.readFile(file);
 if(file===path.join(repo,'world','index.html')){
  const needle=' function tryBenchTap(e){'.trimStart();
  const hook=`window.__housingQ={
   get ceilingRender(){return housingRoom?.root.children.some(x=>x.userData.housingCeilingLight==='amber-dome-pendant'&&x.children.some(c=>c.isPointLight));},
   get mounted(){return housingGlass.size>0;},get renders(){return [...housingGlass.values()].reduce((n,v)=>n+v.view.renders,0);},
   get roofIcon(){return scene.getObjectByName('Canal Housing Entrance')?.position.toArray();},
   get guide(){return scene.getObjectByName('Housing district 4 · visual guide only')?.children.map(c=>c.type);},
   gift(state){localStorage.setItem(christmasGiftStore.key,state);christmasGiftStore.read();player.position.set(christmasGift.label.x,groundHeightAt(christmasGift.label.x,christmasGift.label.z),christmasGift.label.z);return requestChristmasGift();},
   get floor(){return housingRoom?{level:housingFloor,elevator:!!housingLift,limit:housingRoom.limit,y:player.position.y,doors:doors.map(x=>x.id)}:null;},
   faceLift(){player.position.set(housingLift.front.x,0,housingLift.front.z+.80);yaw=viewYaw=0;distance=viewDistance=4;pitch=viewPitch=.15;followCamera(0,true);},
   get route(){return {activeMap,houseId,doorIds:doors.map(x=>x.id),hasPortal:portalBook.unlocked,loading:loading.hidden};},
   faceEntrance(){const d=doors.find(q=>q.id==='east-south');if(!d)return false;player.position.set(d.front.x,groundHeightAt(d.front.x,d.front.z),d.front.z);yaw=viewYaw=d.side===-1?Math.PI:0;distance=viewDistance=4;pitch=viewPitch=.15;followCamera(0,true);return true;},
   nearBot(){const x=housingManager.x+1.15,z=housingManager.z-.7;player.position.set(x,0,z);yaw=viewYaw=0;distance=viewDistance=5;pitch=viewPitch=.24;followCamera(0,true);},
   faceWindow(){const w=housingGlass.get('glass-window').model.root.position;player.position.set(w.x+2.8,0,housingRoom.door.z-4);yaw=viewYaw=Math.PI;distance=viewDistance=4;pitch=viewPitch=.12;followCamera(0,true);}
  };`;
  const html=bytes.toString('utf8');assert(html.includes(needle));bytes=html.replace(needle,hook+needle);
 }
 res.end(bytes);
 }catch{res.statusCode=404;res.end();}
});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await fs.mkdtemp(path.join(tmpdir(),'with-housing-qa-'));
const chrome=spawn(process.env.CHROMIUM_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--mute-audio','--ignore-certificate-errors','--enable-unsafe-swiftshader','--use-angle=d3d11','about:blank'],{stdio:'ignore',windowsHide:true});
const until=async(fn,label,timeout=55000)=>{const end=Date.now()+timeout;while(Date.now()<end){const x=await fn();if(x)return x;await sleep(200);}throw Error('Timeout: '+label);};
let ws;
try{
 const port=await until(async()=>{try{return (await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]}catch{}},'chrome',10000);
 const tab=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page');
 ws=new WebSocket(tab.webSocketDebuggerUrl);
 await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let id=0;const pending=new Map(),errors=[],confirmations=[],nativePrompts=[];
 ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);if(x.error)p.reject(Error(JSON.stringify(x.error)));else p.resolve(x.result);}else if(x.method==='Page.javascriptDialogOpening'){nativePrompts.push(x.params.message);void cmd('Page.handleJavaScriptDialog',{accept:false});}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.exception?.description||x.params.exceptionDetails.text);};
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const call=++id;const timer=setTimeout(()=>{pending.delete(call);reject(Error("Chrome timed out: "+method));},45000);pending.set(call,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({method,params,id:call}));});
 const evaljs=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
 const frame=code=>evaljs('(()=>{const f=document.querySelector("iframe"),d=f?.contentDocument,w=f?.contentWindow;if(!d||!w)return false;'+code+'})()');
 const ready='return d.querySelector("#loading")?.hidden&&d.querySelector("canvas")';
 async function confirmInWorld(accept=true){await until(()=>frame('return d.querySelector("#withGameConfirm")?.open'),'themed in-game confirmation');const msg=await frame('return d.querySelector("#withGameConfirmMessage").textContent');if(accept)confirmations.push(msg);await frame('d.querySelector('+(accept?'"#withGameConfirmAccept"':'"#withGameConfirmCancel"')+').click();return true');}
 await cmd('Page.enable');await cmd('Runtime.enable');
 await cmd('Page.navigate',{url:origin+'/housing-test?floor2'});
 await until(()=>frame(ready),'unauthorized 2F deep link fallback');
 assert.equal(await frame('return w.__housingQ.floor.level'),1);
 assert.equal(await frame('return w.__housingQ.floor.elevator'),false);
 assert.equal(await frame('return new URL(w.location.href).searchParams.has("housingFloor")'),false);
 const snapshotFloor=()=>frame('return w.__housingQ.floor');
 async function pressLift(target,touch){
  const selector=touch?'#touchInteract':'#houseAction';
  await frame('w.__housingQ.faceLift();return true');
  await until(()=>frame('const b=d.querySelector('+JSON.stringify(selector)+');return b&&!b.hidden&&b.textContent==="엘리베이터 · '+target+'층"'),'visible lift '+target+'F');
  await frame('d.querySelector('+JSON.stringify(selector)+').click();return true').catch(()=>{});
  await until(()=>frame('return d.querySelector("#loading")?.hidden&&w.__housingQ?.floor?.level==='+target),'arrived '+target+'F');
 }

 if(!process.env.WITH_ONLY_HOME_NEW)for(const run of [{label:'official desktop',query:'',touch:false},{label:'test mobile',query:'?admin',touch:true}]){
  await cmd('Emulation.setDeviceMetricsOverride',{width:run.touch?820:1180,height:run.touch?440:800,deviceScaleFactor:1,mobile:run.touch});
  await cmd('Emulation.setTouchEmulationEnabled',{enabled:run.touch,maxTouchPoints:run.touch?2:1});
  await cmd('Page.navigate',{url:origin+'/housing-test'+run.query});
  await until(()=>frame(ready),'world '+run.label);
  const action=run.touch?'#touchInteract':'#housingManagerAction';
  await until(()=>frame('const b=d.querySelector('+JSON.stringify(action)+');return b&&!b.hidden&&b.textContent==="집안 관리"'),'manager action '+run.label);
  assert.match(await frame('return d.querySelector("#mapName").textContent'),/^별빛운하 주택/);
  assert.equal(await frame('return w.location.search.includes("house=east-south")'),true);
  await frame('d.querySelector('+JSON.stringify(action)+').click();return true');
  assert.equal(await frame('return d.querySelector("#housingManagerDialog").matches(":modal")'),true);
  assert.equal(await frame('return d.querySelector("#housingManagerTitle").textContent'),'주택 - 확장단계: 기본 - 1층');
  const frameRect='const q=d.querySelector("#housingManagerDialog").getBoundingClientRect();return [q.x,q.y,q.width,q.height]';
  const baseRect=await frame(frameRect);assert.equal(Math.round(baseRect[1]),18,'dialog initial viewport top');
  for(const tab of ['housingTabShop','housingTabExpand','housingTabFurniture','housingTabManage']){
   await frame('d.querySelector("#'+tab+'").click();return true');
   assert.deepEqual(await frame(frameRect),baseRect,'fixed dialog dimensions and top on '+tab);
  }
  const hdr=await frame('const r=d.querySelector("#housingManagerDrag").getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}');
  const beforeDrag=await frame('const r=d.querySelector("#housingManagerDialog").getBoundingClientRect();return {x:r.x,y:r.y}');
  const dx=run.touch?8:54,dy=35;
  if(run.touch){
   await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:Math.round(hdr.x),y:Math.round(hdr.y)}]});
   await cmd('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:Math.round(hdr.x+dx),y:Math.round(hdr.y+dy)}]});
   await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }else{
   await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x:hdr.x,y:hdr.y,button:'left',buttons:1,clickCount:1});
   await cmd('Input.dispatchMouseEvent',{type:'mouseMoved',x:hdr.x+dx,y:hdr.y+dy,button:'left',buttons:1});
   await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:hdr.x+dx,y:hdr.y+dy,button:'left',buttons:0,clickCount:1});
  }
  const afterDrag=await frame('const r=d.querySelector("#housingManagerDialog").getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:w.innerWidth,height:w.innerHeight}');
  assert.ok(Math.abs(afterDrag.x-beforeDrag.x)>4||Math.abs(afterDrag.y-beforeDrag.y)>12,'drag moved modal '+run.label);
  assert.ok(afterDrag.x>=6&&afterDrag.y>=6&&afterDrag.right<=afterDrag.width-6&&afterDrag.bottom<=afterDrag.height-6,'dialog stays in viewport');
  assert.match(await frame('return d.querySelector("#housingManagerDialog").textContent'),/실내 출입문 위치 변경 · 준비 중/);
  await frame('d.querySelector("#housingClose").click();return true');
  assert.equal(await frame('return d.querySelector("#housingManagerDialog").open'),false);
  console.log(run.label+': shared interior, open/close housing manager');
  if(!run.touch){
   assert.equal(await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{const result=await w.earn({id:'housing-fixture',source:'event',amount:11500});return result.ok;}finally{w.dispose();}})()"),true);
   await frame('d.querySelector("#housingManagerAction").click();d.querySelector("#housingTabExpand").click();return true');
   await until(()=>frame('return !d.querySelectorAll("#housingUpgradeOffers button")[0].disabled'),'initial next expansion');
   assert.equal(await frame('return d.querySelectorAll("#housingUpgradeOffers button")[1].disabled'),true);
   await frame('d.querySelector("#housingSizePreview summary").click();return true');
   for(const value of [150,200,300]){
    const comparison=await frame('d.querySelector("[data-compare-housing-tier=\\"'+value+'\\"]").click();return [...d.querySelectorAll("[data-housing-preview-size]")].map(o=>Number(o.getAttribute("data-housing-preview-size")));');
    assert.ok(Math.abs(comparison[1]/comparison[0]-Math.sqrt(value/100))<1e-12);
   }
   assert.equal((await snapshotFloor()).limit,11,'2F buy starts at base 100%');
   await until(()=>frame('return !d.querySelector("#housingSecondFloorBuy").disabled'),'2F offered at 100%');
   await frame('d.querySelector("#housingSecondFloorBuy").click();return true');await confirmInWorld();
   await until(()=>frame('return d.querySelector("#housingSecondFloorBuy").disabled&&d.querySelector("#housingSecondFloorBuy").textContent==="구매 완료"'),'2F purchased at 100%');
   await frame('d.querySelectorAll("#housingUpgradeOffers button")[0].click();return true');await confirmInWorld(false);
   await until(()=>frame('return !d.querySelectorAll("#housingUpgradeOffers button")[0].disabled'),'purchase cancellable');
   for(const tier of [150,200,300]){
    const selector=JSON.stringify('[data-housing-tier="'+tier+'"]');
    await until(()=>frame('return !d.querySelector('+selector+').disabled'),tier+' available');
    await frame('d.querySelector('+selector+').click();return true');await confirmInWorld();
    await until(()=>frame('return d.querySelector('+selector+').textContent==="구매 완료"'),tier+' paid');
    assert.equal(await frame('return d.querySelector('+selector+').disabled'),true);
   }
   await frame('d.querySelector("#housingTabShop").click();return true');
   await until(()=>frame('return !d.querySelector("#housingWindowBuy").disabled'),'window available');
   await frame('d.querySelector("#housingWindowBuy").click();return true');await confirmInWorld();
   await until(()=>frame('return d.querySelector("#housingWindowBuy").textContent==="구매 완료"'),'window paid');
   assert.equal(await frame('return d.querySelector("#housingWindowBuy").disabled'),true);
   const results=await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{return [await w.readHousingExpansion(),await w.readHousingWindow()];}finally{w.dispose();}})()");
   assert.equal(results[0].tier,300);assert.equal(results[0].balance,0);assert.equal(results[0].revision,6);assert.equal(results[1].owned,true);
   assert.deepEqual(confirmations.map(s=>s.match(/[\d,]+ 위드코인/)[0]),['5,000 위드코인','1,000 위드코인','2,000 위드코인','3,000 위드코인','500 위드코인']);
   const before=await frame('return w.performance.timeOrigin');
   await frame('d.querySelector("#housingClose").click();return true');
   await until(()=>frame('return w.performance.timeOrigin!=='+before+'&&d.querySelector("#loading")?.hidden'),'reload expanded house');
   console.log('official purchases: sequential 150/200/300%, purchased-only buttons, 500 coin window, zero balance');
   async function openPlacement(){
    await frame('w.__housingQ.nearBot();return true');
    await until(()=>frame('const b=d.querySelector("#housingManagerAction");return b&&!b.hidden;'),'expanded bot action');
    await frame('d.querySelector("#housingManagerAction").click();d.querySelector("#housingPlace").click();return true');
    await until(()=>frame('return d.querySelector("#avatarInventory")?.open&&d.querySelector("#avatarInventory").dataset.inventoryTab==="housing"&&!!d.querySelector("#housingInventoryPanel [data-housing-owned-item]")'),'owned item selection');
    assert.equal(await frame('return Boolean(d.querySelector("#housingPlacementDialog"))'),false,'separate placement popup absent');
   await frame('d.querySelector("#housingInventoryPanel [data-housing-owned-item]").click();return true');
   }
   async function key(k,count=1){return frame('for(let i=0;i<'+count+';i++)d.querySelector("canvas").dispatchEvent(new w.KeyboardEvent("keydown",{key:'+JSON.stringify(k)+',bubbles:true}));return true');}
   assert.equal(await frame('return w.__housingQ.mounted'),false,'buying is not placing');
   await openPlacement();
   await until(()=>frame('return d.querySelector("#housingPlacementHud")?.dataset.mode==="position"'),'position editor');
   await key('ArrowRight',32);await key('Enter');
   await until(()=>frame('return w.__housingQ.mounted'),'real glass mounted');
   const saved=await frame('return JSON.parse(w.localStorage.getItem("WITH.world.housing-placement.v1")).items[0]');
   assert.equal(saved.offset,5);assert.equal(saved.wall,'south');
   await frame('w.__housingQ.faceWindow();return true');
   await until(()=>frame('return w.__housingQ.renders>0'),'live exterior target rendered');
   if(process.env.WITH_HOUSING_PNG){const png=await cmd('Page.captureScreenshot',{format:'png'});await fs.writeFile(process.env.WITH_HOUSING_PNG,Buffer.from(png.data,'base64'));}
   const beforeWindowReload=await frame('return w.performance.timeOrigin');
   await frame('w.location.reload();return true').catch(()=>{});
   await until(()=>frame('return w.performance.timeOrigin!=='+beforeWindowReload+'&&d.querySelector("#loading")?.hidden&&w.__housingQ?.mounted'),'placed glass restored after new world load');
   async function openShop(){
    await frame('w.__housingQ.nearBot();return true');
    await until(()=>frame('const b=d.querySelector("#housingManagerAction");return b&&!b.hidden;'),'near bot for resale');
    await frame('d.querySelector("#housingManagerAction").click();d.querySelector("#housingTabShop").click();return true');
   }
   await openShop();
   await until(()=>frame('return d.querySelector("#housingShopStatus").textContent.includes("회수한 뒤 판매")'),'placed shop guidance');
   assert.equal(await frame('return d.querySelector("#housingWindowSell").hidden'),true);
   await frame('d.querySelector("#housingClose").click();return true');
   await openPlacement();
   await until(()=>frame('return d.querySelector("#housingPlacementHud")?.dataset.mode==="select"'),'placed item selection');
   await key('Enter');await frame('d.querySelector("[data-housing-action=reclaim]").click();return true');
   await until(()=>frame('return !w.__housingQ.mounted'),'glass reclaimed');
   assert.equal(await frame('return JSON.parse(w.localStorage.getItem("WITH.world.housing-placement.v1")).items.length'),0);
   await openShop();
   await until(()=>frame('return !d.querySelector("#housingWindowSell").hidden'),'reclaimed shop resale');
   await frame('d.querySelector("#housingWindowSell").click();return true');await confirmInWorld();
   await until(()=>frame('return d.querySelector("#housingShopBalance").textContent.includes("500")&&!d.querySelector("#housingWindowBuy").disabled'),'fully refunded and purchasable again');
   assert.equal(await frame('return d.querySelector("#housingWindowSell").hidden'),true);
   console.log('Official integrated world: purchase, place, restore, block placed resale, reclaim and refundable shop resale.');
   await frame('d.querySelector("#housingClose").click();return true');
   const first=await snapshotFloor();assert.equal(first.elevator,true);assert.equal(first.level,1);
   await pressLift(2,false);
   const second=await snapshotFloor();
   assert.equal(second.limit,first.limit);assert.equal(second.y,0);assert.deepEqual(second.doors,['east-south-lift']);
   const before2=await frame('return w.performance.timeOrigin');
   await frame('w.location.reload();return true').catch(()=>{});
   await until(()=>frame('return w.performance.timeOrigin!=='+before2+'&&d.querySelector("#loading")?.hidden&&w.__housingQ?.floor?.level===2'),'reload retains 2F');
   await pressLift(1,false);
   assert.ok((await snapshotFloor()).doors.includes('east-south'));
   console.log('Official 2F: 5,000 purchase at base 100%, shared 300% expansion, elevator both ways, zero-height safe landing, reload restores 2F.');

  }else{
   const isolated=await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createAdminWallet({canAccess:()=>true});try{return [await w.readHousingExpansion(),await w.readHousingWindow()];}finally{w.dispose();}})()");
   assert.equal(isolated[0].tier,100);assert.equal(isolated[1].owned,false);
    const select=(id,act)=>JSON.stringify('[data-window-sku="'+id+'"][data-window-action="'+act+'"]');
    await frame('d.querySelector("#touchInteract").click();d.querySelector("#housingTabShop").click();return true');
    assert.equal(await frame('return [...d.querySelectorAll("[data-housing-interior]")].map(x=>x.textContent).join(",")'),'창문,바닥재,벽재,천장재,조명');
    const pixels='((c)=>{if(!c||c.hidden)return 0;const a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let h=0;for(let i=0;i<a.length;i+=16)h=(Math.imul(h,31)+a[i]+a[i+1]*257+a[i+2]*65535)>>>0;return h; })';
    for(const [category,a,b] of [['floors','oak-herringbone','slate-tile'],['walls','sage-panels','ivory-plaster'],['ceilings','light-oak-beams','blue-coffer']]){
     await frame('d.querySelector("[data-housing-interior='+category+']").click();return true');
     const renders=[];
     for(const id of ['default',a,b]){
      renders.push(await frame('d.querySelector("[data-finish-id='+id+']").click();return '+pixels+'(d.querySelector("#housingFinishPreview"))'));
     }
     assert.ok(renders.every(Boolean)&&new Set(renders).size===3,'Distinct finish previews: '+category);
    }
    await frame('d.querySelector("#housingTabFurniture").click();return true');
    const furnitureHashes=[];
    for(const id of ['fireplace','lit-tree','sage-sofa','brass-mirror','oval-rug']){
     furnitureHashes.push(await frame('d.querySelector("[data-furniture-preview='+id+']").click();return '+pixels+'(d.querySelector("#housingFurnitureFigure canvas"))'));
    }
    assert.ok(furnitureHashes.every(Boolean)&&new Set(furnitureHashes).size===5,'Distinct in-game furniture previews');
    await frame('d.querySelector("#housingTabShop").click();return true');
    const skus=[['glass-window',500],['glass-window-medium',1000],['glass-window-large',1500]];
    let total=0,lastCoverage=0;
    for(const [id,price] of skus){
     const preview=select(id,'preview'),buy=select(id,'buy');
     await until(()=>frame('return !d.querySelector('+buy+').disabled'),'sized SKU active '+id);
     await frame('d.querySelector('+preview+').click();return true');
     const painted=await frame('const p=d.querySelector("#housingWindowPreview"),c=p.querySelector("canvas"),a=c.getContext("2d").getImageData(0,0,c.width,c.height).data;let changed=0;for(let i=0;i<a.length;i+=4)if(a[i]!==a[0]||a[i+1]!==a[1]||a[i+2]!==a[2])changed++;return !p.hidden&&!c.hidden&&changed');
     assert.ok(painted>1000&&painted>lastCoverage,'real scaled model preview '+id);lastCoverage=painted;
     await frame('d.querySelector('+buy+').click();return true');await confirmInWorld();total+=price;
     await until(()=>frame('return d.querySelector('+buy+').textContent==="구매 완료"'),'sized SKU owned '+id);
    }
    assert.equal(total,3000);
    assert.match(await frame('return d.querySelector("#housingShopBalance").textContent'),/17,000/);
    const sell=select('glass-window-large','sell');await frame('d.querySelector('+sell+').click();return true');await confirmInWorld();
    await until(()=>frame('return d.querySelector("#housingShopBalance").textContent.includes("18,500")'),'L exact refund');
    assert.equal(await frame('return d.querySelector('+select('glass-window-medium','buy')+').textContent'),"구매 완료");
    await frame('d.querySelector("#housingClose").click();return true');
    console.log('Test mobile-emulated manager: S/M/L rendered previews, separate purchases and exact large refund.');
   const purchases=await frame("return (async()=>{const m=await import('/world/with-coin.js');const a=m.createAdminWallet({canAccess:()=>true}),b=m.createAdminWallet({canAccess:()=>true});try{let before=(await a.readHousingFloor()).balance;if(before<5000){await a.earn({source:'event',id:'floor-fixture',amount:5000});before=(await a.readHousingFloor()).balance;}return {before,results:await Promise.all([a.purchaseHousingFloor(5000),b.purchaseHousingFloor(5000)])};}finally{a.dispose();b.dispose();}})()");
   assert.equal(purchases.results.filter(x=>x.ok&&!x.duplicate).length,1);
   assert.equal(purchases.results.filter(x=>x.ok&&x.duplicate).length,1);
   assert.equal(purchases.results[0].balance,purchases.before-5000);assert.equal(purchases.results[1].balance,purchases.before-5000);
   const beforeMobile=await frame('return w.performance.timeOrigin');
   await frame('w.location.reload();return true').catch(()=>{});
   await until(()=>frame('return w.performance.timeOrigin!=='+beforeMobile+'&&d.querySelector("#loading")?.hidden&&w.__housingQ?.floor?.elevator'),'independent admin ownership loads');
   await pressLift(2,true);assert.equal((await snapshotFloor()).limit,11);await pressLift(1,true);
   console.log('Test mobile: independent 100% house, duplicate concurrent debit prevented, elevator operating both ways with touch.');
   await frame('w.__housingQ.nearBot();return true');
   await until(()=>frame('const b=d.querySelector("#touchInteract");return b&&!b.hidden&&b.textContent.includes("집안 관리");'),'near bot for lighting');
   await frame('d.querySelector("#touchInteract").click();d.querySelector("#housingTabShop").click();d.querySelector("[data-housing-interior=lights]").click();return true');
   const readLightBalance='return (async()=>{const m=await import("/world/with-coin.js");const t=m.createAdminWallet({canAccess:()=>true});try{return (await t.readHousingInterior("amber-dome-pendant")).balance;}finally{t.dispose();}})()';
   const initialLightBalance=await frame(readLightBalance);
   for(const [id,price] of [['amber-dome-pendant',300],['moon-white-flush',500],['brass-starlight-chandelier',1000]]){
    const base='[data-housing-interior-sku='+id+']',selector=JSON.stringify(base+' [data-housing-interior-action=buy]');
    await until(()=>frame('const b=d.querySelector('+selector+');return b&&!b.disabled'),'light shop '+id);
    await frame('d.querySelector("[data-ceiling-preview='+id+']").click();return true');
    assert.ok(await frame('return '+pixels+'(d.querySelector("#housingLightPreview"))'),'actual model preview '+id);
    await frame('d.querySelector('+selector+').click();return true');await confirmInWorld();
    await until(()=>frame('return d.querySelector('+JSON.stringify(base+' [data-housing-interior-action=sell]')+')'),'light purchased '+id);
   }
   assert.equal(await frame(readLightBalance),initialLightBalance-1800);
   await frame('d.querySelector("#housingTabManage").click();d.querySelector("#housingPlace").click();return true');
   await until(()=>frame('return d.querySelector("#avatarInventory")?.open&&d.querySelector("[data-ceiling-inventory=starter-ceiling-light]")'),'starter in inventory');
   await frame('d.querySelector("[data-ceiling-inventory=starter-ceiling-light]").click();return true');
   await until(()=>frame('return d.querySelector("[data-housing-ceiling-editor]")?.open'),'starter editor');
   await frame('d.querySelector("[data-ceiling-action=reclaim]").click();return true');
   await until(()=>frame('return JSON.parse(w.localStorage.getItem("WITH.admin.world.housing-starter-light.v1"))?.floors?.["1"]===null'),'starter reclaimed');
   await frame('w.__housingQ.nearBot();return true');
   await until(()=>frame('return !d.querySelector("#touchInteract")?.hidden'),'reopen inventory for premium');
   await frame('d.querySelector("#touchInteract").click();d.querySelector("#housingPlace").click();return true');
   await until(()=>frame('return d.querySelector("[data-ceiling-inventory=amber-dome-pendant]")'),'pendant in inventory');
   await frame('d.querySelector("[data-ceiling-inventory=amber-dome-pendant]").click();return true');
   await until(()=>frame('return d.querySelector("[data-housing-ceiling-editor]")?.open'),'pendant editor');
   await frame('d.querySelector("[data-ceiling-action=center]").click();d.querySelector("[data-ceiling-action=place]").click();return true');
   await until(()=>frame('return JSON.parse(w.localStorage.getItem("WITH.admin.world.ceiling-lights.v1"))?.items?.some(p=>p.id==="amber-dome-pendant"&&p.x===0&&p.z===0)'),'pendant stored on ceiling');
   assert.equal(await frame('return w.__housingQ.ceilingRender'),true,'paid ceiling object is rendered with light');
   console.log('Lighting: 300/500/1000 and three previews, starter reclaim, explicit premium placement and real light.');

  }
 }
 if(!process.env.WITH_ONLY_HOME_NEW){
 await cmd('Emulation.setDeviceMetricsOverride',{width:1180,height:800,deviceScaleFactor:1,mobile:false});
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
 await cmd('Page.navigate',{url:origin+'/housing-test?outside'});
 await until(()=>frame(ready),'official outside');
 assert.deepEqual((await frame('return w.__housingQ.roofIcon')).map(v=>Math.round(v*100)/100),[-63.6,6.82,-42.3]);
 try{await until(()=>frame('const b=d.querySelector("#houseAction");return b&&!b.hidden&&b.textContent==="⌂ 들어가기"'),'icon entrance',18000);}catch(e){console.log(await frame('return {title:d.title,url:w.location.href,button:d.querySelector("#houseAction")?.outerHTML,checkpoint:w.localStorage.getItem("WITH.world.checkpoint.v1"),loading:d.querySelector("#loading")?.textContent}'));throw e;}
 await frame('d.querySelector("#houseAction").click();return true');
 await until(()=>frame('return w.location.search.includes("house=east-south")&&d.querySelector("#loading")?.hidden&&!!d.querySelector("#housingManagerDialog")'),'enter house from outside');
 console.log('official entrance button icon and door traversal');
 await cmd('Page.navigate',{url:origin+'/housing-test?outside&admin'});await until(()=>frame(ready),'test world outside');
 assert.deepEqual(await frame('return w.__housingQ.guide'),['Mesh','Mesh','Mesh','Mesh']);
 console.log('test outdoor: housing road lines retained, billboard removed');
 for(const status of ['legacy','pending']){
  assert.equal(await frame('return w.__housingQ.gift('+JSON.stringify(status)+')'),true);
  const modal=await frame('const m=d.querySelector("#christmasGiftDialog");return {text:m.textContent,rows:[...m.querySelectorAll("[data-gift-items]>div")].map(e=>e.textContent)};');
  assert.equal(modal.rows.length,5);assert.match(modal.rows[0],/산타 모자/);assert.match(modal.rows[1],/크리스마스 목도리/);
  assert.doesNotMatch(modal.text,/이미 보유한 크리스마스 세트|무료 선물|차감 없음|습득했습니다/);
  assert.equal(modal.rows.filter(v=>v.includes('(습득완료)')).length,status==='legacy'?5:0);
  await frame('d.querySelector("#christmasGiftDialog button").click();return true');
 }
 console.log('Christmas welcome gift: split item labels, owned suffix, no duplicate/free boilerplate');
 }
 // Fresh host alias has a separate storage origin, leaving the legacy fixtures intact.
 const freshOrigin=origin.replace('127.0.0.1','localhost');
 await cmd('Page.navigate',{url:freshOrigin+'/housing-test?floor2&fresh'});
 await until(()=>frame(ready),'fresh direct URL guards basic house even if 2F requested');
 assert.equal(await frame('return w.__housingQ.floor'),null);
 assert.equal(await frame('return new URL(w.location.href).searchParams.has("house")'),false);
 async function firstHouse({mobile,admin}){
  await cmd('Emulation.setDeviceMetricsOverride',{width:mobile?820:1180,height:mobile?440:800,deviceScaleFactor:1,mobile});
  await cmd('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:mobile?2:1});
  await cmd('Page.navigate',{url:freshOrigin+'/housing-test?outside'+(admin?'&admin':'')});
  await until(()=>frame(ready),'fresh exterior');
  const button=mobile?'#touchInteract':'#houseAction',selector=JSON.stringify(button),kind=admin?'createAdminWallet':'createWorldWallet';
  const tx=body=>frame("return (async()=>{const m=await import('/world/with-coin.js');const account=m."+kind+"({canAccess:()=>true});try{"+body+"}finally{account.dispose();}})()");
  if(!admin){
   assert.equal((await tx('return await account.purchaseHousingHome(1000);')).code,'insufficient');
   assert.equal((await tx("return await account.earn({source:'event',id:'home-fixture',amount:1000});")).ok,true);
  }
  const before=await tx('return await account.readHousingHome();');assert.equal(before.owned,false);
  const milestone=()=>tx('return await account.readHousingHomeMilestone();');
  assert.deepEqual(await milestone(),{ok:true,owned:false,at:null});

  assert.equal(await frame('return w.__housingQ.faceEntrance()'),true,JSON.stringify(await frame('return {uid:w.location.href,scene:w.__housingQ.route,parent:location.href}')));
  try{await until(()=>frame('const b=d.querySelector('+selector+');return b&&!b.hidden&&b.textContent==="집 구매하기"'),'new player sees purchase '+kind,10000);}catch(e){console.log(await frame('return {url:w.location.href,button:d.querySelector('+selector+')?.outerHTML,other:d.querySelector("#houseAction")?.outerHTML}'));throw e;}
  await frame('d.querySelector('+selector+').click();return true');await confirmInWorld(false);
  assert.equal((await tx('return await account.readHousingHome();')).balance,before.balance);
  assert.deepEqual(await milestone(),{ok:true,owned:false,at:null});
  const paidAfter=Date.now();

  await frame('d.querySelector('+selector+').click();return true');await confirmInWorld();
  await until(()=>frame('const b=d.querySelector('+selector+');return b&&!b.hidden&&b.textContent==="⌂ 들어가기"'),'purchase changes entry label');
  assert.equal((await tx('return await account.readHousingHome();')).balance,before.balance-1000);
  const earnedMilestone=await milestone();
  assert.ok(earnedMilestone.ok&&earnedMilestone.owned&&Number.isSafeInteger(earnedMilestone.at)&&earnedMilestone.at>=paidAfter&&earnedMilestone.at<=Date.now());
  const duplicates=await Promise.all([tx('return await account.purchaseHousingHome(1000);'),tx('return await account.purchaseHousingHome(1000);')]);
  assert.ok(duplicates.every(x=>x.duplicate&&x.balance===before.balance-1000));
  await frame('d.querySelector('+selector+').click();return true');
  await until(()=>frame('return d.querySelector("#loading")?.hidden&&w.__housingQ?.floor?.level===1'),'owned player enters purchased home');
  assert.equal((await tx('return await account.readHousingHome();')).balance,before.balance-1000);
  assert.deepEqual(await milestone(),earnedMilestone);
 }
 await firstHouse({mobile:false,admin:false});await firstHouse({mobile:true,admin:true});
 console.log('Basic ownership: fresh direct URL blocked, 1,000 charge once, themed cancellation, desktop/mobile exterior purchase then entry; legacy fixtures retained.');
 assert.deepEqual(errors,[]);assert.deepEqual(nativePrompts,[]);
}catch(error){console.error("WORLD EXCEPTIONS",errors);throw error;}finally{
 ws?.close();chrome.kill();server.closeAllConnections();server.close();
 // Browser lives in an isolated, OS-managed temporary directory.
}
