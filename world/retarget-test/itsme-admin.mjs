import * as fresh from './itsme-rotation-admin.mjs?v=itsme-rotation-440';
export const {tracks,shopPlans,shopTracks}=fresh;
const names=['A','B','C','D','E'];
function renderRow(list,{academyMode,select,play,cloneCount,notify}){
 const prefix='itsme-new-',makePlan=fresh.plan,duetId=fresh.shopDuetId,groupId=fresh.shopGroupId;
 const titleText='V2 잇츠미';
 const row=document.createElement('div');
 row.dataset.danceId='itsme-new';row.className='dance-product-row';
 row.style.cssText='display:flex;flex-direction:column;align-items:stretch;gap:7px';
 const title=document.createElement('strong');title.textContent=titleText;row.append(title);
 const controls=document.createElement('div');controls.className='dance-product-controls';controls.style.flexWrap='wrap';row.append(controls);
 function button(text,handler){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=handler;controls.append(b);return b;
 }
 for(const k of names){
  const id=prefix+k;
  const b=button(k,()=>academyMode?select(id):play(id));
  if(academyMode){b.dataset.dancePreview=id;b.dataset.previewLabel=k;}
  b.setAttribute('aria-label',titleText+' '+k+(academyMode?' 미리보기':' 춤추기'));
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
  const syncDuet=()=>{start.disabled=first.value===second.value;start.dataset.dancePreview=duetId(first.value,second.value);start.setAttribute('aria-pressed','false');};
  for(const picker of roles)picker.addEventListener('change',syncDuet);
  start.onclick=()=>{if(!start.disabled)select(start.dataset.dancePreview);};
  syncDuet();setup.append(start);
  const group=button('5인 군무',()=>select(groupId));group.dataset.dancePreview=groupId;group.dataset.previewLabel=group.textContent;
  row.append(setup);
 }else{
  row.append(setup);
  const me=role('내 역할',0),other=role('분신',1);
  const begin=document.createElement('button');begin.type='button';begin.textContent='함께 추기';setup.append(begin);
  function mode(count){
   setup.hidden=false;other.closest('label').hidden=count===4;
   begin.onclick=()=>{
    if(cloneCount()!==count)return notify('먼저 분신 '+count+'명을 소환해 주세요.');
    const p=makePlan(me.value,other.value,count);
    if(!p)return notify('서로 다른 두 역할을 골라 주세요.');
    play(p.roles[0],p);
   };
  }
  button('듀엣',()=>mode(1));button('5인 군무',()=>mode(4));
 }
 list.append(row);
}
export function addRow(list,options){renderRow(list,options);}
