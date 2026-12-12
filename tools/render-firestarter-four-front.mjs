import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async route=>{const rel=new URL(route.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return route.abort();try{await route.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await route.abort();}});
await page.route(origin+'/__four_front__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script><iframe id="world" style="width:960px;height:680px"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;</script>'}));
await fs.mkdir('four-front-frames',{recursive:true});await fs.mkdir('four-front-evidence',{recursive:true});
try{
 await page.goto(origin+'/__four_front__');
 await page.evaluate(()=>document.querySelector('#world').src='/world/?admin=1&map=meadow&ui=2&fourFrontCapture=1');
 await page.frameLocator('#world').locator('#loading').waitFor({state:'hidden',timeout:120000});
 await page.waitForFunction(()=>!!document.querySelector('#world')?.contentWindow?.__fourFrontCapture,{},{timeout:120000});
 const world=page.frames().find(f=>f.url().includes('fourFrontCapture=1'));
 if(!world)throw Error('Current world capture frame unavailable');
 // Use the same JavaScript realm as the actual world mesh: WebGL checks typed-array constructors.
 const info=await world.evaluate(async()=>{
  const T=await import('three'),{clone}=await import('three/addons/utils/SkeletonUtils.js');
  const {loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs');
  const {resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
  const {loadFirestarterMotion,bindHumanoidFirestarter,bindLiveUsagiFirestarter}=await import('/world/firestarter-motion.mjs');
  const clip=await loadFirestarterMotion(),V=()=>new T.Vector3();
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setSize(1280,720,false);renderer.setPixelRatio(1);renderer.outputColorSpace=T.SRGBColorSpace;renderer.setScissorTest(true);
  const output=document.createElement('canvas');output.width=1280;output.height=720;const ctx=output.getContext('2d');
  const panels=[];
  function panel(label,subtitle){
   const scene=new T.Scene();scene.background=new T.Color(0x222a38);
   scene.add(new T.HemisphereLight(0xeaf4ff,0x526070,2.25));
   const key=new T.DirectionalLight(0xfff3dc,2.6);key.position.set(3,6,5);scene.add(key);
   const fill=new T.DirectionalLight(0xd7eaff,1.5);fill.position.set(-4,3,-4);scene.add(fill);
   const grid=new T.GridHelper(8,16,0x7f8b9c,0x455366);grid.position.y=-.02;scene.add(grid);
   const cam=new T.OrthographicCamera(-3.05,3.05,1.72,-1.72,.01,100);cam.position.set(0,1.45,10);cam.lookAt(0,1.45,0);
   const p={scene,cam,label,subtitle,pose:null};panels.push(p);return p;
  }
  const raw=panel('3D SOURCE','70 tracked landmarks / no retarget');
  const pt=(f,i)=>V().fromArray(clip.positions,f*210+i*3).multiplyScalar(.0001);
  const first=Array.from({length:70},(_,i)=>pt(0,i)),rawBox=new T.Box3().setFromPoints(first),rawHeight=rawBox.getSize(V()).y;
  if(!(rawHeight>.01))throw Error('Invalid source height');
  const originPt=first[9].clone().lerp(first[10],.5);const rawScale=2.25/rawHeight;
  const edges=[[69,0],[69,1],[69,2],[69,5],[69,6],[5,6],[5,9],[6,10],[9,10],[5,7],[7,62],[6,8],[8,41],[9,11],[11,13],[13,15],[13,17],[15,17],[10,12],[12,14],[14,18],[14,20],[18,20]];
  for(const wrist of [41,62])for(let k=0;k<5;k++){const base=wrist-20+k*4;edges.push([wrist,base+3],[base+3,base+2],[base+2,base+1],[base+1,base]);}
  const ball=new T.SphereGeometry(1,10,8),rod=new T.CylinderGeometry(1,1,1,8);
  const bodyMat=new T.MeshStandardMaterial({color:0x9ee6f5,roughness:.75}),handMat=new T.MeshStandardMaterial({color:0xffd6aa,roughness:.8});
  const joints=first.map((_,i)=>{const m=new T.Mesh(ball,i>=21&&i<=62?handMat:bodyMat);m.scale.setScalar(i>=21&&i<=62?.017:.042);raw.scene.add(m);return m;});
  const bones=edges.map(([a,b])=>{const m=new T.Mesh(rod,a>=21&&a<=62&&b>=21&&b<=62?handMat:bodyMat);raw.scene.add(m);return m;});
  const up=new T.Vector3(0,1,0);
  raw.pose=t=>{const f=Math.min(clip.count-1,Math.round(t*clip.fps)),ps=joints.map((m,i)=>{const p=pt(f,i).sub(new T.Vector3(originPt.x,rawBox.min.y,originPt.z)).multiplyScalar(rawScale);m.position.copy(p);return p;});edges.forEach(([a,b],i)=>{const d=ps[b].clone().sub(ps[a]),m=bones[i],r=a>=21&&a<=62&&b>=21&&b<=62?.011:.027;m.position.copy(ps[a]).lerp(ps[b],.5);m.scale.set(r,Math.max(.001,d.length()),r);if(d.lengthSq()>1e-10)m.quaternion.setFromUnitVectors(up,d.normalize());});};
  const front=first[15].z+first[18].z-first[17].z-first[20].z;
  if(front<0){raw.cam.position.z=-10;raw.cam.lookAt(0,1.45,0);}
  for(const [label,file] of [['LENI','Leni.zip'],['FELIX','Summer%20Fest_Felix.zip']]){
   const p=panel(label,'actual PMX / latest shared correction');
   const res=await fetch('/world/assets/character-test/'+file);if(!res.ok)throw Error('Missing '+label);
   const mesh=await loadOriginalPmx(T,await res.blob());mesh.updateMatrixWorld(true);
   const box=new T.Box3().setFromObject(mesh,true),size=box.getSize(V()),center=box.getCenter(V());
   if(!(size.y>.001))throw Error('Bad bounds '+label);
   const carrier=new T.Group();carrier.scale.setScalar(2.25/size.y);mesh.position.set(-center.x,-box.min.y,-center.z);mesh.frustumCulled=false;carrier.add(mesh);p.scene.add(carrier);p.scene.updateMatrixWorld(true);
   const {mapping}=resolveDanceSkeleton(mesh);const footDirection=['L','R'].reduce((n,s)=>n+(mapping['toe'+s]&&mapping['foot'+s]?mapping['toe'+s].getWorldPosition(V()).z-mapping['foot'+s].getWorldPosition(V()).z:0),0);
   if(footDirection<0){p.cam.position.z=-10;p.cam.lookAt(0,1.45,0);}
   const driver=bindHumanoidFirestarter(T,mesh,clip,carrier,{rootTravel:true});
   p.pose=t=>driver.apply(t);
  }
  const us=panel('USAGI','current default world rig / unchanged correction');
  const src=window.__fourFrontCapture;
  const rig=clone(src.rig);rig.position.set(0,0,0);rig.quaternion.identity();rig.scale.setScalar(1);
  const parent=new T.Group();parent.add(rig);us.scene.add(parent);parent.updateMatrixWorld(true);
  const limbs=src.limbs.map(l=>{const resolve=part=>{const group=rig.getObjectByName(part.group.name),skin=group?.getObjectByName(part.skin.name);if(!skin?.skeleton)throw Error('Missing actual Usagi limb '+part.group.name);return {group,skin,bones:skin.skeleton.bones};};return {side:l.side,arm:resolve(l.arm),leg:resolve(l.leg)};});
  const body=rig.getObjectByName(src.body.name);if(!body?.geometry)throw Error('Missing current Usagi body');
  const bounds=new T.Box3().setFromObject(rig,true),size=bounds.getSize(V());parent.scale.setScalar(2.25/Math.max(.01,size.y));rig.position.y=-bounds.min.y;parent.updateMatrixWorld(true);
  const usPose=bindLiveUsagiFirestarter(T,rig,limbs,clip,{body,heightAt:()=>0});us.pose=t=>usPose.apply(t);
  // Keep the source iframe alive; rendering uses its own WebGL context.
  window.renderFourFront=(frame)=>{
   const t=frame/30;
   panels.forEach((p,i)=>{p.pose(t);p.scene.updateMatrixWorld(true);const x=(i%2)*640,y=(1-Math.floor(i/2))*360;renderer.setViewport(x,y,640,360);renderer.setScissor(x,y,640,360);renderer.render(p.scene,p.cam);});
   ctx.drawImage(renderer.domElement,0,0);ctx.font='bold 20px sans-serif';ctx.textBaseline='top';
   panels.forEach((p,i)=>{const x=(i%2)*640,y=Math.floor(i/2)*360;ctx.fillStyle='#101723dd';ctx.fillRect(x,y,640,48);ctx.fillStyle='#fff';ctx.font='bold 20px sans-serif';ctx.fillText(p.label,x+13,y+7);ctx.font='12px sans-serif';ctx.fillStyle='#b5c9db';ctx.fillText(p.subtitle,x+13,y+29);ctx.fillStyle='#fff';ctx.font='14px monospace';ctx.textAlign='right';ctx.fillText(t.toFixed(2)+' s',x+625,y+16);ctx.textAlign='left';});
   ctx.fillStyle='#708195';ctx.fillRect(639,0,2,720);ctx.fillRect(0,359,1280,2);
   return output.toDataURL('image/jpeg',.91).split(',')[1];
  };
  return {frames:Math.round(clip.count/clip.fps*30),sourceFrames:clip.count,sourceFPS:clip.fps,labels:panels.map(p=>p.label)};
 });
 console.log(JSON.stringify(info));
 for(let i=0;i<info.frames;i++){
  const data=await world.evaluate(i=>window.renderFourFront(i),i);
  await fs.writeFile('four-front-frames/'+String(i).padStart(5,'0')+'.jpg',Buffer.from(data,'base64'));
  if(i%60===0){console.log('Rendered '+i+'/'+info.frames);if(i===0)await fs.copyFile('four-front-frames/00000.jpg','four-front-evidence/first-frame.jpg');}
 }
 await fs.writeFile('four-front-evidence/report.json',JSON.stringify({...info,errors},null,2));
}catch(e){await fs.writeFile('four-front-evidence/error.json',JSON.stringify({error:String(e).slice(0,1500),stack:String(e.stack).slice(0,3000),errors},null,2));throw e;}finally{await browser.close();}
