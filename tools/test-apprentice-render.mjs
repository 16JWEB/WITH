import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin='http://127.0.0.1:8765';
await mkdir('apprentice-evidence',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:720,height:900},deviceScaleFactor:1});
 await page.route(origin+'/__apprentice_render__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body{margin:0;background:#c9bdd9}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js"}}</script>'}));
 await page.goto(origin+'/__apprentice_render__');
 await page.evaluate(async()=>{
  const T=await import('three');
  const old=(await import('/world/.apprentice-before.mjs')).buildApprenticeVisual,previous=(await import('/world/.apprentice-previous.mjs')).buildApprenticeVisual,current=(await import('/world/academy-apprentice-visual.mjs')).buildApprenticeVisual;const builders=[old,previous,(T,o)=>current(T,{...o,optimize:false}),current];
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(720,900);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  document.body.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(43,720/900,.1,100);
  const views={front:[0,1.43,4.5,0,1.45,0],side:[4.3,1.5,1.1,0,1.45,0],face:[0,2.45,1.5,0,2.43,0],threequarter:[2.6,2.25,4,0,1.45,0],back:[0,1.45,-4.5,0,1.45,0]};
  const subjects=builders.map(build=>{
   const scene=new T.Scene();scene.background=new T.Color(0xc9bdd9);
   scene.add(new T.HemisphereLight(0xf4edff,0xc3b1db,2));
   const sun=new T.DirectionalLight(0xfff0e8,1.6);sun.position.set(-4,8,2);scene.add(sun);
   const room={root:new T.Group(),obstacles:[],academyInterior:false};scene.add(room.root);
   const visual=build(T,{room,x:0,z:0});
   const floor=new T.Mesh(new T.PlaneGeometry(20,20),new T.MeshStandardMaterial({color:0xd7c8e4,roughness:.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor);
   visual.update(1.25);visual.root.rotation.y=0;return {scene};
  });
  window.drawApprentice=(version,view)=>{
   const v=views[view];camera.position.set(...v.slice(0,3));camera.lookAt(...v.slice(3));renderer.render(subjects[version].scene,camera);
   const gl=renderer.getContext(),pixels=new Uint8Array(720*900*4);gl.readPixels(0,0,720,900,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed');
   return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,pixels};
  };
  window.compareApprentice=view=>{
   const a=window.drawApprentice(2,view),b=window.drawApprentice(3,view);
   let sum=0,large=0;for(let i=0;i<a.pixels.length;i+=4){let d=0;for(let c=0;c<3;c++)d+=Math.abs(a.pixels[i+c]-b.pixels[i+c]);sum+=d;if(d>30)large++;}
   return {beforeCalls:a.calls,afterCalls:b.calls,beforeTriangles:a.triangles,afterTriangles:b.triangles,meanChannelError:sum/(720*900*3),changedPixelRatio:large/(720*900)};
  };
 });
 const report=[];
 for(const view of ['front','side','face','threequarter','back']){
  const stats=await page.evaluate(v=>window.compareApprentice(v),view);
  report.push({view,...stats});
  for(const [i,name] of [[0,'original-game'],[1,'previous-refined'],[2,'refined-unbatched'],[3,'refined-optimized']]){
   await page.evaluate(([i,v])=>{window.drawApprentice(i,v);},[i,view]);
   await page.locator('canvas').screenshot({path:'apprentice-evidence/'+view+'-'+name+'.png'});
  }
 }
 await writeFile('apprentice-evidence/report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
 for(const r of report){assert(r.afterCalls<r.beforeCalls,JSON.stringify(r));if(r.view!=='face')assert.equal(r.afterTriangles,r.beforeTriangles);else assert(r.afterTriangles<=r.beforeTriangles*1.25,'Close-up batch culling overhead exceeded 25%');assert(r.meanChannelError<2&&r.changedPixelRatio<.025,JSON.stringify(r));}
}finally{await browser.close();}
