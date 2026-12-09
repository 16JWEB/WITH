import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';await mkdir('artifacts/juni-v3-stage1',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [name,width,height] of [['desktop',1200,850],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:name==='mobile',hasTouch:name==='mobile'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route(root+'/juni-stage1-fixture.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#1d2635;color:white;font:15px system-ui}canvas{display:block}</style><h2>JUNI V3 · stage 1 anatomical cage</h2><p>Unskinned body prototype · head and hands pending</p><script type="module">
 import * as T from '/node_modules/three/build/three.module.js';import {createJuniV3Body} from '/world/juni-v3-anatomy-admin.mjs';
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight-100);document.body.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x1d2635);scene.add(new T.HemisphereLight(0xfff6ed,0x7c879f,2.4));const key=new T.DirectionalLight(0xfff1e4,2.5);key.position.set(3,4,5);scene.add(key);const rim=new T.DirectionalLight(0xc5d9ff,1.6);rim.position.set(-3,2,-3);scene.add(rim);
 const g=createJuniV3Body(T),m=new T.Mesh(g,new T.MeshStandardMaterial({color:0x9daab8,roughness:.78}));scene.add(m);
 const camera=new T.PerspectiveCamera(34,innerWidth/(innerHeight-100),.01,50);window.turn=(angle,close=false)=>{const a=angle*Math.PI/180,look=close==='hip'?.86:close?1.36:.78;const d=(close==='hip'?1.05:close?1.35:3.35)/Math.min(1,camera.aspect);camera.position.set(Math.sin(a)*d,look+.04,Math.cos(a)*d);camera.lookAt(0,look,0);renderer.render(scene,camera);return {triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};};window.turn(0);document.body.dataset.ready='1';
 </script>`}));
  await page.goto(root+'/juni-stage1-fixture.html');await page.locator('body[data-ready="1"]').waitFor({timeout:30000});
  for(const [a,label,close] of [[0,'front',false],[90,'side',false],[180,'back',false],[45,'three-quarter',false],[0,'shoulder-front',true],[135,'shoulder-back',true],[0,'hip-front','hip'],[90,'hip-side','hip'],[180,'hip-back','hip'],[135,'hip-three-quarter','hip']]){
   const stats=await page.evaluate(([a,c])=>window.turn(a,c),[a,close]);assert(stats.triangles>0&&stats.triangles<40000);assert.equal(stats.calls,1);await page.screenshot({path:'artifacts/juni-v3-stage1/'+name+'-'+label+'.png'});console.log(name,label,stats);
  }assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close();}
