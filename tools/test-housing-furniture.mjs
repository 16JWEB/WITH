import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {HOUSING_FURNITURE,buildHousingFurniture} from '../world/housing-furniture.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),deps=process.env.WITH_TEST_DEPS;
assert(deps,'set WITH_TEST_DEPS to installed dependencies');
const T=await import(pathToFileURL(path.join(deps,'three','build','three.module.js')).href);
const ids=Object.keys(HOUSING_FURNITURE);
assert.deepEqual(ids,['fireplace','lit-tree','sage-sofa','brass-mirror','oval-rug']);
assert.equal(buildHousingFurniture(T,'constructor'),null);
assert.equal(HOUSING_FURNITURE['brass-mirror'].liveReflection,false);
assert.equal(HOUSING_FURNITURE['oval-rug'].solid,false);
assert.equal(HOUSING_FURNITURE['sage-sofa'].seats.length,2);
for(const id of ids)for(const compact of [false,true]){
 const live=buildHousingFurniture(T,id,{compact}),preview=buildHousingFurniture(T,id,{compact,preview:true});
 const {root,item}=live,box=new T.Box3().setFromObject(root),size=box.getSize(new T.Vector3());
 assert(size.x>0&&size.y>0&&size.z>0);
 for(const [actual,expected] of [[size.x,item.width],[size.y,item.height],[size.z,item.depth]])assert(actual<=expected+.008&&actual/expected>.69,id+' incorrect bounds '+size.toArray());
 if(item.mount==='floor')assert(Math.abs(box.min.y)<.012,id+' contact '+box.min.y);
 else assert(box.min.z>=0&&box.max.y<=item.height/2&&box.min.y>=-item.height/2,id+' wall anchor');
 const state=handle=>handle.root.children.map(p=>[...p.scale.toArray(),p.rotation.z]);
 const still=state(preview),start=state(live);live.update(.43);preview.update(.43);
 assert.deepEqual(state(preview),still);
 if(item.emissive)assert.notDeepEqual(state(live),start);
 const scene=new T.Scene();scene.add(root);
 let disposed=0;root.children[0].geometry.addEventListener('dispose',()=>disposed++);
 live.dispose();live.dispose();preview.dispose();
 assert.equal(scene.children.length,0);assert.equal(disposed,1);
}
console.log('Catalog, placement bounds, anchors, budgeted animation, static preview, and disposal passed.');
if(!process.env.FURNITURE_QA_PNG)process.exit(0);
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11']});
const origin='http://with-furniture-test.local';
const html='<!doctype html><style>body{margin:0;background:#192330;color:#f9eddb;font-family:sans-serif;display:grid;grid-template-columns:repeat(3,1fr)}section{text-align:center;padding:10px}canvas{width:100%!important;height:auto!important}</style><script type="module">'+
 "import * as T from '/three/build/three.module.js';import {HOUSING_FURNITURE,buildHousingFurniture} from '/world/housing-furniture.mjs';"+
 "for(const id of Object.keys(HOUSING_FURNITURE)){const model=buildHousingFurniture(T,id);const section=document.createElement('section');const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(400,315);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;let scene=new T.Scene();scene.background=new T.Color(0x232b36);scene.add(model.root,new T.HemisphereLight(0xfff5e9,0xd2abb2,2));const sun=new T.DirectionalLight(0xffdab9,2.5);sun.position.set(-3,5,4);scene.add(sun);const bounds=new T.Box3().setFromObject(model.root),mid=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()),d=Math.max(...size.toArray())*1.6;const camera=new T.PerspectiveCamera(42,400/315,.1,50);camera.position.copy(mid).add(new T.Vector3(.57,id==='oval-rug'?.93:.26,1).normalize().multiplyScalar(d));camera.lookAt(mid);section.append(renderer.domElement);const label=document.createElement('p');label.textContent=model.item.label;section.append(label);document.body.append(section);model.update(.68);renderer.render(scene,camera);}window.ready=true;</script>";
try{
 const page=await browser.newPage({viewport:{width:1080,height:660}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
  if(url.pathname==='/')return route.fulfill({contentType:'text/html;charset=utf-8',body:html});
  const base=url.pathname.startsWith('/three/')?deps:root;
  const file=path.resolve(base,url.pathname.slice(1));
  if(!file.startsWith(base+path.sep))return route.abort();
  try{return route.fulfill({contentType:'text/javascript',body:await fs.readFile(file)});}catch{return route.abort();}
 });
 await page.goto(origin);await page.waitForFunction(()=>window.ready);
 assert.equal(await page.locator('canvas').count(),5);
 await page.screenshot({path:process.env.FURNITURE_QA_PNG});
 assert.deepEqual(errors,[]);console.log('Real WebGL five-item preview rendered without page errors.');
}finally{await browser.close();}
