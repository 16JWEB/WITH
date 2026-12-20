import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {HOUSING_FINISH_CATALOG,normalizeHousingFinishes,getHousingFinish} from '../world/housing-finishes.mjs';
assert.deepEqual(Object.keys(HOUSING_FINISH_CATALOG),['floor','wall','ceiling']);
for(const [key,list] of Object.entries(HOUSING_FINISH_CATALOG)){
 assert.equal(list.length,2);for(const style of list)assert.equal(getHousingFinish(key,style.id),style);
}
assert.deepEqual(normalizeHousingFinishes({floor:'ivory-plaster',wall:'sage-panels',ceiling:'x'}),{floor:'default',wall:'sage-panels',ceiling:'default'});
assert.deepEqual(normalizeHousingFinishes(null),{floor:'default',wall:'default',ceiling:'default'});
if(!process.env.WITH_TEST_DEPS){console.log('Catalog tests passed. Set WITH_TEST_DEPS to also run Chrome/WebGL.');process.exit(0);}
const require=createRequire(resolve(process.env.WITH_TEST_DEPS,'with-finish-tests.cjs'));
const {chromium}=require('playwright');
const threeDir=resolve(require.resolve('three'),'..');
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><meta charset=utf-8><body style="background:#1d1a19;color:white"><main id="options"></main><div id="scene"></div>');return;}
  const file=path.startsWith('/three/')?resolve(threeDir,path.slice(7)):resolve(process.cwd(),path.slice(1));
  res.setHeader('content-type','text/javascript');res.end(await readFile(file));
 }catch(e){res.writeHead(404);res.end(String(e));}
});
let browser;
try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:660,height:840}});
 await page.goto('http://127.0.0.1:'+server.address().port);
 const result=await page.evaluate(async()=>{
  const T=await import('/three/three.module.js'),{buildCottageRoom}=await import('/world/cottage-room.js');
  const {mountHousingFinishChoices,createHousingFinishController}=await import('/world/housing-finishes.mjs');
  const room=buildCottageRoom(T,{houseId:'east-south'}),bind=createHousingFinishController(T,room),surf=room.finishSurfaces;
  const base=surf.wallPanels[0].material,beam=surf.ceilingBeams[0].material;
  const options=document.getElementById('options'),selected={},controls={};
  for(const k of ['floor','wall','ceiling'])controls[k]=mountHousingFinishChoices(options,{category:k,onSelect:id=>{selected[k]=id;controls[k].setSelected(id);bind.apply(selected);}});
  function select(id){options.querySelector('[data-finish-id="'+id+'"]').click();}
  select('oak-herringbone');select('sage-panels');select('light-oak-beams');
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true}),cam=new T.PerspectiveCamera(65,1.56,.1,60);
  scene.add(room.root,new T.HemisphereLight(0xfff0dc,0x566082,2.1));cam.position.set(5,4,8);cam.lookAt(-5,3,-11);
  renderer.setSize(640,410);document.getElementById('scene').append(renderer.domElement);
  const render=()=>{renderer.render(scene,cam);return renderer.domElement.toDataURL();};
  const a=render(),switches=surf.floorBoards.every(b=>!b.visible)&&surf.wallPanels[0].material!==base&&surf.ceilingBeams[0].material!==beam;
  select('slate-tile');select('ivory-plaster');select('blue-coffer');const b=render();
  const switched=surf.ceilingBeams.every(m=>!m.visible)&&options.querySelector('[data-finish-id="slate-tile"]').getAttribute('aria-pressed')==='true';
  const previewHashes=[...options.querySelectorAll('canvas')].map(cv=>cv.toDataURL());
  bind.apply({});const c=render(),restored=surf.floorBoards.every(b=>b.visible)&&surf.wallPanels[0].material===base&&surf.ceilingBeams[0].visible;
  const cover=room.root.getObjectByName('Housing floor finish');
  const appliedDifferences=new Set([a,b,c]).size;
  bind.dispose(); const disposed=cover.parent===null;
  const screen=createHousingFinishController(T,room);screen.apply({floor:'oak-herringbone',wall:'sage-panels',ceiling:'light-oak-beams'});render();
  return {switches,switched,restored,disposed,previewDifferent:new Set(previewHashes).size,appliedDifferences};
 });
 assert.deepEqual(result,{switches:true,switched:true,restored:true,disposed:true,previewDifferent:6,appliedDifferences:3});
 if(process.env.WITH_FINISH_EVIDENCE)await page.screenshot({path:process.env.WITH_FINISH_EVIDENCE});
 console.log('Verified six unique visual swatches, click selection, actual WebGL room materials, default restore and disposal.');
}finally{await browser?.close();await new Promise(r=>server.close(r));}
