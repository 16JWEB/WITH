import {buildStarlightCanals} from './starlight-canal.mjs?v=13-string-halo-camera';
import {ADMIN_WINTER_DISTRICTS} from './christmas-layout-release.js?v=17-shared-canal';
const HOUSE=ADMIN_WINTER_DISTRICTS.find(p=>p.id==='east-south');
const FRAME_DEPTH=.18,FRAME_BORDER=.115,EXTERIOR_HALF_WIDTH=3.35,EXTERIOR_FACADE_OFFSET=2.8;
const finite=x=>Number.isFinite(x);
export function exteriorWindowAnchor({wall,offset,roomHalf,centerY}){
 if(wall!=='south'||![offset,roomHalf,centerY].every(finite)||roomHalf<4||Math.abs(offset)>roomHalf||!HOUSE)return null;
 const face=HOUSE.facingZ??1;
 return {x:HOUSE.x+face*offset/roomHalf*EXTERIOR_HALF_WIDTH,y:centerY,z:HOUSE.z+face*EXTERIOR_FACADE_OFFSET,face};
}
export function buildHousingViewWindow(T,{offset,roomHalf,width=2.4,height=1.8,centerY=2.45}){
 const wall='south';
 if(!exteriorWindowAnchor({wall,offset,roomHalf,centerY})||![width,height].every(v=>finite(v)&&v>0))return null;
 const root=new T.Group();
 root.name='Placed canal-view glass window';root.position.set(offset,centerY,roomHalf-.117);root.rotation.y=Math.PI;
 const pane=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color:0x597d9b}));
 pane.name='Canal exterior live glass';pane.position.z=.005;root.add(pane);
 const shade=new T.MeshStandardMaterial({color:0x624833,roughness:.68});
 const cream=new T.MeshStandardMaterial({color:0xbda57e,roughness:.48});
 const box=new T.BoxGeometry(1,1,1);
 function rail(name,x,y,z,w,h,d,material){
  const m=new T.Mesh(box,material);m.name=name;m.position.set(x,y,z);m.scale.set(w,h,d);root.add(m);return m;
 }
 for(const side of [-1,1]){
  rail('Window frame',side*(width/2+FRAME_BORDER/2),0,.03,FRAME_BORDER,height+2*FRAME_BORDER,FRAME_DEPTH,shade);
  rail('Window frame',0,side*(height/2+FRAME_BORDER/2),.03,width,FRAME_BORDER,FRAME_DEPTH,shade);
  rail('Window beading',side*(width/2+.03),0,.129,.027,height+.125,.028,cream);
  rail('Window beading',0,side*(height/2+.03),.129,width,.027,.028,cream);
 }
 rail('Thin central bronze mullion',0,0,.06,.048,height,.068,cream);
 rail('Window sill',0,-height/2-.13,.1,width+.28,.073,.36,cream);
 // Fine translucent window glint leaves the actual live exterior visible.
 const glint=new T.Mesh(new T.PlaneGeometry(width*.057,height*.87),new T.MeshBasicMaterial({color:0xc1edff,transparent:true,opacity:.115,depthWrite:false,toneMapped:false}));
 glint.position.set(width*.29,0,.016);glint.rotation.z=-.19;root.add(glint);
 return {root,pane,wall,offset,roomHalf,width,height,centerY};
}
export function disposeHousingViewWindow(spec){
 if(!spec?.root)return;
 const geometries=new Set(),materials=new Set();
 spec.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
 spec.root.removeFromParent();
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
function exteriorScene(T,compact){
 const scene=new T.Scene();
 scene.background=new T.Color(0x172c4c);scene.fog=new T.FogExp2(0x213a5d,.022);
 const winterSnow=new T.Mesh(new T.PlaneGeometry(156,108),new T.MeshStandardMaterial({color:0xe3eef5,roughness:.94}));
 winterSnow.rotation.x=-Math.PI/2;winterSnow.position.set(HOUSE.x,-.022,HOUSE.z-18);
 scene.add(winterSnow);
 const canal=buildStarlightCanals(T,{compact:true});scene.add(canal.root);
 const sky=new T.HemisphereLight(0xb5d1ff,0x67738f,1.4);
 const light=new T.DirectionalLight(0xbcd7ff,1.15);
 light.position.set(HOUSE.x-10,25,HOUSE.z-38);
 light.target.position.set(HOUSE.x,0,HOUSE.z-10);
 scene.add(sky,light,light.target);
 return {scene,canal};
}
function disposeScene(scene){
 const g=new Set(),m=new Set(),tx=new Set();
 scene.traverse(o=>{
  if(o.geometry)g.add(o.geometry);
  for(const material of (Array.isArray(o.material)?o.material:[o.material])){
   if(!material)continue;m.add(material);
   for(const v of Object.values(material))if(v?.isTexture)tx.add(v);
  }
 });
 tx.forEach(t=>t.dispose());m.forEach(v=>v.dispose());g.forEach(v=>v.dispose());
 scene.clear();
}
// Maintains one render target per room, not a second renderer or canvas.
export function createHousingExteriorView(T,{renderer,camera,compact=false,isVisible=()=>true}){
 let spec=null,target=null,outside=null,last=-Infinity,dead=false,renders=0;
 const view=new T.PerspectiveCamera(55,1,.05,72),frustum=new T.Frustum();
 const center=new T.Vector3(),eyeDelta=new T.Vector3(),vRight=new T.Vector3(),vInside=new T.Vector3();
 const proj=new T.Matrix4(),targetPoint=new T.Vector3(),viewport=new T.Vector4(),scissor=new T.Vector4();
 function clearTexture(){
  if(spec?.pane?.material?.map===target?.texture&&target){
   spec.pane.material.map=null;spec.pane.material.color.setHex(0x597d9b);spec.pane.material.needsUpdate=true;
  }
 }
 function setWindow(next){
  if(dead)return;
  if(spec===next)return;
  clearTexture();spec=next??null;last=-Infinity;
 }
 function ready(s){
  if(!outside)outside=exteriorScene(T,compact);
  const w=compact?224:416,h=Math.max(64,Math.round(w*s.height/s.width));
  if(!target)target=new T.WebGLRenderTarget(w,h,{depthBuffer:true,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  else if(target.width!==w||target.height!==h)target.setSize(w,h);
 }
 function update(now){
  if(dead||!spec?.pane||!spec.pane.parent||!finite(now)||now-last<(compact?240:110)||!isVisible())return false;
  if(renderer.getContext()?.isContextLost?.())return false;
  const anchor=exteriorWindowAnchor(spec);if(!anchor)return false;
  const pane=spec.pane;pane.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
  center.setFromMatrixPosition(pane.matrixWorld);
  vRight.setFromMatrixColumn(pane.matrixWorld,0).normalize();
  vInside.setFromMatrixColumn(pane.matrixWorld,2).normalize();
  camera.getWorldPosition(eyeDelta).sub(center);
  const dist=eyeDelta.dot(vInside);
  if(dist<.09||eyeDelta.lengthSq()>28**2)return false;
  proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(proj);
  if(!frustum.intersectsObject(pane))return false;
  last=now;
  // Compress the oversized interior to its small outdoor shell while retaining
  // true off-axis parallax through the matching window aperture.
  const squeeze=Math.min(1,4.25/dist),depth=dist*squeeze,x=eyeDelta.dot(vRight)*squeeze,y=eyeDelta.y*squeeze;
  const near=Math.max(.055,depth-.025),m=near/depth;
  view.position.set(anchor.x-anchor.face*x,anchor.y+y,anchor.z-anchor.face*depth);
  targetPoint.copy(view.position);targetPoint.z+=anchor.face;
  view.lookAt(targetPoint);
  view.projectionMatrix.makePerspective((-spec.width/2-x)*m,(spec.width/2-x)*m,(spec.height/2-y)*m,(-spec.height/2-y)*m,near,76);
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
  ready(spec);
  outside.canal.update(now/1000,view.position);
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  renderer.getViewport(viewport);renderer.getScissor(scissor);
  const scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear,xr=renderer.xr.enabled,shadow=renderer.shadowMap.enabled;
  try{
   renderer.xr.enabled=false;renderer.shadowMap.enabled=false;renderer.autoClear=true;
   renderer.setRenderTarget(target);renderer.setScissorTest(false);
   renderer.render(outside.scene,view);
  }finally{
   renderer.setRenderTarget(previous,face,level);
   renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
   renderer.autoClear=autoClear;renderer.shadowMap.enabled=shadow;renderer.xr.enabled=xr;
  }
  if(spec.pane.material.map!==target.texture){
   spec.pane.material.map=target.texture;spec.pane.material.color.setHex(0xffffff);spec.pane.material.needsUpdate=true;
  }
  renders++;
  return true;
 }
 function dispose(){
  if(dead)return;clearTexture();target?.dispose();if(outside)disposeScene(outside.scene);
  spec=target=outside=null;dead=true;
 }
 return {setWindow,update,dispose,get renders(){return renders;}};
}
