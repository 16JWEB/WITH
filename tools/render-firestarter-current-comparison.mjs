// Render the current release, not the historical admin animation fixtures.
// Capture the actual live world rig through a test-only HTTP route, then clone it
// into a detached review scene. Nothing is exposed by the deployed application.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const origin='http://127.0.0.1:8765',out='firestarter-evidence/comparison';
await fs.mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
const moduleSource=await fs.readFile('world/firestarter-motion.mjs','utf8');
const signature='export function createFirestarterWorldController(';
assert(moduleSource.includes(signature));
await page.route(origin+'/world/firestarter-motion.mjs',r=>r.fulfill({contentType:'application/javascript',body:moduleSource.replace(signature,'function originalWorldController(')+
 '\nexport function createFirestarterWorldController(T,options){globalThis.__firestarterReview={T,options};return originalWorldController(T,options);}\n'}));
await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{
 const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];if(!rel||rel.includes('..'))return r.abort();
 try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await r.abort();}
});
await page.route(origin+'/__firestarter_review__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;document.getElementById("world").src="/world/?admin=1&map=meadow&ui=2";</script>'}));
let report={ok:false};
try{
 await page.goto(origin+'/__firestarter_review__');
 const locator=page.frameLocator('#world');await locator.locator('#loading').waitFor({state:'hidden',timeout:120000});
 const frame=page.frames().find(f=>f.url().includes('/world/?'));assert(frame,'Actual world frame missing');
 await frame.waitForFunction(()=>!!globalThis.__firestarterReview,{timeout:120000});
 const info=await frame.evaluate(async()=>{
  const {T,options}=globalThis.__firestarterReview;
  const {clone}=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/SkeletonUtils.js');
  const {bindLiveUsagiFirestarter,bindHumanoidFirestarter,FIRESTARTER_DURATION}=await import('/world/firestarter-motion.mjs');
  const {loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs');
  const {resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
  const clip=options.clip;
  if(clip.count!==962||clip.fps!==60)throw Error('Unexpected release');
  if(options.body.name!=='Sculpted seamless head and body')throw Error('Not actual world model');
  function usagi(latest){
   const model=clone(options.rig);model.position.set(0,0,0);model.quaternion.identity();
   model.traverse(n=>{if(n.isSkinnedMesh)n.geometry=n.geometry.clone();});
   const floor=new T.Group();floor.add(model);floor.updateMatrixWorld(true);
   const limbs=options.limbs.map(l=>({side:l.side,...Object.fromEntries(['arm','leg'].map(kind=>{
    const group=model.getObjectByName(l[kind].group.name),skin=group.getObjectByName(l[kind].skin.name);
    return [kind,{group,skin,bones:skin.skeleton.bones.slice(0,3)}];
   }))}));
   const body=model.getObjectByName(options.body.name);
   const controller=bindLiveUsagiFirestarter(T,model,limbs,clip,{body,heightAt:()=>0,clearance:latest,continuity:latest,contactRefinement:latest});
   return {model:floor,controller,body,limbs,front:1};
  }
  const original=usagi(false),latest=usagi(true);
  async function native(file){
   const response=await fetch('/world/assets/character-test/'+file);if(!response.ok)throw Error('Native model unavailable '+file);
   const mesh=await loadOriginalPmx(T,await response.blob()),floor=new T.Group();floor.add(mesh);floor.scale.setScalar(.14);floor.updateMatrixWorld(true);
   const {mapping:m}=resolveDanceSkeleton(mesh),front=['L','R'].reduce((n,s)=>n+(m['toe'+s]&&m['foot'+s]?m['toe'+s].getWorldPosition(new T.Vector3()).z-m['foot'+s].getWorldPosition(new T.Vector3()).z:0),0)<0?-1:1;
   const controller=bindHumanoidFirestarter(T,mesh,clip,floor,{rootTravel:true});
   return {model:floor,controller,front};
  }
  const leni=await native('Leni.zip'),felix=await native('Summer%20Fest_Felix.zip');
  const points=new Float32Array(70*3),pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(points,3));
  const skeleton=new T.Group();skeleton.add(new T.Points(pg,new T.PointsMaterial({color:0xf1c876,size:.025})));
  const edges=[[5,6],[5,7],[7,62],[6,8],[8,41],[5,9],[6,10],[9,10],[9,11],[11,13],[13,15],[10,12],[12,14],[14,18],[0,69],[69,5],[69,6]];
  for(const wrist of [41,62])for(let d=0;d<5;d++){const b=wrist-20+d*4+3;edges.push([wrist,b],[b,b-1],[b-1,b-2],[b-2,b-3]);}
  const lg=new T.BufferGeometry(),lines=new Float32Array(edges.length*6);lg.setAttribute('position',new T.BufferAttribute(lines,3));
  skeleton.add(new T.LineSegments(lg,new T.LineBasicMaterial({color:0xe7edf9})));
  const sourceBox=new T.Box3();for(let i=0;i<clip.positions.length;i+=3)sourceBox.expandByPoint(new T.Vector3().fromArray(clip.positions,i).multiplyScalar(.0001));
  function sourceApply(t){const f=Math.min(clip.count-1,Math.max(0,Math.round(t*clip.fps))),offset=f*210;
   for(let i=0;i<points.length;i++)points[i]=clip.positions[offset+i]*.0001;
   edges.forEach(([a,b],i)=>{lines.set(points.subarray(a*3,a*3+3),i*6);lines.set(points.subarray(b*3,b*3+3),i*6+3);});
   pg.attributes.position.needsUpdate=lg.attributes.position.needsUpdate=true;pg.computeBoundingSphere();lg.computeBoundingSphere();
  }
  sourceApply(0);
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(640,360,false);
  const canvas=document.createElement('canvas');canvas.width=1280;canvas.height=720;const ctx=canvas.getContext('2d');
  function panel(model,apply,front,title,bounds=null){
   const scene=new T.Scene();scene.background=new T.Color(0x202936);scene.add(model);scene.add(new T.HemisphereLight(0xffffff,0x657289,2));
   const light=new T.DirectionalLight(0xffffff,2.4);light.position.set(3,5,5*front);scene.add(light);
   model.updateMatrixWorld(true);
   const box=bounds??new T.Box3().setFromObject(model,true),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
   const half=Math.max(size.y*.74,size.x*.58, .35);
   const camera=new T.OrthographicCamera(-half*16/9,half*16/9,half,-half,.01,100);
   camera.position.set(center.x,center.y,center.z+front*Math.max(5,half*5));camera.lookAt(center);
   return {scene,camera,apply,title};
  }
  const panels=[panel(skeleton,sourceApply,1,'Source: extracted 70 joints',sourceBox),panel(leni.model,t=>leni.controller.apply(t),leni.front,'Leni: current release'),panel(felix.model,t=>felix.controller.apply(t),felix.front,'Felix: current release'),panel(latest.model,t=>latest.controller.apply(t),latest.front,'Usagi: common correction')];
  const old=panel(original.model,t=>original.controller.apply(t),1,'Usagi: before correction');
  function render(t,before=false){
   const list=before?[old,panels[3]]:panels;
   ctx.fillStyle='#202936';ctx.fillRect(0,0,1280,720);
   list.forEach((p,i)=>{p.apply(t);renderer.render(p.scene,p.camera);const x=i%2*640,y=Math.floor(i/2)*360;ctx.drawImage(renderer.domElement,x,y);ctx.fillStyle='rgba(0,0,0,.6)';ctx.fillRect(x,y,640,30);ctx.fillStyle='#ffffff';ctx.font='16px sans-serif';ctx.fillText(p.title+' | '+t.toFixed(2)+'s',x+12,y+21);});
   return canvas.toDataURL('image/png').split(',')[1];
  }
  globalThis.__renderFirestarter=render;
  return {frames:clip.count,fps:clip.fps,duration:FIRESTARTER_DURATION,bodyVertices:options.body.geometry.attributes.position.count,actualLimbs:options.limbs.length,roll:latest.controller.palmRollStats,body:latest.controller.bodyContinuityStats};
 });
 report={...report,info};
 const captures=[0,1.1,5.25,7.18,7.9,9,12.45,14.65,15.95];
 const checks=[];
 for(const t of captures){
  const png=await frame.evaluate(t=>globalThis.__renderFirestarter(t),t);assert(png.length>1000);await fs.writeFile(out+'/four-'+t.toFixed(2)+'.png',Buffer.from(png,'base64'));checks.push(png.slice(-256));
  const beforeAfter=await frame.evaluate(t=>globalThis.__renderFirestarter(t,true),t);await fs.writeFile(out+'/usagi-'+t.toFixed(2)+'.png',Buffer.from(beforeAfter,'base64'));
 }
 // Capture the full sequence at the requested fixed 30 FPS and join the existing release audio.
 const frameDir=out+'/frames';await fs.mkdir(frameDir,{recursive:true});
 for(let i=0;i<Math.floor(info.duration*30);i++){
  const png=await frame.evaluate(t=>globalThis.__renderFirestarter(t),i/30);
  await fs.writeFile(frameDir+'/'+String(i).padStart(4,'0')+'.png',Buffer.from(png,'base64'));
 }
 const ff=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-framerate','30','-i',frameDir+'/%04d.png','-i','world/assets/firestarter/FIRESTARTER_reextract_20261212.m4a','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest','-movflags','+faststart',out+'/firestarter-4way.mp4'],{encoding:'utf8'});
 assert.equal(ff.status,0,ff.stderr||String(ff.error));await fs.rm(frameDir,{recursive:true,force:true});
 assert((await fs.stat(out+'/firestarter-4way.mp4')).size>10000,'Video missing');
 assert.deepEqual(errors,[]);
 report={...report,ok:true,captures:captures.length,videoFrames:Math.floor(info.duration*30)};
}catch(e){report={...report,error:String(e),stack:e.stack,errors};}
finally{await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));await browser.close();}
console.log(JSON.stringify(report));assert(report.ok,JSON.stringify(report));
