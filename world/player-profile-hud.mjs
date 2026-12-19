import {levelProgress} from './player-profile.mjs';
// Independent presentation module. Caller supplies the actual player head projection.
export function profileHudModel(profile, {hidden=false, head=null}={}) {
 const p=levelProgress(profile.totalExp);
 const parts=[],levelLabel=profile.showLevel?'Lv. '+p.level:'',expText=p.max?'MAX':p.exp+' / '+p.next+' EXP';
 if(levelLabel) parts.push(levelLabel);
 if(profile.showNickname&&profile.nickname) parts.push(profile.nickname);
 const visible=!!head&&Number.isFinite(head.x)&&Number.isFinite(head.y)&&head.visible===true;
 return {level:p.level,progress:p.max?1:p.exp/p.next,expText,levelLabel,
  name:parts.join(' · '),nameVisible:!hidden&&visible&&parts.length>0,barVisible:!hidden,head};
}
export function mountProfileHud({stage,document=stage.ownerDocument}){
 const bar=document.createElement('div'),track=document.createElement('div'),fill=document.createElement('div'),label=document.createElement('span'),name=document.createElement('div');
 bar.id='playerExpHud';name.id='playerNameplate';
 bar.style.cssText='position:absolute;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(280px,36%);z-index:4;pointer-events:none;text-align:center;color:white;font:600 11px sans-serif;text-shadow:0 1px 3px #000';
 track.style.cssText='height:5px;background:#282038cc;border:1px solid #d9c4f5;border-radius:5px;overflow:hidden';
 fill.style.cssText='height:100%;background:#d9b7ff;width:0%';
 name.style.cssText='position:absolute;z-index:4;pointer-events:none;transform:translate(-50%,-100%);white-space:nowrap;max-width:80%;overflow:hidden;text-overflow:ellipsis;color:#fff;font:700 13px sans-serif;text-shadow:0 1px 3px #000,0 0 4px #000';
 track.setAttribute('role','progressbar');track.setAttribute('aria-label','경험치');track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax','100');
 track.append(fill);bar.append(label,track);stage.append(bar,name);bar.hidden=name.hidden=true;
 return {update(profile,options){
  const m=profileHudModel(profile,options);
  bar.hidden=!m.barVisible;name.hidden=!m.nameVisible;
  label.textContent=[m.levelLabel,m.expText].filter(Boolean).join(' · ');
  fill.style.width=(m.progress*100)+'%';track.setAttribute('aria-valuenow',String(Math.round(m.progress*100)));
  name.textContent=m.name;
  if(m.nameVisible){name.style.left=m.head.x+'px';name.style.top=m.head.y+'px';}
  return m;
 },dispose(){bar.remove();name.remove();}};
}
