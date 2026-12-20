import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=process.cwd(),deps=process.env.WITH_TEST_DEPS,output=process.env.WITH_HALO_EVIDENCE;
if(!deps)throw Error('Set WITH_TEST_DEPS to an existing Playwright / Three directory.');
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const origin='http://with-canal-halo.local';
const before=execFileSync('git',['show','5029638:world/starlight-canal.mjs'],{cwd:root});
const after=await fs.readFile(path.join(root,'world','starlight-canal.mjs'));
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11','--enable-unsafe-swiftshader']});
try{
 for(const compact of [false,true]){
  const dim=compact?{width:460,height:490}:{width:920,height:650};
  const ctx=await browser.newContext({viewport:dim});
  await ctx.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin)return r.abort();
   if(u.pathname==='/before.mjs')return r.fulfill({contentType:'text/javascript',body:before});
   if(u.pathname==='/after.mjs')return r.fulfill({contentType:'text/javascript',body:after});
   if(u.pathname.startsWith('/three/')){const q=path.resolve(deps,'.'+u.pathname);assert(q.startsWith(deps+path.sep));return r.fulfill({contentType:'text/javascript',body:await fs.readFile(q)});}
   return r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style>'});
  });
  const p=await ctx.newPage(),bad=[];
  p.on('pageerror',e=>bad.push(e.message));p.on('console',m=>{if(m.type()==='error')bad.push(m.text())});
  await p.goto(origin);
  const probe=await p.evaluate(async({compact})=>{
   const [T,Before,After]=await Promise.all(['/three/build/three.module.js','/before.mjs','/after.mjs'].map(u=>import(u)));
   const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});gl.setSize(innerWidth,innerHeight);gl.setPixelRatio(1);
   gl.toneMapping=T.ACESFilmicToneMapping;gl.toneMappingExposure=1.25;document.body.append(gl.domElement);
   const camera=new T.PerspectiveCamera(compact?51:42,innerWidth/innerHeight,.05,100);camera.position.set(-89,2.0,-34.5);camera.lookAt(-93.35,2.75,-39.1);
   const views=[Before,After].map(m=>{
    const s=new T.Scene();s.background=new T.Color(0x425879);s.fog=new T.FogExp2(0x49607e,.020);
    const hemi=new T.HemisphereLight(0xa9bbdb,0x635073,2.05);s.add(hemi);
    const key=new T.DirectionalLight(0xd0cce2,1.1);key.position.set(-99,13,-28);s.add(key);
    const floor=new T.Mesh(new T.PlaneGeometry(110,60),new T.MeshStandardMaterial({color:0xced7e4}));floor.rotation.x=-Math.PI/2;floor.position.set(-73,-.017,-27);s.add(floor);
    const canal=m.buildStarlightCanals(T,{compact});s.add(canal.root);canal.update(1,camera.position);
    let points=0,lights=0;s.traverse(o=>{if(o.isPointLight)lights++;if(o.name==='District 4 left bank tiny wrapped tree lights')points=o.geometry.attributes.position.count;});
    return {s,points,lights};
   });
   window.drawCanal=i=>{gl.render(views[i].s,camera);return gl.info.render.calls};
   const calls=views.map((_,i)=>window.drawCanal(i));return {calls,pins:views.map(v=>v.points),lights:views.map(v=>v.lights)};
  },{compact});
  assert.equal(probe.pins[0],probe.pins[1]);assert(probe.pins[0]>0);assert.equal(probe.calls[0],probe.calls[1]);assert.equal(probe.lights[0],probe.lights[1]);
  let rendered=[];
  for(const [i,tag] of ['before','after'].entries()){
   await p.evaluate(i=>window.drawCanal(i),i);
   rendered.push(await p.screenshot(output?{path:path.join(output,(compact?'mobile-':'desktop-')+tag+'.png')}:{}));
  }
  assert.notDeepEqual(rendered[0],rendered[1]);assert.deepEqual(bad,[]);
  console.log((compact?'compact/mobile':'desktop')+': '+JSON.stringify(probe)+'; screenshots visibly differ, no shader errors');
  await ctx.close();
 }
}finally{await browser.close();}
