// Administrator-only, browser-local PMX inspection.
import { MMDLoader } from 'three/addons/loaders/MMDLoader.js';
import { unzipSync } from 'three/addons/libs/fflate.module.js';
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
export function installOriginalPmx(T,{player,rig,anchor,canAccess,notify}){
 const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin:6px 0';
 const open=document.createElement('button'),reset=document.createElement('button'),turn=document.createElement('button');
 for(const [b,label] of [[open,'Felix / 레니 원본 ZIP'],[reset,'우사기 복원'],[turn,'방향 180°']]){
  b.type='button';b.textContent=label;b.style.cssText='flex:1;min-height:42px;background:#35465d';row.append(b);
 }
 const pick=document.createElement('input');pick.type='file';pick.accept='.zip,application/zip';pick.hidden=true;row.append(pick);
 anchor.before(row);reset.disabled=turn.disabled=true;
 let current=null,previous=true,busy=false;
 function remove(){
  if(!current)return;player.remove(current.group);dispose(current.mesh);current=null;rig.visible=previous;reset.disabled=turn.disabled=true;
 }
 open.onclick=()=>{if(canAccess()&&!busy)pick.click();};
 reset.onclick=()=>{remove();notify('기존 우사기 복원');};
 turn.onclick=()=>{if(current&&canAccess())current.group.rotation.y+=Math.PI;};
 pick.onchange=async()=>{
  const file=pick.files?.[0];pick.value='';if(!file||!canAccess()||busy)return;
  busy=true;open.disabled=true;notify('PMX 원본과 텍스처 불러오는 중');let mesh=null;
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
   notify('PMX 원본 · '+g.attributes.position.count.toLocaleString()+' 정점 / '+(g.index.count/3).toLocaleString()+' 삼각형 · 이동 가능, 관절 모션 미연결');
  }catch(e){dispose(mesh);console.warn('Local PMX failed',e);notify('PMX 불러오기 실패: '+(e?.message||e));}
  finally{busy=false;open.disabled=false;}
 };
 return {update(){if(!canAccess()){remove();return;}if(current)rig.visible=false;},dispose(){remove();row.remove();}};
}
