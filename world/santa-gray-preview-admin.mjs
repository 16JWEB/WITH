const asset = new URL('./assets/character-test/santa-gray-v2-review.bin', import.meta.url);

export async function openSantaGrayPreview(T, {canAccess, anchor}) {
 if (!canAccess() || document.getElementById('santaGrayPreview')) return;
 const dialog=document.createElement('dialog');
 dialog.id='santaGrayPreview';dialog.setAttribute('aria-labelledby','santaGrayTitle');
 dialog.style.cssText='width:min(660px,calc(100vw - 20px));max-width:calc(100vw - 20px);max-height:94dvh;box-sizing:border-box;border:1px solid #b79fcb;border-radius:12px;background:#f5eff8;color:#312339;padding:14px';
 dialog.innerHTML='<h2 id="santaGrayTitle" style="margin:0">산타 초판 · 회색 모델 V2</h2><p style="font-size:13px">형태 검수용입니다. 골격·피부·안무는 아직 연결되지 않았어요.</p><div aria-label="산타 회색 모델 3D" style="width:100%;height:min(48dvh,410px);min-height:125px;background:#697482;border-radius:8px;overflow:hidden"></div><p role="status">모델 불러오는 중…</p><div data-angles style="display:flex;gap:6px;flex-wrap:wrap"></div>';
 const view=dialog.querySelector('[aria-label="산타 회색 모델 3D"]'),status=dialog.querySelector('[role=status]'),angles=dialog.querySelector('[data-angles]');
 const makeButton=(label)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='min-height:40px;padding:6px 10px;border-radius:6px;border:1px solid #9d8bb0;background:#e9dff2;color:#30243b';angles.append(b);return b;};
 const buttons=[['정면',0],['앞 45°',45],['측면',90],['뒤 45°',135],['후면',180]].map(([label,angle])=>[makeButton(label),angle]);
 const close=makeButton('닫기');
 let renderer,scene,camera,mesh,observer,closed=false,angle=0,loading=false;
 const form=document.createElement('form');
 form.style.cssText='display:flex;gap:7px;flex-wrap:wrap;align-items:end;margin:8px 0';
 const label=document.createElement('label');label.textContent='산타 검수 코드';label.style.cssText='display:grid;gap:4px;flex:1;min-width:180px';
 const code=document.createElement('input');code.type='password';code.autocomplete='off';code.spellcheck=false;code.required=true;code.style.cssText='min-height:36px;padding:4px 8px';label.append(code);
 const unlock=document.createElement('button');unlock.type='submit';unlock.textContent='초판 열기';unlock.style.cssText='min-height:36px;padding:5px 10px';form.append(label,unlock);status.before(form);
 status.textContent='받은 검수 코드를 한 번 입력해 주세요.';
 let remembered='';try{remembered=sessionStorage.getItem('WITH.admin.santa-gray-review.v2')||'';}catch{}
 const center=new T.Vector3();let size=1;
 function disposeMesh(model){
  const materials=new Set(),geometries=new Set(),textures=new Set();
  model?.traverse(node=>{if(node.geometry)geometries.add(node.geometry);for(const m of Array.isArray(node.material)?node.material:[node.material])if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});
  for(const r of [...textures,...materials,...geometries])r.dispose();
 }
 function cleanup(){if(closed)return;closed=true;observer?.disconnect();disposeMesh(mesh);renderer?.dispose();renderer?.forceContextLoss();dialog.remove();if(anchor?.isConnected)anchor.focus();}
 const allowed=()=>!closed&&dialog.open&&canAccess();
 close.onclick=()=>dialog.close();
 dialog.addEventListener('close',cleanup,{once:true});
 dialog.addEventListener('cancel',()=>{code.value='';});
 dialog.addEventListener('keydown',e=>e.stopPropagation());dialog.addEventListener('keyup',e=>e.stopPropagation());
 document.body.append(dialog);
 try{dialog.showModal();}catch{cleanup();return;}
 function draw(){
  if(!allowed()){if(dialog.open)dialog.close();return;}
  if(!mesh||!renderer)return;
  const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);
  renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
  const fov=T.MathUtils.degToRad(camera.fov),radius=size/2;
  const fit=radius/Math.sin(Math.min(fov/2,Math.atan(Math.tan(fov/2)*camera.aspect)))*1.05,r=T.MathUtils.degToRad(angle);
  camera.position.copy(center).add(new T.Vector3(Math.sin(r)*fit,0,Math.cos(r)*fit));camera.lookAt(center);renderer.render(scene,camera);
 }
 for(const [b,value] of buttons){b.disabled=true;b.setAttribute('aria-pressed',String(value===0));b.onclick=()=>{if(!allowed())return;angle=value;for(const [other,a] of buttons)other.setAttribute('aria-pressed',String(a===angle));draw();};}
 async function loadDraft(key){
 if(loading||!allowed()||mesh)return;
 if(!/^[A-Za-z0-9_-]{43}$/.test(key)){status.textContent='검수 코드 전체를 붙여넣어 주세요.';return;}
 loading=true;unlock.disabled=true;status.textContent='모델 불러오는 중…';
 try{
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  if(!allowed())return;
  const response=await fetch(asset.href,{cache:'force-cache'});
  if(!allowed())return;
  if(!response.ok)throw Error('Missing review asset');
  const bytes=await response.arrayBuffer();
  if(!allowed())return;
  if(bytes.byteLength!==48141468)throw Error('Invalid review asset size');
  const keyBytes=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0));
  const cipher=await crypto.subtle.importKey('raw',keyBytes,'AES-GCM',false,['decrypt']);
  let glb;
  try{glb=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode('WITH-SANTA-GRAY-REVIEW-V2')},cipher,bytes.slice(12));}
  catch{status.textContent='검수 코드가 맞지 않아요.';try{sessionStorage.removeItem('WITH.admin.santa-gray-review.v2');}catch{}return;}
  if(!allowed())return;
  const parsed=await new GLTFLoader().parseAsync(glb,new URL('.',asset).href);
  if(!allowed()){disposeMesh(parsed.scene);return;}
  mesh=parsed.scene;
  const bounds=new T.Box3().setFromObject(mesh),extent=bounds.getSize(new T.Vector3());
  bounds.getCenter(center);size=extent.length();
  if(!Number.isFinite(size)||size<.001)throw Error('Invalid preview bounds');
  renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.domElement.style.cssText='display:block;width:100%;height:100%';view.append(renderer.domElement);
  scene=new T.Scene();scene.background=new T.Color(0x697482);camera=new T.PerspectiveCamera(34,1,size*.001,size*12);
  scene.add(mesh,new T.HemisphereLight(0xf5f7ff,0xb6a69b,2.0));
  const keyLight=new T.DirectionalLight(0xfff1de,2.6);keyLight.position.copy(center).addScaledVector(new T.Vector3(1,1,2),size);keyLight.target.position.copy(center);scene.add(keyLight,keyLight.target);
  const rim=new T.DirectionalLight(0xbcdcff,1.7);rim.position.copy(center).addScaledVector(new T.Vector3(-1,.4,-2),size);rim.target.position.copy(center);scene.add(rim,rim.target);
  for(const [b] of buttons)b.disabled=false;
  try{sessionStorage.setItem('WITH.admin.santa-gray-review.v2',key);}catch{}code.value='';form.hidden=true;form.style.display='none';
  draw();status.textContent='회색 모델 V2 · 재생 없이 각도별로 볼 수 있어요.';dialog.dataset.ready='true';
  if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(draw);observer.observe(view);}
 }catch(e){if(allowed())status.textContent='산타 초판 모델을 불러오지 못했습니다. 닫은 뒤 다시 시도해 주세요.';console.warn('Santa gray preview',e);}
 finally{loading=false;unlock.disabled=false;}
 }
 form.onsubmit=e=>{e.preventDefault();void loadDraft(code.value.trim());};
 if(remembered)void loadDraft(remembered);
}
