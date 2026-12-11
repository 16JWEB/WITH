// Administrator-only, browser-local PMX inspection.
// Load dependencies only after a local ZIP is selected; UI remains available on error.
const ROOT='https://with-local.invalid/';
const key=s=>s.replace(/\\/g,'/').replace(/^\.\//,'').toLowerCase();
function dispose(mesh){
 if(!mesh)return;
 const textures=new Set();
 for(const m of (Array.isArray(mesh.material)?mesh.material:[mesh.material])){
  if(!m)continue;
  for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
  m.dispose();
 }
 textures.forEach(t=>t.dispose());mesh.geometry?.dispose();mesh.skeleton?.dispose();
}
async function load(T,file){
 const [{MMDLoader},{unzipSync}]=await Promise.all([import('three/addons/loaders/MMDLoader.js'),import('three/addons/libs/fflate.module.js')]);
 if(file.size>24*1024*1024)throw Error('ZIP 24MB 초과');
 let size=0;
 const zip=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
  if(!/\.(pmx|png|jpe?g|bmp|webp)$/i.test(f.name))return false;
  size+=f.originalSize;if(size>64*1024*1024)throw Error('압축 해제 64MB 초과');return true;
 }});
 const paths=Object.keys(zip),models=paths.filter(n=>/\.pmx$/i.test(n));
 if(models.length!==1)throw Error('ZIP에 PMX 파일 1개가 필요합니다.');
 const urls=new Map(),manager=new T.LoadingManager();let mesh=null;
 try{
  for(const n of paths){
   const ext=n.split('.').pop().toLowerCase();
   const type=({png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',bmp:'image/bmp',webp:'image/webp'})[ext]||'application/octet-stream';
   urls.set(key(n),URL.createObjectURL(new Blob([zip[n]],{type})));
  }
  manager.setURLModifier(url=>url.startsWith(ROOT)?urls.get(key(decodeURIComponent(url.slice(ROOT.length))))||'data:application/octet-stream;base64,':url);
  const path=models[0].split('/').map(encodeURIComponent).join('/');
  await new Promise((resolve,reject)=>{
   let ready=false,finished=false,failed=false;
   const done=()=>{if(ready&&finished){if(failed)reject(Error('PMX 리소스 또는 텍스처 로드 실패'));else resolve();}};
   manager.onError=()=>{failed=true;};
   manager.onLoad=()=>{finished=true;done();};
   new MMDLoader(manager).load(ROOT+path,m=>{mesh=m;ready=true;done();},undefined,reject);
  });
  if(!mesh?.isSkinnedMesh)throw Error('스킨 메시 없음');
  return mesh;
 }catch(e){dispose(mesh);throw e;}
 finally{for(const url of urls.values())URL.revokeObjectURL(url);}
}
export function installOriginalPmx(T,{player,rig,stage,canAccess,notify}){
 const holder=document.createElement('div');holder.id='localPmxPanel';holder.style.cssText='position:absolute;z-index:14;top:76px;left:8px;max-width:min(310px,calc(100% - 16px));pointer-events:auto';
 const launcher=document.createElement('button');launcher.type='button';launcher.textContent='캐릭터 테스트';launcher.style.cssText='min-height:36px;padding:6px 12px;background:#654e85;color:white;border:1px solid #c7b5e2;border-radius:8px';launcher.setAttribute('aria-expanded','false');
 const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='margin-top:4px;padding:8px;background:#f4edf9;color:#392650;border:1px solid #bca7d3;border-radius:9px';
 const row=document.createElement('div');row.style.cssText='display:flex;gap:5px;flex-wrap:wrap';
 const info=document.createElement('div');info.setAttribute('role','status');info.style.cssText='font-size:12px;line-height:1.4;margin-top:5px;overflow-wrap:anywhere';info.textContent='레니 또는 Felix ZIP을 선택하세요.';
 const report=message=>{info.textContent=message;notify?.(message);};
 panel.append(row,info);holder.append(launcher,panel);stage.append(holder);
 launcher.onclick=()=>{if(!canAccess())return;panel.hidden=!panel.hidden;launcher.setAttribute('aria-expanded',String(!panel.hidden));};

 const open=document.createElement('button'),reset=document.createElement('button'),turn=document.createElement('button');
 for(const [b,label] of [[open,'Felix / 레니 원본 ZIP'],[reset,'우사기 복원'],[turn,'방향 180°']]){
  b.type='button';b.textContent=label;b.style.cssText='flex:1;min-height:36px;padding:4px 7px;background:#654e85;color:#fff;border:1px solid #ac95cf;border-radius:6px';row.append(b);
 }
 const pick=document.createElement('input');pick.type='file';pick.accept='.zip,application/zip';pick.hidden=true;row.append(pick);
 reset.disabled=turn.disabled=true;
 let current=null,previous=true,busy=false;
 function remove(){
  if(!current)return;player.remove(current.group);dispose(current.mesh);current=null;rig.visible=previous;reset.disabled=turn.disabled=true;
 }
 open.onclick=()=>{if(canAccess()&&!busy)pick.click();};
 reset.onclick=()=>{remove();report('기존 우사기 복원');};
 turn.onclick=()=>{if(current&&canAccess())current.group.rotation.y+=Math.PI;};
 pick.onchange=async()=>{
  const file=pick.files?.[0];pick.value='';if(!file||!canAccess()||busy)return;
  busy=true;open.disabled=true;report('PMX 원본과 텍스처 불러오는 중');let mesh=null;
  try{
   mesh=await load(T,file);if(!canAccess()){dispose(mesh);return;}
   mesh.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(mesh,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   if(!Number.isFinite(size.y)||size.y<.001)throw Error('모델 크기 계산 실패');
   const group=new T.Group();group.name='Local original PMX';group.scale.setScalar(2.12/size.y);
   mesh.position.set(-center.x,-bounds.min.y,-center.z);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
   group.add(mesh);remove();previous=rig.visible;rig.visible=false;player.add(group);
   current={group,mesh};mesh=null;reset.disabled=turn.disabled=false;
   const g=current.mesh.geometry;
   report('PMX 원본 · '+g.attributes.position.count.toLocaleString()+' 정점 / '+(g.index.count/3).toLocaleString()+' 삼각형 · 이동 가능, 관절 모션 미연결');
  }catch(e){dispose(mesh);console.warn('Local PMX failed',e);report('PMX 불러오기 실패: '+(e?.message||e));}
  finally{busy=false;open.disabled=false;}
 };
 return {update(){holder.hidden=!canAccess();if(!canAccess()){remove();return;}if(current)rig.visible=false;},dispose(){remove();holder.remove();}};
}
