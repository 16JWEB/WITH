import {decodeSharedDance,resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-421';

const entries={
  "A": {
    "hashes": {
      "shared.motion": "6d3d837eb9629ccaa9ef999d48087ae6533dd43dfb8fcac13ac1ef1fc9ad7e49",
      "support.bin": "fa5fab518a9cebb2a14fb7ca654844dac7f4f55d0e6ec9d0961bdd102ab7ead0",
      "face.f32": "cb11fb8f5a5aab51763480cd2c1edd20711641fac1554b0b9956f245db50f656"
    },
    "slot": [
      -1.287125,
      -0.01925
    ]
  },
  "B": {
    "hashes": {
      "shared.motion": "5f286c050b700b031f289d5e23a0823e027ec4fe9dde7296e0dd2a3b70c2f78f",
      "support.bin": "e302087789bcf0dd208aaa5435fc9f20ce9fe3d324d287a4fe8b42cd918ad695",
      "face.f32": "7f5ca6a78b08dbee1e2aa2c5c9a3c5393ed2a1594b3b37fcffc422807d0a1d78"
    },
    "slot": [
      -0.525,
      0.11655
    ]
  },
  "C": {
    "hashes": {
      "shared.motion": "790b0cf0465abb4aeae2dc2ca80b8cb434d8814575fecdedc524c5fea664c8c6",
      "support.bin": "9715cac2b20019e6a5166711a86213be178ed12c6d9d202d8e10443947113928",
      "face.f32": "55177b0bc6184631e90552b9ff3bfa3498b15cb388451d6ce00e3705eccb6f41"
    },
    "slot": [
      0.15925,
      -0.21035
    ]
  },
  "D": {
    "hashes": {
      "shared.motion": "36fe519c087eb51dfe61073b9ce03f62d98d65b1eb3039b4d92487d96dd0848d",
      "support.bin": "6d58ebb45fc9aa9d685b47146f28fcae0c6ab8f41252afd1367ece7552378563",
      "face.f32": "f3957fcc5379b108d9efdf30da75194ea3da370cc5408a88d948e950100137f0"
    },
    "slot": [
      0.8582,
      0.098525
    ]
  },
  "E": {
    "hashes": {
      "shared.motion": "860a00b58030c62858c5655e748b32fe66b713f150f7443468356944d75f19cf",
      "support.bin": "fa9f86fac7374a79ad683464ac858df0aac35a0c553bc3a3474fde0a1edddf7b",
      "face.f32": "b7602809e3a11a0f1c577f4379beb49fcc68bede995d0b78f39e56a29f8f9c73"
    },
    "slot": [
      1.581825,
      -0.10815
    ]
  }
};
const dir=new URL('../assets/motion/itsme/',import.meta.url);
const audio=new URL('ITSME_S.m4a?v=1d7d9923c056',dir).href;
const names=Object.keys(entries);
export const tracks=Object.fromEntries(names.map(k=>['itsme-'+k,{name:'잇츠미 '+k,audio,duration:139.4}]));
export function plan(lead,partner,count){
 const group=count===4?[lead,...names.filter(k=>k!==lead)]:[lead,partner];
 if((count!==4&&count!==1)||new Set(group).size!==group.length||group.some(k=>!names.includes(k)))return null;
 const [x,z]=entries[lead].slot;
 return {itsme:true,roles:group.map(k=>'itsme-'+k),offsets:group.slice(1).map(k=>[entries[k].slot[0]-x,entries[k].slot[1]-z])};
}
const shopDuetId=(lead,partner)=>'itsme-shop-duet-'+lead+'-'+partner;
const shopGroupId='itsme-shop-group';
export const shopPlans=Object.freeze(Object.fromEntries([
 ...names.flatMap(lead=>names.filter(partner=>lead!==partner).map(partner=>[shopDuetId(lead,partner),plan(lead,partner,1)])),
 [shopGroupId,plan('A','B',4)],
]));
export const shopTracks=Object.freeze(Object.fromEntries(Object.entries(shopPlans).map(([id,group])=>[id,tracks[group.roles[0]]])));
const cache=new Map();
export async function motion(id){
 if(!Object.hasOwn(tracks,id))throw Error('잇츠미 역할 확인 필요');
 const k=id.slice(-1);
 if(!cache.has(k)){
  const read=async name=>{
   const hash=entries[k].hashes[name];
   const r=await fetch(new URL(k+'/'+name+'?v='+hash.slice(0,12),dir));
   if(!r.ok)throw Error('잇츠미 파일 로드 실패 '+name);
   const b=await r.arrayBuffer();
   if(globalThis.crypto?.subtle){
    const actual=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
    if(actual!==hash)throw Error('잇츠미 파일 버전 오류 '+name);
   }
   return b;
  };
  cache.set(k,Promise.all(['shared.motion','support.bin','face.f32'].map(read)).then(([raw,s,f])=>{
   const clip=decodeSharedDance(raw),h=new DataView(s);
   if(clip.count!==8364||clip.fps!==60||h.getUint32(0)!==0x57465331||h.getUint32(4,true)!==clip.count||s.byteLength!==8+clip.count*3||f.byteLength!==clip.count*32)throw Error('잇츠미 시간축 오류');
   return {...clip,support:new Uint8Array(s,8),face:new Float32Array(f),stageTravelScale:1.75,rootTravelDepth:1.75,headMarkersFromBvh:true};
  }).catch(e=>{cache.delete(k);throw e;}));
 }
 return cache.get(k);
}

export function detail(T,pose,clip,options,profile){
 const root=options.original;
 const eyes=[],morphs=[],meshes=[];
 const dict=[['jawOpen','mouthOpen','Fcl_MTH_A','あ'],['mouthPucker','Fcl_MTH_U','う'],['mouthSmileLeft','Fcl_MTH_Fun','にやり'],['mouthSmileRight'],['eyeBlinkLeft','Fcl_EYE_Close_L','Fcl_EYE_Close','まばたき'],['eyeBlinkRight','Fcl_EYE_Close_R']];
 root.traverse(o=>{
  if(o.isSkinnedMesh){meshes.push([o,o.frustumCulled]);o.frustumCulled=false;}
  if(o.isBone&&/^(左目|右目|J_Adj_[LR]_FaceEye|LeftEye|RightEye)$/i.test(o.name))eyes.push([o,o.quaternion.clone()]);
  if(o.morphTargetDictionary&&o.morphTargetInfluences)dict.forEach((keys,c)=>{
   const key=keys.find(k=>Object.hasOwn(o.morphTargetDictionary,k));
   if(key){const idx=o.morphTargetDictionary[key],a=o.morphTargetInfluences;morphs.push([a,idx,c,a[idx],key]);}
  });
 });
 const m=profile.family==='compact'?null:resolveDanceSkeleton(root,profile.mapping).mapping;
 const feet=m?.footL&&m?.footR?[m.footL,m.footR]:null;
 const sole=feet&&options.groundHeightAt?createStandingSoleSampler(T,root,feet.map(ankle=>({ankle})),{syncAttachedBind:true,includeEdges:true}):null;
 const angle=new T.Euler(),turn=new T.Quaternion(),point=new T.Vector3(),offset=new T.Vector3();
 const pelvis=m?.pelvis;
 function restore(){
  if(pelvis&&offset.lengthSq()){pelvis.position.sub(offset);offset.set(0,0,0);pelvis.updateWorldMatrix(true,true);}
 }
 const play=pose.apply.bind(pose),dispose=pose.dispose.bind(pose);
 pose.apply=t=>{
  restore();play(t);
  const i=Math.max(0,Math.min(clip.count-1,Math.round(t*60))),j=i*8,f=clip.face;
  for(const [a,n,c,b,k] of morphs){
   const v=k==='まばたき'||k==='Fcl_EYE_Close'?(f[j+4]+f[j+5])/2:k==='にやり'||k==='Fcl_MTH_Fun'?(f[j+2]+f[j+3])/2:f[j+c];
   a[n]=b+(1-b)*Math.max(0,Math.min(1,v));
  }
  turn.setFromEuler(angle.set(-f[j+7],f[j+6],0));
  for(const [eye,base] of eyes)eye.quaternion.copy(base).multiply(turn);
  if(sole&&pelvis?.parent){
   const w=Math.max(clip.support[i*3],clip.support[i*3+1])/255;
   if(w>.15&&clip.support[i*3+2]<13){
    root.updateWorldMatrix(true,true);
    let gap=Infinity;
    for(let s=0;s<2;s++){
     feet[s].getWorldPosition(point);
     gap=Math.min(gap,sole(s)-options.groundHeightAt(point.x,point.z));
    }
    const source=Math.min(...[15,16,17,18,19,20].map(h=>clip.positions[210*i+h*3+1]))*.000175;
    if(Number.isFinite(gap)&&gap>source+.0001){
     pelvis.getWorldPosition(point);point.y-=Math.min(gap-source,.18)*Math.min(1,(w-.15)/.5);
     offset.copy(pelvis.parent.worldToLocal(point)).sub(pelvis.position);
     pelvis.position.add(offset);pelvis.updateWorldMatrix(true,true);
    }
   }
  }
 };
 pose.dispose=()=>{
  restore();
  for(const [o,c] of meshes)o.frustumCulled=c;
  for(const [eye,base] of eyes)eye.quaternion.copy(base);
  for(const [a,n,,b] of morphs)a[n]=b;
  dispose();
 };
 return pose;
}
export function addRow(list,{academyMode,select,play,cloneCount,notify}){
 const row=document.createElement('div');
 row.dataset.danceId='itsme';row.className='dance-product-row';
 row.style.cssText='display:flex;flex-direction:column;align-items:stretch;gap:7px';
 const title=document.createElement('strong');title.textContent='잇츠미 · IT’S ME';row.append(title);
 const controls=document.createElement('div');controls.className='dance-product-controls';controls.style.flexWrap='wrap';row.append(controls);
 function button(text,handler){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=handler;controls.append(b);return b;
 }
 for(const k of names){
  const id='itsme-'+k;
  const b=button(k,()=>academyMode?select(id):play(id));
  if(academyMode){b.dataset.dancePreview=id;b.dataset.previewLabel=k;}
  b.setAttribute('aria-label','잇츠미 '+k+(academyMode?' 미리보기':' 춤추기'));
 }
 const setup=document.createElement('div');setup.hidden=true;setup.className='itsme-role-controls';
 function role(label,index){
  const field=document.createElement('label');field.className='itsme-role-field';
  const caption=document.createElement('span');caption.textContent=label;
  const choice=document.createElement('span');choice.className='itsme-role-choice';
  const picker=document.createElement('select');picker.className='itsme-role-picker';picker.setAttribute('aria-label',label);
  for(const name of names)picker.add(new Option(name,name));
  picker.selectedIndex=index;
  // Keep role navigation inside the inventory instead of sending it to the world.
  picker.addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   const next={ArrowUp:picker.selectedIndex-1,ArrowDown:picker.selectedIndex+1,Home:0,End:picker.options.length-1}[e.key];
   if(next===undefined){if(e.key===' ')e.stopPropagation();return;}
   e.preventDefault();e.stopPropagation();
   const index=Math.max(0,Math.min(picker.options.length-1,next));
   if(index===picker.selectedIndex)return;
   picker.selectedIndex=index;
   picker.dispatchEvent(new Event('input',{bubbles:true}));
   picker.dispatchEvent(new Event('change',{bubbles:true}));
  });
  const chevron=document.createElement('span');chevron.className='itsme-role-chevron';chevron.setAttribute('aria-hidden','true');
  choice.append(picker,chevron);field.append(caption,choice);setup.append(field);return picker;
 }
 if(academyMode){
  const roles=[['듀엣 첫 배역',0],['듀엣 둘째 배역',1]].map(([label,index])=>role(label,index));
  const [first,second]=roles;
  const duet=button('듀엣',()=>{setup.hidden=!setup.hidden;duet.setAttribute('aria-expanded',String(!setup.hidden));});
  duet.setAttribute('aria-expanded','false');
  const start=document.createElement('button');start.type='button';start.textContent='듀엣 재생';start.dataset.previewLabel=start.textContent;
  const syncDuet=()=>{start.disabled=first.value===second.value;start.dataset.dancePreview=shopDuetId(first.value,second.value);start.setAttribute('aria-pressed','false');};
  for(const picker of roles)picker.addEventListener('change',syncDuet);
  start.onclick=()=>{if(!start.disabled)select(start.dataset.dancePreview);};
  syncDuet();setup.append(start);
  const group=button('5인 군무',()=>select(shopGroupId));group.dataset.dancePreview=shopGroupId;group.dataset.previewLabel=group.textContent;
  row.append(setup);
 }else{
  row.append(setup);
  const me=role('내 역할',0),other=role('분신',1);
  const begin=document.createElement('button');begin.type='button';begin.textContent='함께 추기';setup.append(begin);
  function mode(count){
   setup.hidden=false;other.closest('label').hidden=count===4;
   begin.onclick=()=>{
    if(cloneCount()!==count)return notify('먼저 분신 '+count+'명을 소환해 주세요.');
    const p=plan(me.value,other.value,count);
    if(!p)return notify('서로 다른 두 역할을 골라 주세요.');
    play(p.roles[0],p);
   };
  }
  button('듀엣',()=>mode(1));button('5인 군무',()=>mode(4));
 }
 list.append(row);
}
