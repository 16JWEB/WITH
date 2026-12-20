const v4Asset=new URL('./assets/character-test/santa-v4-improved-review-407.bin',import.meta.url);
const freshAsset=new URL('./assets/character-test/santa-fresh-preview-405.bin',import.meta.url);
const storageKey='WITH.admin.santa-playable-rig.v1',reviewKey='WITH.admin.santa-gray-review.v2';
let ignoreReviewCode=false;
export const validSantaCode=code=>/^[A-Za-z0-9_-]{43}$/.test(code);
export function savedSantaCode(){try{return sessionStorage.getItem(storageKey)||(!ignoreReviewCode&&sessionStorage.getItem(reviewKey))||'';}catch{return '';}}
export function rememberSantaCode(code){try{if(code)sessionStorage.setItem(storageKey,code);else sessionStorage.removeItem(storageKey);}catch{}}
export function rejectSantaCode(){ignoreReviewCode=true;rememberSantaCode('');}
const required=['腰','上半身','上半身2','下半身','頭',...['左','右'].flatMap(side=>['腕','ひじ','手首','足D','ひざD','足首D','足先EX'].map(name=>side+name))];
export async function loadSantaPlayable(T,{code,canAccess,freshPreview=false}){
 const check=()=>{if(!canAccess())throw Error('산타 이동 테스트 접근이 취소됐어요.');};
 check();
 if(!validSantaCode(code))throw Error('산타 이동 테스트 코드 전체를 입력하세요.');
 const asset=freshPreview?freshAsset:v4Asset;
 const response=await fetch(asset.href,{cache:'force-cache'});check();
 if(!response.ok)throw Error('산타 이동 모델을 찾지 못했어요.');
 const bytes=await response.arrayBuffer();check();
 if(bytes.byteLength<48||bytes.byteLength>98*1024*1024)throw Error('산타 모델 파일이 올바르지 않아요.');
 const raw=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')+'='),s=>s.charCodeAt(0));
 const key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);raw.fill(0);
 let glb;
 try{glb=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode(freshPreview?'WITH-SANTA-FRESH-PREVIEW-405':'WITH-SANTA-V4-IMPROVED-407')},key,bytes.slice(12));}
 catch{const e=Error('산타 이동 테스트 코드가 맞지 않아요.');e.name='SantaCodeError';throw e;}
 check();
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');check();
 const {scene}=await new GLTFLoader().parseAsync(glb,new URL('.',asset).href);
 new Uint8Array(glb).fill(0);
 const geometries=new Set(),skeletons=new Set(),materials=new Set(),textures=new Set();
 const meshes=[];
 scene.traverse(o=>{
  if(o.isSkinnedMesh){meshes.push(o);skeletons.add(o.skeleton);}
  if(o.geometry)geometries.add(o.geometry);
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}
 });
 let disposed=false;
 const dispose=()=>{if(disposed)return;disposed=true;scene.removeFromParent();for(const r of [...textures,...materials,...geometries,...skeletons])r?.dispose();};
 try{
  check();
  const localFresh=freshPreview;
  const mesh=localFresh?meshes.find(x=>x.name==='SantaFreshSkin_A02'):meshes[0],attrs=mesh?.geometry.attributes;
  if((!localFresh&&meshes.length!==1)||!attrs?.skinWeight||!attrs?.skinIndex||!mesh.skeleton?.bones?.length)throw Error('스킨이 연결된 산타 모델이 필요해요.');
  const bones=new Map(mesh.skeleton.bones.map(b=>[b.name,b]));
  if((!localFresh?required:['Waist','Hips','UpperChest','Neck','Head','FootL','ToeL','FootR','ToeR']).some(k=>!bones.has(k)))throw Error('산타 이동에 필요한 골격이 빠져 있어요.');
  scene.updateMatrixWorld(true);
  const front=localFresh?['L','R'].reduce((sum,k)=>sum+bones.get('Toe'+k).getWorldPosition(new T.Vector3()).z-bones.get('Foot'+k).getWorldPosition(new T.Vector3()).z,0):['左','右'].reduce((sum,s)=>sum+bones.get(s+'足先EX').getWorldPosition(new T.Vector3()).z-bones.get(s+'足首D').getWorldPosition(new T.Vector3()).z,0);
  if(!Number.isFinite(front)||Math.abs(front)<.004)throw Error('산타 발 방향을 확인할 수 없어요.');
  if(front<0)scene.rotation.y+=Math.PI;
  scene.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(scene,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  if(!Number.isFinite(size.y)||size.y<.01)throw Error('산타 모델 크기가 올바르지 않아요.');
  scene.position.sub(center.setY(bounds.min.y));
  scene.updateMatrixWorld(true);
  mesh.castShadow=true;mesh.receiveShadow=false;
  return {scene,mesh,dispose,modelHeight:size.y,freshRig:localFresh};
 }catch(e){dispose();throw e;}
}
