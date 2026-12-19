import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const deps=process.env.WITH_TEST_DEPS;
const {chromium}=deps?await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href):await import('playwright');
const three=process.env.WITH_TEST_THREE??(deps?path.join(deps,'three'):path.dirname(path.dirname(createRequire(import.meta.url).resolve('three'))));
const beforePaths=new Set(execFileSync('git',['diff','--name-only','da41a8a'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/));
const beforeCache=new Map();
function beforeContent(rel){
 if(!beforeCache.has(rel))beforeCache.set(rel,execFileSync('git',['show','da41a8a:'+rel],{cwd:root,maxBuffer:128*1024*1024}));
 return beforeCache.get(rel);
}
const origin='http://with-calibration.local',args=['--no-sandbox','--disable-gpu','--mute-audio'];
const browser=await chromium.launch(process.env.WITH_TEST_CHROME?{headless:true,args,executablePath:process.env.WITH_TEST_CHROME}:{headless:true,args,channel:'chrome'});
const page=await browser.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',async route=>{
 const u=new URL(route.request().url());
 if(u.origin!==origin)return route.abort();
 const target=decodeURIComponent(u.pathname);

 if(target==='/check')return route.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'});
 const base=target.startsWith('/three/')?three:root;
 const before=target.startsWith('/baseline/'),rel=target.slice(target.startsWith('/three/')?7:before?10:1);
 const f=path.resolve(base,rel);
 if(!f.startsWith(base+path.sep))return route.abort();
 try{return route.fulfill({body:before&&beforePaths.has(rel)?beforeContent(rel):await fs.readFile(f),contentType:({'.js':'application/javascript','.mjs':'application/javascript','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(f)]??'application/octet-stream'});}
 catch{return route.fulfill({status:404});}
});
try{
 await page.goto(origin+'/check');
 const report=await page.evaluate(async()=>{
  const T=await import('three'),{loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs');
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
  const {patchApprenticeBootJoints}=await import('/world/apprentice-boot-skin-patch.mjs');
  const {createWorldRig}=await import('/world/world-rig-v3.js');
  const {measureDanceRig}=await import('/world/dance-rig-calibration.mjs');
  const {resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs');
  const {danceRigProfile,registerMeasuredDanceRigProfile,registerDanceRigProfile,inspectDanceRigRegistration}=await import('/world/dance-rig-profiles.mjs');
  const {createDancePose}=await import('/world/common-dance-engine.mjs');
  const req=(okay,msg)=>{if(!okay)throw Error(msg);};
  async function load(id){
   const parent=new T.Group(),group=new T.Group();parent.add(group);
   let original,limbs;
   if(id==='leni'||id==='felix'){
    const name=id==='leni'?'Leni.zip':'Summer%20Fest_Felix.zip';
    original=await loadOriginalPmx(T,await (await fetch('/world/assets/character-test/'+name)).blob());
    group.scale.setScalar(.14);group.add(original);
   }else if(id==='apprentice'){
    const r=await fetch('/world/assets/academy-apprentice-cotton-v1.glb.gz');
    const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    patchApprenticeBootJoints(data);original=(await new GLTFLoader().parseAsync(data,'/world/assets/')).scene;
    group.add(original);
   }else{
    original=new T.Group();group.add(original);
    const ds=[-1,1],a=ds.map(d=>{const n=new T.Group();n.position.set(d*.63,.685,.015);original.add(n);return n;}),
     f=ds.map(d=>{const n=new T.Group();n.position.set(d*.265,.155,.035);original.add(n);return n;});
    limbs=createWorldRig(T,original,new T.MeshStandardMaterial(),a,f,{heightAt:()=>0}).limbs;
   }
   parent.updateMatrixWorld(true);
   return {parent,group,original,limbs,floorRoot:group,groundHeightAt:()=>0};
  }
  const {createDancePose:oldPoseFactory}=await import('/baseline/world/common-dance-engine.mjs');
  const danceIds=['arrest2','firestarter','duet-a','duet-b'],measured={},summary={},rejected={},legacyParity=[];
  for(const id of ['usagi','leni','felix','apprentice']){
   const p=danceRigProfile(id),rig=await load(id),m=measureDanceRig(T,rig.original,{family:p.family,mapping:p.mapping,limbs:rig.limbs});
   measured[id]=m;
   summary[id]={compatible:m.compatible,issues:m.errors,warnings:m.warnings,body:m.body,mappedFingers:m.fingers.mapped,
    vertices:m.geometry?.vertices,soles:Object.fromEntries(Object.entries(m.contact.soles).map(([s,x])=>[s,x.weightedVertices])),
    collisionProxies:Object.keys(m.clearance.proxies)};
   const tracked=[];rig.original.traverse(n=>{if(n.isBone)tracked.push(n);});
   const snapshot=()=>[...rig.original.position.toArray(),...rig.parent.position.toArray(),...rig.group.position.toArray(),
    ...tracked.flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray()])];
   for(const danceId of danceIds){
    const capture=async factory=>{
     const pose=await factory(T,{...rig,id:danceId,characterId:id,rootTravel:false}),out=[];
     try{for(const t of [0,.41,3.56,8.91,Math.max(0,pose.duration-.01),0]){pose.apply(t);out.push(snapshot());}}
     finally{pose.dispose();}
     return out;
    };
    const before=await capture(oldPoseFactory),after=await capture(createDancePose);
    const maxDelta=before.reduce((mx,frame,i)=>frame.reduce((z,value,j)=>Math.max(z,Math.abs(after[i][j]-value)),mx),0);
    req(Number.isFinite(maxDelta)&&maxDelta<1e-8,id+' legacy playback changed for '+danceId+': '+maxDelta);
    legacyParity.push({id,danceId,samples:before.length,bones:tracked.length,maxDelta});
   }
  }
  // Test actual shipped GLB topology with a new bone naming convention: register one
  // profile and resolve/drive it through createDancePose, never add a dance entry.
  const rig=await load('apprentice'),bones=resolveDanceSkeleton(rig.original,danceRigProfile('apprentice').mapping).mapping,custom={};
  for(const [k,node] of Object.entries(bones)){node.name='Fixture_Measured_'+k;custom[k]=node.name;}
  const error=(name,register)=>{
   try{register();}catch(e){rejected[name]=e.message;return;}
   throw Error('Unexpectedly registered invalid rig: '+name);
  };
  error('unknown_bone',()=>registerMeasuredDanceRigProfile(T,'fixture-invalid-1',rig.original,{mapping:{...custom,handL:'Unmapped bone'}}));
  error('duplicate_chain',()=>registerMeasuredDanceRigProfile(T,'fixture-invalid-2',rig.original,{mapping:{...custom,handL:custom.handR}}));
  error('missing_finger',()=>registerMeasuredDanceRigProfile(T,'fixture-invalid-3',rig.original,{mapping:{...custom,Pinky3L:undefined}}));
  const enrollment=registerMeasuredDanceRigProfile(T,'fixture-measured-new-avatar',rig.original,{mapping:custom});
  const {id:omit,...saved}=JSON.parse(JSON.stringify(enrollment.profile));
  req(inspectDanceRigRegistration(saved).length===0,'Persisted JSON fails registration');
  error('zero_axis',()=>registerDanceRigProfile('fixture-invalid-json-1',{...saved,axes:{...saved.axes,upperArmL:[0,0,0]}}));
  error('missing_sole',()=>registerDanceRigProfile('fixture-invalid-json-2',{...saved,contact:{...saved.contact,soles:{L:saved.contact.soles.L}}}));
  error('missing_collision',()=>registerDanceRigProfile('fixture-invalid-json-3',{...saved,clearance:{...saved.clearance,proxies:{}}}));
  error('motion_override',()=>registerDanceRigProfile('fixture-invalid-json-4',{...saved,master:'./avatar-exclusive.motion'}));
  const fromJSON=registerDanceRigProfile('fixture-measured-from-json',saved);
  req(Object.isFrozen(fromJSON.contact.soles.L.ankleLocal),'Registration did not isolate mutable data');
  const other=await load('apprentice');
  try{
   await createDancePose(T,{...other,id:'firestarter',characterId:fromJSON.id});
   throw Error('stale saved profile was not rejected');
  }catch(e){
   req(e.message.includes('Measured profile does not match playback asset'),'Wrong stale profile error: '+e.message);
   rejected.persistedProfileOnDifferentAsset=e.message;
  }
  const snap=()=>Object.values(bones).map(b=>[...b.position.toArray(),...b.quaternion.toArray()]);
  const first=snap(),playback=[];
  for(const [i,danceId] of ['arrest2','firestarter','duet-a','duet-b'].entries()){
   const pose=await createDancePose(T,{...rig,id:danceId,characterId:i===3?fromJSON.id:enrollment.profile.id,rootTravel:false});
   let previous=null,changed=0,count=0,nonFinite=0,notNormalized=0;
   for(const t of [0,.41,1.23,3.56,8.91,Math.max(0,pose.duration-.01),0]){
    pose.apply(t);const next=snap();
    nonFinite+=next.flat().filter(x=>!Number.isFinite(x)).length;
    notNormalized+=next.filter(x=>Math.abs(x.slice(3).reduce((a,b)=>a+b*b,0)-1)>1e-6).length;
    if(previous&&JSON.stringify(previous)!==JSON.stringify(next))changed++;
    previous=next;count++;
   }
   pose.dispose();
   req(!nonFinite&&!notNormalized&&changed>=3,'Playback invalid: '+danceId);
   req(JSON.stringify(first)===JSON.stringify(snap()),'Dispose did not restore bind pose: '+danceId);
   playback.push({danceId,samples:count,changed,nonFinite,notNormalized,restored:true});
  }
  return {summary,measured,rejected,playback,legacyParity,registered:saved};
 });
 if(process.argv[2]){
  const out=path.resolve(process.argv[2]);await fs.mkdir(out,{recursive:true});
  await fs.writeFile(path.join(out,'dance-rig-calibration-audit.json'),JSON.stringify({...report,errors},null,2)+'\n');
  await fs.writeFile(path.join(out,'example-measured-humanoid.profile.json'),JSON.stringify(report.registered,null,2)+'\n');
 }
 console.log(JSON.stringify({summary:report.summary,rejected:Object.keys(report.rejected),playback:report.playback,legacyParity:report.legacyParity,errors}));
 assert.equal(errors.length,0);
 assert.equal(report.playback.length,4);
 assert.equal(report.legacyParity.length,16);
 for(const [id,row] of Object.entries(report.summary)){
  assert.equal(row.compatible,true,id+' '+JSON.stringify(row.issues));
  assert(row.vertices>500,id+' missing visible skin');
  assert(row.soles.L>0&&row.soles.R>0,id+' missing one sole');
  assert(row.collisionProxies.length>=8,id+' missing collision proxies');
  assert.equal(row.mappedFingers,id==='usagi'?0:30,id+' wrong finger contract');
 }
}finally{await browser.close();}
