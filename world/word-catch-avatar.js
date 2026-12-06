// Reuse the equipped live rig, including skinned limbs and costume materials.
// Only the detached clone is posed. World geometry, bones and equipment are untouched.
export function createCatchAvatar(T,{renderer,rig,restRig,cloneSkeleton,canAccess}){
 let scene=null,model=null,camera=null,target=null,pixels=null,output=null,ctx=null,image=null,arm=null,shoulder=null,elbow=null,wrist=null,base=null,leftBase=null,leftShoulder=null,leftElbow=null,last=-Infinity,failed=false;
 const compact=matchMedia('(any-pointer:coarse)').matches||(navigator.deviceMemory||8)<=4;const N=compact?192:256,vec=new T.Vector3(),viewport=new T.Vector4(),scissor=new T.Vector4(),clearColor=new T.Color();
 let hand={x:.65,y:.55};
 function dispose(){target?.dispose();if(model)model.traverse(o=>{if(o.isSkinnedMesh)o.skeleton?.dispose();});scene=null;model=null;camera=null;target=null;pixels=null;output=null;ctx=null;image=null;arm=shoulder=elbow=wrist=base=leftBase=leftShoulder=leftElbow=null;last=-Infinity;failed=false;}
 function init(){
  if(!canAccess()||!cloneSkeleton||!rig)throw Error('Live avatar unavailable');
  model=cloneSkeleton(rig);model.name='WORD CATCH equipped avatar';
  model.position.set(0,0,0);model.rotation.set(0,0,0);model.scale.set(1,1,1);
  for(const side of ['L','R'])for(const kind of ['arm','leg']){
   const name=side+' '+kind,live=model.getObjectByName(name+' skin'),rest=restRig?.getObjectByName(name+' skin');
   if(live?.skeleton&&rest?.skeleton)live.skeleton.bones.forEach((b,i)=>{const r=rest.skeleton.bones[i];if(r){b.position.copy(r.position);b.quaternion.copy(r.quaternion);b.scale.copy(r.scale);}});
  }
  // Keep live appearance and active outfit; remove only invisible legacy pose channels.
  for(const child of [...model.children])if(child.name.startsWith('Legacy '))model.remove(child);
  model.traverse(o=>{if(o.morphTargetInfluences)o.morphTargetInfluences.fill(0);});
  arm=model.getObjectByName('R arm skin');if(arm?.skeleton?.bones?.length>=3){[shoulder,elbow,wrist]=arm.skeleton.bones;base=[shoulder.rotation.clone(),elbow.rotation.clone()];}
  const left=model.getObjectByName('L arm skin');if(left?.skeleton?.bones?.length>=2){[leftShoulder,leftElbow]=left.skeleton.bones;leftBase=[leftShoulder.rotation.clone(),leftElbow.rotation.clone()];}
  scene=new T.Scene();scene.add(model,new T.HemisphereLight(0xfffaf3,0xaab9c8,2.1));
  const key=new T.DirectionalLight(0xfff1db,2.4);key.position.set(3,6,5);scene.add(key);
  const fill=new T.DirectionalLight(0xdceaff,.75);fill.position.set(-4,2,-3);scene.add(fill);
  camera=new T.OrthographicCamera(-2.03,2.03,2.03,-2.03,.1,30);camera.position.set(.6,1.82,9);camera.lookAt(0,1.72,0);
  target=new T.WebGLRenderTarget(N,N,{format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false});target.texture.colorSpace=T.SRGBColorSpace;
  pixels=new Uint8Array(N*N*4);output=document.createElement('canvas');output.width=output.height=N;ctx=output.getContext('2d');if(!ctx)throw Error('Canvas unavailable');image=ctx.createImageData(N,N);
 }
 function render(now,pose=0){
  if(failed||!canAccess())return null;
  try{
   if(!scene)init();
   const clamp=v=>Math.max(0,Math.min(1,Number(v)||0)),q=clamp(typeof pose==='number'?pose:pose.cast),pull=clamp(pose?.pull),joy=clamp(pose?.joy),aim=Math.max(-1,Math.min(1,Number(pose?.aim)||0));
   if(now-last<(Math.max(q,pull,joy)>.02?(compact?48:32):(compact?95:65)))return {image:output,hand};
   last=now;model.position.y=.016*Math.sin(now/420)+.045*q-.025*pull+.15*joy;model.rotation.set(.055*pull,-aim*.13*(q+pull),-.055*q+.065*pull);
   if(shoulder&&base){shoulder.rotation.copy(base[0]);elbow.rotation.copy(base[1]);shoulder.rotation.z+=(1.85-shoulder.rotation.z)*q;shoulder.rotation.x-=.30*q;elbow.rotation.x-=.36*q;shoulder.rotation.z+=.52*pull+.90*joy;elbow.rotation.x-=.68*pull+.25*joy;}
   if(leftShoulder&&leftBase){leftShoulder.rotation.copy(leftBase[0]);leftElbow.rotation.copy(leftBase[1]);leftShoulder.rotation.z-=(.35*pull+1.05*joy);leftElbow.rotation.x-=.25*pull+.28*joy;}
   model.updateMatrixWorld(true);camera.updateMatrixWorld(true);
   if(wrist){wrist.getWorldPosition(vec);vec.project(camera);hand={x:(vec.x+1)/2,y:(1-vec.y)/2};}
   const oldTarget=renderer.getRenderTarget(),oldAlpha=renderer.getClearAlpha(),oldShadow=renderer.shadowMap.enabled,oldScissor=renderer.getScissorTest(),oldAuto=renderer.autoClear;
   renderer.getClearColor(clearColor);renderer.getViewport(viewport);renderer.getScissor(scissor);
   try{
    renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.setClearColor(0x000000,0);renderer.clear(true,true,true);renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,N,N,pixels);
   }finally{renderer.setRenderTarget(oldTarget);renderer.setViewport(viewport);renderer.setScissor(scissor);renderer.setScissorTest(oldScissor);renderer.setClearColor(clearColor,oldAlpha);renderer.shadowMap.enabled=oldShadow;renderer.autoClear=oldAuto;}
   // WebGL origin is bottom-left; convert premultiplied RGBA to canvas image data.
   const data=image.data;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const src=((N-1-y)*N+x)*4,dst=(y*N+x)*4,a=pixels[src+3];data[dst+3]=a;for(let c=0;c<3;c++)data[dst+c]=a?Math.min(255,Math.round(pixels[src+c]*255/a)):0;}
   ctx.putImageData(image,0,0);return {image:output,hand};
  }catch(error){console.warn('WORD CATCH avatar render unavailable',error);dispose();failed=true;return null;}
 }
 return {render,dispose};
}
