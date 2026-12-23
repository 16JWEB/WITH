import {housingWindowDimensions} from './housing-window-products.mjs?v=full-wall-1';
import {buildStarlightCanals} from './starlight-canal.mjs?v=14-house-swap';
import {ADMIN_WINTER_DISTRICTS,expansionLayout,winterLayout,STREET_ORB_HEIGHT,buildWinterWindowLandmarks} from './christmas-layout-release.js?v=19-window-landmarks';
const HOUSE=ADMIN_WINTER_DISTRICTS.find(p=>p.id==='east-south');
const FRAME_DEPTH=.18,FRAME_BORDER=.115,EXTERIOR_FAR=104;
const finite=x=>Number.isFinite(x);
// House local +Z is its front. The exterior lot determines its world direction;
// moving the home does not change stored interior wall or offset.
const WALLS=new Map([
 ['south',{x:0,z:1,yaw:Math.PI,span:3.35,facade:2.8}],
 ['north',{x:0,z:-1,yaw:0,span:3.35,facade:2.8}],
 ['east',{x:1,z:0,yaw:-Math.PI/2,span:2.8,facade:3.38}],
 ['west',{x:-1,z:0,yaw:Math.PI/2,span:2.8,facade:3.38}],
]);
export function exteriorWindowAnchor({wall='south',offset,roomHalf,centerY,floorLevel=1,fullWall=false}){
 const side=WALLS.get(wall);
 if(!side||![offset,roomHalf,centerY].every(finite)||roomHalf<4||Math.abs(offset)>roomHalf||!HOUSE)return null;
 const face=HOUSE.facingZ??1,dx=side.x*face,dz=side.z*face,along=face*offset/roomHalf*side.span;
 return {x:HOUSE.x+dx*side.facade+(side.z?along:0),y:(fullWall?1.55:centerY)+(floorLevel===2?3.1:0),z:HOUSE.z+dz*side.facade+(side.x?along:0),face,dx,dz};
}
export function buildHousingViewWindow(T,{wall='south',offset,roomHalf,width=2.4,height=1.8,centerY=2.45,floorLevel=1,fullWall=false,roomHeight=12}){
 if(fullWall){const d=housingWindowDimensions({shellHalf:roomHalf,shellHeight:roomHeight},{fullWall:true});if(!d||offset!==0)return null;({width,height,centerY}=d);}
 if(!exteriorWindowAnchor({wall,offset,roomHalf,centerY,floorLevel,fullWall})||![width,height].every(v=>finite(v)&&v>0))return null;
 const root=new T.Group(),side=WALLS.get(wall),depth=roomHalf-.117;
 root.name='Placed exterior-view glass window';
 root.position.set(side.x?side.x*depth:offset,centerY,side.z?side.z*depth:offset);root.rotation.y=side.yaw;
 const pane=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color:0x597d9b}));
 pane.name='Live exterior glass';pane.position.z=.005;root.add(pane);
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
 // The 5.4 x 3 large picture window is one uninterrupted pane. Small and medium retain their mullion.
 if(!fullWall&&!(width===5.4&&height===3))rail('Thin central bronze mullion',0,0,.06,.048,height,.068,cream);
 if(!fullWall)rail('Window sill',0,-height/2-.13,.1,width+.28,.073,.36,cream);
 // Fine translucent window glint leaves the actual live exterior visible.
 const glint=new T.Mesh(new T.PlaneGeometry(width*.057,height*.87),new T.MeshBasicMaterial({color:0xc1edff,transparent:true,opacity:.115,depthWrite:false,toneMapped:false}));
 glint.position.set(width*.29,0,.016);glint.rotation.z=-.19;root.add(glint);
 return {root,pane,wall,offset,roomHalf,width,height,centerY,floorLevel,fullWall};
}
// Keep collision/camera boundaries and exit interaction intact; only the selected
// wall's opaque interior meshes are hidden. Door and other finishes are untouched.
export function setHousingGlassWallVisible(room,wall,installed){
 for(const part of room?.wallSurfaceParts?.[wall]??[])part.visible=!installed;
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
 scene.background=new T.Color(0x172c4c);scene.fog=new T.Fog(0x213a5d,52,110);
 // Deliberately omit the owning cottage: its wall would cover this aperture.
 // Keep actual neighboring canal meshes and winter-layout geometry; no skybox
 // photo, imaginary buildings, avatars, or second full-world simulation.
 const layout=expansionLayout(true);
 const standard=color=>new T.MeshStandardMaterial({color,roughness:.94});
 const snow=standard(0xe3eef5),road=standard(0xaeb5bf),border=standard(0x858d9d);
 function ground(w,d,mat,x,z,y){
  const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);
  mesh.rotation.x=-Math.PI/2;mesh.position.set(x,y,z);scene.add(mesh);return mesh;
 }
 ground(layout.limit*2,layout.limit*2,snow,0,0,-.022);
 for(const p of layout.roads){
  const distance=Math.hypot(Math.max(0,Math.abs(p.x-HOUSE.x)-p.w/2),Math.max(0,Math.abs(p.z-HOUSE.z)-p.d/2));
  if(distance>70)continue;
  ground(p.w+(p.axis==='z'?.6:.35),p.d+(p.axis==='x'?.6:.35),border,p.x,p.z,.005+(p.axis==='x'?.0008:0));
  ground(p.w,p.d,road,p.x,p.z,.016+(p.axis==='x'?.001:0));
 }
 const terrain=new T.SphereGeometry(1,9,6),stone=standard(0xa4b0bf),drift=standard(0xf3f8ff);
 for(const [features,mat,base] of [[layout.rocks,stone,.055],[layout.banks,drift,-.015]]){
  const nearby=features.filter(p=>Math.hypot(p.x-HOUSE.x,p.z-HOUSE.z)<60);
  if(!nearby.length)continue;
  const mesh=new T.InstancedMesh(terrain,mat,nearby.length),dummy=new T.Object3D();
  nearby.forEach((p,i)=>{
   dummy.position.set(p.x,base,p.z);dummy.scale.set(p.r,p.h,p.r*.81);dummy.rotation.y=i*.55;
   dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  });
  scene.add(mesh);
 }
 // Winter's actual roadside orb locations, represented by low-poly emissive
 // shells here (no additional shadowed lights in the window pass).
 const glow=new T.MeshBasicMaterial({color:0xffd497,toneMapped:false});
 for(const p of winterLayout().lamps.filter(p=>Math.hypot(p.x-HOUSE.x,p.z-HOUSE.z)<64)){
  const orb=new T.Mesh(terrain,glow);
  orb.position.set(p.x,STREET_ORB_HEIGHT,p.z);orb.scale.setScalar(.15);scene.add(orb);
 }
 const canal=buildStarlightCanals(T,{compact:true});scene.add(canal.root,buildWinterWindowLandmarks(T));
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
// Visible panes share the generated exterior; each aperture retains its own texture.
const viewScenes=new WeakMap();
function acquireExterior(T,renderer,compact){
 let variants=viewScenes.get(renderer);
 if(!variants)viewScenes.set(renderer,variants=new Map());
 let entry=variants.get(compact);
 if(!entry)variants.set(compact,entry={data:exteriorScene(T,compact),refs:0});
 entry.refs++;
 return {data:entry.data,release(){
  if(--entry.refs===0){variants.delete(compact);disposeScene(entry.data.scene);}
 }};
}

