
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),
 base='0696d22930019112399409d8787edc13922d4e1a',deps=process.env.WITH_TEST_DEPS;
const {chromium}=await import(pathToFileURL(path.join(deps,'playwright','index.mjs')).href);
const beforeChanges=new Set(execFileSync('git',['diff','--name-only',base],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/)),cached=new Map();
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--disable-gpu','--mute-audio']});
const origin='http://neon-b-rig.local',page=await browser.newPage(),errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',async r=>{
 const u=new URL(r.request().url()); if(u.origin!==origin)return r.abort();
 const p=decodeURIComponent(u.pathname);
 if(p==='/check')return r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>'});
 const lib=p.startsWith('/three/'),old=p.startsWith('/before/'),rel=p.slice(lib?7:old?8:1),dir=lib?path.join(deps,'three'):root,file=path.resolve(dir,rel);
 if(!file.startsWith(dir+path.sep))return r.abort();
 try{
  if(old&&beforeChanges.has(rel)&&!cached.has(rel))cached.set(rel,execFileSync('git',['show',base+':'+rel],{cwd:root,maxBuffer:128*1024*1024}));
  return r.fulfill({contentType:({'.mjs':'application/javascript','.js':'application/javascript','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'})[path.extname(file)]??'application/octet-stream',body:old&&cached.has(rel)?cached.get(rel):await fs.readFile(file)});
 }catch{return r.fulfill({status:404});}
});
try {
 await page.goto(origin+'/check');
 const report=await page.evaluate(async()=>{
  const T=await import('three'),{loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs'),{resolveDanceSkeleton}=await import('/world/shared-dance-retarget.mjs'),{createStandingSoleSampler}=await import('/world/firestarter-standing-soles.mjs');
  const {createDancePose:next}=await import('/world/common-dance-engine.mjs'),{createDancePose:prev}=await import('/before/world/common-dance-engine.mjs');
  const delta=(a,b)=>a.map((x,j)=>x-b[j]),len=v=>Math.hypot(...v);
  const pct=(a,n)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*n)];
  const series=[];
  for(const id of ['duet-a','duet-b']) for(const characterId of ['leni','felix']){
   const zip=await (await fetch('/world/assets/character-test/'+(characterId==='leni'?'Leni.zip':'Summer%20Fest_Felix.zip'))).blob();
   const rigs=[];
   for(const factory of [prev,next]){
    const parent=new T.Group(),floorRoot=new T.Group();parent.add(floorRoot);floorRoot.scale.setScalar(.14);
    const original=await loadOriginalPmx(T,zip);floorRoot.add(original);parent.updateMatrixWorld(true);
    const m=resolveDanceSkeleton(original).mapping;if(!m.footL||!m.footR)throw Error('Missing ankle mapping '+characterId);
    const shoe=createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true});
    if(!shoe)throw Error('Missing real shoe sample '+characterId);
    const pose=await factory(T,{id,original,characterId,parent,floorRoot,groundHeightAt:()=>0,rootTravel:true});
    rigs.push({parent,pose,m,shoe});
   }
   const sample=(g,t)=>{g.pose.apply(t);g.parent.updateMatrixWorld(true);
    const keys=['thighL','shinL','footL','toeL','thighR','shinR','footR','toeR','pelvis','head'];
    return {p:keys.map(k=>g.m[k].getWorldPosition(new T.Vector3()).toArray()),sole:[g.shoe(0),g.shoe(1)]};};
   const parityTimes=[0,8.9,21.8,22.35],parity=Math.max(...parityTimes.map(t=>{const [a,b]=rigs.map(g=>sample(g,t));return Math.max(...a.p.map((x,j)=>len(delta(x,b.p[j]))));}));
   const poses=[[],[]];
   for(let i=1338;i<1486;i++)for(let j=0;j<2;j++)poses[j].push(sample(rigs[j],i/60));
   const wiggle=a=>a.slice(3).map((r,j)=>Math.max(...r.p.slice(0,8).map((x,k)=>len(x.map((v,l)=>v-3*a[j+2].p[k][l]+3*a[j+1].p[k][l]-a[j].p[k][l]))))).slice(15,76);
   const frame=(a,i)=>a[i-1338], xs=[0,2], hdist=(a,b)=>Math.hypot(...xs.map(k=>a[k]-b[k])), end=(a)=>hDistEnd(a[a.length-1]), hDistEnd=(r)=>hdist(r.p[2],r.p[6]);
   const start=id==='duet-a'?1424:1420,land=id==='duet-a'?1476:1471;
   const span=(a,k,lo,hi)=>Math.max(...Array.from({length:hi-lo},(_,i)=>hdist(frame(a,lo+i+1).p[k],frame(a,lo+i).p[k])))*60;
   const stat=a=>({gap:end(a),soleEnd:a.at(-1).sole,soleMin:[0,1].map(k=>Math.min(...a.slice(start-1338).map(r=>r.sole[k]))),postLandSpeed:[2,6].map(k=>span(a,k,land,1485)),peakSpeed:[2,6,8].map(k=>span(a,k,start,1477)),shoelifts:[0,1].map(k=>Math.max(...a.slice(start-1338).map(r=>r.sole[k])))});
   const prefixDelta=Math.max(...poses[0].slice(0,start-1338).map((f,i)=>Math.max(...f.p.map((p,k)=>len(delta(p,poses[1][i].p[k]))))));
   const s={id,characterId,prefixPoseDelta:parity,prefixDelta,frames:poses[0].length,before:stat(poses[0]),after:stat(poses[1])};
   if(id==='duet-b'){if(s.after.gap>=s.before.gap*.65||s.after.postLandSpeed.some(v=>v>.02)||s.after.soleMin.some((v,i)=>Math.min(0,v)<Math.min(0,s.before.soleMin[i])-.002))throw Error('B grounding/regression gate failed '+JSON.stringify(s));}else if(Math.abs(s.before.gap-s.after.gap)>1e-8||s.after.soleMin.some((v,i)=>Math.abs(v-s.before.soleMin[i])>1e-8))throw Error('A tail must remain unchanged '+JSON.stringify(s));
   if(parity>1e-8||prefixDelta>1e-8)throw Error('Pose changed before final-step blending '+JSON.stringify(s));
   for(const g of rigs)g.pose.dispose();series.push(s);
  }
  return series;
 });
 const out={series:report,errors};console.log(JSON.stringify(out,null,2));if(process.argv[2])await fs.writeFile(process.argv[2],JSON.stringify(out,null,2));assert.equal(errors.length,0);
} finally {await browser.close();}
