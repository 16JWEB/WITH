import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {resolve,extname,sep} from 'node:path';
import {chromium} from 'playwright';
const root=resolve(new URL('..',import.meta.url).pathname),out=resolve(root,'qa-output');await mkdir(out,{recursive:true});
const world=await readFile(resolve(root,'world/index.html'),'utf8');
const marker='last=performance.now();requestAnimationFrame(frame);';
assert.equal(world.split(marker).length,2);
const hook=`
if(adminWorld&&hasAdminAccess()){
 const samples=[],captures=[];const targets=[['arm',3],['turn',10],['floor',15]];let lastDraw=0,qaClock=null,qaRest=null,qaRecovery=null,qaFrameStart=0,qaTickMs=0;
 const nodes=[rig,...articulatedRig.limbs.flatMap(l=>[l.arm.group,l.leg.group,...l.arm.bones,...l.leg.bones]),...ears];
 const snapshot=()=>nodes.flatMap(n=>[...n.position.toArray(),...n.quaternion.toArray(),...n.scale.toArray()]);
 window.__firestarterQABegin=()=>{qaRest={values:snapshot(),body:bodyMesh.geometry,pixelRatio:renderer.getPixelRatio()};qaRecovery=null;qaClock=null;samples.length=0;captures.length=0;lastDraw=0;};
 window.__firestarterQATick=(dt,elapsed)=>{const fire=danceMode==='firestarter';const t=fire?firestarterPlayback?.time():null;qaClock=Number.isFinite(t)?t:null;const tickStart=performance.now(),result=mojiriDance.tick(dt,elapsed,t);qaTickMs=performance.now()-tickStart;if(fire&&!result&&qaRest){const values=snapshot();qaRecovery={maxTransformError:Math.max(...values.map((v,i)=>Math.abs(v-qaRest.values[i]))),bodyGeometryRestored:bodyMesh.geometry===qaRest.body};}return result;};
 const originalRender=renderer.render.bind(renderer);
 window.__firestarterQAFrameStart=()=>{qaFrameStart=performance.now();qaTickMs=0;};
 const sceneCosts=()=>{const objects=[];scene.traverseVisible(o=>{if(!o.isMesh||!o.geometry)return;const g=o.geometry,range=g.drawRange,available=g.index?.count??g.attributes.position?.count??0,count=Math.max(0,Math.min(available-range.start,range.count)),instances=o.isInstancedMesh?o.count:1;let root=o;while(root.parent&&root.parent!==scene)root=root.parent;objects.push({name:o.name||o.type,root:root.name||root.type,triangles:Math.floor(count/3)*instances,instances,shadow:o.castShadow});});objects.sort((a,b)=>b.triangles-a.triangles);return objects.slice(0,25);};
 renderer.render=(...args)=>{
  const active=mojiriDance?.active&&danceMode==='firestarter';
  const before=performance.now();originalRender(...args);const after=performance.now();
  if(args[0]!==scene||args[1]!==camera)return;
  if(active){samples.push({t:qaClock,sourceFrame:qaClock===null?null:Math.floor(qaClock*30+1e-7),dt:lastDraw?after-lastDraw:0,renderMs:after-before,poseMs:qaTickMs,preRenderMs:qaFrameStart?before-qaFrameStart:null,draws:renderer.info.render.calls,pixelRatio:renderer.getPixelRatio(),triangles:renderer.info.render.triangles,stopping:mojiriDance.stopping});lastDraw=after;
   if(qaClock!==null&&!mojiriDance.stopping){const target=targets[captures.length];if(target&&qaClock>=target[1])captures.push({name:target[0],target:target[1],t:qaClock,sourceFrame:Math.floor(qaClock*30+1e-7)});}
  }else lastDraw=0;
 };
 window.__firestarterQA={
  fixed:()=>{
   if(mojiriDance?.active)stopMojiriDance(true);
   firestarterDanceButton.click();if(!mojiriDance?.active||danceMode!=='firestarter')throw Error('cannot start fixed-frame review');
   firestarterPlayback.stop();firestarterRenderBudget?.restore(); // offline pose pass at original resolution, separate from real-time audio QA
   const results=[],frames=new Set([0,30,60,90,120,150,180,210,240,270,300,320,323,330,360,390,408,420,450,480]);
   const reviewCamera=camera.clone(),point=new T.Vector3(),target=new T.Vector3(),v=new T.Vector3();
   const measure=()=>{const meshes=[...firestarterFloorMeshes(),...articulatedRig.limbs.flatMap(l=>[l.arm.skin,l.leg.skin])];let lowest=Infinity;const details=[];for(const m of new Set(meshes)){if(!m?.visible||!m.getVertexPosition)continue;const p=m.geometry.attributes.position,ids=m.geometry.index?new Set(m.geometry.index.array):Array.from({length:p.count},(_,i)=>i);let low=Infinity;for(const i of ids){m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld);low=Math.min(low,v.y-groundHeightAt(v.x,v.z));}if(Number.isFinite(low)){lowest=Math.min(lowest,low);details.push({name:m.name,low});}}return {lowest,details};};
   const capture=(frame,angle)=>{target.copy(player.position);target.y+=1.05*player.scale.y;point.set(Math.sin(heading+angle)*4.8,2.6,Math.cos(heading+angle)*4.8);reviewCamera.position.copy(player.position).add(point);reviewCamera.lookAt(target);reviewCamera.updateMatrixWorld(true);originalRender(scene,reviewCamera);return {frame,angle,png:renderer.domElement.toDataURL('image/png'),draws:renderer.info.render.calls};};
   const shots=[];for(let i=0;i<=480;i++){qaClock=i/30;if(!mojiriDance.tick(1/30,1/30,qaClock))throw Error('dance stopped at '+i);if(!mojiriDance.costumesUpdated)updateAdminAvatar?.(1/30,0,mojiriDance.motion);player.updateMatrixWorld(true);if(frames.has(i)){results.push({frame:i,...measure(),finite:snapshot().every(Number.isFinite)});shots.push(capture(i,0));if([323,408,450,480].includes(i))shots.push(capture(i,Math.PI/2));}}
   for(let i=0;i<40&&mojiriDance.active;i++)mojiriDance.tick(1/30,1/30,null);
   const values=snapshot(),recovery={maxTransformError:Math.max(...values.map((v,i)=>Math.abs(v-qaRest.values[i]))),bodyGeometryRestored:bodyMesh.geometry===qaRest.body,active:mojiriDance.active};
   shots.push(capture(481,0));syncMojiriDanceButton();return {results,shots,recovery};
  },
  ready:()=>loading.hidden&&!!firestarterAudio?.ready&&!!firestarterPlayback,
  sceneCosts,
  state:(full=false)=>({active:!!mojiriDance?.active&&danceMode==='firestarter',stopping:!!mojiriDance?.stopping,ready:!!firestarterAudio?.ready,t:qaClock,hint:skillHint.textContent,loading:loading.textContent,draws:renderer.info.render.calls,pixelRatio:renderer.getPixelRatio(),initialPixelRatio:qaRest?.pixelRatio,glError:full?renderer.getContext().getError():null,rigFinite:rig.matrixWorld.elements.every(Number.isFinite),costumes:rig.children.filter(n=>n.visible&&(n.name.startsWith('Avatar · ')||n.name==='Pikachu · original Usagi shape')).map(n=>n.name),pikaBody:bodyMesh.material?.userData?.withPikachu===true||bodyMesh.material?.name?.includes('Pikachu')===true,recovery:qaRecovery,samples:full?samples.slice():undefined,captures:full?captures.slice():undefined}),
  prepare:()=>{if(firestarterFloorSpace())return true;const old=player.position.clone();for(let z=-8;z<=8;z+=2)for(let x=-8;x<=8;x+=2){const pos={x:old.x+x,z:old.z+z};if(Math.abs(pos.x)>WORLD_LIMIT-4||Math.abs(pos.z)>WORLD_LIMIT-4||!segmentClear(pos,pos,obstacles,1))continue;player.position.set(pos.x,groundHeightAt(pos.x,pos.z),pos.z);if(firestarterFloorSpace())return true;}player.position.copy(old);return false;}
 };
}
`;
const tickMarker="mojiriDance.tick(dt,rawDt,danceMode==='firestarter'?firestarterPlayback?.time():null)";
const beginMarker="if(!mojiriDance.start()){syncMojiriDanceButton();";
assert.equal(world.split(tickMarker).length,2);assert.equal(world.split(beginMarker).length,2);
const cdn='https://cdn.jsdelivr.net/npm/three@0.170.0/';
assert.equal(world.split(cdn).length,3);
const frameMarker='function runFrame(now){';assert.equal(world.split(frameMarker).length,2);
const instrumented=world.replace(frameMarker,frameMarker+'window.__firestarterQAFrameStart?.();').replaceAll(cdn,'/node_modules/three/').replace(tickMarker,"(window.__firestarterQATick?window.__firestarterQATick(dt,rawDt):"+tickMarker+")").replace(beginMarker,"if(id==='firestarter')window.__firestarterQABegin?.();"+beginMarker).replace(marker,hook+marker);
const parent='<!doctype html><meta charset=utf-8><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;display:block}</style><script>window.withWorldAccess=child=>document.querySelector("iframe")?.contentWindow===child;<\/script><iframe src="/world/?admin=1&ui=2&map=meadow&scarfTest=overlap9straight&pikachuTest=16"></iframe>';
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html; charset=utf-8','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.m4a':'audio/mp4','.mp3':'audio/mpeg','.ogg':'audio/ogg','.wav':'audio/wav','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/qa-parent'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(parent);}if(u.pathname==='/world/'||u.pathname==='/world/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(instrumented);}const p=resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+sep))throw Error('path');const data=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(data);}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
let browser;
const reports=[];
const selected=process.env.QA_PROFILE||'',fixed=process.env.QA_FIXED_POSE==='1',trace=process.env.QA_TEXTURE_TRACE==='1';
try{
 browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
 for(const profile of [{name:'desktop-basic',viewport:{width:1100,height:760},outfit:{}},{name:'mobile-basic',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{}},{name:'desktop-elsa',viewport:{width:1100,height:760},outfit:{costume:'elsa-dress',head:'elsa-hair',back:'elsa-cape',feet:'elsa-shoes'}},{name:'mobile-mojiri',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{head:'mojiri-hair',face:'mojiri-marker',top:'mojiri-top',bottom:'mojiri-bottom',feet:'mojiri-feet'}},{name:'mobile-pikachu',viewport:{width:412,height:820},isMobile:true,hasTouch:true,deviceScaleFactor:1,outfit:{costume:'pikachu-outfit',back:'pikachu-tail'}}]){
  if(selected&&profile.name!==selected)continue;
  const {name,outfit,...options}=profile,context=await browser.newContext(options),page=await context.newPage(),errors=[],diagnostics=[];
  console.log('QA_PROFILE_START '+name);
  page.on('console',m=>{if(['error','warning'].includes(m.type()))diagnostics.push(m.text().slice(0,500));});
  page.on('requestfailed',r=>diagnostics.push(r.url()+' '+r.failure()?.errorText));
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('response',r=>{if(r.status()>=400)diagnostics.push(r.status()+' '+r.url());});
  if(trace)await context.addInitScript(()=>{const proto=window.WebGL2RenderingContext?.prototype;if(!proto)return;const original=proto.getError;for(const name of ['texImage2D','texSubImage2D','texStorage2D']){const fn=proto[name];if(typeof fn!=='function')continue;proto[name]=function(...args){const ret=fn.apply(this,args),error=original.call(this);if(error){console.error('QA_TEXTURE_TRACE '+JSON.stringify({name,error,args:args.map(a=>typeof a==='number'?a:a?{kind:a.constructor?.name,w:a.width,h:a.height,length:a.length,src:a.currentSrc||a.src}:null),stack:new Error().stack}));}return ret;};}});
  // Test import map points to the installed, pinned Three.js files on this local server.
  await context.addInitScript(({outfit,origin})=>{if(location.origin===origin&&location.pathname.startsWith('/world'))localStorage.setItem('WITH.admin.world.avatar.v1',JSON.stringify(outfit));},{outfit,origin});
  try{
   await page.goto(origin+'/qa-parent',{waitUntil:'domcontentloaded',timeout:60000});const frame=page.frames().find(f=>f!==page.mainFrame())||await page.waitForEvent('frameattached');
   await frame.waitForFunction(()=>window.__firestarterQA?.ready(),{},{timeout:180000});
   assert.ok(await frame.evaluate(()=>window.__firestarterQA.prepare()),'no clear test floor');
   await writeFile(resolve(out,name+'-scene-costs.json'),JSON.stringify(await frame.evaluate(()=>window.__firestarterQA.sceneCosts()),null,2));
   if(fixed){
    const equipped=await frame.evaluate(()=>window.__firestarterQA.state().costumes);
    for(const item of Object.values(outfit).filter(id=>!id.startsWith('pikachu-')))assert.ok(equipped.includes('Avatar · '+item),'missing equipped mesh '+item);
    if(outfit.back==='pikachu-tail')assert.ok(equipped.includes('Pikachu · original Usagi shape'),'missing Pikachu accessory root');
    const data=await frame.evaluate(()=>window.__firestarterQA.fixed());
    const shots=[];for(const {png,...meta} of data.shots){assert.ok(png.startsWith('data:image/png;base64,'));await writeFile(resolve(out,name+'-fixed-'+meta.frame+'-'+(meta.angle?'side':'front')+'.png'),Buffer.from(png.split(',')[1],'base64'));shots.push(meta);}
    const result={name,mode:'fixed-pose-not-realtime',samples:data.results,shots,recovery:data.recovery,costumes:equipped,diagnostics};await writeFile(resolve(out,name+'-fixed.json'),JSON.stringify(result,null,2));
    assert.ok(data.results.every(r=>r.finite&&Number.isFinite(r.lowest)),'invalid vertex/transform');assert.equal(data.results.length,20);assert.ok(data.results.every(r=>r.lowest>=-.02),'visible mesh floor penetration > .02');assert.ok(!data.recovery.active&&data.recovery.bodyGeometryRestored&&data.recovery.maxTransformError<1e-7,'recovery failed');assert.equal(errors.length,0);reports.push({name,ok:true,mode:result.mode,recovery:data.recovery,frames:data.results.length,shots:shots.length});continue;
   }
   if(trace){await frame.evaluate(()=>{document.getElementById('skillToggle').click();document.getElementById('firestarterDanceSkill').click();});}else{await frame.locator('#skillToggle').click();await frame.locator('#firestarterDanceSkill').click();}
   await frame.waitForFunction(()=>window.__firestarterQA.state().active,{}, {timeout:20000});
   const equipped=await frame.evaluate(()=>window.__firestarterQA.state().costumes);
   for(const item of Object.values(outfit).filter(id=>!id.startsWith('pikachu-')))assert.ok(equipped.includes('Avatar · '+item),'missing equipped mesh '+item);
   if(outfit.back==='pikachu-tail')assert.ok(equipped.includes('Pikachu · original Usagi shape'),'missing Pikachu accessory root');
   await frame.waitForFunction(()=>!window.__firestarterQA.state().active,{}, {timeout:45000});const state=await frame.evaluate(()=>window.__firestarterQA.state(true));
   const captures=state.captures; // no synchronous GPU readback during timed playback
   await writeFile(resolve(out,name+'-clock.json'),JSON.stringify(state.samples));
   const timedSamples=state.samples.filter(s=>Number.isFinite(s.t)&&!s.stopping),times=[0,...timedSamples.map(s=>s.t),16],gaps=times.slice(1).map((t,i)=>Math.max(0,t-times[i]));
   const metrics={renderSamples:timedSamples.length,uniqueSourceFrames:new Set(timedSamples.map(s=>s.sourceFrame)).size,maxClockGap:Math.max(...gaps),playbackPixelRatios:[...new Set(timedSamples.map(s=>s.pixelRatio))],initialPixelRatio:state.initialPixelRatio,finalPixelRatio:state.pixelRatio,meanTriangles:timedSamples.reduce((n,s)=>n+s.triangles,0)/Math.max(1,timedSamples.length),meanPoseMs:timedSamples.reduce((n,s)=>n+s.poseMs,0)/Math.max(1,timedSamples.length),meanPreRenderMs:timedSamples.reduce((n,s)=>n+(s.preRenderMs??0),0)/Math.max(1,timedSamples.length),meanRenderSubmissionMs:timedSamples.reduce((n,s)=>n+s.renderMs,0)/Math.max(1,timedSamples.length),recovery:state.recovery,captures,diagnostics};
   await writeFile(resolve(out,name+'-metrics.json'),JSON.stringify(metrics,null,2));
   console.log('QA_REALTIME_METRICS '+JSON.stringify(metrics));
   assert.equal(captures.length,3,'missing exact render captures');
   assert.ok(captures.every(c=>c.t-c.target<=.5),'render sample too late for reference checkpoint');
   const timed=state.samples.filter(s=>s.t!==null&&!s.stopping);assert.ok(timed.length>10,'not enough real rendered samples');assert.ok(metrics.maxClockGap<=.5,'audio-clock render gap exceeds .5 seconds');assert.equal(metrics.playbackPixelRatios.length,1,'backing-store resize during media playback');assert.equal(metrics.finalPixelRatio,metrics.initialPixelRatio,'raster budget not restored');assert.ok(Math.max(...state.samples.map(s=>s.t??0))>=15.9,'audio not played to end');assert.ok(state.samples.some(s=>s.draws>0));assert.ok(!diagnostics.some(s=>/WebGL: INVALID_|GL_INVALID_|QA_TEXTURE_TRACE/.test(s)),'WebGL texture/graphics warning');assert.ok(state.rigFinite);assert.equal(state.glError,0);assert.ok(state.recovery?.bodyGeometryRestored,'body geometry not restored');assert.ok(state.recovery.maxTransformError<1e-7,'rest transforms not restored');assert.equal(errors.length,0);
   const sorted=timed.map(s=>s.dt).filter(t=>t>0).sort((a,b)=>a-b);reports.push({name,ok:true,rendered:state.samples.length,intervalP95:sorted[Math.floor(sorted.length*.95)],costumes:equipped,captures,recovery:state.recovery,softwareWebGL:true});await writeFile(resolve(out,name+'-clock.json'),JSON.stringify(state.samples));
   await page.screenshot({path:resolve(out,name+'-recovered.png')});
  }catch(e){reports.push({name,ok:false,error:String(e),pageErrors:errors,diagnostics:diagnostics.slice(-50)});await page.screenshot({path:resolve(out,name+'-failure.png')}).catch(()=>{});}
  finally{console.log('QA_PROFILE_RESULT '+JSON.stringify(reports.at(-1)));await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));await context.close();}
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));await writeFile(resolve(out,'report.json'),JSON.stringify(reports,null,2));}
console.log(JSON.stringify(reports,null,2));assert.ok(reports.length===(selected?1:5)&&reports.every(r=>r.ok),'one or more browser profiles failed');