export function createHousingExteriorView(T,{renderer,camera,compact=false,isVisible=()=>true}){
 let spec=null,target=null,outside=null,last=-Infinity,dead=false,renders=0;
 const view=new T.PerspectiveCamera(55,1,.05,EXTERIOR_FAR),frustum=new T.Frustum();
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
  if(!outside)outside=acquireExterior(T,renderer,compact);
  const w=s.fullWall?(compact?512:1024):(compact?224:416),h=Math.max(64,Math.round(w*s.height/s.width));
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
  if(dist<.09||eyeDelta.lengthSq()>(spec.fullWall?Math.max(28,spec.roomHalf*2.1):28)**2)return false;
  proj.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(proj);
  if(!frustum.intersectsObject(pane))return false;
  last=now;
  // Compress the oversized interior to its small outdoor shell while retaining
  // true off-axis parallax through the matching window aperture.
  const apertureWidth=spec.fullWall?WALLS.get(spec.wall).span*2:spec.width,apertureHeight=spec.fullWall?3.1:spec.height;
  const sx=apertureWidth/spec.width,sy=apertureHeight/spec.height;
  const squeeze=Math.min(sx,4.25/dist),depth=dist*squeeze,x=eyeDelta.dot(vRight)*squeeze,y=eyeDelta.y*Math.min(sy,squeeze);
  const near=Math.max(.055,depth-.025),m=near/depth;
  view.position.set(anchor.x-anchor.dz*x-anchor.dx*depth,anchor.y+y,anchor.z+anchor.dx*x-anchor.dz*depth);
  targetPoint.copy(view.position);targetPoint.x+=anchor.dx;targetPoint.z+=anchor.dz;
  view.lookAt(targetPoint);
  view.projectionMatrix.makePerspective((-apertureWidth/2-x)*m,(apertureWidth/2-x)*m,(apertureHeight/2-y)*m,(-apertureHeight/2-y)*m,near,EXTERIOR_FAR);
  view.projectionMatrixInverse.copy(view.projectionMatrix).invert();
  ready(spec);
  outside.data.canal.update(now/1000,view.position);
  const previous=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel();
  renderer.getViewport(viewport);renderer.getScissor(scissor);
  const scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear,xr=renderer.xr.enabled,shadow=renderer.shadowMap.enabled;
  try{
   renderer.xr.enabled=false;renderer.shadowMap.enabled=false;renderer.autoClear=true;
   renderer.setRenderTarget(target);renderer.setScissorTest(false);
   renderer.render(outside.data.scene,view);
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
  if(dead)return;clearTexture();target?.dispose();outside?.release();
  spec=target=outside=null;dead=true;
 }
 return {setWindow,update,dispose,get renders(){return renders;}};
}

