import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url),base=process.cwd();
const threeRoot=process.env.WITH_THREE_ROOT||path.join(base,'node_modules','three');
const T=await import(pathToFileURL(path.join(threeRoot,'build','three.module.js')));
const {HOUSING_CEILING_LIGHT_ASSETS,buildHousingCeilingLight}=await import('../world/housing-ceiling-light-assets.mjs');
const ids=Object.keys(HOUSING_CEILING_LIGHT_ASSETS);
assert.equal(ids.length,3);
assert.equal(buildHousingCeilingLight(T,'not-an-id'),null);
for(const id of ids){
 let detailed;
 for(const compact of [false,true]){
  const h=buildHousingCeilingLight(T,id,{compact}),asset=h.metadata;
  const b=new T.Box3().setFromObject(h.root);
  assert.ok(b.max.y<.003);
  assert.ok(-b.min.y<=asset.drop+.035);
  const size=b.getSize(new T.Vector3());
  assert.ok(size.x<asset.width+.035&&size.z<asset.depth+.035);
  let tris=0;h.root.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});
  if(compact)assert.ok(tris<detailed&&tris<12000,id+': compact geometry reduced, '+tris);
  else{detailed=tris;assert.ok(tris<36000,id+': detailed triangles bounded');}
  assert.equal(h.light,null);
  assert.equal(h.setActive(true),true);
  assert.equal(h.root.children.filter(o=>o.isPointLight).length,1);
  assert.ok(!h.light.castShadow&&h.light.distance<10);
  assert.equal(h.setActive(true),true);
  assert.equal(h.root.children.filter(o=>o.isPointLight).length,1);
  h.setActive(false);assert.equal(h.light,null);
  let disposed=false;h.root.children[0].geometry.addEventListener('dispose',()=>disposed=true);
  h.dispose();assert.ok(disposed);assert.equal(h.root.children.length,0);assert.equal(h.setActive(true),false);
 }
 const preview=buildHousingCeilingLight(T,id,{preview:true,active:true});
 assert.equal(preview.light,null);assert.equal(preview.setActive(true),false);preview.dispose();
}
console.log('All fixtures: ceiling anchoring, desktop/compact geometry budget, lifecycle, no preview lights, one placed emitter.');
if(!process.env.PLAYWRIGHT_PATH)process.exit(0);
const {chromium}=require(process.env.PLAYWRIGHT_PATH);
const fixture=`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{background:#223043;color:#eadfcf;font:600 16px system-ui;margin:0;text-align:center}
h1{font-size:21px;margin:12px}canvas{display:block;margin:0 auto;max-width:100%}
</style><h1>Canal Home · Ceiling lighting studies</h1><script type="module">
import * as T from '/three/build/three.module.js';
import {HOUSING_CEILING_LIGHT_ASSETS as assets,buildHousingCeilingLight} from '/world/housing-ceiling-light-assets.mjs';
const compact=new URLSearchParams(location.search).has('compact');
const w=compact?720:1110,h=compact?408:580,render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
render.setSize(w,h);render.setClearColor(0x263749);render.toneMapping=T.ACESFilmicToneMapping;document.body.append(render.domElement);
const scene=new T.Scene();scene.add(new T.HemisphereLight(0xc9dcfa,0x856d4d,.73));
const camera=new T.PerspectiveCamera(40,w/h,.1,50);
camera.position.set(0,2.05,9);camera.lookAt(0,1.55,0);
const floor=new T.Mesh(new T.PlaneGeometry(12,6),new T.MeshStandardMaterial({color:0xb18b70,roughness:.79}));
floor.rotation.x=-Math.PI/2;scene.add(floor);
const rear=new T.Mesh(new T.PlaneGeometry(12,3.3),new T.MeshStandardMaterial({color:0x324454,roughness:.95}));rear.position.set(0,1.65,-1.68);scene.add(rear);
const headers=[];
for(const key of Object.keys(assets)){const a=buildHousingCeilingLight(T,key,{compact});a.root.position.set((headers.length-1)*2.82,2.56,0);scene.add(a.root);headers.push(a);}
const gl=render.getContext(),pixels=new Uint8Array(w*h*4);
const sample=()=>{render.render(scene,camera);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return new Uint8Array(pixels);};
const before=sample();for(const a of headers)a.setActive(true);
const after=sample();let floorLit=0,colors=new Set();
for(let i=0;i<w*h*.34*4;i+=4){if(after[i]>before[i]+9||after[i+2]>before[i+2]+9)floorLit++;colors.add(after[i]+','+after[i+1]+','+after[i+2]);}
window.stats={floorLit,colors:colors.size,fixtures:headers.map(a=>({id:a.metadata.id,hasLight:!!a.light}))};
</script>`;
let server,browser;
try{
 server=createServer(async(req,res)=>{
  try{
   const u=new URL(req.url,'http://localhost');
   if(u.pathname==='/'){res.setHeader('Content-Type','text/html');res.end(fixture);return;}
   const p=u.pathname.startsWith('/three/')?path.join(threeRoot,u.pathname.slice(7)):path.join(base,u.pathname.slice(1));
   res.setHeader('Content-Type','text/javascript');res.end(await readFile(p));
  }catch{res.statusCode=404;res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 for(const compact of [false,true]){
  const page=await browser.newPage({viewport:compact?{width:740,height:500}:{width:1140,height:655}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port+'/'+(compact?'?compact':''));
  await page.waitForFunction(()=>window.stats);
  const stats=await page.evaluate(()=>window.stats);
  assert.equal(stats.fixtures.length,3);assert.ok(stats.fixtures.every(x=>x.hasLight));
  assert.ok(stats.floorLit>3500&&stats.colors>30,JSON.stringify(stats));assert.deepEqual(errors,[]);
  if(process.env.WITH_HOUSING_LIGHT_SCREENSHOT)await page.screenshot({path:process.env.WITH_HOUSING_LIGHT_SCREENSHOT+(compact?'-compact':'-desktop')+'.png'});
  console.log((compact?'compact':'desktop')+' browser render: '+stats.floorLit+' floor pixels visibly lit.');
  await page.close();
 }
}finally{await browser?.close();server?.closeAllConnections();server?.close();}
