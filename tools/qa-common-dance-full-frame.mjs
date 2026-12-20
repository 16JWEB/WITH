
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const here=path.dirname(fileURLToPath(import.meta.url));
const require=createRequire(path.join(process.env.WITH_TEST_DEPS??path.resolve(here,'..','node_modules'),'with-qa.js'));
const playwright=await import(pathToFileURL(path.join(path.dirname(require.resolve('playwright')),'index.mjs')).href);
const {chromium}=playwright;
const vendor=path.dirname(path.dirname(require.resolve('three')));
const root=path.resolve(process.argv[2]??path.join(here,'..')), destination=path.resolve(process.argv[3]??'dance-qa-result'), origin='http://127.0.0.1:8770';
const rev=process.argv[4]??'local';
const fixture=await fs.readFile(path.join(here,'common-dance-full-frame-fixture.mjs'));
const marker=" touchInteract.addEventListener('click',()=>{";
let html=await fs.readFile(path.join(root,'world/index.html'),'utf8');assert(html.includes(marker));
html=html.replace(marker, String.raw`
 window.motionFixture={
  async setup(){refreshCloneLearned=async()=>true;danceOwned.add('firestarter');danceOwned.add('arrest2');
    applyCloneLearned(4);cloneSettings.count=4;selectCloneGroup(1);const members=cloneSettings.members??cloneSettings.layouts[cloneSettings.formation-1].members;
    ['leni','felix','apprentice','usagi'].forEach((id,i)=>members[i].character=id);setCloneFormation(4);},
  ready(){return formationClones.length===4&&formationClones.every(c=>!!c.model||!!c.native);},
  play(id){playWorldDance(id);},stop(){stopMojiriDance(true);},
  clock(){return {active:!!arrest2TestDance?.active||!!mojiriDance?.active,id:arrest2TestDance?.danceId??(arrest2TestDance?.active?'arrest2':danceMode),seconds:arrest2TestDance?.time??mojiriDance?.sampleTime,frame:formationDanceFrame,error:document.documentElement.dataset.arrest2Error||document.documentElement.dataset.duetError,hint:document.querySelector('#skillHint')?.textContent,poses:formationClones.filter(c=>c.sharedPose).length};},
  async scan(id){
    const Q=await import('/world/__common-dance-full-frame-fixture.mjs');
    if(formationClones.some(c=>!c.sharedPose))throw Error('Not all live formation poses have been prepared');
    const entries=[];for(const c of formationClones){
      const copy=n=>c.copies[c.nodes.indexOf(n)];
      let original=c.native?.mesh,limbs;
      if(!original&&c.id==='usagi'){
        original=c.model;const part=p=>({group:copy(p.group),bones:p.bones.map(copy),skin:copy(p.skin)});
        limbs=articulatedRig.limbs.map(l=>({side:l.side,arm:part(l.arm),leg:part(l.leg)}));
      }else if(!original)original=copy(originalPmxTest?.motionRig);
      try {entries.push(await Q.scanRig(T,{groundHeightAt},c,id,c.sharedPose,original,limbs));}
      catch(e){entries.push({id,avatar:c.id,error:String(e?.stack??e)});}
    }
    return entries;
  },
  async audio(id){
    const {SHARED_DANCE_MASTERS:a}=await import('/world/shared-dance-masters.mjs');
    const el=new Audio();el.preload='metadata';el.src=new URL(a[id].audio,location.href).href;
    return new Promise(resolve=>{let done=false;const finish=error=>{if(done)return;done=true;const out={duration:Number.isFinite(el.duration)?el.duration:null,error};el.removeAttribute('src');el.load();resolve(out);};el.onloadedmetadata=()=>finish(null);el.onerror=()=>finish('metadata unavailable');setTimeout(()=>finish('metadata timeout'),5000);});
  }
 };
 `+marker);