// Paint the actual installable model with the world's existing renderer and no second context.
export function paintHousingWindowPreview(T,renderer,product,canvas,room){
 const d=housingWindowDimensions(room,product);if(!d)return false;const {width,height,centerY}=d,w=canvas.width,h=canvas.height;
 if(w<=0||h<=0||renderer.getContext()?.isContextLost?.())return false;
 const spec=buildHousingViewWindow(T,{wall:'south',offset:0,roomHalf:room?.shellHalf??12,roomHeight:room?.shellHeight??12,width,height,centerY,fullWall:product.fullWall});
 if(!spec)return false;
 spec.root.position.set(0,0,0);spec.root.rotation.set(0,-.19,0);
 const scene=new T.Scene();scene.background=new T.Color(0x21364d);scene.add(spec.root,new T.HemisphereLight(0xf1f7ff,0xb2b2a5,2.1));
 const lamp=new T.DirectionalLight(0xffdfb2,2.1);lamp.position.set(-3,4,5);scene.add(lamp);
 // Fix the camera span for every SKU so the preview communicates relative sizes.
 const span=product.fullWall?Math.max(height*1.2,width*h/w*1.2):3.75,cam=new T.OrthographicCamera(-span*w/h/2,span*w/h/2,span/2,-span/2,.05,product.fullWall?100:30);
 cam.position.set(0,.10,product.fullWall?35:8);cam.lookAt(0,0,0);
 const rt=new T.WebGLRenderTarget(w,h,{generateMipmaps:false});
 const viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissor(new T.Vector4()),scissorTest=renderer.getScissorTest(),oldTarget=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled,shadow=renderer.shadowMap.enabled,clear=renderer.autoClear;
 try{
  renderer.xr.enabled=false;renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.setRenderTarget(rt);renderer.setScissorTest(false);
  renderer.render(scene,cam);
  const bytes=new Uint8Array(w*h*4),ctx=canvas.getContext('2d'),frame=ctx.createImageData(w,h);
  renderer.readRenderTargetPixels(rt,0,0,w,h,bytes);
  for(let y=0;y<h;y++)frame.data.set(bytes.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);
  ctx.putImageData(frame,0,0);return true;
 }finally{
  renderer.setRenderTarget(oldTarget,face,level);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(scissorTest);
  renderer.autoClear=clear;renderer.shadowMap.enabled=shadow;renderer.xr.enabled=xr;
  rt.dispose();disposeHousingViewWindow(spec);
 }
}
