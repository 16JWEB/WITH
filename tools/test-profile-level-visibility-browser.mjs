import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {profileHudModel} from '../world/player-profile-hud.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),origin='http://with-level-visibility.local';
const deps=process.env.WITH_TEST_DEPS;
const {chromium}=deps?await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href):await import('playwright');
const vendor=process.env.WITH_TEST_THREE??(deps?path.join(deps,'three'):path.dirname(path.dirname(createRequire(import.meta.url).resolve('three'))));
const evidence=process.argv[2];
const chrome=await chromium.launch({channel:'chrome',executablePath:process.env.WITH_TEST_CHROME,headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio']});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.m4a':'audio/mp4','.webp':'image/webp'};
const base=new Map(['world/index.html','world/player-profile-hud.mjs'].map(p=>[p,execFileSync('git',['show','bbd5b20:'+p],{cwd:root})]));
const player={totalExp:30,nickname:'HUD Tester',showNickname:true,showLevel:false};
const checkModel=profileHudModel(player,{head:{x:50,y:50,visible:true}});
assert.deepEqual([checkModel.levelLabel,checkModel.name,checkModel.expText,checkModel.nameVisible,checkModel.barVisible],['','HUD Tester','30 / 100 EXP',true,true]);
const noName=profileHudModel({...player,showNickname:false},{head:{x:50,y:50,visible:true}});
assert.equal(noName.nameVisible,false);
if(evidence)await fs.mkdir(evidence,{recursive:true});
const results=[];
try{
 for(const fixture of [{key:'baseline-test',admin:true,baseline:true},{key:'fixed-test',admin:true},{key:'fixed-public',admin:false}]){
  const {key,admin,baseline}=fixture;
  const ctx=await chrome.newContext({viewport:{width:1150,height:800}}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const storageKey=admin?'WITH.admin.world.player-profile.v1':'WITH.world.player-profile.v1';
  const query=admin?'?map=meadow&admin=1':'?map=meadow';
  try{
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());const p=decodeURIComponent(u.pathname);
    if(u.origin==='https://cdn.jsdelivr.net'&&p.startsWith('/npm/three@0.170.0/')){
     const rel=p.slice('/npm/three@0.170.0/'.length),f=path.resolve(vendor,rel);
     if(!f.startsWith(vendor+path.sep))return route.abort();
     return route.fulfill({contentType:'text/javascript',body:await fs.readFile(f)});
    }
    if(u.origin!==origin)return route.abort();
    if(p==='/review'){
     const seed='localStorage.getItem('+JSON.stringify(storageKey)+')??localStorage.setItem('+JSON.stringify(storageKey)+','+JSON.stringify(JSON.stringify({...player,version:1,eventIds:['test-award'],showLevel:true}))+');';
     const html='<!doctype html><meta charset="utf-8"><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><iframe id="world"></iframe><script>const w=document.getElementById("world");window.withWorldAccess=v=>v===w.contentWindow;window.withWorldDirection=()=> "landscape";'+seed+'w.src="/world/'+query+'";</script>';
     return route.fulfill({contentType:'text/html',body:html});
    }
    const rel=p.slice(1)+(p.endsWith('/')?'index.html':''),f=path.resolve(root,rel);
    if(!f.startsWith(root+path.sep))return route.abort();
    try{return route.fulfill({contentType:mime[path.extname(f)]??'application/octet-stream',body:baseline&&base.has(rel)?base.get(rel):await fs.readFile(f)});}
    catch{return route.fulfill({status:404});}
   });
   await page.goto(origin+'/review',{waitUntil:'commit'});
   const f=page.frameLocator('#world'),name=f.locator('#playerNameplate'),bar=f.locator('#playerExpHud span'),dialog=f.locator('#playerSettings'),
    level=dialog.locator('input[name=showLevel]'),nickname=dialog.locator('input[name=showNickname]');
   async function ready(){await f.locator('#loading').waitFor({state:'hidden',timeout:120000});await name.waitFor({state:'attached',timeout:120000});}
   async function open(){await f.locator('#worldMenuToggle').click();await f.locator('#worldSettingsToggle').click();await dialog.waitFor({state:'visible'});await dialog.locator('#ps-tab-profile').click();}
   async function close(){await dialog.locator('[data-close]').click();await dialog.waitFor({state:'hidden'});}
   async function snapshot(){
    return f.locator('#stage').evaluate((stage,k)=>{const n=stage.querySelector('#playerNameplate'),bar=stage.querySelector('#playerExpHud');return {name:n.textContent,nameHidden:n.hidden,bar:bar.querySelector('span').textContent,barHidden:bar.hidden,storage:JSON.parse(localStorage.getItem(k))};},storageKey);
   }
   await ready();await name.waitFor({state:'visible',timeout:120000});
   const before=await snapshot();
   assert.match(before.name,/^Lv\. 1 .*HUD Tester$/);assert.match(before.bar,/^Lv\. 1 .*30 \/ 100 EXP$/);
   if(evidence)await page.screenshot({path:path.join(evidence,key+'-before.png')});
   await open();assert(await level.isChecked());assert(await nickname.isChecked());
   assert(await name.isHidden(),'dialog should hide world nameplate');
   await level.uncheck();
   assert.equal((await snapshot()).storage.showLevel,true,'unsaved checkbox should not change storage');
   await dialog.locator('form').evaluate((form,k)=>{
    form.addEventListener('submit',()=>{const n=document.getElementById('playerNameplate'),bar=document.querySelector('#playerExpHud span');
     window.savedLevelSnapshot={name:n.textContent,level:n.textContent.includes('Lv.'),bar:bar.textContent,storage:JSON.parse(localStorage.getItem(k))};
    },{once:true});
   },storageKey);
   await dialog.locator('form [type=submit]').click();
   const immediate=await dialog.evaluate(()=>window.savedLevelSnapshot);
   assert.deepEqual([immediate.storage.showLevel,immediate.storage.showNickname,immediate.storage.nickname,immediate.storage.totalExp],[false,true,'HUD Tester',30]);
   assert.deepEqual(immediate.storage.eventIds,['test-award']);
   assert.equal(await level.isChecked(),false);assert.equal(await nickname.isChecked(),true);
   assert.match(await dialog.locator('[data-profile-level]').textContent(),/^Lv\. 1/,'private profile keeps level summary');
   await close();
   await name.waitFor({state:'visible',timeout:5000});
   await name.filter({hasText:/^HUD Tester$/}).waitFor({state:'visible',timeout:5000});
   const after=await snapshot();
   if(baseline){
    assert.match(after.bar,/^Lv\. 1 /,'baseline regression reproduction: world EXP readout still shows disabled level');
    if(evidence)await page.screenshot({path:path.join(evidence,key+'-disabled-still-visible.png')});
    results.push({key,admin,reproduced:after.bar,overhead:after.name,errors});
    continue;
   }
   assert.deepEqual([immediate.name,immediate.level,immediate.bar],['HUD Tester',false,'30 / 100 EXP']);
   assert.deepEqual([after.name,after.nameHidden,after.bar,after.barHidden],['HUD Tester',false,'30 / 100 EXP',false]);
   if(evidence)await page.screenshot({path:path.join(evidence,key+'-saved.png')});
   await page.reload({waitUntil:'commit'});
   await ready();await name.waitFor({state:'visible',timeout:120000});
   const reload=await snapshot();
   assert.deepEqual([reload.name,reload.bar,reload.storage.showLevel,reload.storage.showNickname],['HUD Tester','30 / 100 EXP',false,true]);
   await open();assert.equal(await level.isChecked(),false);assert(await nickname.isChecked());
   await nickname.uncheck();await dialog.locator('form [type=submit]').click();await close();
   const noNickname=await snapshot();
   assert.deepEqual([noNickname.name,noNickname.nameHidden,noNickname.bar],['',true,'30 / 100 EXP']);
   await open();await level.check();await dialog.locator('form [type=submit]').click();await close();
   await name.filter({hasText:/^Lv\. 1$/}).waitFor({state:'visible',timeout:5000});
   const levelOnly=await snapshot();
   assert.deepEqual([levelOnly.name,levelOnly.nameHidden,levelOnly.bar],['Lv. 1',false,'Lv. 1 · 30 / 100 EXP']);
   assert.deepEqual(errors,[]);
   results.push({key,admin,immediate,after,reload,noNickname,levelOnly,errors});
  }finally{await ctx.close();}
 }
 if(evidence)await fs.writeFile(path.join(evidence,'profile-level-visibility-report.json'),JSON.stringify(results,null,2)+'\n');
 console.log(JSON.stringify(results));
}finally{await chrome.close();}
