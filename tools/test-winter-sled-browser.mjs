import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd();
const css='html,body,iframe{margin:0;width:100%;height:100%;border:0}';
const server=createServer(async (req,res)=>{
 try {
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/sled-test'){
   const admin=u.searchParams.has('admin');
   const pos={version:1,map:'christmas',house:null,position:{x:-72,z:-55,heading:Math.PI},camera:{yaw:Math.PI,pitch:.28,distance:6}};
   res.setHeader('Content-Type','text/html');
   res.end('<meta charset="utf-8"><style>'+css+'</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;localStorage.setItem("WITH.'+(admin?'admin.':'')+'world.checkpoint.v1",'+JSON.stringify(JSON.stringify(pos))+');f.src="/world/?engine=1&map=christmas'+(admin?'&admin=1':'')+'"</script>');return;
  }
  const name=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
  assert.ok(name.startsWith(root+path.sep));
  const type={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'}[path.extname(name)]||'application/octet-stream';
  const data=await fs.readFile(name);res.setHeader('Content-Type',type);res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--mute-audio','--ignore-certificate-errors']});
 const page=await browser.newPage({viewport:{width:1000,height:720}});const errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Winter sled'))console.error(m.text());});
 await page.goto(origin+'/sled-test?admin');
 const frame=page.frameLocator('iframe'),start=frame.locator('#winterSledStart'),dlg=frame.locator('#with-winter-sled');
 await start.waitFor({state:'visible',timeout:55000});await start.click();
 await dlg.locator('[data-action]').click();await dlg.getByRole('button',{name:'내려가기',exact:true}).waitFor({timeout:20000});
 await dlg.locator('[data-action]').click();
 await page.keyboard.down('ArrowLeft');await page.waitForTimeout(300);await page.keyboard.up('ArrowLeft');
 await dlg.locator('[data-exit]').click();
 await start.waitFor({state:'visible'});assert.equal(await dlg.isVisible(),false);
 await start.click();await dlg.locator('[data-action]').click();await dlg.getByRole('button',{name:'내려가기',exact:true}).click();
 await dlg.getByRole('button',{name:'다시 타기',exact:true}).waitFor({timeout:65000});
 await dlg.getByRole('button',{name:'다시 타기',exact:true}).click({timeout:10000});
 assert.match(await dlg.locator('[data-status]').textContent(),/정상으로 올라가는 중/);
 await dlg.locator('[data-exit]').click();
 await page.goto(origin+'/sled-test');await frame.locator('#loading[hidden]').waitFor({state:'attached',timeout:55000});assert.equal(await start.count(),0);
 assert.deepEqual(errors,[]);
 console.log('Local test-world integration: station → gondola → summit → keyboard sled, abort, finish, retry; public world has no sled.');
}finally{await browser?.close();server.closeAllConnections();server.close();}
