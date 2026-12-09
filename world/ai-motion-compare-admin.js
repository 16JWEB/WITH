// Isolated administrator comparison. Local JSONL input stays in this browser.
import {createAIMotionReplay} from './ai-motion-replay-admin.js';
import {createAIUsagiReplay} from './ai-usagi-replay-admin.js';
import {createUsagiReferenceShell} from './ai-usagi-reference-shell-admin.js';
import {withEstimatedHands,estimatedSides} from './ai-motion-estimates-admin.js';
import {continuityRows,digitProximity,humanHandChains,usagiHandChains} from './ai-motion-continuity-admin.js';
import {wristRows} from './ai-motion-wrist-admin.js';

export function openAIComparison(T,canAccess){
 if(!canAccess())throw Error('Administrator required');
 const d=document.createElement('dialog');d.id='aiMotionCompare';
 d.innerHTML=`<style>
 #aiMotionCompare{box-sizing:border-box;width:min(960px,96vw);max-width:96vw;height:min(820px,94dvh);max-height:94dvh;padding:12px;border:1px solid #7694ad;border-radius:14px;color:#eef5ff;background:#142637;overflow:hidden}
 #aiMotionCompare[open]{display:flex;flex-direction:column;gap:8px}
 #aiMotionCompare *{box-sizing:border-box}
 #aiMotionCompare header{display:flex;justify-content:space-between;align-items:center;gap:8px;flex:none}
 #aiMotionCompare h3{font-size:17px;margin:0}
 #aiMotionCompare button,#aiMotionCompare select{font:inherit;background:#29465e;color:inherit;border:1px solid #8ca2b6;border-radius:8px;padding:7px;min-height:40px}
 #aiMotionCompare .views{flex:none;height:clamp(160px,39dvh,390px);position:relative;min-width:0;background:#0b1725;border-radius:10px;overflow:hidden}
 #aiMotionCompare canvas{display:block;width:100%;height:100%;touch-action:pan-y}
 #aiMotionCompare .labels{position:absolute;top:7px;left:0;right:0;display:grid;grid-template-columns:1fr 1fr;text-align:center;pointer-events:none;font-size:12px}
 #aiMotionCompare .controls{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain;padding:3px}
 #aiMotionCompare .line{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0}
 #aiMotionCompare input[type=range]{width:100%}
 #aiMotionCompare input[type=file]{max-width:100%;font-size:13px}
 #aiMotionCompare p{font-size:13px;line-height:1.5;margin:8px 0}
 #aiMotionCompare label{font-size:13px}
 #aiMotionCompare::backdrop{background:#07121cbb}
 @media(max-width:550px){#aiMotionCompare{padding:8px}#aiMotionCompare .views{height:clamp(145px,34dvh,280px)}}
 </style><header><h3>AI MOTION LAB · 비교 재생</h3><button id="aiClose">닫기</button></header>
 <div class="views"><div class="labels"><span>인간형 67본</span><span>우사기 전신 참고 외형</span></div></div>
 <section class="controls"><p>분석 결과 motion.jsonl을 선택하세요. 파일은 브라우저 안에서만 읽습니다. 정식 월드와 분리된 관절 비교 후보입니다.</p>
 <label for="aiFile">분석 데이터 JSONL</label><input id="aiFile" type="file" accept=".jsonl,application/json,text/plain">
 <p id="aiStatus" role="status">파일 선택 대기</p>
 <details><summary>원본 영상 교차검증 (선택)</summary><p>분석 보고서와 원본 영상의 SHA256 일치 확인 후 로컬 영상만 표시합니다. 영상은 서버로 전송하지 않습니다.</p><label for="aiReport">pipeline-report.json</label><input id="aiReport" type="file" accept=".json,application/json"><label for="aiVideo">원본 영상</label><input id="aiVideo" type="file" accept="video/*"><p id="aiSourceStatus" role="status">원본 미선택</p><video id="aiOriginal" playsinline muted preload="metadata" hidden style="max-width:100%;width:100%;max-height:240px;object-fit:contain"></video></details>
 <div class="line"><label>추적 구간 <select id="aiTrack"></select></label><label>카메라 <select id="aiCamera"><option value="front">정면</option><option value="side">측면</option><option value="back">후면</option></select></label>
 <label>확대 <select id="aiZoom"><option value="body">전신</option><option value="left">왼손</option><option value="right">오른손</option></select></label></div>
 <div class="line"><button id="aiPlay" disabled>재생</button><button id="aiPrev" disabled>이전 프레임</button><button id="aiNext" disabled>다음 프레임</button><label>속도 <select id="aiSpeed"><option>.25</option><option>.5</option><option>.75</option><option selected>1</option></select></label></div>
 <label for="aiSeek">원본 프레임 탐색</label><input id="aiSeek" type="range" min="0" max="0" value="0" disabled>
 <div class="line"><label><input type="checkbox" id="aiEstimates" disabled> 추정 손가락 동작 포함 (검수용)</label></div><div class="line"><label><input type="checkbox" id="aiContinuity" disabled> V8 연결 보정 (검수용)</label></div><p id="aiContinuityStatus" role="status">연결 보정 OFF</p><div class="line"><label><input type="checkbox" id="aiWrist" disabled> 손목 굽힘 후보 (검수용)</label></div><p id="aiWristStatus" role="status">손목 굽힘 OFF · 축 비틀림 미검증</p><p id="aiDigitStatus" role="status">손가락 간격 진단 대기</p><p id="aiEstimateStatus" role="status">관측 기반 후보만 재생 · 추정 손가락 OFF</p><p id="aiTime">—</p><p id="aiCollision" role="status">우사기 몸체 관통 진단 대기</p><div class="line"><label><input type="checkbox" id="aiBones"> 관절선 표시</label></div>
 <p>제자리 재생 · 원본 타임스탬프 사용 · 불확실한 채널은 중립 자세로 표시 · 카메라 컷 사이 보간 금지 · 추적 ID는 실제 멤버 수가 아닙니다. 우사기는 기존 팔다리·손 메시와 과거 전신 외형 스냅샷을 결합합니다. 정식 외형 일치 및 관통은 별도 검수 대상입니다.</p></section>`;
 document.body.append(d);
 const $=id=>d.querySelector('#'+id),views=d.querySelector('.views'),status=$('aiStatus');
 const human=createAIMotionReplay(T),usagi=createAIUsagiReplay(T);
 let renderer,hr,ur,usagiShell,observer,raf=0,closed=false,rows=[],clips=null,t=0,playing=false,last=0,loop=0,loadToken=0,dirty=true,sourceUrl=null,sourceToken=0,sourceVerified=false;
 const scenes=[],cameras=[],helpers=[],extra=[];
 const setPlaying=v=>{playing=v;$('aiPlay').textContent=v?'일시정지':'재생';d.dataset.playing=String(v);last=0;};
 function clean(){if(closed)return;closed=true;loadToken++;sourceToken++;clearSource();cancelAnimationFrame(raf);observer?.disconnect();
  for(const helper of helpers){helper.geometry.dispose();helper.material.dispose();}
  for(const obj of extra){obj.geometry.dispose();obj.material.dispose();}
  usagiShell?.dispose();hr?.dispose();ur?.dispose();renderer?.dispose();renderer?.forceContextLoss();window.removeEventListener('pagehide',clean);document.removeEventListener('visibilitychange',hide);d.remove();}
 function clearSource(){
  sourceVerified=false;const video=$('aiOriginal');video.pause();video.removeAttribute('src');video.load();video.hidden=true;
  if(sourceUrl){URL.revokeObjectURL(sourceUrl);sourceUrl=null;}
  d.dataset.sourceVerified='false';
 }
 async function verifySource(){
  const token=++sourceToken;clearSource();
  const status=$('aiSourceStatus'),report=$('aiReport').files[0],video=$('aiVideo').files[0],preview=$('aiFile').files[0];
  if(!report||!video||!preview){status.textContent='분석 JSONL·보고서·원본 영상 세 파일을 선택하세요';return;}
  try{
   if(!globalThis.crypto?.subtle)throw Error('HTTPS 또는 localhost 보안 환경 필요');
   if(report.size>2*1024*1024||video.size>200*1024*1024||preview.size>80*1024*1024)throw Error('검증 파일 크기 제한 초과');
   const m=JSON.parse(await report.text());
   const expected=m.files_sha256?.['preview.jsonl'];
   if(m.schema!=='with-ai-motion-lab-v1'||!expected||!m.source_sha256)throw Error('지원되는 통합 보고서가 아닙니다');
   const hash=async f=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await f.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
   status.textContent='파일 SHA256 확인 중';
   if(await hash(preview)!==expected||await hash(video)!==m.source_sha256)throw Error('원본 또는 분석 데이터 해시 불일치');
   if(!guard()||token!==sourceToken)return;
   sourceUrl=URL.createObjectURL(video);const el=$('aiOriginal');el.src=sourceUrl;el.hidden=false;sourceVerified=true;d.dataset.sourceVerified='true';status.textContent='원본·분석 파일 SHA256 일치 (로컬 재생)';
   el.onloadedmetadata=()=>{dirty=true;};dirty=true;
  }catch(e){if(!closed&&token===sourceToken){clearSource();status.textContent='검증 실패: '+e.message;}}
 }
 function hide(){if(document.hidden)setPlaying(false);}
 function guard(){if(!canAccess()){clean();return false;}return !closed;}
 function frameIndex(){if(!clips)return 0;const k=clips.h.keys;let lo=0,hi=k.length-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(k[m].t<=t)lo=m;else hi=m-1;}return lo;}
 function seek(i){if(!clips)return;setPlaying(false);const k=clips.h.keys;i=Math.max(0,Math.min(k.length-1,i));t=k[i].t;dirty=true;}
 function selectTrack(id,preserveTime=false){
  const oldTime=t;setPlaying(false);clips=null;
  const continuity=$("aiContinuity").checked,wristBend=$("aiWrist").checked,activeRows=wristRows(continuityRows(withEstimatedHands(rows,$("aiEstimates").checked),continuity),wristBend);
  const h=human.bake(human.build(activeRows,id,{wristBend})),u=usagi.build(activeRows,id,{softHands:continuity,wristBend});
  clips={h,u};t=preserveTime?Math.min(h.end,Math.max(h.start,oldTime)):h.start;loop=0;d.dataset.loops='0';
  $('aiSeek').max=String(h.keys.length-1);$('aiSeek').value='0';
  for(const n of ['aiSeek','aiPlay','aiPrev','aiNext'])$(n).disabled=false;
  status.textContent='분석 후보 '+h.keys.length+'프레임 · '+id;
  dirty=true;
 }
 function fail(e){setPlaying(false);clips=null;status.textContent='입력/재생 오류: '+e.message;for(const n of ['aiSeek','aiPlay','aiPrev','aiNext'])$(n).disabled=true;}
 function resize(){if(closed)return;renderer.setSize(Math.max(2,views.clientWidth),Math.max(2,views.clientHeight),false);dirty=true;}
 function collision(){
  const v=new T.Vector3();let tested=0,hits=0,maxDepth=0;
  ur.rig.updateMatrixWorld(true);
  for(const part of ur.parts){
   const skin=part.skin;skin.updateMatrixWorld(true);
   const g=skin.geometry,indices=g.attributes.skinIndex,weights=g.attributes.skinWeight;
   for(let i=0;i<g.attributes.position.count;i+=7){
    let distal=0;
    for(let j=0;j<4;j++)if(indices.getComponent(i,j)>=2)distal+=weights.getComponent(i,j);
    if(distal<.65)continue; // ignore expected shoulder/hip attachment overlap
    skin.getVertexPosition(i,v).applyMatrix4(skin.matrixWorld);tested++;
    const depth=usagiShell.depthAtWorld(v);maxDepth=Math.max(maxDepth,depth);
    if(depth>.025)hits++;
   }
  }
  d.dataset.collisionSamples=String(tested);d.dataset.collisionHits=String(hits);d.dataset.collisionDepth=String(maxDepth);
  $('aiCollision').textContent='우사기 관통 후보: '+hits+' / '+tested+' 표본 · 내부 깊이 지표 '+(maxDepth*100).toFixed(1)+'cm'+(hits?' · 검토 필요':' · 표본 내 미검출');
 }
 function render(){
  const index=frameIndex();
  if(clips){const a=human.sample(hr,clips.h,t),b=usagi.sample(ur,clips.u,t);
   if(sourceVerified){const v=$('aiOriginal');if(v.readyState>=1&&Number.isFinite(v.duration)&&!v.seeking&&Math.abs(v.currentTime-t)>.015)v.currentTime=Math.max(0,Math.min(v.duration,t));}
   $('aiSeek').value=String(index);$('aiTime').textContent='원본 '+clips.h.keys[index].frame+' 프레임 · '+t.toFixed(3)+'초';
   const k=clips.h.keys[index],next=clips.h.keys[index+1];
   const blend=next&&t>k.t&&next.frame===k.frame+1&&next.shot===k.shot&&next.t-k.t<=.1;
   const estimates=a.available&&b.available?[...new Set([...estimatedSides(k.c),...(blend?estimatedSides(next.c):[])])]:[];
   d.dataset.estimateMode=String($('aiEstimates').checked);d.dataset.estimatedSides=estimates.join(',');
   $('aiEstimateStatus').textContent=estimates.length?'추정 손가락 사용: '+estimates.map(s=>s==='pose_left'?'왼손':'오른손').join(', ')+' · 관측값 아님 · 손목 비틀림 미적용':$('aiEstimates').checked?'추정 포함 모드 · 현재 구간에 추정 손 없음':'관측 기반 후보만 재생 · 추정 손가락 OFF';
   const wristHuman=k.status?.wristApplied||[],wristUsagi=clips.u.keys[index]?.status?.wristApplied||[];
   d.dataset.wristMode=String($('aiWrist').checked);d.dataset.wristHuman=String(wristHuman.length);d.dataset.wristUsagi=String(wristUsagi.length);
   $('aiWristStatus').textContent=$('aiWrist').checked?'손목 굽힘 후보 · 인간형 '+wristHuman.length+' / 우사기 '+wristUsagi.length+'손 · 최대 25° · 실제 축 비틀림 아님':'손목 굽힘 OFF · 축 비틀림 미검증';
   const adjustments=k.c?.v8_replay_adjustments||[];
   d.dataset.continuityMode=String($('aiContinuity').checked);d.dataset.continuityChannels=String(adjustments.length);
   $('aiContinuityStatus').textContent=$('aiContinuity').checked?'V8 연결 보정 · 현재 프레임 '+adjustments.length+'채널 · 최대 4° · 손 전환 완화 · 손목 비틀림 미적용':'연결 보정 OFF';
   const checks=[];
   if(a.available&&b.available){
    for(const [j,s] of ['L','R'].entries()){
     const side=j?'pose_right':'pose_left',hand=k.c?.hand_geometry_separate_model_space?.find(h=>h.side===side);
     if(hand&&['thumb','index','middle','ring','pinky'].every(f=>hand.finger_angles_deg?.[f]?.length===3&&hand.finger_angles_deg[f].every(Number.isFinite))){
      checks.push(digitProximity(T,humanHandChains(T,hr,s),.012));
      if(ur.hands[j].amount>.95)checks.push(digitProximity(T,usagiHandChains(T,ur.hands[j]),.018));
     }
    }
   }
   const hits=checks.reduce((sum,x)=>sum+x.hits.length,0);
   d.dataset.digitChecks=String(checks.length);d.dataset.digitHits=String(hits);
   $('aiDigitStatus').textContent=checks.length?'손가락 중심선 근접 후보 '+hits+'쌍 / '+checks.length+'손 검사 · 접촉·관통 구분 검토 필요':'손가락 간격 검사: 관측 부족';
   d.dataset.frame=String(clips.h.keys[index].frame);d.dataset.time=String(t);d.dataset.available=String(a.available&&b.available);
   status.textContent=a.available&&b.available?'분석 후보 · 누락 채널 '+(a.missing?.length||0)+' / '+(b.missing?.length||0):'관절 누락 또는 컷 구간 — 중립 자세';
  }
  if(clips)collision();
  const size=renderer.getSize(new T.Vector2()),half=Math.floor(size.x/2),zoom=$('aiZoom').value,side=$('aiCamera').value;
  for(const [i,camera] of cameras.entries()){
   const target=new T.Vector3(0,i===0?.9:.98,0);
   if(zoom!=='body'){const j=zoom==='left'?0:1;
    if(i===0)hr.bones['hand'+(j===0?'L':'R')].getWorldPosition(target);
    else ur.limbs[j].arm.bones[2].getWorldPosition(target);
   }
   const distance=zoom==='body'?(i===0?3.4:3.8):.58;
   const offset=side==='side'?[distance,0,0]:side==='back'?[0,0,-distance]:[0,0,distance];
   camera.position.copy(target).add(new T.Vector3(...offset));camera.lookAt(target);
   const width=i===0?half:size.x-half;camera.aspect=width/size.y;camera.fov=zoom==='body'?Math.max(40,2*Math.atan(Math.tan(20*Math.PI/180)/Math.max(.4,camera.aspect))*180/Math.PI):40;camera.updateProjectionMatrix();
   renderer.setViewport(i===0?0:half,0,width,size.y);renderer.setScissor(i===0?0:half,0,width,size.y);
   renderer.render(scenes[i],camera);
  }
  d.dataset.rendered='true';dirty=false;
 }
 try{
  renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setScissorTest(true);views.prepend(renderer.domElement);
  hr=human.character();ur=usagi.character();
  usagiShell=createUsagiReferenceShell(T,ur.rig,{maxAnisotropy:renderer.capabilities.getMaxAnisotropy()});
  usagiShell.shell.scale.setScalar(.65);d.dataset.usagiShell=String(usagiShell.shell.children.length===4);
  ur.rig.updateMatrixWorld(true);
  const inner=usagiShell.shell.localToWorld(new T.Vector3(0,1.2,0)),outer=usagiShell.shell.localToWorld(new T.Vector3(3,1.2,0));
  if(usagiShell.depthAtWorld(inner)<=.1||usagiShell.depthAtWorld(outer)!==0)throw Error('Collision diagnostic calibration failed');
  for(const [i,group] of [hr.group,ur.rig].entries()){
   const scene=new T.Scene();scene.background=new T.Color(i===0?0x122338:0x243344);
   scene.add(new T.HemisphereLight(0xffffff,0x657489,2.5));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light,group);
   const helper=new T.SkeletonHelper(group);helper.visible=false;scene.add(helper);helpers.push(helper);
   const grid=new T.GridHelper(4,20);scene.add(grid);extra.push(grid);
   scenes.push(scene);cameras.push(new T.PerspectiveCamera(40,1,.01,30));
  }
  $('aiReport').onchange=verifySource;$('aiVideo').onchange=verifySource;
  $('aiFile').onchange=async()=>{const token=++loadToken;sourceToken++;clearSource();try{
   if(!guard())return;const file=$('aiFile').files[0];if(!file)return;
   if(file.size>80*1024*1024)throw Error('80MB 이하 JSONL 파일을 선택하세요');
   status.textContent='분석 데이터 읽는 중';const text=await file.text();if(!guard()||token!==loadToken)return;
   rows=text.trim().split(/\r?\n/).map(JSON.parse);$('aiWrist').checked=false;$('aiWrist').disabled=false;$('aiContinuity').checked=false;$('aiContinuity').disabled=false;$('aiEstimates').checked=false;$('aiEstimates').disabled=!rows.some(r=>r.motion_candidates?.some(c=>c.estimated_hand_geometry?.length));if(rows.length>12000||rows.length<2)throw Error('2~12000프레임만 지원');
   const coverage=new Map();
   for(const row of rows)for(const c of row.motion_candidates||[]){
    const q=c.torso_quaternion_xyzw;
    if(typeof c.track_id!=='string'||!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.abs(Math.hypot(...q)-1)>.001)continue;
    coverage.set(c.track_id,(coverage.get(c.track_id)||0)+1);
   }
   const ids=[...coverage.keys()].sort((a,b)=>coverage.get(b)-coverage.get(a)||a.localeCompare(b));
   if(!ids.length)throw Error('사용 가능한 몸통 관절 후보 없음');
   $('aiTrack').replaceChildren(...ids.map(id=>new Option(id+' · '+coverage.get(id)+'프레임',id)));
   selectTrack(ids[0]);if($('aiReport').files[0]&&$('aiVideo').files[0])void verifySource();
  }catch(e){if(!closed&&token===loadToken)fail(e);}};
  $('aiTrack').onchange=()=>{try{selectTrack($('aiTrack').value);}catch(e){fail(e);}};
  $('aiEstimates').onchange=()=>{try{if(clips&&guard())selectTrack($('aiTrack').value,true);}catch(e){fail(e);}};
  $('aiContinuity').onchange=()=>{try{if(clips&&guard())selectTrack($('aiTrack').value,true);}catch(e){fail(e);}};
  $('aiWrist').onchange=()=>{try{if(clips&&guard())selectTrack($('aiTrack').value,true);}catch(e){fail(e);}};
  $('aiPlay').onclick=()=>{if(clips){if(!playing&&t>=clips.h.end)t=clips.h.start;setPlaying(!playing);dirty=true;}};
  $('aiPrev').onclick=()=>seek(frameIndex()-1);$('aiNext').onclick=()=>seek(frameIndex()+1);
  $('aiSeek').oninput=()=>seek(Number($('aiSeek').value));
  for(const n of ['aiCamera','aiZoom'])$(n).onchange=()=>{dirty=true;};
  $('aiBones').onchange=()=>{helpers.forEach(h=>h.visible=$('aiBones').checked);d.dataset.bones=String($('aiBones').checked);dirty=true;};
  $('aiClose').onclick=()=>d.close();d.addEventListener('close',clean);d.addEventListener('cancel',clean);window.addEventListener('pagehide',clean);document.addEventListener('visibilitychange',hide);
  d.showModal();observer=new ResizeObserver(resize);observer.observe(views);resize();
  function tick(now){if(!guard()||!d.open){clean();return;}try{
   if(playing&&clips){if(last){t+=Math.min(.1,(now-last)/1000)*Number($('aiSpeed').value);if(t>clips.h.end){t=clips.h.start;loop++;d.dataset.loops=String(loop);}}last=now;dirty=true;}
   if(dirty)render();
  }catch(e){fail(e);dirty=false;}raf=requestAnimationFrame(tick);}
  raf=requestAnimationFrame(tick);
 }catch(e){clean();throw e;}
 return {close:clean};
}
