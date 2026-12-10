import {chromium} from 'playwright';
import {mkdir,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('moon-wand-evidence',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:720,height:900},deviceScaleFactor:1});
 await page.route('http://moon.test/**',async route=>{
  const name=new URL(route.request().url()).pathname;
  const files={'/three.js':'node_modules/three/build/three.module.js','/moon.js':'world/moon-costume-admin.js'};
  if(files[name])return route.fulfill({contentType:'application/javascript',body:await readFile(files[name])});
  return route.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body{margin:0;overflow:hidden}canvas{display:block}</style><script type="module">import * as T from "/three.js";import {createMoonItem,stepMoonWand} from "/moon.js";const scene=new T.Scene();scene.background=new T.Color(0x26384e);const model=new T.Group(),arm=new T.Group(),wrist=new T.Group();arm.name="L arm";wrist.name="Wrist";model.add(arm);arm.add(wrist);const root=createMoonItem(T,"moon-wand",model,()=>[0,0,0],false);const wand=root.children[0];wand.position.set(0,0,0);wand.rotation.set(0,0,0);scene.add(model);scene.add(new T.HemisphereLight(0xffffff,0xb1a2c0,2.6));for(const [x,y,z,intensity] of [[3,4,5,3.0],[-3,1,4,1.7],[2,3,-4,2.2]]){const l=new T.DirectionalLight(0xffffff,intensity);l.position.set(x,y,z);scene.add(l);}const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(720,900);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=0.95;document.body.append(r.domElement);const c=new T.OrthographicCamera(-.69,.69,.8625,-.8625,.1,20);window.renderWand=(angle,advance=0)=>{for(let j=0;j<advance;j++)stepMoonWand(root,.083);c.position.set(4*Math.sin(angle),.45,4*Math.cos(angle));c.lookAt(0,.45,0);r.render(scene,c);return {meshes:wand.children.length,moon:!!wand.getObjectByName("Single upright crescent"),crystal:!!wand.getObjectByName("Faceted lavender crystal"),emission:root.userData.moonCrystal.material.emissiveIntensity,halo:root.userData.moonCrystalHalo.material.opacity,pointLights:(()=>{let n=0;root.traverse(o=>{if(o.isPointLight)n++});return n})()};};window.renderWand(0);</script>'});
 });
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://moon.test/');await page.waitForFunction(()=>typeof window.renderWand==='function',{timeout:30000});
 for(const [name,angle] of [['front',0],['three-quarter',.52],['side',Math.PI/2]]){const evidence=await page.evaluate(a=>window.renderWand(a),angle);assert(evidence.moon&&evidence.crystal&&evidence.meshes>25);await page.locator('canvas').screenshot({path:'moon-wand-evidence/'+name+'.png'});}
 const before=await page.evaluate(()=>window.renderWand(0,0));
 const after=await page.evaluate(()=>window.renderWand(0,13));
 assert.equal(after.pointLights,0);assert(after.emission>1&&after.halo>0);assert.equal(after.emission,before.emission);assert.equal(after.halo,before.halo);
 await page.locator('canvas').screenshot({path:'moon-wand-evidence/steady-emission.png'});
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
