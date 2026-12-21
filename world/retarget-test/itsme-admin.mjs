import {decodeSharedDance,resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-421';

const entries={
  "A": {
    "hashes": {
      "shared.motion": "21031a4263e2143a724feece64c48dbf7452948194934464c8e47eb000b5e608",
      "support.bin": "831811ba19585a2badbd7a71882984fbac89f8ab7c3ace8a53151382f1b865a6",
      "face.f32": "d3019efccf0c55c9492a0d93e97ebbc25f61ab7c1d3c71424d51c7901f951a67"
    },
    "slot": [
      -1.28555,
      0.003413
    ]
  },
  "B": {
    "hashes": {
      "shared.motion": "84d414b86cf703a94deae6dfa427c3ffb96352f782d4e0adcb731b7caa0d801e",
      "support.bin": "3f523b9a0f9e9b6e84808af71c1e3eca397b6894e78216629674210ef1db32c0",
      "face.f32": "e4c193495b772c544c1d5e0dce00246ebb34bde7427b5269efad556bb5291639"
    },
    "slot": [
      -0.525525,
      0.041562
    ]
  },
  "C": {
    "hashes": {
      "shared.motion": "db26dfe10e5465b3f2bb5ec3893f6517f5b3f50825da95aca1f709a713272190",
      "support.bin": "7728f11feac4267135d1ad2ab71f9f574c87b935d8d0c08a915211def7b9a6f6",
      "face.f32": "ae26eb8564585127143880ce93c4f9f994d21a71cac34370f446e9439737011e"
    },
    "slot": [
      0.161525,
      -0.266
    ]
  },
  "D": {
    "hashes": {
      "shared.motion": "d9747dbc978a78173bd61f1883b7cb761aaa152999063ca8166377ce0989811d",
      "support.bin": "1ffd8311f50d3a03b69ec73c1ebdbe0c6564fbaf02bd74b638ef25bea6b0da53",
      "face.f32": "74f89da56992d0edf99ef0f4b45eae67d152707dc03a35173dc175a978e072cd"
    },
    "slot": [
      0.857675,
      0.030625
    ]
  },
  "E": {
    "hashes": {
      "shared.motion": "400fbeedce76046d4c7a962a9c04b19a9919d42781066c1a769d33d844148027",
      "support.bin": "97567cb437736cafcf21ea847f02de73b4ec8a63c351d6c0e1f3e04cc9c26da9",
      "face.f32": "faa3e748d8e3b0d2cc0c43442c774ae3060b5ad02c1505ce6046e9cb66a70e0a"
    },
    "slot": [
      1.58935,
      -0.229863
    ]
  }
};
// Estimate ordinary shoe pitch separately for each performer and foot.
// Only stable support qualifies. Keep toe rolls, flicks, jumps and their lead-in.
export function standingWeights(clip,support){
 const weights=new Float32Array(clip.count*2),p=clip.positions;
 const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
 for(let side=0;side<2;side++){
  const sample=i=>{
   const j=i*210+3*(15+side*3),y=p[j+1],z=p[j+4],heel=p[j+7];
   return [heel-(y+z)/2,Math.min(y,z),support[i*3+side]/255];
  };
  const values=[];
  for(let i=0;i<clip.count;i++){
   const [tilt,low,w]=sample(i);
   if(w>.85&&low<220)values.push(tilt);
  }
  if(!values.length)continue;
  values.sort((a,b)=>a-b);
  const ordinary=values[values.length>>1];
  for(let i=0;i<clip.count;i++){
   const [tilt,low,w]=sample(i);
   const roll=1-ease((Math.abs(tilt-ordinary)-245)/260);
   let strength=roll*ease((w-.12)/.45)*(1-ease((low-185)/300))*(1-ease(support[i*3+2]/20));
   for(let h=Math.max(0,i-5);h<=Math.min(i+5,clip.count-1);h++){
    if(support[h*3+side]<30)strength=Math.min(strength,ease(Math.abs(h-i)/5));
   }
   // Fast steps may have low lock confidence, even though one foot bears weight.
   const touch=(1-ease((low-40)/180))*ease((w-.06)/.4);
   strength=Math.max(strength,touch*roll);
   weights[2*i+side]=strength;
  }
 }
 return weights;
}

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
   const support=new Uint8Array(s,8);
   return {...clip,support,standing:standingWeights(clip,support),face:new Float32Array(f),stageTravelScale:1.75,rootTravelDepth:1.75,headMarkersFromBvh:true};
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
   // Preserve authored air height. Horizontal lock strength is not a vertical offset.
   if(clip.support[i*3+2]<13){
    root.updateWorldMatrix(true,true);
    let gap=Infinity;
    for(let s=0;s<2;s++){
     feet[s].getWorldPosition(point);
     gap=Math.min(gap,sole(s)-options.groundHeightAt(point.x,point.z));
    }
    const source=Math.min(...[15,16,17,18,19,20].map(h=>clip.positions[210*i+h*3+1]))*.000175;
    if(Number.isFinite(gap)&&gap>source+.0001){
     pelvis.getWorldPosition(point);point.y-=Math.min(gap-source,.24);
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
