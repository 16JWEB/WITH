import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const root='http://127.0.0.1:8765';await mkdir('artifacts/juni-v3-stage2a',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(const [name,width,height] of [['desktop',1200,850],['mobile',390,844]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:name==='mobile',hasTouch:name==='mobile'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route(root+'/juni-stage2a-fixture.html',r=>r.fulfill({contentType:'text/html',body:`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#1d2635;color:white;font:14px system-ui}canvas{display:block}h2,p{margin:8px}</style><h2>JUNI V3 · stage 2C</h2><p>Static facial and hair prototype · animation, hands and final garment pending</p><script type="module">
 import * as T from '/node_modules/three/build/three.module.js';import {createJuniV3Body} from '/world/juni-v3-anatomy-admin.mjs';import {createJuniV3Head} from '/world/juni-v3-face-hair-admin.mjs';
 const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight-100);document.body.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x1d2635);scene.add(new T.HemisphereLight(0xfff3e8,0x8190a5,2.2));const key=new T.DirectionalLight(0xfff1e4,2.4);key.position.set(3,4,5);scene.add(key);const rim=new T.DirectionalLight(0xc5d9ff,1.2);rim.position.set(-3,2,-3);scene.add(rim);
 const g=createJuniV3Body(T),p=g.attributes.position,colors=[],gray=new T.Color(0x9daab8),skin=new T.Color(0xd2a68e);
 for(let i=0;i<p.count;i++){const y=p.getY(i),x=Math.abs(p.getX(i)),t=T.MathUtils.smoothstep(y,1.495,1.525)*(1-T.MathUtils.smoothstep(x,.048,.070));const c=gray.clone().lerp(skin,t);colors.push(c.r,c.g,c.b);}
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));const body=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.78}));scene.add(body,createJuniV3Head(T));
 const camera=new T.PerspectiveCamera(34,innerWidth/(innerHeight-100),.01,50);
 window.turn=(angle,mode)=>{const a=angle*Math.PI/180,look=mode==='face'?1.655:mode==='bust'?1.45:.88,d=(mode==='face'?.52:mode==='bust'?1.30:3.5)/Math.min(1,camera.aspect);camera.position.set(Math.sin(a)*d,look+.015,Math.cos(a)*d);camera.lookAt(0,look,0);renderer.render(scene,camera);return {triangles:renderer.info.render.triangles,calls:renderer.info.render.calls};};window.turn(0,'face');document.body.dataset.ready='1';
 </script>`}));
 await page.goto(root+'/juni-stage2a-fixture.html');await page.locator('body[data-ready="1"]').waitFor({timeout:30000});
 for(const [a,mode,label] of [[0,'face','face-front'],[45,'face','face-three-quarter'],[90,'face','face-side'],[180,'bust','hair-back'],[135,'bust','hair-three-quarter'],[0,'bust','neck-front'],[0,'full','full-front']]){
 const stats=await page.evaluate(([a,m])=>window.turn(a,m),[a,mode]);assert(stats.triangles>32384&&stats.triangles<65000);assert(stats.calls>1&&stats.calls<41);await page.screenshot({path:'artifacts/juni-v3-stage2a/'+name+'-'+label+'.png'});console.log(name,label,stats);
 }
 assert.deepEqual(errors,[]);await page.close();
 }
}finally{await browser.close();}
