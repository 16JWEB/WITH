import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage();
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.goto('http://127.0.0.1:8765/index.html#home');
 await page.locator('[data-export]').waitFor({state:'visible'});
 await page.waitForFunction(()=>!document.querySelector('[data-export]').disabled);
 await page.evaluate(()=>{localStorage.setItem('WITH.world.avatar.v1','{"head":"fixture"}');localStorage.setItem('WITH.admin.world.avatar.v1','private-test');});
 const dl=page.waitForEvent('download');await page.locator('[data-export]').click();const file=await dl;
 const stream=await file.createReadStream();let data='';for await(const chunk of stream)data+=chunk.toString();const snapshot=JSON.parse(data);
 assert.equal(snapshot.environment,'public');assert.equal(snapshot.local['WITH.world.avatar.v1'],'{"head":"fixture"}');assert(!Object.hasOwn(snapshot.local,'WITH.admin.world.avatar.v1'));
 await page.goto('http://127.0.0.1:8765/index.html#admin');await page.locator('[data-export]').waitFor({state:'hidden'});
 await page.goto('http://127.0.0.1:8765/index.html#home');await page.locator('[data-export]').waitFor({state:'visible'});
 console.log('Integrated home backup visibility and export passed');
}finally{await browser.close();}
