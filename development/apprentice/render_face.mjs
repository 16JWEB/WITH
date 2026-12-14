import {chromium} from 'playwright';
import {readFile,writeFile} from 'node:fs/promises';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:640,height:640}});
 await page.route(origin+'/__face__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>'}));
 await page.goto(origin+'/__face__');
 const a=await page.evaluate(async()=>{
  const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const gltf=await new GLTFLoader().loadAsync('/apprentice-face-evidence/face-base-draft01.glb');
  const scene=new T.Scene();scene.background=new T.Color(0xe6e0ee);scene.add(gltf.scene);gltf.scene.updateMatrixWorld(true);
  const box=new T.Box3().setFromObject(gltf.scene,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
  if(!(size.y>0&&size.y<1))throw Error('unexpected face-only bounds '+JSON.stringify(size));
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(640,640);renderer.outputColorSpace=T.SRGBColorSpace;document.body.append(renderer.domElement);
  const camera=new T.PerspectiveCamera(30,1,.001,20);
  window.draw=(angle)=>{const rad=angle*Math.PI/180,d=size.y*2.5;camera.position.set(center.x+Math.sin(rad)*d,center.y,center.z+Math.cos(rad)*d);camera.lookAt(center);renderer.render(scene,camera);return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};};
  let morphs=0;gltf.scene.traverse(o=>{if(o.isMesh)morphs=Math.max(morphs,o.morphTargetInfluences?.length??0);});return {bounds:[size.x,size.y,size.z],morphs};
 });
 const views=[];
 for(const angle of [0,45,90,-45,180]){const stats=await page.evaluate(a=>window.draw(a),angle);views.push({angle,...stats});await page.locator('canvas').screenshot({path:'apprentice-face-evidence/view-'+angle+'.png'});}
 await writeFile('apprentice-face-evidence/render-report.json',JSON.stringify({a,views},null,2));console.log(JSON.stringify({a,views}));
 if(a.morphs!==41||views.some(v=>v.calls<1))throw Error('render validation failed');
}finally{await browser.close();}
