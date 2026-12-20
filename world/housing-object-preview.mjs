import {buildHousingCeilingLight} from './housing-ceiling-light-assets.mjs?v=1';
import {buildHousingFurniture} from './housing-furniture.mjs?v=1';
import {buildCottageRoom} from './cottage-room.js?v=8-finish-surfaces';
import {createHousingFinishController} from './housing-finishes.mjs?v=1';
export function paintHousingObjectScene(T,renderer,scene,camera,canvas){
 const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d');if(!w||!h||!ctx||renderer.getContext()?.isContextLost?.())return false;
 const target=new T.WebGLRenderTarget(w,h,{generateMipmaps:false}),last=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
 const vp=renderer.getViewport(new T.Vector4()),sc=renderer.getScissor(new T.Vector4()),st=renderer.getScissorTest(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.enabled,clear=renderer.autoClear;
 try{
  renderer.xr.enabled=false;renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.render(scene,camera);
  const bytes=new Uint8Array(w*h*4),image=ctx.createImageData(w,h);renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
  for(let y=0;y<h;y++)image.data.set(bytes.subarray((h-y-1)*w*4,(h-y)*w*4),y*w*4);
  ctx.putImageData(image,0,0);return true;
 }finally{
  renderer.setRenderTarget(last,face,level);renderer.setViewport(vp);renderer.setScissor(sc);renderer.setScissorTest(st);renderer.xr.enabled=xr;renderer.shadowMap.enabled=shadow;renderer.autoClear=clear;target.dispose();
 }
}
export function paintHousingFinishPreview(T,renderer,category,id,canvas){
 const poses={floor:[[2,5.1,-6.2],[-4,0,-10.2]],wall:[[1,5.2,-4],[-7,4,-11.85]],ceiling:[[.6,6.3,-6],[-4.6,11.9,-9.1]]};if(!Object.hasOwn(poses,category))return false;
 const scene=new T.Scene(),room=buildCottageRoom(T,{houseId:'east-south'}),cam=new T.PerspectiveCamera(47,canvas.width/canvas.height,.07,60);
 const [from,to]=poses[category];cam.position.set(...from);cam.lookAt(...to);
 const light=new T.DirectionalLight(0xfff1d7,2.4);light.position.set(0,5,2);scene.add(room.root,new T.HemisphereLight(0xfff0d2,0xbacbde,2.6),light);
 const finish=createHousingFinishController(T,room);
 try{finish.apply({[category]:id});return paintHousingObjectScene(T,renderer,scene,cam,canvas);}
 finally{finish.dispose();const geo=new Set(),mat=new Set();room.root.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)mat.add(o.material);if(o.isInstancedMesh)o.dispose();});geo.forEach(o=>o.dispose());mat.forEach(o=>o.dispose());}
}
export function paintHousingFurniturePreview(T,renderer,id,canvas){
 const asset=buildHousingFurniture(T,id,{preview:true,compact:true});if(!asset)return false;
 const scene=new T.Scene();scene.background=new T.Color(0x2e3c47);
 const item=asset.item;if(item.mount==='wall')asset.root.position.y=item.mountHeight;
 const floorG=new T.PlaneGeometry(12,12),floorM=new T.MeshStandardMaterial({color:0x9d775b}),floor=new T.Mesh(floorG,floorM);
 floor.rotation.x=-Math.PI/2;floor.position.y=-.02;
 scene.add(floor,asset.root,new T.HemisphereLight(0xfff0d1,0xa4b7c9,2.25));
 const light=new T.DirectionalLight(0xffe0bc,2.4);light.position.set(3,7,5);scene.add(light);
 const cam=new T.PerspectiveCamera(39,canvas.width/canvas.height,.1,30);
 const focus=Math.max(.16,item.height*.5),distance=Math.max(4.1,item.width*1.8,item.height*1.8);
 cam.position.set(distance*.55,focus+(id==='oval-rug'?distance*.85:distance*.27),distance);cam.lookAt(0,focus,0);
 try{return paintHousingObjectScene(T,renderer,scene,cam,canvas);}finally{asset.dispose();floorG.dispose();floorM.dispose();}
}
export function paintHousingCeilingPreview(T,renderer,id,canvas){
 const asset=buildHousingCeilingLight(T,id,{preview:true,compact:true});if(!asset)return false;
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,canvas.width/canvas.height,.05,18);
 scene.background=new T.Color(0x2b303b);cam.position.set(1.49,-1.22,2.24);cam.lookAt(0,-.50,0);
 const key=new T.DirectionalLight(0xffe4b4,2.4);key.position.set(1,1.5,3);
 scene.add(asset.root,key,new T.HemisphereLight(0xffedc9,0xc1c9d8,2.0));
 try{return paintHousingObjectScene(T,renderer,scene,cam,canvas);}finally{asset.dispose();}
}
