import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
const origin='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const page=await browser.newPage();
 await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**',async r=>{const rel=new URL(r.request().url()).pathname.split('three@0.170.0/')[1];try{await r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join('node_modules/three',rel))});}catch{await r.abort();}});
 await page.route(origin+'/__head70__',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"}}</script>'}));
 await page.goto(origin+'/__head70__');
 const result=await page.evaluate(async()=>{
  const T=await import('three'),{loadOriginalPmx}=await import('/world/original-pmx-local-admin.mjs'),{applyPmxHeadProportion}=await import('/world/pmx-head-proportion.mjs');
  const V=()=>new T.Vector3(),out=[];
  for(const [id,file] of [['leni','Leni.zip'],['felix','Summer%20Fest_Felix.zip']]){
   const mesh=await loadOriginalPmx(T,await (await fetch('/world/assets/character-test/'+file)).blob());
   const sk=mesh.skeleton,head=sk.bones.find(b=>b.name==='頭'),p=mesh.geometry.attributes.position,si=mesh.geometry.attributes.skinIndex,sw=mesh.geometry.attributes.skinWeight;
   const desc=b=>{for(let n=b;n;n=n.parent)if(n===head)return true;return false;},set=new Set(sk.bones.map((b,i)=>desc(b)?i:-1).filter(i=>i>=0));
   mesh.updateMatrixWorld(true);sk.update();
   const pivot=mesh.worldToLocal(head.getWorldPosition(V())),before=Array.from({length:p.count},(_,i)=>mesh.getVertexPosition(i,V())),bones=sk.bones.map(b=>({b,p:b.position.clone(),s:b.scale.clone()}));
   const weights=before.map((_,i)=>Math.min(1,[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)].reduce((s,k,j)=>s+(set.has(k)?[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)][j]:0),0)));
   applyPmxHeadProportion(T,mesh,.8);sk.pose();mesh.updateMatrixWorld(true);sk.update();
   let maxHead=0,maxBody=0,maxMixed=0,maxBone=0,headCount=0,bodyCount=0;
   for(let i=0;i<p.count;i++){const w=weights[i],now=mesh.getVertexPosition(i,V()),expected=before[i].clone().sub(pivot).multiplyScalar(1-.2*w).add(pivot),e=now.distanceTo(expected);if(w>.999){maxHead=Math.max(maxHead,e);headCount++;}else if(w<1e-8){maxBody=Math.max(maxBody,e);bodyCount++;}else maxMixed=Math.max(maxMixed,e);}
   for(const x of bones){const expected=x.p.clone().multiplyScalar(x.b!==head&&desc(x.b)?.8:1);maxBone=Math.max(maxBone,x.b.position.distanceTo(expected),x.b.scale.distanceTo(x.s));}
   const data={id,headCount,bodyCount,maxHead,maxBody,maxMixed,maxBone,audit:mesh.userData.withHeadProportionAudit};out.push(data);
   if(!headCount||!bodyCount||Math.max(maxHead,maxBody,maxMixed,maxBone)>1e-3)throw Error(JSON.stringify(data));
   const snapshot=Array.from(p.array);applyPmxHeadProportion(T,mesh,.8);if(snapshot.some((v,i)=>v!==p.array[i]))throw Error('Repeated scaling');
  }
  return out;
 });
 console.log(JSON.stringify(result,null,2));assert.equal(result.length,2);
}finally{await browser.close();}
