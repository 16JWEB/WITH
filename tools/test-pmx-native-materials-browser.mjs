import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const baseline=process.argv.includes('--baseline');
const oldModule=name=>execFileSync('git',['show','e6ebb1c:world/'+name],{maxBuffer:16*1024*1024});
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||'playwright');
const root=process.cwd(),origin='http://127.0.0.1:18893';
const mime={'.html':'text/html; charset=utf-8','.mjs':'application/javascript','.js':'application/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--use-angle=d3d11','--mute-audio']});
try{
 for(const mobile of baseline?[false]:[false,true]){
  const page=await browser.newPage(mobile?{viewport:{width:400,height:785},hasTouch:true,isMobile:true,deviceScaleFactor:1}:{viewport:{width:1100,height:800}});
  const errors=[],requests=[],shaderErrors=[],driverWarnings=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>requests.push(r.url()));
  page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS/.test(m.text()))shaderErrors.push(m.text().slice(0,340));else if(/GL_INVALID_OPERATION/.test(m.text()))driverWarnings.push(m.text().slice(0,340));});
  await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   try{
    if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('/npm/three@0.170.0/'))return r.fulfill({contentType:'application/javascript',body:await fs.readFile(path.join(process.env.THREE_PATH,u.pathname.split('three@0.170.0/')[1]))});
    if(u.origin!==origin)return r.abort();
    if(u.pathname==='/host')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;display:block}</style><iframe></iframe><script>const f=document.querySelector("iframe");window.withWorldAccess=w=>w===f.contentWindow;f.src="/world/?map=meadow&admin=1&pmxVerify=1&engine=1";</script>'});
    const f=path.resolve(root,'.'+decodeURIComponent(u.pathname)+(u.pathname.endsWith('/')?'index.html':''));
    assert(f.startsWith(root+path.sep));
    let body=baseline&&['/world/original-pmx-local-admin.mjs','/world/pmx-soft-tone.mjs'].includes(u.pathname)?oldModule(path.basename(f)):await fs.readFile(f);
    if(u.pathname==='/world/'){
     const s=body.toString('utf8'),marker='const savedTest=testFormStore.read(),savedNormal=normalFormStore.read();';
     assert(s.includes(marker));
     body=s.replace(marker,'window.__pmxNativeProbe=()=>{const mesh=originalPmxTest?.motionRig;if(!mesh)return null;return {id:originalPmxTest.selected,cast:mesh.castShadow,receive:mesh.receiveShadow,ao:!!mesh.geometry.getAttribute("pmxContactAO"),materials:mesh.material.map(m=>({name:m.name,color:m.color?.toArray?.(),emissive:m.emissiveIntensity,shader:!!(m.userData?.pmxSoftTone||m.fragmentShader?.includes("pmxCompression")||m.vertexShader?.includes("pmxContactAO"))}))};};'+marker);
    }
    return r.fulfill({contentType:mime[path.extname(f)]||'application/octet-stream',body});
   }catch(e){return r.fulfill({status:404,body:e.message});}
  });
  await page.goto(origin+'/host');
  const w=page.frameLocator('iframe'),panel=w.locator('#localPmxPanel');
  await w.locator('#loading[hidden]').waitFor({state:'attached',timeout:90000});
  await panel.getByRole('button',{name:'\uce90\ub9ad\ud130 \ud14c\uc2a4\ud2b8',exact:true}).click({timeout:90000});
  const f=page.frames().find(x=>x.url().includes('/world/'));
  for(const [id,label] of [['leni','\ub808\ub2c8 \ud14c\uc2a4\ud2b8'],['felix','Felix \ud14c\uc2a4\ud2b8']]){
   await panel.getByRole('button',{name:label,exact:true}).click();
   await f.waitForFunction(id=>window.__pmxNativeProbe?.()?.id===id,id,{timeout:90000});
   const probe=()=>f.evaluate(()=>window.__pmxNativeProbe());
   const start=await probe();assert.equal(start.cast,true);assert.equal(start.receive,false);assert.equal(start.ao,baseline);assert(start.materials.length>10);assert(start.materials.some(x=>x.shader)===baseline);
   await panel.getByRole('button',{name:'\ubab8\uccb4 \uadf8\ub9bc\uc790: \ub054',exact:true}).click();
   const on=await probe();assert.equal(on.receive,true);assert.equal(on.cast,true);if(baseline)assert.notDeepEqual(on.materials,start.materials);else assert.deepEqual(on.materials,start.materials);
   await panel.getByRole('button',{name:'\ubab8\uccb4 \uadf8\ub9bc\uc790: \ucf2c',exact:true}).click();
   const off=await probe();assert.deepEqual(off,start);
   console.log(JSON.stringify({mobile,id,materials:off.materials.length,cast:off.cast,receive:off.receive,ao:off.ao,shadowToggleKeepsMaterial:!baseline}));
  }
  assert(requests.some(x=>x.includes('original-pmx-local-admin.mjs?v=pmx-native-materials-1')));
  assert(requests.some(x=>x.includes('pmx-soft-tone.mjs?v='+(baseline?'1':'native-materials-1'))));
  assert.deepEqual(errors,[]);assert.deepEqual(shaderErrors,[]);
  if(driverWarnings.length)console.log(JSON.stringify({baseline,mobile,driverWarnings}));
  await page.close();
 }
 console.log(baseline?'BASELINE PC old AO and toggle tint verified':'PASS PC/mobile actual world character switch and original material shadow toggle');
}finally{await browser.close();}
