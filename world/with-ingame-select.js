/* WITH world: native select state, game-owned option picker. */
(()=>{
  if(window.withCloseIngameSelect)return;
  const style=document.createElement('style');
  style.textContent=`
/* Keep browser text selection and long-press menus out of world UI. */
html, body, body * {
  -webkit-user-select: none !important;
  user-select: none !important;
  -webkit-touch-callout: none !important;
}
body input, body textarea, body [contenteditable]:not([contenteditable="false"]),
body [contenteditable]:not([contenteditable="false"]) * {
  -webkit-user-select: text !important;
  user-select: text !important;
  -webkit-touch-callout: default !important;
}
body [contenteditable="false"], body [contenteditable="false"] * {
  -webkit-user-select: none !important;
  user-select: none !important;
  -webkit-touch-callout: none !important;
}
#withIngameSelect{position:fixed;inset:auto;margin:0;padding:6px;box-sizing:border-box;min-width:0;max-width:none;max-height:none;border:1px solid #ad96d2;border-radius:12px;background:#f5effd;color:#302344;box-shadow:0 8px 26px #30234455;font:inherit;overflow:hidden;touch-action:pan-y;overscroll-behavior:contain}
#withIngameSelect::backdrop{background:#21173535}
#withIngameSelect .with-select-title{font-size:12px;font-weight:800;color:#6a5489;padding:5px 9px}
#withIngameSelect .with-select-list{overflow:auto;max-height:inherit;min-height:0;overscroll-behavior:contain;touch-action:pan-y}
#withIngameSelect .with-select-option{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:44px;margin:2px 0;padding:8px 10px;border:1px solid transparent;border-radius:8px;background:transparent;color:#302344;font:inherit;font-weight:650;text-align:left;white-space:normal;overflow-wrap:anywhere;touch-action:manipulation;cursor:pointer}
#withIngameSelect .with-select-option[aria-pressed=true]{background:#ded0f1;border-color:#a88acb;color:#49316d}
#withIngameSelect .with-select-option:focus-visible{outline:2px solid #7756a6;outline-offset:-2px}
#withIngameSelect .with-select-option:disabled{opacity:.45;cursor:default}
`;
  document.head.append(style);
  // Do not cancel pointer/touch events: game long-press, scroll and drag stay intact.
  const isTextEditor=e=>{
    const el=e.target instanceof Element?e.target:e.target?.parentElement;
    return !!el&&(el.isContentEditable||el.closest('textarea,input:not([type]),input[type="text"],input[type="search"],input[type="email"],input[type="password"],input[type="tel"],input[type="url"],input[type="number"]'));
  };
  for(const type of ['selectstart','contextmenu']){
    document.addEventListener(type,e=>{if(!isTextEditor(e))e.preventDefault();},true);
  }
  let dialog,source=null;
  const eligible=s=>s instanceof HTMLSelectElement&&!s.multiple&&s.size<=1&&!s.matches(':disabled')&&!s.hasAttribute('data-native-select');
  const disabled=o=>o.disabled||!!o.closest('optgroup:disabled');
  function close(restore=true){
    if(!dialog?.open)return false;
    const old=source;source=null;dialog.close();
    if(restore&&old?.isConnected&&old.getClientRects().length)old.focus({preventScroll:true});
    return true;
  }
  window.withCloseIngameSelect=()=>close();
  function position(){
    if(!dialog?.open||!source)return;
    if(!source.isConnected||!source.getClientRects().length){close(false);return;}
    const r=source.getBoundingClientRect(),v=window.visualViewport;
    const x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;
    const pad=8, width=Math.min(Math.max(r.width,190),Math.max(1,w-pad*2));
    const below=y+h-r.bottom-pad,above=r.top-y-pad;
    const down=below>=Math.min(240,above);
    const room=Math.max(60,down?below:above);
    const height=Math.min(room,Math.max(60,h-pad*2),360);
    const list=dialog.querySelector('.with-select-list');
    list.style.maxHeight=Math.max(34,height-36)+'px';
    dialog.style.width=width+'px';
    dialog.style.maxHeight=height+'px';
    dialog.style.left=Math.max(x+pad,Math.min(r.left,x+w-pad-width))+'px';
    const actual=dialog.getBoundingClientRect().height;
    dialog.style.top=Math.max(y+pad,Math.min(down?r.bottom+3:r.top-actual-3,y+h-pad-actual))+'px';
  }
  function init(){
    if(dialog)return;
    dialog=document.createElement('dialog');dialog.id='withIngameSelect';
    dialog.setAttribute('aria-labelledby','withIngameSelectTitle');
    dialog.innerHTML='<div id="withIngameSelectTitle" class="with-select-title">선택</div><div class="with-select-list"></div>';
    document.body.append(dialog);
    dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
    dialog.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
      if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
      e.preventDefault();e.stopPropagation();
      const buttons=[...dialog.querySelectorAll('button:not(:disabled)')];
      if(!buttons.length)return;
      const i=buttons.indexOf(document.activeElement);
      const j=e.key==='Home'?0:e.key==='End'?buttons.length-1:e.key==='ArrowDown'?Math.min(i+1,buttons.length-1):Math.max(i-1,0);
      buttons[j].focus();
    });
    addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);
    document.addEventListener('close',e=>{if(e.target!==dialog&&source&&e.target.contains?.(source))close(false);},true);
  }
  function open(s){
    if(!eligible(s))return;
    init();if(dialog.open)close(false);source=s;
    dialog.querySelector('.with-select-title').textContent=s.getAttribute('aria-label')||s.labels?.[0]?.querySelector('span')?.textContent||'항목 선택';
    const list=dialog.querySelector('.with-select-list');list.replaceChildren();
    [...s.options].forEach((o,i)=>{
      if(o.hidden||o.closest('optgroup[hidden]'))return;
      const b=document.createElement('button');b.type='button';b.className='with-select-option';
      b.disabled=disabled(o);b.setAttribute('aria-pressed',String(i===s.selectedIndex));
      const label=document.createElement('span');label.textContent=o.label;b.append(label);
      if(i===s.selectedIndex){const mark=document.createElement('span');mark.textContent='✓';mark.setAttribute('aria-hidden','true');b.append(mark);}
      b.onclick=()=>{
        if(source!==s||!s.isConnected||!eligible(s)||s.options[i]!==o||disabled(o)){close(false);return;}
        const changed=s.selectedIndex!==i;
        if(changed)s.selectedIndex=i;
        close();
        if(changed){s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));}
      };
      list.append(b);
    });
    dialog.showModal();position();
    const first=list.querySelector('[aria-pressed=true]:not(:disabled)')||list.querySelector('button:not(:disabled)');
    first?.focus({preventScroll:true});first?.scrollIntoView({block:'nearest'});
  }
  const target=e=>e.target instanceof Element?e.target.closest('select'):null;
  // Capture before the browser's own picker; retain the underlying select for all existing logic.
  for(const name of ['pointerdown','mousedown'])window.addEventListener(name,e=>{if(eligible(target(e))&&e.button===0){e.preventDefault();e.stopPropagation();}},true);
  window.addEventListener('click',e=>{const s=target(e);if(!eligible(s))return;e.preventDefault();e.stopImmediatePropagation();open(s);},true);
  window.addEventListener('keydown',e=>{const s=target(e);if(!eligible(s)||!['Enter',' ','ArrowDown','ArrowUp','Home','End','F4'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();open(s);},true);
})();
