import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {WINDOW_PLACEMENT_ID,housingPlacementKey,validateWindowPlacement,commitHousingWindowPlacement,readWindowPlacement} from '../world/housing-placement.mjs';
const room={limit:11,door:{x:0}};
const locks={request:(_name,_opts,fn)=>fn()};
const sample={id:WINDOW_PLACEMENT_ID,wall:'south',offset:4};
const other={...sample,offset:-4};
const store=new Map(),storage=()=>({setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)??null});
let has=false;const wallet={readHousingWindow:async()=>({ok:true,owned:has})};
assert.equal(validateWindowPlacement(room,sample).ok,true);
assert.equal(validateWindowPlacement(room,{...sample,wall:'west'}).ok,true);
assert.equal(validateWindowPlacement(room,{...sample,offset:2.5}).reason,'entrance');
assert.equal(validateWindowPlacement(room,{...sample,offset:10.5}).reason,'wall-edge');
assert.equal(validateWindowPlacement(room,{...sample,offset:4.1}).reason,'invalid');
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:sample})).reason,'unowned');
has=true;
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:sample,isCurrent:()=>false})).reason,'cancelled');
assert.equal(readWindowPlacement({storage,room}),null);
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:sample})).ok,true);
assert.deepEqual(readWindowPlacement({storage,room}),sample);
assert.equal(readWindowPlacement({storage,room,admin:true}),null);
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:other,admin:true})).ok,true);
assert.deepEqual(readWindowPlacement({storage,room,admin:true}),other);
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:null})).ok,true);
assert.equal(readWindowPlacement({storage,room}),null);
assert.deepEqual(readWindowPlacement({storage,room,admin:true}),other);
store.set(housingPlacementKey(),'bad');
assert.equal((await commitHousingWindowPlacement({storage,room,wallet,locks,placement:sample})).reason,'storage');
assert.equal(store.get(housingPlacementKey()),'bad');
console.log('Placement model: ownership, boundaries, duplicate prevention, recovery, isolation, invalid data and cancellation passed.');
if(!process.env.WITH_TEST_DEPS)process.exit(0);

