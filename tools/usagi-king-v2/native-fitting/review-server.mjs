import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,sep} from 'node:path';

const [workspace,output]=process.argv.slice(2).map(p=>resolve(p));
const mimes={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.glb':'model/gltf-binary','.mp3':'audio/mpeg'};
const hook=`
 window.nativeFashionReview = {
  async capture(){
   if(!hasAdminAccess() || !restRig) throw Error('No native rig');
   const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
   const model=cloneSkeleton(restRig);
   model.position.set(0,0,0);model.quaternion.identity();model.updateMatrixWorld(true);
   const parts=[];
   model.traverse(o=>{
    if(!o.isMesh&&!o.isBone) return;
    const row={name:o.name,parent:o.parent?.name,matrix:o.matrixWorld.toArray(),type:o.type};
    if(o.isMesh){
     const v=new T.Vector3(), points=[];
     for(let i=0;i<o.geometry.attributes.position.count;i++) points.push(...o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).toArray());
     row.bounds=new T.Box3().setFromArray(points);
    }
    parts.push(row);
   });
   const sections=Array.from({length:180},(_,i)=>{
    const y=.024+i*.015;
    return [y,Array.from({length:120},(_,j)=>bodySurface(y,j*Math.PI/60,layeredR(y),layeredD(y),true,false))];
   });
   const buffer=await new GLTFExporter().parseAsync(model,{binary:true});
   return {blob:URL.createObjectURL(new Blob([buffer])),metadata:{appearanceMode,parts,sections}};
  },
  async wear(){
   if(!hasAdminAccess() || !restRig) throw Error('No native rig');
   const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
   const {attachNativeFashion}=await import('/review/attach-native-fashion.mjs');
   const {scene:outfit}=await new GLTFLoader().loadAsync('/review/royal-v2-outfit.glb');
   const data=await (await fetch('/review/native-usagi.json')).json();
   this.freeze=true;
   this.fit?.detach();
   const royal=await import("./royal-costume-admin.mjs?v=18");
   this.fit=attachNativeFashion(T,outfit,rig,data,royal);
   return this.fit.names;
  },
  shot(angle=0, fan=false, timing=1.22){
   player.position.x -= 9.50;
   player.updateMatrixWorld(true);
   const center=rig.localToWorld(new T.Vector3(0,1.47,0));
   const cam=new T.PerspectiveCamera(31,1.04,.06,60);
   cam.position.copy(rig.localToWorld(new T.Vector3(7*Math.sin(angle),2.16,7*Math.cos(angle))));
   cam.lookAt(center);
   const pose=fan&&this.fit ? this.fit.openFan(timing) : null;
   if(!fan) this.fit?.hideFan();
   const size=renderer.getSize(new T.Vector2()); const pr=renderer.getPixelRatio();
   renderer.setPixelRatio(1);renderer.setSize(1040,1000,false);
   renderer.render(scene,cam); const image=renderer.domElement.toDataURL('image/png');
   this.stats={pose,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
   renderer.setPixelRatio(pr);renderer.setSize(size.x,size.y,false);
   player.position.x += 9.50;
   player.updateMatrixWorld(true);
   return image;
  }
 };
\n`;
http.createServer(async(req,res)=>{
 try{
  const route=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(route==='/fixture'){
   res.setHeader('Content-Type','text/html; charset=utf-8');
   return res.end('<!doctype html><meta charset="utf-8"><script>window.withWorldAccess=w=>w===document.querySelector("iframe").contentWindow;</script><iframe style="width:97vw;height:94vh;border:0" src="/world/index.html?admin=1&amp;map=meadow"></iframe>');
  }
  const isReview=route.startsWith('/review/');
  const base=isReview?output:workspace;
  const path=resolve(base,'.'+(isReview?route.slice('/review'.length):route));
  if(!path.startsWith(base+sep)) {res.writeHead(403);return res.end();}
  let contents=await readFile(path);
  if(route==='/world/index.html'){
   const original=contents.toString('utf8');
   const marker='// Use stable CSS viewport heights;';
   if(!original.includes(marker)) throw Error('Native export insertion point missing');
   contents=original.replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/build/','/review/vendor/')
    .replaceAll('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','/review/vendor/')
    .replace(marker,hook+marker)
    .replace('requestAnimationFrame(frame)}', 'if(!window.nativeFashionReview?.freeze)requestAnimationFrame(frame)}');
  }
  res.setHeader('Content-Type',mimes[extname(path)]||'application/octet-stream');
  res.end(contents);
 }catch(e){res.writeHead(e.code==='ENOENT'?404:500);res.end(e.code==='ENOENT'?'Missing local file':String(e));}
}).listen(8773,'127.0.0.1',()=>console.log('Local review listening at 127.0.0.1:8773'));
