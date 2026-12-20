import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {exteriorWindowAnchor} from '../world/housing-window-view.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),origin='http://with-window-test.local';
const deps=process.env.WITH_TEST_DEPS;
assert(deps,'set WITH_TEST_DEPS to installed dependencies');
const middle=exteriorWindowAnchor({wall:'south',offset:0,roomHalf:12,centerY:2.45});assert.equal(middle.x,-63.6);assert.equal(middle.face,1);assert(Math.abs(middle.z+39.5)<1e-8);
assert(exteriorWindowAnchor({wall:'south',offset:5,roomHalf:20,centerY:2.45}).x> -63.6);
for(const [wall,dx,dz] of [['south',0,1],['north',0,-1],['east',1,0],['west',-1,0]]){
 const mid=exteriorWindowAnchor({wall,offset:0,roomHalf:12,centerY:2.45});
 assert(mid.dx===dx&&mid.dz===dz);
 assert((mid.x+63.6)*dx+(mid.z+42.3)*dz>2.7);
 const shifted=exteriorWindowAnchor({wall,offset:4,roomHalf:12,centerY:2.45});
 if(dx)assert(shifted.x===mid.x&&shifted.z>mid.z);
 else assert(shifted.z===mid.z&&shifted.x>mid.x);
}
assert.equal(exteriorWindowAnchor({wall:'diagonal',offset:0,roomHalf:12,centerY:2.45}),null);
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--use-angle=d3d11']});
const fixture=`<!doctype html><style>html,body{margin:0;height:100%;overflow:hidden}canvas{display:block}</style><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js"}}</script>
<script type="module">
import * as T from 'three';
import {buildCottageRoom} from '/world/cottage-room.js';
import {buildHousingViewWindow,createHousingExteriorView,disposeHousingViewWindow} from '/world/housing-window-view.mjs';
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;document.body.append(renderer.domElement);
const camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.1,72),scene=new T.Scene(),room=buildCottageRoom(T,{houseId:'east-south'});
scene.background=new T.Color(0x293340);scene.add(room.root,new T.HemisphereLight(0xffe6c7,0xc1a88c,2.3));
const params=new URL(location.href).searchParams, wall=params.get('wall');
const s=buildHousingViewWindow(T,{wall,offset:Number(params.get('offset')||0),roomHalf:12});
room.root.add(s.root);
const inward=new T.Vector3(0,0,1).applyEuler(s.root.rotation);
const right=new T.Vector3(1,0,0).applyEuler(s.root.rotation);
function pointAt(side=0){camera.position.copy(s.root.position).addScaledVector(inward,3.2).addScaledVector(right,side);
 camera.position.y+=.16;camera.lookAt(s.root.position);camera.updateMatrixWorld(true);}

pointAt();scene.updateMatrixWorld(true);
let gate=true;
const live=createHousingExteriorView(T,{renderer,camera,compact:innerWidth<600,isVisible:()=>gate});
const run=(t)=>{const rendered=live.update(t);renderer.render(scene,camera);return rendered};
const pixels=document.createElement('canvas');pixels.width=40;pixels.height=32;
function pixelSample(){const c=pixels.getContext('2d',{willReadFrequently:true}),x=renderer.domElement.width*.32,y=renderer.domElement.height*.29;
 c.drawImage(renderer.domElement,x,y,renderer.domElement.width*.36,renderer.domElement.height*.37,0,0,40,32);
 return Array.from(c.getImageData(0,0,40,32).data);}
window.fixture={pixelSample,register(){live.setWindow(s)},run,pointAt,gate(v){gate=v},turn(){camera.lookAt(camera.position.clone().add(inward));camera.updateMatrixWorld(true)},get now(){return live.renders},get map(){return !!s.pane.material.map},clear(){live.setWindow(null);disposeHousingViewWindow(s);live.dispose();}};
run(5);
</script>`;
try{
 const views=new Map();
 for(const [width,wall,offset] of [[880,'south',-5],[880,'south',0],[880,'south',5],[880,'north',-5],[880,'north',0],[880,'north',5],[880,'east',-5],[880,'east',0],[880,'east',5],[880,'west',-5],[880,'west',0],[880,'west',5],[420,'south',0],[420,'east',0]]){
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
 await page.goto(origin+'/fixture?wall='+wall+'&offset='+offset);
 await page.waitForFunction(()=>!!window.fixture);
 const evaluate=(fun,arg)=>page.evaluate(fun,arg);
 assert.equal(await evaluate(()=>fixture.now),0,'installed never rendered before purchase/placement registration');
 assert.equal(await evaluate(()=>{fixture.register();return fixture.run(1000)}),true);
 assert.equal(await evaluate(()=>fixture.map),true);
 assert.equal(await evaluate(()=>fixture.run(1050)),false,'throttle');
 assert.equal(await evaluate(()=>{fixture.turn();return fixture.run(1360)}),false,'frustum/back');
 assert.equal(await evaluate(()=>{fixture.pointAt();fixture.gate(false);return fixture.run(1500)}),false,'hidden');
 assert.equal(await evaluate(()=>{fixture.gate(true);fixture.pointAt(.65);return fixture.run(1700)}),true);
 assert.equal(await evaluate(()=>fixture.now),2);
 if(width===880)views.set(wall+':'+offset,await evaluate(()=>fixture.pixelSample()));
 if(process.env.WINDOW_QA_OUT)await page.screenshot({path:path.join(process.env.WINDOW_QA_OUT,'window-'+wall+'-'+offset+'-'+width+'.png')});
 if(wall==='east'&&offset===0&&width===880){
  assert.equal(await evaluate(()=>{fixture.pointAt(-1.85);return fixture.run(1950);}),true);
  const pix=await evaluate(()=>fixture.pixelSample());
  const foliage=pix.filter((g,i)=>i%4===1&&g>30&&g<105&&g>pix[i-1]+14&&pix[i+1]-g>=3&&pix[i+1]-g<=24).length;
  assert(foliage>12,'the actual distant evergreen enters the east aperture when viewed obliquely');
  console.log('east diagonal evergreen pixels:',foliage);
  if(process.env.WINDOW_QA_OUT)await page.screenshot({path:path.join(process.env.WINDOW_QA_OUT,'window-east-angle.png')});
 }
 assert.equal(await evaluate(()=>{fixture.clear();return fixture.run(2000)}),false);
 assert.equal(await evaluate(()=>fixture.map),false,'disposed texture detached');
 assert.deepEqual(errors,[]);console.log(wall+' '+width+'px: placement, render, cap, frustum, visibility, parallax and disposal passed.');
 await c.close();
 }
 const distance=(a,b)=>a.reduce((total,v,i)=>total+(i%4!==3&&Math.abs(v-b[i])>12),0)/(a.length*.75);
 const at=(wall,offset=0)=>views.get(wall+':'+offset);
 assert(distance(at('north'),at('east'))>.30,'the real north hill must read differently from the open east grounds');
 assert(distance(at('north',-5),at('north',5))>.027,'position changes the exposed slope footprint');
 assert(distance(at('south'),at('west'))>.35,'canal and neighboring facade retain distinct views');
 for(const wall of ['south','east','west','north'])console.log(wall+' offset occupied pixel fraction:',distance(at(wall,-5),at(wall,5)).toFixed(3));
 for(const [a,b] of [['south','west'],['south','north'],['north','east'],['east','west']])console.log(a+'/'+b+' center different pixel fraction:',distance(at(a),at(b)).toFixed(3));
}finally{await b.close();}
