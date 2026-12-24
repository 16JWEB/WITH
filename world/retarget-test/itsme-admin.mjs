import * as fresh from './itsme-rotation-admin.mjs?v=itsme-connected-467';
export const {tracks,shopPlans,shopTracks}=fresh;
const names=['A','B','C','D','E'];
function renderRow(list,{academyMode,select,play,cloneCount,cloneLimit=cloneCount,notify},variant){
 const {prefix,shopDuetId:duetId,shopGroupId:groupId,title:titleText}=variant;
 const row=document.createElement('div');
 row.dataset.danceId=variant.rowId;row.className='dance-product-row itsme-product-row';
 row.style.cssText='display:flex;flex-direction:column;align-items:stretch;gap:7px';
 const title=document.createElement('strong');title.textContent=titleText;row.append(title);
 const modes=[];
 const controls=document.createElement('div');controls.className='dance-product-controls';controls.style.flexWrap='wrap';row.append(controls);
 function button(text,handler){
  const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=handler;controls.append(b);return b;
 }
 function chooseMode(active){for(const b of modes){const selected=b===active;b.dataset.modeSelected=String(selected);b.setAttribute('aria-pressed',String(selected));}}
 function modeButton(text,handler){const b=button(text,()=>{chooseMode(b);handler(b);});b.dataset.itsmeMode='true';b.dataset.modeSelected='false';b.setAttribute('aria-pressed','false');modes.push(b);return b;}
 for(const k of names){
  const id=prefix+k;
  const b=button(k,()=>{chooseMode(null);setup.hidden=true;academyMode?select(id):play(id);});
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
  const duet=modeButton('듀엣',b=>{setup.hidden=false;b.setAttribute('aria-expanded','true');});
  duet.setAttribute('aria-expanded','false');
  const start=document.createElement('button');start.type='button';start.textContent='듀엣 재생';start.dataset.previewLabel=start.textContent;
  const syncDuet=()=>{start.disabled=first.value===second.value;start.dataset.dancePreview=duetId(first.value,second.value);start.setAttribute('aria-pressed','false');};
  for(const picker of roles)picker.addEventListener('change',syncDuet);
  start.onclick=()=>{if(!start.disabled)select(start.dataset.dancePreview);};
  syncDuet();setup.append(start);
  const group=modeButton('5인 군무',()=>{setup.hidden=true;duet.setAttribute('aria-expanded','false');select(groupId);});group.dataset.dancePreview=groupId;group.dataset.previewLabel=group.textContent;
  row.append(setup);
 }else{
  row.append(setup);
  const pickers=[role('본체',0),...names.slice(1).map((_,i)=>role('분신 '+(i+1),i+1))];
  const hint=document.createElement('small');hint.className='itsme-role-hint';hint.setAttribute('aria-live','polite');setup.append(hint);
  const begin=document.createElement('button');begin.type='button';begin.textContent='함께 추기';setup.append(begin);
  let mode=null;
  function sync(){
   const limit=Math.max(0,Math.min(4,Number(cloneLimit())||0)),active=Math.min(limit,Math.max(0,Number(cloneCount())||0));
   for(let i=0;i<pickers.length;i++){
    const picker=pickers[i],field=picker.closest('label');
    field.hidden=i>limit;picker.disabled=i>active;
    field.title=picker.disabled?'분신을 먼저 소환해 주세요.':'';
   }
   const chosen=pickers.slice(0,active+1).map(p=>p.value);
   const plan=variant.planRoles(chosen);
   const valid=active>=1&&(mode!=='group'||active===4)&&!!plan;
   begin.disabled=!valid;
   hint.textContent=limit===0?'분신술 습득이 필요해요.':mode==='group'&&limit<4?'5인 군무는 분신술 4단계가 필요해요.':active<1?'분신을 먼저 소환해 주세요.':mode==='group'&&active<4?'분신 4명을 소환해 주세요.':new Set(chosen).size!==chosen.length?'서로 다른 배역을 선택해 주세요.':active<limit?'소환된 분신 '+active+'명 참여':'';
   hint.hidden=!hint.textContent;
   return valid?plan:null;
  }
  for(const picker of pickers)picker.addEventListener('change',sync);
  begin.onclick=()=>{const plan=sync();if(!plan)return notify(hint.textContent);play(plan.roles[0],plan);};
  const open=kind=>{mode=kind;setup.hidden=false;sync();};
  modeButton('듀엣',()=>open('duet'));modeButton('5인 군무',()=>open('group'));
 }
 list.append(row);
}
export function addRow(list,options){for(const variant of fresh.variants)renderRow(list,options,variant);}
