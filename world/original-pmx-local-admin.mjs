import {createSantaLocomotion} from './santa-locomotion-admin.mjs?v=santa-fresh-review-406';
import {withApprenticeGroundBind} from './apprentice-ground-bind.mjs?v=1';
import {createMojiriHumanoid} from './mojiri-humanoid-admin.mjs?v=native1';
import {applyPmxHeadProportion} from './pmx-head-proportion.mjs?v=head80-review1';
import {adminArrestV005Enabled} from './arrest2-knee-v005-admin.mjs?v=1';
// Administrator-only, browser-local PMX inspection.
// Original models stay in browser-local storage; test buttons never open the file picker.
import {createLeniLocomotion} from './leni-locomotion-admin.mjs?v=landing-target1';
import {createFelixLocomotion} from './felix-locomotion-admin.mjs?v=felix-aerial-continuity-409';
import {createPmxSeat} from './pmx-seat-admin.mjs?v=3';
import {createPmxSkate} from './pmx-skate-admin.mjs?v=1';
import {createPmxArrestSampler} from './pmx-arrest-retarget-admin.mjs?v=1';
const DB='WITH.admin.original-pmx.v1',STORE='models';
function modelStorage(mode,id,file){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('저장소 연결 차단'));req.onsuccess=()=>{const db=req.result;try{const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE),op=mode==='readwrite'?store.put(file,id):store.get(id);tx.oncomplete=()=>{db.close();resolve(op.result);};tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('저장 실패'));};}catch(e){db.close();reject(e);}};});}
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
export async function loadOriginalPmx(T,file){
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
// Preserve original PMX texture/color data. With unstable body-shadow reception
// disabled, gently reduce diffuse and emissive washout without adding another
// shadow pass or changing alpha, depth, skinning or original toon maps.
function createPmxTone(mesh){
 const originals=(Array.isArray(mesh.material)?mesh.material:[mesh.material]).filter(Boolean).map(material=>({material,color:material.color?.clone(),emissiveIntensity:material.emissiveIntensity}));
 return {apply(shadowEnabled){
  for(const {material,color,emissiveIntensity} of originals){
   if(color)material.color.copy(color).multiplyScalar(shadowEnabled?1:.88);
   if(Number.isFinite(emissiveIntensity))material.emissiveIntensity=emissiveIntensity*(shadowEnabled?1:.82);
  }
 }};
}
// Original material IDs and index counts read from the two bundled PMX files.
// Never guess on a replacement ZIP: require the same named material, or the
// complete verified geometry-group layout before using material-index fallback.
const PMX_WARDROBE={
 leni:{counts:[7620,468,78,1032,738,432,48,2952,32493,2856,16275,13902,7932,41850,6816,7920,14796,3240],parts:[
  ['hat','모자',[['beret',11],['beret_acc',12]]],['top','상의',[['tops',13]]],['bottom','하의',[['pants',14]]],['shoes','신발',[['shoes',16]]],['accessory','액세서리',[['garter',15],['bangle',17]]]]},
 felix:{counts:[4500,312,348,426,624,1344,48,576,696,258,27366,28953,20052,15510,33675,15324,6714,1128,7176],parts:[
  ['hat','모자',[['hat',12]]],['top','상의',[['tops',13]]],['bottom','하의',[['bottoms',14]]],['shoes','신발',[['sandal',15]]],['accessory','액세서리',[['necklace',16],['armband',17],['bangle',18]]]]}
};
export function createPmxWardrobe(mesh,id){
 const spec=PMX_WARDROBE[id],materials=Array.isArray(mesh.material)?mesh.material:[mesh.material],groups=mesh.geometry.groups||[];
 const originals=new Map(materials.filter(Boolean).map(m=>[m,m.visible]));
 const counts=materials.map((_,i)=>groups.reduce((n,g)=>n+(g.materialIndex===i?g.count:0),0));
 const known=!!spec&&materials.length===spec.counts.length&&counts.every((n,i)=>n===spec.counts[i]);
 const parts=(spec?.parts||[]).map(([key,label,targets])=>{
  const matches=targets.map(([name,index])=>{
   const found=materials.filter(m=>m?.name?.trim().toLowerCase()===name);
   return found.length===1?found[0]:known&&found.length===0?materials[index]:null;
  });
  return {key,label,materials:matches.every(Boolean)&&new Set(matches).size===matches.length?matches:[]};
 });
 const hidden=new Set();
 return {parts,hidden,
  set(key,hide){const p=parts.find(p=>p.key===key);if(!p?.materials.length)return false;
   for(const m of p.materials)m.visible=hide?false:originals.get(m);
   if(hide)hidden.add(key);else hidden.delete(key);return true;
  },
  restore(){for(const p of parts)for(const m of p.materials)m.visible=originals.get(m);hidden.clear();}
 };
}
export async function readOriginalPmxZip(id,canAccess=()=>true){
 if(!['leni','felix'].includes(id)||!canAccess())throw Error('Invalid character or access denied');
   let file=null;
   const assets={leni:{name:'Leni.zip',bytes:2655227},felix:{name:'Summer Fest_Felix.zip',bytes:3688136}};
   const asset=assets[id];
   if(asset){
    try{
     const res=await fetch(new URL('./assets/character-test/'+encodeURIComponent(asset.name),import.meta.url),{cache:'no-cache'});
     if(res.ok){
      const candidate=await res.blob();
      if(candidate.size===asset.bytes){
       const header=new Uint8Array(await candidate.slice(0,4).arrayBuffer());
       if(header[0]===80&&header[1]===75&&header[2]===3&&header[3]===4)file=candidate;
      }
     }
    }catch(e){console.warn('Bundled character unavailable',id,e);}
   }
   if(!canAccess())throw Error('Access denied');
   if(!file)try{file=await modelStorage('readonly',id);}catch(e){console.warn('Stored model unavailable',e);}
   if(!canAccess())throw Error('Access denied');
   if(!(file instanceof Blob))throw Error('원본 파일 없음 · ZIP 등록 필요');

 return file;
}
// Shared standing-height target for LENI and the Santa test model.
const LENI_STANDING_HEIGHT=2.5;

export function installOriginalPmx(T,{player,rig,stage,canAccess,notify,canDance=canAccess,showTestControls=true,canSelect=()=>true,canSwitch=canAccess,getLeniReviewKey=()=>'',rememberLeniReviewKey=()=>false,onTestCharacterSelected=()=>{},onUsagiVersion=()=>false,sourceLimbs=null}){
 const holder=document.createElement('div');holder.id='localPmxPanel';holder.style.cssText='position:absolute;z-index:14;top:76px;left:8px;max-width:min(310px,calc(100% - 16px));pointer-events:auto';
 const launcher=document.createElement('button');launcher.type='button';launcher.textContent='캐릭터 테스트';launcher.style.cssText='min-height:36px;padding:6px 12px;background:#654e85;color:white;border:1px solid #c7b5e2;border-radius:8px';launcher.setAttribute('aria-expanded','false');
 const panel=document.createElement('div');panel.hidden=true;panel.style.cssText='margin-top:4px;padding:8px;background:#f4edf9;color:#392650;border:1px solid #bca7d3;border-radius:9px';
 const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px';
 const info=document.createElement('div');info.setAttribute('role','status');info.style.cssText='font-size:12px;line-height:1.4;margin-top:5px;overflow-wrap:anywhere';info.textContent='레니, Felix, 마법 수제자 모델을 불러올 수 있습니다.';
 const report=message=>{info.textContent=message;notify?.(message);};
 const wardrobePanel=document.createElement('div');wardrobePanel.hidden=true;wardrobePanel.style.cssText='margin-top:8px;padding:7px;border:1px solid #c7b5e2;border-radius:7px;max-height:28vh;overflow:auto';
 panel.append(row,wardrobePanel,info);holder.append(launcher,panel);if(showTestControls)stage.append(holder);
 launcher.onclick=()=>{if(!canAccess())return;panel.hidden=!panel.hidden;launcher.setAttribute('aria-expanded',String(!panel.hidden));};

 const leni=document.createElement('button'),felix=document.createElement('button'),apprentice=document.createElement('button'),reset=document.createElement('button'),turn=document.createElement('button');
 for(const [b,label] of [[leni,'레니 테스트'],[felix,'Felix 테스트'],[apprentice,'수제자 테스트'],[reset,'우사기 복원'],[turn,'방향 180°']]){
  b.type='button';b.textContent=label;b.style.cssText='flex:1;min-height:36px;padding:4px 7px;background:#654e85;color:#fff;border:1px solid #ac95cf;border-radius:6px';row.append(b);
 }
 if(showTestControls){
  const santa=document.createElement('button');santa.type='button';santa.textContent='산타';
  santa.style.cssText='grid-column:1/-1;min-height:40px;padding:6px 9px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';row.append(santa);
  santa.textContent='산타 V4';
  santa.onclick=()=>void selectTestCharacter('santa');
 }
 if(showTestControls){
  for(const version of [1,2]){
   const button=document.createElement('button');button.type='button';button.textContent='우사기 V'+version;
   button.dataset.usagiVersion=String(version);button.style.cssText='min-height:36px;padding:5px 7px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';row.append(button);
   button.onclick=()=>{if(!canAccess()||busy||!canSwitch()){report('춤을 멈추고 안전한 바닥에서 선택해 주세요.');return;}remove();if(!onUsagiVersion(version)){report('우사기 버전 변경 실패');return;}onTestCharacterSelected('usagi');holder.dataset.usagiVersion=String(version);for(const b of row.querySelectorAll('[data-usagi-version]'))b.setAttribute('aria-pressed',String(b===button));report('우사기 V'+version+' · 비교 테스트');};
   button.setAttribute('aria-pressed',String(version===1));
  }
 }
 const shadowToggle=document.createElement('button');shadowToggle.type='button';shadowToggle.textContent='몸체 그림자: 끔';shadowToggle.style.cssText='grid-column:1/-1;min-height:36px;padding:4px 7px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';shadowToggle.disabled=true;row.append(shadowToggle);
 reset.disabled=turn.disabled=true;
 let current=null,previous=true,busy=false;
 const buttons=[leni,felix,apprentice];
 const variantButtons=new Map(),variantRow=document.createElement('div');
 const unlockRow=document.createElement('form');unlockRow.hidden=true;unlockRow.id='leniReviewUnlock';
 unlockRow.style.cssText='margin-top:7px;padding:7px;border:1px solid #c7b5e2;border-radius:7px;font-size:12px;background:#fff7ff';
 const unlockLabel=document.createElement('label');unlockLabel.htmlFor='leniReviewInput';unlockLabel.textContent='레니 비교 코드';
 const unlockHelp=document.createElement('div');unlockHelp.id='leniReviewHelp';unlockHelp.textContent='채팅에 받은 비교 코드나 링크를 붙여넣으세요. 이 브라우저에서는 한 번만 하면 됩니다.';
 const unlockInput=document.createElement('input');unlockInput.id='leniReviewInput';unlockInput.type='password';unlockInput.setAttribute('aria-describedby',unlockHelp.id);unlockInput.autocomplete='off';unlockInput.autocapitalize='off';unlockInput.spellcheck=false;
 unlockInput.style.cssText='width:100%;min-width:0;box-sizing:border-box;min-height:42px;margin:4px 0;font-size:16px';
 const unlockSubmit=document.createElement('button');unlockSubmit.type='submit';unlockSubmit.textContent='비교 열기';
 const unlockCancel=document.createElement('button');unlockCancel.type='button';unlockCancel.textContent='닫기';
 for(const b of [unlockSubmit,unlockCancel])b.style.cssText='min-height:40px;padding:5px 9px;margin-right:4px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';
 unlockRow.append(unlockLabel,unlockHelp,unlockInput,unlockSubmit,unlockCancel);
 let requestedReviewVariant=null;
 function closeReviewEntry(){unlockRow.hidden=true;unlockInput.value='';requestedReviewVariant=null;}
 function reviewEntry(variant,message){
  if(!showTestControls||!canAccess())return;
  requestedReviewVariant=variant;unlockRow.hidden=false;report(message||'코드를 붙여넣으면 선택한 버전을 바로 열어요.');
 }
 unlockCancel.onclick=closeReviewEntry;
 unlockRow.onsubmit=e=>{
  e.preventDefault();if(!canAccess()||busy||!requestedReviewVariant)return;
  let raw=unlockInput.value.trim(),k=/^[A-Za-z0-9_-]{43}$/.test(raw)?raw:'';
  if(!k)try{
   const u=new URL(raw);
   if(u.origin==='https://16jweb.github.io'&&u.pathname.startsWith('/WITH/'))k=decodeURIComponent(u.hash).match(/^#(?:admin-world:leni:|leni=)([A-Za-z0-9_-]{43})$/)?.[1]||'';
  }catch{}
  if(!k){report('채팅의 비교 코드 전체를 복사해 붙여넣어 주세요.');return;}
  unlockInput.value='';void test('leni',requestedReviewVariant,k);
 };
 if(showTestControls){
  variantRow.setAttribute('role','group');variantRow.setAttribute('aria-label','레니 비교 버전');
  variantRow.style.cssText='display:flex;gap:5px;flex-wrap:wrap;margin-top:8px';
  for(const [variant,title] of [['original','원본'],['A','부분구성'],['B','전체구성']]){
   const b=document.createElement('button');b.type='button';b.textContent=title;b.dataset.leniVersion=variant;b.setAttribute('aria-pressed','false');
   b.style.cssText='flex:1;min-height:44px;padding:4px 7px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';
   b.onclick=()=>void test('leni',variant);variantButtons.set(variant,b);buttons.push(b);variantRow.append(b);
  }
  panel.insertBefore(variantRow,wardrobePanel);panel.insertBefore(unlockRow,wardrobePanel);
 }
 function syncVariant(){
  for(const [variant,b] of variantButtons){
   const active=current?.id==='leni'&&current.variant===variant;
   b.setAttribute('aria-pressed',String(active));b.style.background=active?'#33234c':'#654e85';
  }
  if(current?.id==='leni')holder.dataset.leniVariant=current.variant;else delete holder.dataset.leniVariant;
 }

 function renderWardrobe(){
  wardrobePanel.replaceChildren();wardrobePanel.hidden=!current?.wardrobe;
  if(!current?.wardrobe){delete holder.dataset.hiddenParts;return;}
  const selected=current,wardrobe=selected.wardrobe;
  const title=document.createElement('strong');title.textContent='기본 의상 숨김 테스트';title.style.fontSize='12px';
  const note=document.createElement('div');note.textContent='체크하면 해당 의상만 숨깁니다. 원본의 빈 부분은 A/B와 비교하세요.';note.style.cssText='font-size:11px;margin:3px 0 5px';
  wardrobePanel.append(title,note);
  const sync=()=>{holder.dataset.hiddenParts=[...wardrobe.hidden].join(',');};
  for(const part of wardrobe.parts){
   const wrap=document.createElement('label');wrap.style.cssText='display:flex;align-items:center;gap:7px;min-height:29px;font-size:13px';
   const check=document.createElement('input');check.type='checkbox';check.dataset.pmxPart=part.key;check.checked=wardrobe.hidden.has(part.key);check.disabled=!part.materials.length;
   check.onchange=()=>{if(current!==selected||!canAccess()){check.checked=wardrobe.hidden.has(part.key);return;}wardrobe.set(part.key,check.checked);sync();};
   wrap.append(check,document.createTextNode(part.label+' 숨기기'+(check.disabled?' (파츠 미확인)':'')));wardrobePanel.append(wrap);
  }
  const restore=document.createElement('button');restore.type='button';restore.textContent='기본 의상 모두 복원';restore.style.cssText='width:100%;min-height:32px;margin-top:4px;background:#654e85;color:white;border:1px solid #ac95cf;border-radius:6px';
  restore.onclick=()=>{if(current!==selected||!canAccess())return;wardrobe.restore();renderWardrobe();};wardrobePanel.append(restore);sync();
 }
 const label=id=>id==='santa'?'산타':id==='leni'?'레니':id==='apprentice'?'수제자':'Felix';
 const setBusy=value=>{busy=value;for(const b of [...buttons,unlockSubmit])b.disabled=value;};
 function remove(){
  if(!current)return;current.mojiri?.dispose();current.dance?.dispose();current.sharedFirestarter?.dispose();current.arrest?.dispose();current.skate?.dispose();current.locomotion?.dispose();player.remove(current.group);if(current.disposeModel)current.disposeModel();else if(current.visual)disposeVisual(current.group);else dispose(current.mesh);current=null;renderWardrobe();syncVariant();delete holder.dataset.character;delete holder.dataset.motionState;delete holder.dataset.motionError;delete holder.dataset.poseDelta;rig.visible=previous;reset.disabled=turn.disabled=shadowToggle.disabled=true;shadowToggle.textContent='몸체 그림자: 끔';
 }
 function disposeVisual(group){
  const geometry=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  group.traverse(o=>{
   if(o.geometry)geometry.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(m)materials.add(m);
  });
  for(const m of materials){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}
  for(const v of [...geometry,...textures,...skeletons])v.dispose();
 }
 const selectCharacter=(id,...args)=>id==='santa'?showSanta(id):id==='apprentice'?showApprentice():test(id,...args);
 async function promptSantaCode(opening){
  if(!opening()||document.querySelector('dialog[open]'))return '';
  return new Promise(resolve=>{
   const dialog=document.createElement('dialog');dialog.id='santaPlayableKeyDialog';dialog.style.cssText='width:min(390px,calc(100% - 24px));border:1px solid #b49fc9;border-radius:10px;padding:14px;color:#382747';
   const form=document.createElement('form');form.innerHTML='<h2 style="margin:0 0 8px">산타 이동 테스트</h2><label style="display:grid;gap:5px">산타 이동 테스트 코드<input type="password" required spellcheck="false" autocomplete="off" style="min-height:36px"></label><button type="submit">이동 테스트 시작</button><button type="button" data-cancel>취소</button>';
   const input=form.querySelector('input');let answer='';
   dialog.append(form);document.body.append(dialog);
   form.onsubmit=e=>{e.preventDefault();if(opening())answer=input.value.trim();input.value='';dialog.close();};
   form.querySelector('[data-cancel]').onclick=()=>dialog.close();
   dialog.addEventListener('close',()=>{input.value='';dialog.remove();resolve(answer);},{once:true});
   dialog.addEventListener('keydown',e=>e.stopPropagation());dialog.addEventListener('keyup',e=>e.stopPropagation());
   try{dialog.showModal();}catch{dialog.remove();resolve('');}
  });
 }
 async function showSanta(id){
  const allowed=()=>showTestControls&&canAccess()&&canSelect(id);
  const opening=()=>allowed()&&canSwitch();
  if(!allowed()||busy)return false;
  if(!opening()){report('안전한 바닥에서 산타를 선택해 주세요.');return false;}
  if(current?.id===id)return true;
  setBusy(true);
  const group=new T.Group();group.name='Santa test player';group.visible=false;
  let model,locomotion,santa;
  try{
   santa=await import('./santa-playable-test-admin.mjs?v=santa-v4-only-408');
   if(!opening())return false;
   let code=santa.savedSantaCode();
   if(!santa.validSantaCode(code))code=await promptSantaCode(opening);
   if(!opening()||!code)return false;
   report('산타 이동 모델 불러오는 중');
   model=await santa.loadSantaPlayable(T,{code,canAccess:opening});
   if(!opening())return false;
   group.scale.setScalar(LENI_STANDING_HEIGHT/(model.modelHeight*Math.max(.001,player.getWorldScale(new T.Vector3()).y)));
   group.add(model.scene);player.add(group);group.updateMatrixWorld(true);
   locomotion=createSantaLocomotion(T,{mesh:model.mesh,group});
   let santaDanceRig=null;
   {
    if(model.mesh.skeleton.bones.length<53)throw Error('Santa preview rig is incomplete');
    const {prepareSantaMeasuredRig}=await import('./santa-dance-rig-lab.mjs?v=santa-v4-only-408');
    if(!opening())return false;
    prepareSantaMeasuredRig(T,model.scene,model.mesh,id);santaDanceRig=model.scene;
   }
   if(!opening())return false;
   closeReviewEntry();remove();previous=rig.visible;rig.visible=false;
   group.visible=true;current={id,group,mesh:model.mesh,santaDanceRig,locomotion,disposeModel:model.dispose,lastSample:0,lastPose:null,poseDelta:0};
   holder.dataset.character=id;holder.dataset.motionState='대기';
   reset.disabled=turn.disabled=false;shadowToggle.disabled=true;
   santa.rememberSantaCode(code);
   renderWardrobe();syncVariant();report('산타 이동 테스트 · 걷기·달리기·점프');
   return true;
  }catch(e){if(e?.name==='SantaCodeError')santa?.rejectSantaCode();report(e?.message||'산타 이동 테스트를 시작하지 못했어요.');return false;}
  finally{if(current?.group!==group){locomotion?.dispose();model?.dispose();group.removeFromParent();}setBusy(false);}
 }
 async function selectTestCharacter(id){
  if(!showTestControls||!canAccess())return;
  if(await selectCharacter(id)&&canAccess())onTestCharacterSelected(id);
 }
 leni.onclick=()=>void selectTestCharacter('leni');felix.onclick=()=>void selectTestCharacter('felix');apprentice.onclick=()=>void selectTestCharacter('apprentice');
 async function showApprentice(){
  if(!showTestControls||!canAccess()||!canSelect('apprentice')||busy)return false;
  if(!canSwitch()){report('안전한 바닥에서 캐릭터를 바꿔 주세요.');return false;}
  if(current?.visual)return true;
  setBusy(true);report('수제자 모델 불러오는 중');
  const group=new T.Group();group.name='Apprentice player test';
  try{
   const {buildApprenticeVisual}=await import('./academy-apprentice-visual.mjs?v=grounded-mages1');
   if(!canAccess()||!canSelect('apprentice')||!canSwitch())return false;
   const visual=buildApprenticeVisual(T,{room:{root:group},x:0,z:0,loadApprovedModel:true,dancePlayer:true,walkerPreview:true});
   if(!await visual.ready)throw Error('승인된 수제자 모델을 불러올 수 없습니다.');
   if(!canAccess()||!canSelect('apprentice')||!canSwitch()){report('안전한 바닥에서 다시 선택해 주세요.');return false;}
   visual.root.rotation.y=0;group.scale.setScalar(1/player.scale.y);
   closeReviewEntry();remove();previous=rig.visible;rig.visible=false;player.add(group);
   current={id:'apprentice',group,visual};
   holder.dataset.character='apprentice';holder.dataset.motionState='외형 테스트';reset.disabled=turn.disabled=false;
   renderWardrobe();syncVariant();report('수제자 테스트 · FIRESTARTER / 체포 / 모지리 재생 지원');
   return true;
  }catch(e){report('수제자 모델을 불러오지 못했어요: '+(e?.message||e));return false;}
  finally{if(current?.group!==group)disposeVisual(group);setBusy(false);}
 }
 async function test(id,variant='original',manualKey=''){
  if(!canAccess()||busy||!['leni','felix'].includes(id)||!canSelect(id))return false;
  if(variant!=='original'&&(!showTestControls||id!=='leni'||!variantButtons.has(variant)))return false;
  if(id==='leni'&&current?.id==='leni'&&showTestControls&&!canSwitch()){report('춤을 멈추고 안전한 바닥에서 비교 버전을 바꿔 주세요.');return false;}
  const key=variant==='original'?'':manualKey||getLeniReviewKey();
  if(variant!=='original'&&!key){reviewEntry(variant);return false;}
  if(variant==='original')closeReviewEntry();
  let variantModule=null;
  setBusy(true);report(label(id)+' 모델 불러오는 중');
  try{
   let file=null;
   const assets={leni:{name:'Leni.zip',bytes:2655227},felix:{name:'Summer Fest_Felix.zip',bytes:3688136}};
   const asset=assets[id];
   if(asset){
    try{
     const res=await fetch(new URL('./assets/character-test/'+encodeURIComponent(asset.name),import.meta.url),{cache:'no-cache'});
     if(res.ok){
      const candidate=await res.blob();
      if(candidate.size===asset.bytes){
       const header=new Uint8Array(await candidate.slice(0,4).arrayBuffer());
       if(header[0]===80&&header[1]===75&&header[2]===3&&header[3]===4)file=candidate;
      }
     }
    }catch(e){console.warn('Bundled character unavailable',id,e);}
   }
   if(!canAccess())return;
   if(!file&&showTestControls&&variant==='original')try{file=await modelStorage('readonly',id);}catch(e){console.warn('Stored model unavailable',e);}
   if(!canAccess())return;
   if(!(file instanceof Blob)){report(label(id)+' 원본 파일을 찾을 수 없습니다.');return;}
   if(variant!=='original'){
    variantModule=await import('./leni-pmx-variants-admin.mjs?v=recovery2');
    file=await variantModule.buildLeniReviewZip(file,variant,key,()=>canAccess()&&showTestControls);
    rememberLeniReviewKey(key);closeReviewEntry();
   }
   const preserve=id==='leni'&&current?.id==='leni'&&showTestControls;
   if(preserve&&!canSwitch())return false;
   return await showModel(id,file,false,variant,variantModule,preserve);
  }catch(e){if(e?.code==='LENI_REVIEW_KEY')reviewEntry(variant,e.message);else report('모델을 불러오지 못했어요: '+(e?.message||e));}
  finally{setBusy(false);}
 }
 reset.onclick=()=>{if(showTestControls&&canAccess()&&!busy){remove();onUsagiVersion(1);holder.dataset.usagiVersion='1';for(const b of row.querySelectorAll('[data-usagi-version]'))b.setAttribute('aria-pressed',String(b.dataset.usagiVersion==='1'));onTestCharacterSelected('usagi');report('기존 우사기 복원');}};
 turn.onclick=()=>{if(current&&canAccess())current.group.rotation.y+=Math.PI;};
 shadowToggle.onclick=()=>{if(!current||!canAccess())return;current.mesh.receiveShadow=!current.mesh.receiveShadow;current.tone.apply(current.mesh.receiveShadow);shadowToggle.textContent='몸체 그림자: '+(current.mesh.receiveShadow?'켬':'끔');};
 async function showModel(id,file,persist,variant='original',variantModule=null,preserve=false){
  const versionTitle=variantModule?.LENI_VERSIONS[variant]||'원본';
  report(label(id)+' '+versionTitle+' · 모델과 텍스처 불러오는 중');let mesh=null;
  try{
   mesh=await loadOriginalPmx(T,file);if(!canAccess()){dispose(mesh);return;}
   if(preserve&&!canSwitch()){dispose(mesh);return false;}
   mesh.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(mesh,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   if(!Number.isFinite(size.y)||size.y<.001)throw Error('모델 크기 계산 실패');
   if(adminArrestV005Enabled())applyPmxHeadProportion(T,mesh,.8);
   const group=new T.Group();group.name='Local original PMX';const targetHeight=id==='leni'?LENI_STANDING_HEIGHT:2.7;group.scale.setScalar(targetHeight/(size.y*player.scale.y));
   mesh.position.set(-center.x,-bounds.min.y,-center.z);mesh.castShadow=true;mesh.receiveShadow=false;mesh.frustumCulled=false; // PMX-only self-shadow isolation; keep ground shadow.
   const old=preserve?current:null;
   const baseWardrobe=createPmxWardrobe(mesh,id);
   const wardrobe=variantModule?variantModule.wrapLeniWardrobe(baseWardrobe,mesh,variant):baseWardrobe;
   if(old){group.rotation.copy(old.group.rotation);for(const key of old.wardrobe.hidden)wardrobe.set(key,true);}
   group.add(mesh);remove();previous=rig.visible;rig.visible=false;player.add(group);
   const tone=createPmxTone(mesh);tone.apply(false);
   current={id,variant,group,mesh,tone,wardrobe,dance:null,sharedFirestarter:null,sharedFirestarterActive:false,sharedFirestarterError:null,arrest:null,arrestActive:false,arrestError:null,locomotion:null,skate:null,seatPose:null,motionError:null,motionState:null,lastSample:0,lastPose:null,poseDelta:0};holder.dataset.character=id;holder.dataset.motionState='loading';delete holder.dataset.motionError;delete holder.dataset.poseDelta;mesh=null;reset.disabled=turn.disabled=shadowToggle.disabled=false;shadowToggle.textContent='몸체 그림자: 끔';renderWardrobe();syncVariant();
   if(showTestControls)try{current.arrest=createPmxArrestSampler(T,{mesh:current.mesh,group});}catch(e){current.arrestError=e?.message||String(e);console.warn('PMX ARREST setup',id,e);} 
   try{current.locomotion=(id==='leni'?createLeniLocomotion:createFelixLocomotion)(T,{mesh:current.mesh,group});}catch(e){current.motionError=e?.message||String(e);holder.dataset.motionError=current.motionError;holder.dataset.motionState='error';console.error('PMX locomotion initialization failed',id,e);report(label(id)+' 이동 연결 실패: '+current.motionError);}
   try{current.skate=createPmxSkate(T,{mesh:current.mesh,group});}catch(e){console.warn('PMX skate initialization failed',id,e);}
   try{current.seatPose=createPmxSeat(T,{mesh:current.mesh,group});}catch(e){console.warn('PMX seat initialization failed',id,e);}
   const g=current.mesh.geometry;
   let saved='';if(persist){try{await modelStorage('readwrite',id,file);saved=' · 이 기기에 저장 완료';}catch(e){saved=' · 이번 실행만 사용 가능(저장 실패)';}}if(canAccess())report(label(id)+' '+versionTitle+' · '+g.attributes.position.count.toLocaleString()+' 정점 / '+(g.index?g.index.count/3:g.attributes.position.count/3).toLocaleString()+' 삼각형 · '+(current?.locomotion?(id==='leni'?'걷기 / 스킵 대시 / 대시 점프 시험 연결':'걷기 / 달리기 대시 / 회전 도약 시험 연결'):'이동 가능, 관절 모션 미연결: '+(current?.motionError||'원인 미확인'))+saved);
   return current?.id===id&&current.variant===variant&&!current.motionError;
  }catch(e){dispose(mesh);console.warn('Local PMX failed',e);report('PMX 불러오기 실패: '+(e?.message||e));}
 }
 async function prepareFirestarter(canPrepare=()=>true){
  const selected=current;
  if(!selected||!canAccess())return !selected;

  if(selected.sharedFirestarter&&!selected.sharedFirestarterError)return true;
  try{
   if(selected.visual||selected.santaDanceRig){
    const {createDancePose}=await import('./common-dance-engine.mjs?v=neon-planted-389');
    if(current!==selected||!canAccess()||!canPrepare())return false;
    if(selected.sharedFirestarter&&!selected.sharedFirestarterError)return true;
    const motion=await createDancePose(T,{id:'firestarter',characterId:selected.id,original:selected.santaDanceRig??selected.visual.danceRig,floorRoot:selected.group,rootTravel:false,canPlay:()=>canAccess()&&current===selected&&canPrepare()});
    selected.sharedFirestarter={sampleAt(t){if(!Number.isFinite(t))return false;motion.apply(t);return true;},restore(){motion.dispose();},dispose(){motion.dispose();}};
    selected.sharedFirestarterError=null;return true;
   }
   const mod=await import('./leni-firestarter-retarget-admin.mjs?v=neon-planted-389'),clip=await mod.preloadLeniFirestarter();
   if(current!==selected||!canAccess()||!canPrepare())return false;
   if(selected.sharedFirestarter&&!selected.sharedFirestarterError)return true;
   selected.skate?.reset();selected.locomotion?.reset();
   selected.sharedFirestarter?.dispose();
   selected.sharedFirestarter=mod.createLeniFirestarter(T,{mesh:selected.mesh,group:selected.group,clip,characterId:selected.id,externalClock:true,rootTravel:false,canAccess:()=>canAccess()&&current===selected});
   selected.sharedFirestarterError=null;return true;
  }catch(e){if(current===selected&&canPrepare())selected.sharedFirestarterError=e?.message||String(e);return false;}
 }
 function prepareMojiri(){
  if(!current||!canAccess())return !current;
  if(current.mojiri)return true;
  try{
   current.sharedFirestarter?.restore();current.locomotion?.reset();current.skate?.reset();
   const danceRig=current.visual?.danceRig??current.mesh;
   current.mojiri=withApprenticeGroundBind(danceRig,()=>createMojiriHumanoid(T,{rig:danceRig,floorRoot:current.group,sourceRig:rig,sourceLimbs}));return true;
  }catch(e){report('모지리 골격 연결 실패: '+e.message);return false;}
 }
 return {select:selectCharacter,prepareFirestarter,prepareMojiri,restore(){if(busy)return false;remove();return true;},get selected(){return current?.id??null;},get motionRig(){return current?.santaDanceRig??current?.visual?.danceRig??current?.mesh??null;},get apprenticeDancing(){return !!current?.visual?.root.userData.apprenticeDancing;},get arrestReady(){return !!current?.arrest&&!current.arrestError;},get firestarterReady(){return !!current?.sharedFirestarter&&!current.sharedFirestarterError;},get firestarterError(){return current?.sharedFirestarterError;},get dancing(){return !!current?.dance?.active;},get danceSample(){const d=current?.dance;return d?.active?{id:'firestarter',time:d.sampleTime,gap:d.gap,ready:d.ready,cycle:d.cycle}:null;},get skateContacts(){return current?.skate?.active?current.skate.contacts:null;},play(id){if(current?.id!=='leni'||id!=='firestarter'||!canAccess())return false;if(!current.dance){report('레니 안무 준비 중 또는 연결 실패');return false;}try{current.locomotion?.reset();return current.dance.start();}catch(e){current.dance.stop();report('레니 춤 재생 실패: '+e.message);return false;}},stop(){if(current?.mojiri){current.mojiri.dispose();current.mojiri=null;}if(current?.dance?.active)current.dance.stop();if(current?.sharedFirestarterActive){current.sharedFirestarter?.restore();current.sharedFirestarterActive=false;current.locomotion?.reset();}if(current?.arrestActive){current.arrest?.restore();current.arrestActive=false;current.locomotion?.reset();}},update(dt,motion={}){holder.hidden=!canAccess();if(!canAccess()){remove();return;}if(!current)return;rig.visible=false;
  try{
   if(motion.mojiriTime!==undefined&&current.mojiri){
    current.visual?.update(performance.now()/1000,{dancing:true});if(!current.mojiri.sample(motion.mojiriTime))throw Error('모지리 자세 적용 실패');holder.dataset.motionState='모지리';return;
   }
   if(current.mojiri){current.mojiri.dispose();current.mojiri=null;}
   if(current.visual){
    const dancing=motion.apprenticeArrest===true||motion.firestarterTime!==undefined;
    if(!dancing&&current.sharedFirestarterActive){current.sharedFirestarter.restore();current.sharedFirestarterActive=false;}
    current.visual.update(performance.now()/1000,{dancing});
    if(motion.firestarterTime!==undefined&&current.sharedFirestarter){
     current.sharedFirestarterActive=true;current.sharedFirestarter.sampleAt(motion.firestarterTime);
    }
    holder.dataset.motionState=motion.apprenticeArrest?'ARREST':dancing?'FIRESTARTER':'외형 테스트';return;
   }
  }catch(error){
   current.mojiri?.dispose();current.mojiri=null;current.sharedFirestarter?.restore();current.sharedFirestarterActive=false;
   current.sharedFirestarterError=motion.firestarterTime===undefined?null:String(error?.message??error);
   current.visual?.update(performance.now()/1000);holder.dataset.motionState='error';
   report('안무 재생 실패: '+error.message);return false;
  }
  try{
   // Movement changes player.position/rotation before the PMX pose. Refresh
   // ancestors first so all bone/world-space calculations use this frame.
   player.updateWorldMatrix(true,false);
   if(motion.firestarterTime!==undefined&&current.sharedFirestarter&&!current.sharedFirestarterError){try{if(!current.sharedFirestarterActive){current.dance?.stop();current.skate?.reset();current.locomotion?.reset();current.sharedFirestarter.restore();current.sharedFirestarterActive=true;}if(!current.sharedFirestarter.sampleAt(motion.firestarterTime))throw Error('FIRESTARTER pose rejected');player.updateMatrixWorld(true);current.mesh.skeleton.update();holder.dataset.motionState='FIRESTARTER';return;}catch(e){current.sharedFirestarterError=e?.message||String(e);current.sharedFirestarter.restore();current.sharedFirestarterActive=false;report('FIRESTARTER 연결 실패: '+current.sharedFirestarterError);}}
   if(current.sharedFirestarterActive){current.sharedFirestarter.restore();current.sharedFirestarterActive=false;current.locomotion?.reset();}
   if(motion.arrestPose&&current.arrest&&!current.arrestError){try{if(!current.arrestActive){current.dance?.stop();current.skate?.reset();current.locomotion?.reset();current.arrest.restore();current.arrestActive=true;}if(!current.arrest.sample(motion.arrestPose))throw Error('ARREST pose rejected');holder.dataset.motionState='ARREST';return;}catch(e){current.arrestError=e?.message||String(e);current.arrest.restore();current.arrestActive=false;report('ARREST 연결 실패: '+current.arrestError);}}
   if(current.arrestActive){current.arrest.restore();current.arrestActive=false;current.locomotion?.reset();}
   if(current.dance?.active&&(motion.blocked||motion.seat||motion.speed>.08||motion.air||motion.dashJump||motion.dash))current.dance.stop();
   let state='대기';if(current.skate?.active&&(!motion.skate||motion.blocked||motion.seat||current.dance?.active)){current.skate.reset();current.locomotion?.reset();}
   if(current.dance?.active){current.dance.update(performance.now());state='FIRESTARTER';}
   else if(motion.seat&&current.seatPose){current.seatPose.apply(motion.seat.progress,motion.seat.height);state='앉기';}
   else if(motion.skate&&current.skate&&!motion.blocked){if(!current.skate.active)current.locomotion?.reset();current.skate.update(dt,motion);state=({glide:'스케이트 · 스파이럴 활주',prep:'스케이트 · 악셀 준비',flight:'스케이트 · 악셀 4½회전',land:'스케이트 · 착지'})[motion.skate.stage]||'스케이트';}
   else if(current.locomotion){current.locomotion.update(dt,motion);state=motion.blocked?'대기':motion.dashJump?'대시 점프 '+motion.dashJump.stage:motion.air?(motion.airDash?'공중 대시':motion.jumpCount>=2?'2단 점프':'점프'):motion.speed>.08?(motion.dash?(current.id==='leni'?'스킵 대시':'달리기 대시'):'걷기'):'대기';}
   else if(current.motionError){holder.dataset.motionState='error';return;}
   player.updateMatrixWorld(true);current.mesh.skeleton.update();
   if(state!==current.motionState||holder.dataset.motionState!==state){current.motionState=state;info.textContent=label(current.id)+' 모션 연결 · '+state;holder.dataset.motionState=state;}
   if(new URLSearchParams(location.search).has('pmxVerify')&&performance.now()-current.lastSample>100){
    current.lastSample=performance.now();const g=current.mesh.geometry.attributes.position,v=new T.Vector3(),sample=[];
    for(let i=0;i<g.count;i+=Math.max(1,Math.floor(g.count/128))){current.mesh.applyBoneTransform(i,v.fromBufferAttribute(g,i));sample.push(v.x,v.y,v.z);}
    if(current.lastPose){let delta=0;for(let i=0;i<sample.length;i++)delta=Math.max(delta,Math.abs(sample[i]-current.lastPose[i]));current.poseDelta=Math.max(current.poseDelta,delta);}
    current.lastPose=sample;holder.dataset.poseDelta=String(current.poseDelta);
   }
  }catch(e){current.dance?.stop();current.skate?.reset();current.locomotion?.dispose();current.locomotion=null;current.motionError=e?.message||String(e);holder.dataset.motionError=current.motionError;holder.dataset.motionState='error';console.error('PMX locomotion runtime failed',current.id,e);report(label(current.id)+' 모션 오류: '+current.motionError);}
 },dispose(){remove();holder.remove();}};
}
