import {decodeSharedDance,resolveDanceSkeleton} from './shared-dance-retarget.mjs?v=retarget-421';
import {createStandingSoleSampler} from './firestarter-standing-soles.mjs?v=retarget-421';

const entries={
  "A": {
    "hashes": {
      "shared.motion": "02d006fa07ac552a0e902a43162a4e7e1dbc4360495660684538f368d7871d16",
      "support.bin": "b0ecb614a640e958154dc12a94213333e6c294c4a123bfe09cc7754f319ce75c",
      "face.f32": "0b02125f6814b1688b26d032700b724ec1856a18b4cf6d1bd98a3e4a3ec05fd8"
    },
    "slot": [
      -1.28555,
      0.003413
    ]
  },
  "B": {
    "hashes": {
      "shared.motion": "5d3adcbc7bd51ba3e3a804ef36687b4f131430d8d64cfc8df48684565ce3b6ae",
      "support.bin": "030336d3975ba2a0f764030e23c01365ec1430fca0656f3d9908a0e0923e2400",
      "face.f32": "ee64b4c168e528c6a6128e4ab6c03c7939886a7913c6c17a17a143a37ced26d7"
    },
    "slot": [
      -0.525525,
      0.041562
    ]
  },
  "C": {
    "hashes": {
      "shared.motion": "7ef691790304cc0e4d7642d6c73ef8bf0ef74039f02e1a42a3001c51d756eb69",
      "support.bin": "81b18c1551af63a788d0e423f2ba4d578bdcc9b24770f07616e13f378408d599",
      "face.f32": "57fde4b3153ad8425b7a2bd7ffed565984a59a3377f37ae83ba06efede4058bb"
    },
    "slot": [
      0.161525,
      -0.266
    ]
  },
  "D": {
    "hashes": {
      "shared.motion": "f059f4477a7bed2da0f06f52cd02231d0d3a76ce25ce14dd551c65e717d8cbac",
      "support.bin": "a43c937a99ae2ee0a09db572f46156056b6e42889d3fe50a2a21f9f478b5be2a",
      "face.f32": "36e0dd625612c90ed36aefe9f820ce040008e12afc678a30c3cd0c465475ae00"
    },
    "slot": [
      0.857675,
      0.030625
    ]
  },
  "E": {
    "hashes": {
      "shared.motion": "92beb62f6b355866c8dc8fb2bffe311e584559e661d0a26e6fd028ce3b438a3b",
      "support.bin": "8f912040f6e60fd196a4d53af7829f27e918bd681f9981b5da268bbb7a1dba66",
      "face.f32": "8d6e95739cda9c9b56846f77bbb4e326fb05014a03ed1d33b66417172ceb6d83"
    },
    "slot": [
      1.58935,
      -0.229863
    ]
  }
};
// Estimate ordinary shoe pitch separately for each performer and foot.
// Only stable support qualifies. Keep toe rolls, flicks, jumps and their lead-in.
export function standingWeights(clip,support,standingReference){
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
  const ordinary=standingReference?.[side]??values[values.length>>1];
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

// Original calibration anchors: opening edits must not alter later travel/limb scale.
const openingReference={"A":[[-7965,16596,897,-8063,16960,651,-7560,16781,966,-8062,16881,-64,-7008,16505,597,-6100,15036,-301,-9488,14776,-206,-4044,16531,873,-11806,13973,1144,-6454,9788,230,-8238,9476,-191,-5969,5598,-201,-10899,6175,-164,-5833,1576,-1131,-10683,2051,-104,-6199,0,-490,-5767,477,30,-5804,1193,-441,-11841,764,76,-11662,1103,-932,-10084,1551,-221],[924.5,696.0]],"B":[[-2916,16656,1730,-3225,16981,1679,-2608,16965,1619,-3625,16961,1082,-2331,16927,957,-1171,15066,230,-4551,15149,586,772,16623,1511,-6963,14303,1729,-2078,9908,238,-3928,9717,237,-1059,5800,502,-6619,6441,283,-796,1689,210,-6975,2492,-873,-1191,0,80,-626,553,-903,-707,965,-89,-7431,1146,128,-7611,1194,-1558,-6411,2102,-1266],[879.5,756.5]],"C":[[671,16164,194,548,16558,13,1085,16338,231,451,16572,-700,1577,16111,-241,2332,14634,-1559,-983,14669,-805,4021,16588,-477,-3259,13628,451,1840,9554,-1669,6,9469,-1371,2670,5511,-699,-1989,5798,-2095,3148,1436,-225,-2301,2117,-3941,3109,0,-1208,3332,682,-1625,2978,1294,-984,-2899,1538,-2413,-3553,1295,-3377,-2212,1939,-3177],[953.0,747.5]],"D":[[4309,16435,1748,4134,16829,1615,4698,16655,1806,4025,16916,910,5208,16552,1310,6151,14989,69,2771,15081,426,8467,16469,602,535,13834,1560,5812,9919,257,3990,9588,93,6755,5790,59,1772,5975,196,7300,1704,311,2341,2016,-831,7061,0,54,7460,673,-902,7267,1058,-142,1288,1004,115,1135,969,-932,2712,1557,-306],[902.5,713.0]],"E":[[8813,15635,-33,8743,16042,-213,9245,15756,12,8662,16073,-927,9714,15473,-453,10365,14329,-1489,6998,13902,-1301,12429,15755,-244,4730,13026,88,10008,9091,-1368,8156,8964,-1259,10817,4930,-1252,6332,5145,-1511,10931,1467,-3499,6491,1128,-2458,10687,509,-2068,11038,110,-2658,10926,682,-3414,5646,111,-1326,5389,0,-2403,6803,711,-1863],[1018.0,852.0]]};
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
const shopGroupV2Id='itsme-shop-group-v2';
const asV2=group=>({...group,roles:group.roles.map(role=>role.replace('itsme-','itsme-v2-'))});
export const groupV2Tracks=Object.freeze(Object.fromEntries(names.map(role=>['itsme-v2-'+role,{...tracks['itsme-'+role],name:'잇츠미 5인 v2 '+role}])));
export const shopPlans=Object.freeze(Object.fromEntries([
 ...names.flatMap(lead=>names.filter(partner=>lead!==partner).map(partner=>[shopDuetId(lead,partner),plan(lead,partner,1)])),
 [shopGroupId,plan('A','B',4)],
 [shopGroupV2Id,asV2(plan('A','B',4))],
]));
export const shopTracks=Object.freeze(Object.fromEntries(Object.entries(shopPlans).map(([id,group])=>[id,tracks[group.roles[0]]??groupV2Tracks[group.roles[0]]])));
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
   const [reference,standingReference]=openingReference[k];
   const retargetReferenceFrame=new Int16Array(210);
   retargetReferenceFrame.set(reference);
   const standing=standingWeights(clip,support,standingReference);
   for(let i=1;i<=194;i++){standing[2*i]=standing[0];standing[2*i+1]=standing[1];}
   return {...clip,support,standing,retargetReferenceFrame,openingStance:[194,214],plantedPhrase:[286,298,444,464],sidePlant:k==='B'?[[466,477,537,549],[477,493,542,557]]:k==='D'?[[477,493,542,557],[466,477,537,549]]:null,face:new Float32Array(f),stageTravelScale:1.75,rootTravelDepth:1.75,headMarkersFromBvh:true};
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
 const sole=!clip.standing&&feet&&options.groundHeightAt?createStandingSoleSampler(T,root,feet.map(ankle=>({ankle})),{syncAttachedBind:true,includeEdges:true}):null;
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
  if(!clip.standing&&sole&&pelvis?.parent){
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
  const v2=button('5인 v2',()=>select(shopGroupV2Id));v2.dataset.dancePreview=shopGroupV2Id;v2.dataset.previewLabel=v2.textContent;
  row.append(setup);
 }else{
  row.append(setup);
  const me=role('내 역할',0),other=role('분신',1);
  const begin=document.createElement('button');begin.type='button';begin.textContent='함께 추기';setup.append(begin);
  function mode(count,version2=false){
   setup.hidden=false;other.closest('label').hidden=count===4;
   begin.onclick=()=>{
    if(cloneCount()!==count)return notify('먼저 분신 '+count+'명을 소환해 주세요.');
    const p=plan(me.value,other.value,count);
    if(!p)return notify('서로 다른 두 역할을 골라 주세요.');
    const selected=version2?asV2(p):p;
    play(selected.roles[0],selected);
   };
  }
  button('듀엣',()=>mode(1));button('5인 군무',()=>mode(4));button('5인 v2',()=>mode(4,true));
 }
 list.append(row);
}
