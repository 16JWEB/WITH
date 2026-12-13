import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:412,height:915},{width:915,height:412}]){
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true});
  await page.setContent('<dialog id="shop"><select id="motion" aria-label="대시"><option value="basic">전력질주</option><option value="skate">스케이트</option><option disabled>미습득</option></select></dialog>');
  await page.addScriptTag({content:await readFile(new URL('../world/with-ingame-select.js',import.meta.url),'utf8')});
  await page.evaluate(()=>{document.querySelector('#shop').showModal();window.changes=0;document.querySelector('#motion').onchange=()=>window.changes++;});
  // Dynamic world UI must not activate the browser text selection/callout.
  await page.evaluate(()=>{
    const shop=document.querySelector('#shop');
    shop.insertAdjacentHTML('beforeend','<span id="gameLabel">대시</span><input id="nickname" type="text" value="WITH"><textarea id="answer">answer</textarea><div id="editor" contenteditable="true">edit</div>');
  });
  for(const id of ['gameLabel','motion']){
    assert.equal(await page.locator('#'+id).evaluate(e=>getComputedStyle(e).userSelect),'none');
    for(const type of ['selectstart','contextmenu']){
      assert.equal(await page.locator('#'+id).evaluate((e,type)=>e.dispatchEvent(new Event(type,{bubbles:true,cancelable:true})),type),false);
    }
  }
  for(const id of ['nickname','answer','editor']){
    assert.equal(await page.locator('#'+id).evaluate(e=>getComputedStyle(e).userSelect),'text');
    for(const type of ['selectstart','contextmenu']){
      assert.equal(await page.locator('#'+id).evaluate((e,type)=>e.dispatchEvent(new Event(type,{bubbles:true,cancelable:true})),type),true);
    }
  }
  await page.locator('#nickname').fill('WITH player');
  assert.equal(await page.locator('#nickname').inputValue(),'WITH player');
  assert.equal(await page.locator('#gameLabel').evaluate(e=>e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true,pointerType:'touch'}))),true);
  await page.locator('#motion').tap();
  await page.locator('#withIngameSelect[open]').waitFor();
  assert.equal(await page.getByRole('button',{name:'미습득'}).isDisabled(),true);
  await page.getByRole('button',{name:'스케이트'}).tap();
  assert.equal(await page.locator('#motion').inputValue(),'skate');
  assert.equal(await page.evaluate(()=>window.changes),1);
  assert.equal(await page.locator('#shop').evaluate(d=>d.open),true);
  await page.locator('#motion').tap();
  await page.locator('#withIngameSelect[open]').waitFor();
  assert.equal(await page.evaluate(()=>window.withCloseIngameSelect()),true);
  assert.equal(await page.locator('#shop').evaluate(d=>d.open),true);
  assert.equal(await page.evaluate(()=>window.changes),1);
  await page.evaluate(()=>{const s=document.createElement('select');s.id='dynamic';s.innerHTML='<option>A</option><option>B</option>';document.querySelector('#shop').append(s);});
  await page.locator('#dynamic').tap();
  await page.getByRole('button',{name:'B',exact:true}).tap();
  assert.equal(await page.locator('#dynamic').inputValue(),'B');
  await page.locator('#dynamic').focus();
  await page.keyboard.press('Enter');
  await page.locator('#withIngameSelect[open]').waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#withIngameSelect').evaluate(d=>d.open),false);
  await page.close();
 }
 console.log('WITH global dropdown and text-selection mobile/landscape regression passed');
}finally{await browser.close();}
