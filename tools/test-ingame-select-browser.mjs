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
 console.log('WITH global dropdown mobile/landscape regression passed');
}finally{await browser.close();}