const deps=process.env.WITH_TEST_DEPS,base=process.cwd(),origin='http://localhost:43099';
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const fixture='<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}html,body,#stage{width:100%;height:100%;margin:0}#stage{position:relative}canvas{display:block;background:#24262e;width:100%;height:100%;touch-action:none}#open{position:fixed;z-index:20;top:8px;left:8px;padding:9px}</style><div id="stage"><canvas width="900" height="620" tabindex="0"></canvas></div><button type=button id=open>배치하기</button><script type=module>import * as T from "/three/build/three.module.js";import {installHousingPlacement,readWindowPlacement} from "/world/housing-placement.mjs";const room={limit:11,root:new T.Group(),door:{x:0}},camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.1,50);camera.position.set(0,2.45,1);camera.lookAt(0,2.45,12); camera.updateMatrixWorld(true);let model=null;window.has=false;window.room=room;window.getModel=()=>model;const wallet={readHousingWindow:async id=>({ok:true,owned:window.has&&id==="glass-window",cycle:1})};const rebuild=p=>{model?.root.removeFromParent();model=null;if(!p)return;const root=new T.Group(),panel=new T.Mesh(new T.BoxGeometry(2.4,1.8,.05),new T.MeshBasicMaterial());panel.position.set(p.offset,2.45,11.82);root.add(panel);room.root.add(root);root.updateMatrixWorld(true);model={root,pane:panel};};rebuild(readWindowPlacement({room}));const ui=installHousingPlacement(T,{stage:document.querySelector("#stage"),canvas:document.querySelector("canvas"),camera,room,wallet,getPlacedMesh:()=>model,onChange:rebuild});document.querySelector("#open").onclick=()=>ui.open();window.coord=x=>{const p=new T.Vector3(x,2.45,11.81).project(camera);return [(p.x+1)*innerWidth*.5,(1-p.y)*innerHeight*.5];};window.ready=true;</script>';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 for(const touch of [false,true]){
  const context=await browser.newContext({viewport:touch?{width:430,height:680}:{width:900,height:620},hasTouch:touch,isMobile:touch});
  await context.route('**/*',async route=>{
   const u=new URL(route.request().url());
   if(u.origin!==origin)return route.abort();
   if(u.pathname==='/')return route.fulfill({contentType:'text/html',body:fixture});
   const f=u.pathname.startsWith('/three/')?path.resolve(deps,'.'+u.pathname):path.resolve(base,'.'+u.pathname);
   if(!f.startsWith(base+path.sep)&&!f.startsWith(path.resolve(deps,'three')+path.sep))return route.abort();
   try{return route.fulfill({contentType:'text/javascript',body:await fs.readFile(f)});}catch{return route.fulfill({status:404});}
  });
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(String(error)));
  await page.goto(origin+'/');await page.waitForFunction(()=>window.ready);
  const dialog=page.locator('#housingPlacementDialog'),hud=page.locator('#housingPlacementHud');
  const slot=dialog.locator('button.housing-slot[data-housing-owned-item="glass-window"]');
  const checkSlot=async state=>{
   await slot.getByText(state,{exact:false}).waitFor();
   assert.equal(await slot.locator('.housing-slot-count').innerText(),'×1');
   assert.ok(await slot.evaluate(el=>el.closest('.housing-slot-grid').getBoundingClientRect().right<=innerWidth),'housing grid fits viewport');
  };
  const open=()=>page.locator('#open').click();
  const getSaved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('WITH.world.housing-placement.v1')??'null')?.items?.[0]??null);
  const point=x=>page.evaluate(x=>window.coord(x),x);
  const click=async x=>{const [px,py]=await point(x);if(touch)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);};
  await open();await dialog.getByText(/배치할 수 있는 물품이 없어요/).waitFor();await dialog.getByRole('button',{name:'닫기'}).click();
  await page.evaluate(()=>{window.has=true;});await open();await checkSlot('보관 중');await slot.click();
  await hud.getByRole('button',{name:'여기에 놓기'}).waitFor();
  await click(0);assert.equal(await getSaved(),null);
  await click(3.25);if(touch){assert.equal(await getSaved(),null);await hud.getByRole('button',{name:'여기에 놓기'}).click();}
  await hud.getByText('통유리창을 놓았어요.').waitFor();
  assert.equal((await getSaved()).offset,3.25);
  await open();await checkSlot('배치 중');await slot.click();
  await hud.getByText(/배치된 통유리창에/).waitFor();
  if(!touch){const [px,py]=await point(3.25);await page.mouse.move(px,py);await page.waitForFunction(()=>window.getModel().pane.children.some(c=>c.userData.housingSilhouette));}
  await click(3.25);await hud.getByRole('button',{name:'배치하기',exact:true}).click();
  const [px,py]=await point(-3.25);if(!touch)await page.mouse.move(px,py);
  await hud.getByRole('button',{name:'취소'}).click();assert.equal((await getSaved()).offset,3.25);
  await page.reload();await page.waitForFunction(()=>window.ready);await page.evaluate(()=>{window.has=true;});
  assert.equal(await page.evaluate(()=>window.getModel().pane.position.x),3.25);
  await open();await checkSlot('배치 중');await slot.click();await hud.getByText(/배치된 통유리창에/).waitFor();await click(3.25);
  await hud.getByRole('button',{name:'회수하기'}).click();await hud.getByText('통유리창을 보유 물품으로 돌려놓았어요.').waitFor();
  assert.equal(await getSaved(),null);assert.equal(await page.evaluate(()=>window.getModel()),null);
  await hud.getByRole('button',{name:'계속 배치하기'}).click();await checkSlot('보관 중');
  assert.deepEqual(errors,[]);await context.close();
  console.log((touch?'Mobile touch confirms':'PC hover/click')+' : owned list → wall point → placement → silhouette/context → cancellation → restore → reclaim.');
 }
}finally{await browser.close();}
