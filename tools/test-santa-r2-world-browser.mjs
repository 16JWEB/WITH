import {chromium} from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const qa=process.env.WITH_TEST_EVIDENCE||path.join(base,'santa-r2-qa-evidence');
await fs.mkdir(qa,{recursive:true});
const origin='http://127.0.0.1:43428',b=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required','--mute-audio']});
const p=await b.newPage({viewport:{width:960,height:720}}),report={errors:[],checks:{}};
p.on('pageerror',e=>report.errors.push(String(e)));
const mimes={'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.json':'application/json','.glb':'model/gltf-binary','.m4a':'audio/mp4','.mp3':'audio/mpeg','.png':'image/png','.webp':'image/webp','.css':'text/css'};
await p.route('**/*',async r=>{
 const u=new URL(r.request().url());let rv,file;
 if(u.origin===origin){
  if(u.pathname==='/qa')return r.fulfill({contentType:'text/html',body:'<!doctype html><iframe id="world" style="width:940px;height:688px"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow</script>'});
  rv=base;file=decodeURIComponent(u.pathname).slice(1)+(u.pathname.endsWith('/')?'index.html':'');
 }else if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/three@0.170.0/')){rv=path.join(base,'node_modules','three');file=u.pathname.split('/three@0.170.0/')[1];}else return r.abort();
 const dest=path.resolve(rv,file);if(!dest.startsWith(rv+path.sep))return r.abort();
 try{return r.fulfill({contentType:mimes[path.extname(dest)]||'application/octet-stream',body:await fs.readFile(dest)});}catch{return r.fulfill({status:404});}
});
try{
 await p.goto(origin+'/qa');await p.evaluate(async()=>{const mod=await import('/world/with-coin.js');const w=mod.createAdminWallet({canAccess:()=>true});await w.provisionAdminTestCoins();await w.purchaseDance('firestarter',2000);w.dispose();});const f=p.frameLocator('#world');
 const start=async(admin)=>{await p.locator('#world').evaluate((e,a)=>e.src='/world/?'+(a?'admin=1&':'')+'map=meadow&ui=2&pmxVerify=1&firestarterVerify=1',admin);await f.locator('#loading').waitFor({state:'hidden',timeout:90000});};
 await start(true);const panel=f.locator('#localPmxPanel');await panel.locator('button').first().click();
 await panel.locator('[data-santa-test]').click();await panel.locator('[data-santa-gate] input').fill('0000');await panel.locator('[data-santa-gate] button[type=submit]').click();
 report.checks.badCodeBlocked=await panel.getAttribute('data-character')===null;
 await panel.locator('[data-santa-gate] button[type=button]').click();report.checks.cancel=await panel.locator('[data-santa-gate]').isHidden();
 await panel.locator('[data-santa-test]').click();await panel.locator('[data-santa-gate] input').fill('7410');await panel.locator('[data-santa-gate] button[type=submit]').click();
 await f.locator('[data-character=santa-tpose-candidate]').waitFor({timeout:45000});
 await f.locator('canvas[aria-label]').first().focus();await p.keyboard.down('ArrowUp');await f.locator('#localPmxPanel[data-motion-state="걷기"]').waitFor({timeout:20000});await p.keyboard.up('ArrowUp');
 report.checks.walk=true;
 await p.keyboard.press('Space');await f.locator('#localPmxPanel[data-motion-state="점프"]').waitFor({timeout:20000});report.checks.jump=true;
 await f.locator('#localPmxPanel[data-motion-state="대기"]').waitFor({timeout:20000});
 await p.screenshot({path:path.join(qa,'Santa-R2-Actual-World-local.png')});
 report.checks.selected=await panel.evaluate(e=>({...e.dataset}));
 const inv=f.locator('#avatarInventory');
 if(!await f.locator('#avatarToggle').isVisible())await f.locator('#worldMenuToggle').click();await f.locator('#avatarToggle').click();
 await inv.getByRole('button',{name:'모션',exact:true}).click();await inv.locator('[data-tab=dance]').click();
 report.checks.inventory=await inv.locator('button:visible').allTextContents();
 const actions=[['arrest2','[data-dance-id=arrest2] button','arrest2State','arrest2Time'],['firestarter','[data-dance-id=firestarter] button','firestarterState','firestarterTime'],['duet-a','[aria-label="NEON A"]','duetState','duetTime'],['duet-b','[aria-label="NEON B"]','duetState','duetTime']];
 for(const [id,button,state,time] of actions){
  try{
   await inv.locator(button).click({timeout:15000});
   const html=f.locator('html');await html.evaluate(e=>e.dataset);
   const started=Date.now();let observed={},first=null,advanced=false;
   while(Date.now()-started<24000){observed=await html.evaluate(e=>({...e.dataset}));if(observed[state]==='error')break;
    if(observed[state]==='playing'&&Number(observed[time])>.07){if(first===null)first=Number(observed[time]);else if(Number(observed[time])-first>.08){advanced=true;break;}}
    await p.waitForTimeout(150);
   }
   report.checks[id]={advanced,state:observed[state],time:observed[time],error:observed.duetError||observed.arrest2Error||null,pose:await panel.getAttribute('data-motion-state')};
   await f.locator('canvas[aria-label]').first().focus();await p.keyboard.down('ArrowUp');await p.waitForTimeout(300);await p.keyboard.up('ArrowUp');
   await f.locator('#localPmxPanel[data-motion-state="대기"]').waitFor({timeout:10000});
   if(!await f.locator('#avatarToggle').isVisible())await f.locator('#worldMenuToggle').click();await f.locator('#avatarToggle').click();
   await inv.getByRole('button',{name:'모션',exact:true}).click();await inv.locator('[data-tab=dance]').click();
  }catch(e){report.checks[id]={...report.checks[id],error:String(e)};}
 }
 await inv.locator('[data-close]').click().catch(()=>{});
 await panel.locator('[data-usagi-version="1"]').evaluate(e=>e.click());report.checks.restoreUsagi=await panel.getAttribute('data-character')===null;
 await start(false);report.checks.publicNoSanta=await f.locator('[data-santa-test]').count()===0;

}catch(e){report.error=String(e);report.body=await p.frameLocator('#world').locator('body').innerText({timeout:3000}).catch(()=>null);}
finally{await fs.writeFile(path.join(qa,'Santa-R2-Actual-World-local.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await b.close();}
if(report.error||report.errors.length||['arrest2','firestarter','duet-a','duet-b'].some(id=>!report.checks[id]?.advanced)||!report.checks.restoreUsagi||!report.checks.publicNoSanta||!report.checks.walk||!report.checks.jump||!report.checks.badCodeBlocked||!report.checks.cancel)process.exitCode=1;
