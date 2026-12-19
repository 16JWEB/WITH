
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),
 base='b52fce9d05963234d70b84148653ab5c0cdb26e4',deps=process.env.WITH_TEST_DEPS;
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
  for(const characterId of ['leni','felix']){
   const zip=await (await fetch('/world/assets/character-test/'+(characterId==='leni'?'Leni.zip':'Summer%20Fest_Felix.zip'))).blob();
   const rigs=[];
   for(const factory of [prev,next]){
    const parent=new T.Group(),floorRoot=new T.Group();parent.add(floorRoot);floorRoot.scale.setScalar(.14);
    const original=await loadOriginalPmx(T,zip);floorRoot.add(original);parent.updateMatrixWorld(true);
    const m=resolveDanceSkeleton(original).mapping;if(!m.footL||!m.footR)throw Error('Missing ankle mapping '+characterId);
    const shoe=createStandingSoleSampler(T,original,[{ankle:m.footL},{ankle:m.footR}],{syncAttachedBind:true});
    if(!shoe)throw Error('Missing real shoe sample '+characterId);
    const pose=await factory(T,{id:'duet-b',original,characterId,parent,floorRoot,groundHeightAt:()=>0,rootTravel:true});
    rigs.push({parent,pose,m,shoe});
   }
   const sample=(g,t)=>{g.pose.apply(t);g.parent.updateMatrixWorld(true);
    const keys=['thighL','shinL','footL','toeL','thighR','shinR','footR','toeR','pelvis','head'];
    return {p:keys.map(k=>g.m[k].getWorldPosition(new T.Vector3()).toArray()),sole:[g.shoe(0),g.shoe(1)]};};
   const parityTimes=[0,8.9,21.8,22.35],parity=Math.max(...parityTimes.map(t=>{const [a,b]=rigs.map(g=>sample(g,t));return Math.max(...a.p.map((x,j)=>len(delta(x,b.p[j]))));}));
   const poses=[[],[]];
   for(let i=1338;i<1486;i++)for(let j=0;j<2;j++)poses[j].push(sample(rigs[j],i/60));
   const wiggle=a=>a.slice(3).map((r,j)=>Math.max(...r.p.slice(0,8).map((x,k)=>len(x.map((v,l)=>v-3*a[j+2].p[k][l]+3*a[j+1].p[k][l]-a[j].p[k][l]))))).slice(15,76);
   const w=poses.map(wiggle),footShift=poses[0].map((r,j)=>Math.max(...r.sole.map((x,k)=>Math.abs(x-poses[1][j].sole[k]))));
   const all=a=>a.flatMap(r=>r.sole);
   const s={characterId,prefixPoseDelta:parity,frames:poses[0].length,legWorldJerkP95:w.map(a=>pct([...a],.95)),legWorldJerkMax:w.map(a=>Math.max(...a)),
    skirtOrSoleAssumptions:'rendered skin sampled; these are world ankle/toe markers and sole points, not browser frame timing',
    maxSoleYDifference:Math.max(...footShift),minSoleY:poses.map(a=>Math.min(...all(a))),after23_75PoseDelta:Math.max(...poses[0].slice(87).map((r,j)=>Math.max(...r.p.map((p,k)=>len(delta(p,poses[1][j+87].p[k]))))))};
   if(s.legWorldJerkP95[1]>=s.legWorldJerkP95[0]*.7||s.maxSoleYDifference>.015)throw Error('B exit smoothing/contact quality gate failed '+JSON.stringify(s));
   if(s.prefixPoseDelta>1e-8)throw Error('Prefix parity reverted '+JSON.stringify(s));
   if(s.after23_75PoseDelta>1e-8)throw Error('Near-end asset state changed '+JSON.stringify(s));
   for(const g of rigs)g.pose.dispose();series.push(s);
  }
  return series;
 });
 const out={series:report,errors};console.log(JSON.stringify(out,null,2));if(process.argv[2])await fs.writeFile(process.argv[2],JSON.stringify(out,null,2));assert.equal(errors.length,0);
} finally {await browser.close();}
