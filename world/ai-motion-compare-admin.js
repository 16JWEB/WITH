// Isolated administrator comparison. Local JSONL input stays in this browser.
import {createAIMotionReplay} from './ai-motion-replay-admin.js';
import {createAIUsagiReplay} from './ai-usagi-replay-admin.js';
import {createUsagiReferenceShell} from './ai-usagi-reference-shell-admin.js';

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
 <div class="line"><label>멤버 <select id="aiTrack"></select></label><label>카메라 <select id="aiCamera"><option value="front">정면</option><option value="side">측면</option><option value="back">후면</option></select></label>
 <label>확대 <select id="aiZoom"><option value="body">전신</option><option value="left">왼손</option><option value="right">오른손</option></select></label></div>
 <div class="line"><button id="aiPlay" disabled>재생</button><button id="aiPrev" disabled>이전 프레임</button><button id="aiNext" disabled>다음 프레임</button><label>속도 <select id="aiSpeed"><option>.25</option><option>.5</option><option>.75</option><option selected>1</option></select></label></div>
 <label for="aiSeek">원본 프레임 탐색</label><input id="aiSeek" type="range" min="0" max="0" value="0" disabled>
 <p id="aiTime">—</p><div class="line"><label><input type="checkbox" id="aiBones"> 관절선 표시</label></div>
 <p>제자리 재생 · 원본 타임스탬프 사용 · 불확실한 채널은 중립 자세로 표시 · 카메라 컷 사이 보간 금지. 우사기는 기존 팔다리·손 메시와 과거 전신 외형 스냅샷을 결합합니다. 정식 외형 일치 및 관통은 별도 검수 대상입니다.</p></section>`;
 document.body.append(d);
 const $=id=>d.querySelector('#'+id),views=d.querySelector('.views'),status=$('aiStatus');
 const human=createAIMotionReplay(T),usagi=createAIUsagiReplay(T);
 let renderer,hr,ur,usagiShell,observer,raf=0,closed=false,rows=[],clips=null,t=0,playing=false,last=0,loop=0,loadToken=0,dirty=true;
 const scenes=[],cameras=[],helpers=[],extra=[];
 const setPlaying=v=>{playing=v;$('aiPlay').textContent=v?'일시정지':'재생';d.dataset.playing=String(v);last=0;};
 function clean(){if(closed)return;closed=true;loadToken++;cancelAnimationFrame(raf);observer?.disconnect();
  for(const helper of helpers){helper.geometry.dispose();helper.material.dispose();}
  for(const obj of extra){obj.geometry.dispose();obj.material.dispose();}
  usagiShell?.dispose();hr?.dispose();ur?.dispose();renderer?.dispose();renderer?.forceContextLoss();window.removeEventListener('pagehide',clean);document.removeEventListener('visibilitychange',hide);d.remove();}
 function hide(){if(document.hidden)setPlaying(false);}
 function guard(){if(!canAccess()){clean();return false;}return !closed;}
 function frameIndex(){if(!clips)return 0;const k=clips.h.keys;let lo=0,hi=k.length-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if(k[m].t<=t)lo=m;else hi=m-1;}return lo;}
 function seek(i){if(!clips)return;setPlaying(false);const k=clips.h.keys;i=Math.max(0,Math.min(k.length-1,i));t=k[i].t;dirty=true;}
 function selectTrack(id){
  setPlaying(false);clips=null;
  const h=human.bake(human.build(rows,id)),u=usagi.build(rows,id);
  clips={h,u};t=h.start;loop=0;d.dataset.loops='0';
  $('aiSeek').max=String(h.keys.length-1);$('aiSeek').value='0';
  for(const n of ['aiSeek','aiPlay','aiPrev','aiNext'])$(n).disabled=false;
  status.textContent='분석 후보 '+h.keys.length+'프레임 · '+id;
  dirty=true;
 }
 function fail(e){setPlaying(false);clips=null;status.textContent='입력/재생 오류: '+e.message;for(const n of ['aiSeek','aiPlay','aiPrev','aiNext'])$(n).disabled=true;}
 function resize(){if(closed)return;renderer.setSize(Math.max(2,views.clientWidth),Math.max(2,views.clientHeight),false);dirty=true;}
 function render(){
  const index=frameIndex();
  if(clips){const a=human.sample(hr,clips.h,t),b=usagi.sample(ur,clips.u,t);
   $('aiSeek').value=String(index);$('aiTime').textContent='원본 '+clips.h.keys[index].frame+' 프레임 · '+t.toFixed(3)+'초';
   d.dataset.frame=String(clips.h.keys[index].frame);d.dataset.time=String(t);d.dataset.available=String(a.available&&b.available);
   status.textContent=a.available&&b.available?'분석 후보 · 누락 채널 '+(a.missing?.length||0)+' / '+(b.missing?.length||0):'관절 누락 또는 컷 구간 — 중립 자세';
  }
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
  for(const [i,group] of [hr.group,ur.rig].entries()){
   const scene=new T.Scene();scene.background=new T.Color(i===0?0x122338:0x243344);
   scene.add(new T.HemisphereLight(0xffffff,0x657489,2.5));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light,group);
   const helper=new T.SkeletonHelper(group);helper.visible=false;scene.add(helper);helpers.push(helper);
   const grid=new T.GridHelper(4,20);scene.add(grid);extra.push(grid);
   scenes.push(scene);cameras.push(new T.PerspectiveCamera(40,1,.01,30));
  }
  $('aiFile').onchange=async()=>{const token=++loadToken;try{
   if(!guard())return;const file=$('aiFile').files[0];if(!file)return;
   if(file.size>80*1024*1024)throw Error('80MB 이하 JSONL 파일을 선택하세요');
   status.textContent='분석 데이터 읽는 중';const text=await file.text();if(!guard()||token!==loadToken)return;
   rows=text.trim().split(/\r?\n/).map(JSON.parse);if(rows.length>12000||rows.length<2)throw Error('2~12000프레임만 지원');
   const ids=[...new Set(rows.flatMap(r=>(r.motion_candidates||[]).map(c=>c.track_id)))];
   if(!ids.length)throw Error('motion_candidates 데이터 없음');
   $('aiTrack').replaceChildren(...ids.map(id=>new Option(id,id)));selectTrack(ids[0]);
  }catch(e){if(!closed&&token===loadToken)fail(e);}};
  $('aiTrack').onchange=()=>{try{selectTrack($('aiTrack').value);}catch(e){fail(e);}};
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
