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
  const position=outside?{x:-73,z:-17.27,heading:0}:{x:-9.1,z:9.35,heading:Math.PI};
  const house=outside?null:academy?'motion-academy':'east-south';
  const ck={version:1,map:'christmas',house,position,camera:outside?{yaw:Math.PI,pitch:.28,distance:6}:null};
  const query='/world/?engine=1&map=christmas'+(admin?'&admin=1':'')+(house?'&house='+house:'');
  const prefix=admin?'WITH.admin.':'WITH.';
  res.setHeader('Content-Type',types['.html']);
  return res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>localStorage.setItem('+JSON.stringify(prefix+'portal-spellbook.v1')+',"learned");localStorage.setItem('+JSON.stringify(prefix+'world.checkpoint.v1')+','+JSON.stringify(JSON.stringify(ck))+');window.withWorldAccess=w=>w===document.querySelector("iframe").contentWindow;document.querySelector("iframe").src='+JSON.stringify(query)+';</script>');
 }
 const file=path.resolve(repo,'.'+rel+(rel.endsWith('/')?'index.html':''));
 assert(file.startsWith(repo+path.sep));
 res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(await fs.readFile(file));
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
 let id=0;const pending=new Map(),errors=[],confirmations=[];
 ws.onmessage=e=>{const x=JSON.parse(e.data);if(x.id){const p=pending.get(x.id);pending.delete(x.id);if(x.error)p.reject(Error(JSON.stringify(x.error)));else p.resolve(x.result);}else if(x.method==='Page.javascriptDialogOpening'){confirmations.push(x.params.message);void cmd('Page.handleJavaScriptDialog',{accept:true});}else if(x.method==='Runtime.exceptionThrown')errors.push(x.params.exceptionDetails.exception?.description||x.params.exceptionDetails.text);};
 const cmd=(method,params={})=>new Promise((resolve,reject)=>{const call=++id;const timer=setTimeout(()=>{pending.delete(call);reject(Error("Chrome timed out: "+method));},45000);pending.set(call,{resolve:v=>{clearTimeout(timer);resolve(v);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({method,params,id:call}));});
 const evaljs=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
 const frame=code=>evaljs('(()=>{const f=document.querySelector("iframe"),d=f?.contentDocument,w=f?.contentWindow;if(!d||!w)return false;'+code+'})()');
 const ready='return d.querySelector("#loading")?.hidden&&d.querySelector("canvas")';
 await cmd('Page.enable');await cmd('Runtime.enable');
 for(const run of [{label:'official desktop',query:'',touch:false},{label:'test mobile',query:'?admin',touch:true}]){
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
  assert.match(await frame('return d.querySelector("#housingManagerDialog").textContent'),/실내 출입문 위치 변경 · 준비 중/);
  await frame('d.querySelector("#housingClose").click();return true');
  assert.equal(await frame('return d.querySelector("#housingManagerDialog").open'),false);
  console.log(run.label+': shared interior, open/close housing manager');
  if(!run.touch){
   assert.equal(await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{const result=await w.earn({id:'housing-fixture',source:'event',amount:6500});return result.ok;}finally{w.dispose();}})()"),true);
   await frame('d.querySelector("#housingManagerAction").click();d.querySelector("#housingTabExpand").click();return true');
   await until(()=>frame('return !d.querySelectorAll("#housingUpgradeOffers button")[0].disabled'),'initial next expansion');
   assert.equal(await frame('return d.querySelectorAll("#housingUpgradeOffers button")[1].disabled'),true);
   for(const tier of [150,200,300]){
    const selector=JSON.stringify('[data-housing-tier="'+tier+'"]');
    await until(()=>frame('return !d.querySelector('+selector+').disabled'),tier+' available');
    await frame('d.querySelector('+selector+').click();return true');
    await until(()=>frame('return d.querySelector('+selector+').textContent==="구매 완료"'),tier+' paid');
    assert.equal(await frame('return d.querySelector('+selector+').disabled'),true);
   }
   await frame('d.querySelector("#housingTabShop").click();return true');
   await until(()=>frame('return !d.querySelector("#housingWindowBuy").disabled'),'window available');
   await frame('d.querySelector("#housingWindowBuy").click();return true');
   await until(()=>frame('return d.querySelector("#housingWindowBuy").textContent==="구매 완료"'),'window paid');
   assert.equal(await frame('return d.querySelector("#housingWindowBuy").disabled'),true);
   const results=await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createWorldWallet({canAccess:()=>true});try{return [await w.readHousingExpansion(),await w.readHousingWindow()];}finally{w.dispose();}})()");
   assert.equal(results[0].tier,300);assert.equal(results[0].balance,0);assert.equal(results[0].revision,5);assert.equal(results[1].owned,true);
   assert.deepEqual(confirmations.map(s=>s.match(/[\d,]+ 위드코인/)[0]),['1,000 위드코인','2,000 위드코인','3,000 위드코인','500 위드코인']);
   const before=await frame('return w.performance.timeOrigin');
   await frame('d.querySelector("#housingClose").click();return true');
   await until(()=>frame('return w.performance.timeOrigin!=='+before+'&&d.querySelector("#loading")?.hidden'),'reload expanded house');
   console.log('official purchases: sequential 150/200/300%, purchased-only buttons, 500 coin window, zero balance');
  }else{
   const isolated=await frame("return (async()=>{const m=await import('/world/with-coin.js');const w=m.createAdminWallet({canAccess:()=>true});try{return [await w.readHousingExpansion(),await w.readHousingWindow()];}finally{w.dispose();}})()");
   assert.equal(isolated[0].tier,100);assert.equal(isolated[1].owned,false);
  }
 }
 await cmd('Emulation.setDeviceMetricsOverride',{width:1180,height:800,deviceScaleFactor:1,mobile:false});
 await cmd('Emulation.setTouchEmulationEnabled',{enabled:false});
 await cmd('Page.navigate',{url:origin+'/housing-test?outside'});
 await until(()=>frame(ready),'official outside');
 try{await until(()=>frame('const b=d.querySelector("#houseAction");return b&&!b.hidden&&b.textContent==="⌂ 들어가기"'),'icon entrance',18000);}catch(e){console.log(await frame('return {title:d.title,url:w.location.href,button:d.querySelector("#houseAction")?.outerHTML,checkpoint:w.localStorage.getItem("WITH.world.checkpoint.v1"),loading:d.querySelector("#loading")?.textContent}'));throw e;}
 await frame('d.querySelector("#houseAction").click();return true');
 await until(()=>frame('return w.location.search.includes("house=east-south")&&d.querySelector("#loading")?.hidden&&!!d.querySelector("#housingManagerDialog")'),'enter house from outside');
 console.log('official entrance button icon and door traversal');
 assert.deepEqual(errors,[]);
}finally{
 ws?.close();chrome.kill();server.closeAllConnections();server.close();
 // Browser lives in an isolated, OS-managed temporary directory.
}
