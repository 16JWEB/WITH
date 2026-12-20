import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {exteriorWindowAnchor} from '../world/housing-window-view.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),origin='http://with-window-test.local';
const deps=process.env.WITH_TEST_DEPS;
assert(deps,'set WITH_TEST_DEPS to installed dependencies');
const middle=exteriorWindowAnchor({wall:'south',offset:0,roomHalf:12,centerY:2.45});assert.equal(middle.x,-73);assert.equal(middle.face,-1);assert(Math.abs(middle.z+15.87)<1e-8);
assert(exteriorWindowAnchor({wall:'south',offset:5,roomHalf:20,centerY:2.45}).x< -73);
assert.equal(exteriorWindowAnchor({wall:'north',offset:0,roomHalf:12,centerY:2.45}),null);
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11']});
const fixture=`<!doctype html><style>html,body{margin:0;height:100%;overflow:hidden}canvas{display:block}</style><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>
<script type="module">
import * as T from 'three';
import {buildCottageRoom} from '/world/cottage-room.js';
import {buildHousingViewWindow,createHousingExteriorView,disposeHousingViewWindow} from '/world/housing-window-view.mjs';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;document.body.append(renderer.domElement);
const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.1,72),scene=new T.Scene(),room=buildCottageRoom(T);
scene.background=new T.Color(0x293340);scene.add(room.root,new T.HemisphereLight(0xffe6c7,0xc1a88c,2.3));
const s=buildHousingViewWindow(T,{offset:4,roomHalf:12});
room.root.add(s.root);
function pointAt(x=4,y=2.65,z=8.55,dx=0){camera.position.set(x,y,z);camera.lookAt(4+dx,2.48,12);camera.updateMatrixWorld(true);}
pointAt();scene.updateMatrixWorld(true);
let gate=true;
const live=createHousingExteriorView(T,{renderer,camera,compact:innerWidth<600,isVisible:()=>gate});
const run=(t)=>{const rendered=live.update(t);renderer.render(scene,camera);return rendered};
window.fixture={register(){live.setWindow(s)},run,pointAt,gate(v){gate=v},turn(){camera.lookAt(4,2.65,0);camera.updateMatrixWorld(true)},get now(){return live.renders},get map(){return !!s.pane.material.map},clear(){live.setWindow(null);disposeHousingViewWindow(s);live.dispose();}};
run(5);
</script>`;
try{
 for(const width of [880,420]){
 const c=await b.newContext({viewport:{width,height:620},hasTouch:width<600,isMobile:false});
 const page=await c.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!=='https://cdn.jsdelivr.net'&&u.origin!==origin)return r.abort();
  if(u.origin===origin&&u.pathname==='/fixture')return r.fulfill({contentType:'text/html',body:fixture});
  const base=u.origin===origin?root:path.resolve(deps,'three');
  const rel=u.origin===origin?decodeURIComponent(u.pathname).slice(1):u.pathname.split('three@0.170.0/')[1];
  if(!rel)return r.abort();
  const f=path.resolve(base,rel);if(!f.startsWith(base+path.sep))return r.abort();
  try{return r.fulfill({contentType:'text/javascript',body:await fs.readFile(f)});}catch{return r.abort();}
 });
 await page.goto(origin+'/fixture');
 await page.waitForFunction(()=>!!window.fixture);
 const evaluate=(fun,arg)=>page.evaluate(fun,arg);
 assert.equal(await evaluate(()=>fixture.now),0,'installed never rendered before purchase/placement registration');
 assert.equal(await evaluate(()=>{fixture.register();return fixture.run(1000)}),true);
 assert.equal(await evaluate(()=>fixture.map),true);
 assert.equal(await evaluate(()=>fixture.run(1050)),false,'throttle');
 assert.equal(await evaluate(()=>{fixture.turn();return fixture.run(1360)}),false,'frustum/back');
 assert.equal(await evaluate(()=>{fixture.pointAt();fixture.gate(false);return fixture.run(1500)}),false,'hidden');
 assert.equal(await evaluate(()=>{fixture.gate(true);fixture.pointAt(4.65,2.65,8.55);return fixture.run(1700)}),true);
 assert.equal(await evaluate(()=>fixture.now),2);
 if(process.env.WINDOW_QA_OUT)await page.screenshot({path:path.join(process.env.WINDOW_QA_OUT,'window-'+width+'.png')});
 assert.equal(await evaluate(()=>{fixture.clear();return fixture.run(2000)}),false);
 assert.equal(await evaluate(()=>fixture.map),false,'disposed texture detached');
 assert.deepEqual(errors,[]);console.log(width+'px: placement, render, cap, frustum, visibility, parallax and disposal passed.');
 await c.close();
 }
}finally{await b.close();}
