import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {withEstimatedHands,estimatedSides} from '../world/ai-motion-estimates-admin.js';
const root='http://127.0.0.1:8765';
const browser=await chromium.launch({headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
await mkdir('lab-evidence/browser',{recursive:true});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:800}],['mobile',{width:390,height:844}]]){
  const page=await browser.newPage({viewport,isMobile:name==='mobile',hasTouch:name==='mobile'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/WebGL|GL_INVALID|shader/i.test(m.text()))errors.push(m.text());});
  await page.route('https://cdn.jsdelivr.net/npm/three@0.170.0/build/**',r=>r.fulfill({path:'node_modules/three/build/'+r.request().url().split('/').pop(),contentType:'text/javascript'}));
  await page.route(root+'/ai-compare-fixture.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}iframe{width:100%;height:100dvh;border:0}</style><script>window.allowed=true;window.withWorldAccess=w=>window.allowed&&document.querySelector("iframe").contentWindow===w;<\/script><iframe src="/world/master-motion-v2-preview.html?admin=1"></iframe>'}));
  await page.goto(root+'/ai-compare-fixture.html');
  const frame=page.frameLocator('iframe');await frame.locator('#aiCompare').click();
  const d=frame.locator('#aiMotionCompare');
  await d.locator('canvas').waitFor();
  assert.equal(await d.getAttribute('data-usagi-shell'),'true','reference body, ears and tail mounted');
  await frame.locator('#aiMotionCompare[data-rendered="true"]').waitFor();
  await d.locator('#aiFile').setInputFiles(process.argv[2]||'lab-evidence/two-person/motion.jsonl');
  await frame.locator('#aiMotionCompare[data-available="true"]').waitFor();
  assert.equal(await d.locator('#aiTrack option').count(),2);
  if(process.argv[2]?.includes('unified/preview.jsonl')){
   await d.locator('summary').click();
   await d.locator('#aiReport').setInputFiles('lab-evidence/unified/pipeline-report.json');
   await d.locator('#aiVideo').setInputFiles('/tmp/ai-motion-lab/fixture.mp4');
   await d.locator('#aiSourceStatus').filter({hasText:'해시 불일치'}).waitFor();
   assert.equal(await d.getAttribute('data-source-verified'),'false');
   await d.locator('#aiVideo').setInputFiles('/tmp/ai-motion-lab/two-person-browser.webm');
   await frame.locator('#aiMotionCompare[data-source-verified="true"]').waitFor();
   await page.waitForFunction(()=>document.querySelector('iframe').contentDocument.querySelector('#aiOriginal')?.readyState>=1);
   assert((await d.locator('#aiOriginal').getAttribute('src')).startsWith('blob:'));
   await d.locator('summary').click();
  }
  const collisionRows=[];
  for(let i=0;i<8;i++){
   await d.locator('#aiSeek').fill(String(i));
   await frame.locator('#aiMotionCompare[data-frame="'+i+'"]').waitFor();
   const m=await d.evaluate(el=>({frame:Number(el.dataset.frame),samples:Number(el.dataset.collisionSamples),hits:Number(el.dataset.collisionHits),depth:Number(el.dataset.collisionDepth)}));
   assert(m.samples>0&&Number.isFinite(m.depth)&&m.depth>=0&&m.hits>=0&&m.hits<=m.samples);
   collisionRows.push(m);
  }
  console.log(name+' Usagi conservative distal-body collision candidates '+JSON.stringify(collisionRows));
  await d.locator('#aiSeek').fill('4');
  await frame.locator('#aiMotionCompare[data-frame="4"]').waitFor();
  await d.locator('#aiNext').click();await frame.locator('#aiMotionCompare[data-frame="5"]').waitFor();
  await d.locator('#aiPrev').click();await frame.locator('#aiMotionCompare[data-frame="4"]').waitFor();
  const canvas=d.locator('canvas');
  const pixels=await canvas.evaluate(el=>{const g=el.getContext('webgl2');return !!g&&!g.isContextLost();});assert(pixels);
  await page.screenshot({path:'lab-evidence/browser/'+name+'-front.png'});
  await d.locator('#aiCamera').selectOption('side');
  await d.locator('#aiZoom').selectOption('left');
  await d.locator('#aiBones').check();
  assert.equal(await d.getAttribute('data-bones'),'true');
  await page.waitForTimeout(200);
  await page.screenshot({path:'lab-evidence/browser/'+name+'-hand.png'});
  await d.locator('#aiZoom').selectOption('right');await d.locator('#aiCamera').selectOption('back');
  await d.locator('#aiTrack').selectOption({index:1});
  await frame.locator('#aiMotionCompare[data-frame="0"]').waitFor();
  await d.locator('#aiSpeed').selectOption('.25');
  await d.locator('#aiPlay').click();
  await frame.locator('#aiMotionCompare[data-playing="true"]').waitFor();
  await page.waitForFunction(()=>Number(document.querySelector('iframe').contentDocument.querySelector('#aiMotionCompare')?.dataset.time)>0);
  await d.locator('#aiPlay').click();
  const paused=await d.getAttribute('data-time');await page.waitForTimeout(150);assert.equal(await d.getAttribute('data-time'),paused);
  const layout=await d.evaluate(el=>{const c=el.querySelector('.controls'),v=el.querySelector('.views');const y=v.getBoundingClientRect().y;c.scrollTop=0;const top=v.getBoundingClientRect().y;c.scrollTop=c.scrollHeight;return {before:top,after:v.getBoundingClientRect().y,scroll:c.scrollTop,overflow:c.scrollHeight-c.clientHeight,width:el.scrollWidth,client:el.clientWidth};});
  assert(Math.abs(layout.before-layout.after)<1,'3D viewport remains fixed while controls scroll');
  if(name==='mobile')assert(layout.overflow>0&&layout.scroll>0,'mobile controls scroll');
  assert(layout.width<=layout.client+1,'no horizontal overflow');
  // Controlled replay fixture with a single missing hand and an explicit estimate.
  const rows=(await readFile(process.argv[2]||'lab-evidence/two-person/motion.jsonl','utf8')).trim().split(/\r?\n/).map(JSON.parse);
  const id=rows[0].motion_candidates[0].track_id,find=i=>rows[i].motion_candidates.find(c=>c.track_id===id);
  const fingers=['thumb','index','middle','ring','pinky'],side='pose_left';
  const angles=a=>Object.fromEntries(fingers.map(f=>[f,[a,a,a]]));
  for(const [i,a] of [[2,160],[4,150]]){
   const h=find(i).hand_geometry_separate_model_space.find(h=>h.side===side);
   assert(h);h.finger_angles_deg=angles(a);h.model_palm_quaternion_xyzw=[0,0,0,1];
  }
  const gap=find(3);gap.hand_geometry_separate_model_space=gap.hand_geometry_separate_model_space.filter(h=>h.side!==side);
  const t=(rows[3].relative_seconds-rows[2].relative_seconds)/(rows[4].relative_seconds-rows[2].relative_seconds);
  gap.estimated_hand_geometry=[{side,status:'estimated_temporal_preview_only',physical_rotation_verified:false,bracket_frames:[2,4],pixel_supported_points:21,detector_track_id:'controlled-fixture',finger_angles_deg:angles(160*(1-t)+150*t)}];
  const unchanged=JSON.stringify(rows),active=withEstimatedHands(rows,true);
  assert.equal(withEstimatedHands(rows,false),rows);
  assert.deepEqual(estimatedSides(active[3].motion_candidates.find(c=>c.track_id===id)),[side]);assert.equal(JSON.stringify(rows),unchanged);
  const invalid=structuredClone(rows);invalid[3].motion_candidates.find(c=>c.track_id===id).estimated_hand_geometry[0].finger_angles_deg.index[0]=181;
  assert.equal(estimatedSides(withEstimatedHands(invalid,true)[3].motion_candidates.find(c=>c.track_id===id)).length,0);
  const overlap=structuredClone(rows);overlap[3].motion_candidates.find(c=>c.track_id===id).hand_geometry_separate_model_space.push({side,finger_angles_deg:angles(170)});
  assert.equal(estimatedSides(withEstimatedHands(overlap,true)[3].motion_candidates.find(c=>c.track_id===id)).length,0);
  await d.locator('#aiFile').setInputFiles({name:'estimated-preview.jsonl',mimeType:'text/plain',buffer:Buffer.from(rows.map(r=>JSON.stringify(r)).join('\n')+'\n')});
  await d.locator('#aiEstimates:enabled').waitFor();await d.locator('#aiTrack').selectOption(id);
  await d.locator('#aiSeek').fill('3');
  await frame.locator('#aiMotionCompare[data-frame="3"][data-estimate-mode="false"][data-estimated-sides=""]').waitFor();
  const before=(await d.locator('#aiStatus').textContent()).match(/누락 채널 (\d+) \/ (\d+)/);
  assert(before);
  await d.locator('#aiEstimates').check();
  await frame.locator('#aiMotionCompare[data-frame="3"][data-estimate-mode="true"][data-estimated-sides="pose_left"]').waitFor();
  const after=(await d.locator('#aiStatus').textContent()).match(/누락 채널 (\d+) \/ (\d+)/);
  assert(after&&Number(before[1])-Number(after[1])===15&&Number(before[2])-Number(after[2])===15);
  assert((await d.locator('#aiEstimateStatus').textContent()).includes('관측값 아님'));
  await page.screenshot({path:'lab-evidence/browser/'+name+'-estimated-hand.png'});
  await d.locator('#aiEstimates').uncheck();
  await frame.locator('#aiMotionCompare[data-frame="3"][data-estimate-mode="false"][data-estimated-sides=""]').waitFor();
  console.log(name+' PASS: opt-in hand estimates supply 15 flex channels in both rigs; off by default; no observed overwrite');
  await frame.locator('#aiClose').click();await d.waitFor({state:'detached'});
  await frame.locator('#aiCompare').click();await d.locator('canvas').waitFor();
  await page.evaluate(()=>window.allowed=false);await d.waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log(name+' PASS: WebGL context, source data load, seek, two tracks, speed, play/pause, camera/hand controls, fixed viewport, access revocation');
  await page.close();
 }
}finally{await browser.close();}
