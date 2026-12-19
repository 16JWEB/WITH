import {arrangePreviewTools,bindPreviewHold,stopPreviewHold} from './preview-camera-controls.mjs?v=1';
// Isolated preview uses the same original PMX and locomotion controllers as the world.
export function createReagentPreview(T,{host,canAccess}){
 const panel=document.createElement('section'),title=document.createElement('strong'),view=document.createElement('div'),controls=document.createElement('div'),status=document.createElement('p');
 panel.hidden=true;panel.style.cssText='margin:8px 0;padding:8px;border:1px solid #d9c6e9;border-radius:12px;background:#f7f0fc';
 view.style.cssText='height:clamp(150px,30dvh,250px);width:100%;overflow:hidden;border-radius:8px;touch-action:none';
 controls.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:6px';status.style.cssText='font-size:12px;margin:6px 0 0';status.setAttribute('role','status');const cameraTools=document.createElement('div');panel.append(title,view,cameraTools,controls,status);arrangePreviewTools(view,cameraTools);host.append(panel);
 let renderer,scene,camera,model,motion,root,id=null,raf=0,serial=0,kind='idle',clock=0,last=0,yaw=.3,zoom=1,drag=null;
 const buttons=new Map();
 for(const [label,name,action] of [['↶','왼쪽 회전',hold=>yaw-=hold?.12:.4],['↷','오른쪽 회전',hold=>yaw+=hold?.12:.4],['＋','확대',hold=>zoom=Math.max(.75,zoom-(hold?.025:.10))],['−','축소',hold=>zoom=Math.min(1.45,zoom+(hold?.025:.10))],['정면','정면',()=>{yaw=0;zoom=1;}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',name);b.style.cssText='border:1px solid #c4afd9;background:#eee4f6;color:#4c3567';cameraTools.append(b);bindPreviewHold(b,action,{repeat:label!=='정면',canUse:()=>!!motion&&canAccess()&&!panel.hidden});}
 for(const [k,label] of [['walk','걷기'],['dash','기본 대시'],['jump','대시 점프']]){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:38px;font-size:12px;border:1px solid #c4afd9;border-radius:8px;background:#eee4f6;color:#4c3567';b.disabled=true;b.onclick=()=>{if(!motion||!canAccess())return;kind=k;clock=0;motion.reset();for(const [n,x] of buttons){x.setAttribute('aria-pressed',String(n===k));x.style.background=n===k?'#765698':'#eee4f6';x.style.color=n===k?'white':'#4c3567';}status.textContent=label+' · 반복 재생';};buttons.set(k,b);controls.append(b);
 }
 function release(mesh){if(!mesh)return;const textures=new Set();for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){if(!mat)continue;for(const v of Object.values(mat))if(v?.isTexture)textures.add(v);mat.dispose();}textures.forEach(t=>t.dispose());mesh.geometry?.dispose();mesh.skeleton?.dispose();}
 function stop(){stopPreviewHold(panel);serial++;cancelAnimationFrame(raf);motion?.dispose();motion=null;if(model){model.removeFromParent();release(model);model=null;}scene?.traverse(o=>{if(o.isMesh){o.geometry?.dispose();o.material?.dispose();}});renderer?.dispose();renderer?.forceContextLoss();renderer=scene=camera=root=null;view.replaceChildren();panel.hidden=true;id=null;drag=null;for(const b of buttons.values())b.disabled=true;}
 function resize(){const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
 function tick(now){
  if(!renderer||!motion||!canAccess()){stop();return;}
  const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;clock+=dt;const p=clock%3.4;let input={};
  if(kind==='walk')input={speed:3.5};else if(kind==='dash')input={speed:8.2,dash:true};else if(kind==='jump'){
   if(p<.3)input={dash:true,dashJump:{stage:'prep',progress:p/.3}};
   else if(p<1.5){const u=(p-.3)/1.2;input={dash:true,air:true,jumpCount:1,jumpHeight:1.15*4*u*(1-u),verticalSpeed:5*(1-2*u),dashJump:{stage:'flight',progress:u,target:{x:0,y:0,z:0}}};}
   else if(p<2.15)input={dashJump:{stage:'land',progress:(p-1.5)/.65}};
   else if(p<2.9)input={speed:8.2,dash:true};
  }
  try{motion.update(dt,input);const w=view.clientWidth,h=view.clientHeight;if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio()))resize();const d=(kind==='jump'?6.8:5.5)*zoom;camera.position.set(Math.sin(yaw)*d,2.35,Math.cos(yaw)*d);camera.lookAt(0,kind==='jump'?1.65:1.25,0);renderer.render(scene,camera);raf=requestAnimationFrame(tick);}
  catch(e){status.textContent='모션 미리보기 오류: '+e.message;console.warn(e);}
 }
 async function select(next){
  if(!canAccess()||!['leni','felix'].includes(next))return;if(id===next&&motion)return;stop();const ticket=serial;id=next;kind='idle';clock=0;yaw=.3;zoom=1;panel.hidden=false;title.textContent=next==='leni'?'레니 · 변신 미리보기':'펠릭스 · 변신 미리보기';status.textContent='원본 캐릭터 불러오는 중…';for(const b of buttons.values()){b.setAttribute('aria-pressed','false');b.style.background='#eee4f6';b.style.color='#4c3567';}
  let mesh=null;
  try{
   const [{loadOriginalPmx},mod]=await Promise.all([import('./original-pmx-local-admin.mjs?v=neon-planted-389'),next==='leni'?import('./leni-locomotion-admin.mjs'):import('./felix-locomotion-admin.mjs')]);
   const name=next==='leni'?'Leni.zip':'Summer Fest_Felix.zip',res=await fetch(new URL('./assets/character-test/'+encodeURIComponent(name),import.meta.url));if(!res.ok)throw Error('원본 ZIP 로딩 실패');
   mesh=await loadOriginalPmx(T,await res.blob());if(ticket!==serial||!canAccess()){release(mesh);return;}
   renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.domElement.style.cssText='width:100%;height:100%;display:block';view.append(renderer.domElement);
   scene=new T.Scene();scene.background=new T.Color(0xe9e0f3);camera=new T.PerspectiveCamera(38,1,.1,50);scene.add(new T.HemisphereLight(0xfff9ef,0xd8c9e8,2));const light=new T.DirectionalLight(0xfff3de,2.1);light.position.set(3,5,4);scene.add(light);
   const disc=new T.Mesh(new T.CylinderGeometry(1.55,1.58,.07,48),new T.MeshStandardMaterial({color:0xcbb7dc,roughness:.9}));disc.position.y=-.04;scene.add(disc);
   root=new T.Group();scene.add(root);const group=new T.Group();root.add(group);mesh.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(mesh,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());if(!Number.isFinite(size.y)||size.y<.001)throw Error('모델 크기 오류');
   group.scale.setScalar((next==='leni'?2.5:2.7)/size.y);mesh.position.set(-center.x,-bounds.min.y,-center.z);mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);model=mesh;mesh=null;
   for(const mat of Array.isArray(model.material)?model.material:[model.material]){mat.color?.multiplyScalar(.88);if(Number.isFinite(mat.emissiveIntensity))mat.emissiveIntensity*=.82;}
   root.updateMatrixWorld(true);const bones=model.skeleton.bones,foot=bones.find(b=>b.name==='左足首D'),toe=bones.find(b=>b.name==='左足先EX');if(foot&&toe&&model.worldToLocal(toe.getWorldPosition(new T.Vector3())).z<model.worldToLocal(foot.getWorldPosition(new T.Vector3())).z)group.rotation.y=Math.PI;
   root.updateMatrixWorld(true);motion=(next==='leni'?mod.createLeniLocomotion:mod.createFelixLocomotion)(T,{mesh:model,group});resize();for(const b of buttons.values())b.disabled=false;status.textContent='모션 선택 · 드래그로 회전';last=performance.now();raf=requestAnimationFrame(tick);
  }catch(e){release(mesh);if(ticket===serial){stop();panel.hidden=false;title.textContent='변신 미리보기';status.textContent='미리보기 실패: '+e.message;console.warn(e);}}
 }
 view.addEventListener('pointerdown',e=>{drag={x:e.clientX,yaw};view.setPointerCapture(e.pointerId);});view.addEventListener('pointermove',e=>{if(drag)yaw=drag.yaw+(e.clientX-drag.x)*.012;});for(const event of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(event,()=>{drag=null;});view.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.75,Math.min(1.45,zoom+e.deltaY*.001));},{passive:false});
 return {select,stop};
}
