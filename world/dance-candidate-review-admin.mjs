// Authenticated test-only motion review UI. It never starts or replaces dance playback.
export function mountDanceReviews({host, allowed, stopInput}){
 if(!host||!allowed()||host.querySelector('[data-dance-review]'))return null;
 const button=document.createElement('button');
 button.type='button';button.dataset.danceReview='';button.textContent='안무 비교';
 const dialog=document.createElement('dialog');
 dialog.setAttribute('aria-label','안무 비교');
 dialog.style.cssText='box-sizing:border-box;width:min(95vw,700px);max-height:85dvh;border:1px solid #536075;border-radius:14px;background:#181d29;color:#f1f5f9;padding:16px;overflow:auto';
 const heading=document.createElement('h2');heading.textContent='안무 비교';heading.style.cssText='margin:0 0 8px;font-size:1.2rem';
 const note=document.createElement('p');note.textContent='검수 화면입니다. 기존 춤은 바뀌지 않습니다.';note.style.margin='0 0 12px';
 const tabs=document.createElement('div');tabs.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
 const panel=document.createElement('section');panel.style.cssText='margin-top:12px';
 const close=document.createElement('button');close.type='button';close.textContent='닫기';close.style.marginTop='12px';
 const entries=[
  {id:'firestarter',title:'우사기 FIRESTARTER',media:'firestarter-usagi-stock-vs-candidate.mp4',kind:'video',
   note:'왼쪽 기존 / 오른쪽 후보, ¼배속. 3.1초 팔을 거둘 때 손바닥 경로가 나아졌지만 아래팔이 몸에 닿고 손목이 튀는 구간이 남아 있습니다.'},
  {id:'neon-b',title:'NEON B 4인 듀엣',media:'neon-b-stock-vs-candidate.png',kind:'image',
   note:'위 기존 / 아래 후보. 화면에는 우사기만 보이지만 4인 대형은 그대로 계산했습니다. 15.2초 발 밀림은 줄었지만 15.35초 무릎 전환이 빨라 이 후보를 기본 재생에 넣지 않았습니다.'},
 ];
 const stopMedia=()=>{const v=panel.querySelector('video');if(v){v.pause();v.removeAttribute('src');v.load();}};
 const reset=()=>{stopMedia();panel.replaceChildren();close.focus({preventScroll:true});};
 function select(entry,selected){
  if(!allowed()){dialog.close();return;}
  stopMedia();panel.replaceChildren();
  for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===selected));
  const desc=document.createElement('p');desc.textContent=entry.note;desc.style.margin='0 0 8px';
  const media=document.createElement(entry.kind==='video'?'video':'img');
  media.style.cssText='display:block;width:100%;max-height:58dvh;object-fit:contain;background:#0b1020;border-radius:6px';
  if(entry.kind==='video'){media.controls=true;media.playsInline=true;media.preload='metadata';}
  else media.alt='실제 게임에서 같은 순간을 비교한 화면';
  media.src=new URL('./assets/motion/review/'+entry.media,import.meta.url).href;
  media.addEventListener('error',()=>{desc.textContent='비교 화면을 불러오지 못했습니다. 다시 열어 주세요.';});
  panel.append(desc,media);
 }
 for(const entry of entries){const b=document.createElement('button');b.type='button';b.textContent=entry.title;b.setAttribute('aria-pressed','false');b.onclick=()=>select(entry,b);tabs.append(b);}
 dialog.append(heading,note,tabs,panel,close);document.body.append(dialog);
 button.onclick=()=>{if(!allowed())return;stopInput?.();dialog.showModal();tabs.querySelector('button')?.click();};
 close.onclick=()=>dialog.close();dialog.addEventListener('close',reset);
 host.append(button);
 return button;
}