await fs.mkdir(destination,{recursive:true});const runs=[],errors=[],requests=[];
const chrome=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const ctx=await chrome.newContext({viewport:{width:1100,height:780},serviceWorkers:'block'});
await ctx.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==origin){
  if(u.origin!=='https://cdn.jsdelivr.net'||!u.pathname.includes('/npm/three@0.170.0/'))return r.abort();
  const f=path.resolve(vendor,u.pathname.split('three@0.170.0/')[1]);
  if(!f.startsWith(vendor+path.sep))return r.abort();
  try{return r.fulfill({contentType:'application/javascript',body:await fs.readFile(f)});}catch{return r.abort();}
 }
 if(u.pathname==='/review')return r.fulfill({contentType:'text/html',body:'<!doctype html><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id="world"></iframe><script>window.withWorldAccess=w=>w===document.getElementById("world").contentWindow;window.withWorldDirection=()=>"landscape";document.getElementById("world").src="/world/?map=meadow&admin=1&firestarterVerify=1";</script>'});
 if(u.pathname==='/world/')return r.fulfill({contentType:'text/html',body:html});
 if(u.pathname==='/world/__common-dance-full-frame-fixture.mjs')return r.fulfill({contentType:'application/javascript',body:fixture});
 const f=path.resolve(root,'.'+decodeURIComponent(u.pathname));
 if(!f.startsWith(root+path.sep))return r.abort();
 const mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.glb':'model/gltf-binary','.m4a':'audio/mp4','.webp':'image/webp'};
 if(u.pathname.endsWith('.motion'))requests.push(u.pathname);
 try{return r.fulfill({contentType:mime[path.extname(f)]??'application/octet-stream',path:f});}catch{return r.fulfill({status:404});}
});
const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push(e.message));
try{
 await pg.goto(origin+'/review');const fr=pg.frameLocator('#world');await fr.locator('#loading').waitFor({state:'hidden',timeout:90000});
 const call=(name,...args)=>fr.locator('#stage').evaluate((_,{name,args})=>window.motionFixture[name](...args),{name,args},{timeout:0});
 const wait=async(fn,test)=>{let value;for(let i=0;i<150;i++){value=await call(fn);if(test(value))return value;await new Promise(f=>setTimeout(f,100));}throw Error(JSON.stringify({value,errors}));};
 await call('setup');await wait('ready',Boolean);
 const ids=process.env.WITH_QA_DANCE?[process.env.WITH_QA_DANCE]:['arrest2','firestarter','duet-a','duet-b'];
 for(const id of ids){
  await call('play',id);
  try{
   const clocks=[];for(let j=0;j<3;j++){clocks.push(await wait('clock',v=>v.active&&v.id===id&&v.seconds>(j===0?.15:clocks.at(-1).seconds+.12)&&v.frame?.id===id&&v.poses===4));}
   const audio=await call('audio',id);
   const combos=await call('scan',id);
   for(const c of combos){
    if(c.error){runs.push(c);console.log(JSON.stringify(c));continue;}
    const shotFile=c.id+'__'+c.avatar+'.json';
    await fs.writeFile(path.join(destination,shotFile),JSON.stringify({id:c.id,avatar:c.avatar,fps:c.scan.fps,height:c.height,frames:c.shots}));
    delete c.shots; c.poseFile=shotFile;c.clock={clockSamples:clocks.map(q=>({sec:q.seconds,shared:q.frame?.time})),maxMediaToFormationS:Math.max(...clocks.map(q=>Math.abs(q.seconds-q.frame.time))),assetDuration:audio.duration,metadataError:audio.error,sourceVsAudioDurationS:audio.duration==null?null:c.scan.duration-audio.duration,semanticSync:'not established by clocks; source footage onset/beat match requires separate reference'};
    runs.push(c);console.log(c.id,c.avatar,c.scan.frames,JSON.stringify(Object.fromEntries(Object.entries(c.issues).map(([n,f])=>[n,f.count]))));
   }
  }catch(e){runs.push({id,error:String(e?.stack??e)});console.log(id,String(e));}
  await call('stop');await wait('clock',v=>!v.active&&v.poses===0);
  await fs.writeFile(path.join(destination,'audit.json'),JSON.stringify({rev,root,runs,errors,requests},null,2));
 }
 assert.equal(errors.length,0);assert.equal(runs.filter(x=>!x.error).length,ids.length*4);
}finally{await fs.writeFile(path.join(destination,'audit.json'),JSON.stringify({rev,root,runs,errors,requests},null,2));await chrome.close();}
