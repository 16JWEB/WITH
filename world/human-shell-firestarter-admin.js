// Admin-only initial moving human shell. No production avatar or motion edits.
import {createHumanShell} from './human-shell-v1-admin.js?v=1';
import {createBeatRebuild} from './beat-rebuild-v3-admin.js?v=1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createHumanShellFirestarter(T){
 const duration=16;
 function bindShell(){
  const h=createHumanShell(T).character(),rig=h.rig,bones=rig.skeleton.bones,indices=new Map(bones.map((b,i)=>[b.name,i])),rest=new Map(bones.map(b=>[b.name,b.getWorldPosition(new T.Vector3())])),meshes=[];
  const chain=(part)=>{
   const side=part.slice(-1),sided=side==='L'||side==='R',n=sided?part.slice(0,-1):part;
   if(n==='top')return ['pelvis','spine','spine2','chest','upperChest','neck'];
   if(n==='hips')return ['pelvis','spine'];
   if(n==='neck')return ['upperChest','neck','head'];
   if(n==='shoulder')return ['upperChest','clavicle'+side,'upperArm'+side];
   if(n==='upperArm'||n==='forearm')return ['upperArm'+side,'forearm'+side,'hand'+side];
   if(n==='palm')return ['hand'+side];
   if(['thumb','index','middle','ring','pinky'].includes(n))return [n+'1'+side,n+'2'+side,n+'3'+side];
   if(n==='thigh'||n==='calf')return ['thigh'+side,'shin'+side,'foot'+side];
   if(n==='shoe'||n==='sole')return ['foot'+side];
   return ['head'];
  };
  const v=new T.Vector3();
  try{
   for(const [name,part] of Object.entries(h.parts)){
    part.updateMatrix();const g=part.geometry.clone().applyMatrix4(part.matrix),p=g.attributes.position,ii=[],ww=[],names=chain(name).filter(n=>indices.has(n));
    if(!names.length)throw Error('Missing skin chain '+name);
    for(let i=0;i<p.count;i++){
     v.fromBufferAttribute(p,i);
     // Blend adjacent landmarks only. Do not mix unrelated fingers or opposite limbs.
     const nearest=names.map(n=>({n,d:v.distanceToSquared(rest.get(n))})).sort((a,b)=>a.d-b.d).slice(0,2);
     const a=nearest[0],b=nearest[1];let u=0;
     if(b){const da=Math.sqrt(a.d),db=Math.sqrt(b.d);u=clamp(.5-(db-da)/.13,0,.5);u=u*u*(3-2*u);}
     ii.push(indices.get(a.n),b?indices.get(b.n):0,0,0);ww.push(1-u,u,0,0);
    }
    g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ii,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(ww,4));
    const m=new T.SkinnedMesh(g,part.material);m.name='moving-'+name;m.frustumCulled=false;
    part.visible=false;h.shell.add(m);h.group.updateMatrixWorld(true);m.bind(rig.skeleton,m.matrixWorld);m.normalizeSkinWeights();meshes.push(m);
   }
  }catch(e){for(const m of meshes)m.geometry.dispose();h.dispose();throw e;}
  function pose(source){
   h.group.position.copy(source.group.position);h.group.quaternion.copy(source.group.quaternion);
   for(const b of bones){const a=source.bones[b.name];if(a){b.position.copy(a.position);b.quaternion.copy(a.quaternion);b.scale.copy(a.scale);}}
   h.group.updateMatrixWorld(true);rig.skeleton.update();
  }
  function showRig(on){h.showRig(on);}
  function dispose(){for(const m of meshes){m.removeFromParent();m.geometry.dispose();}h.dispose();}
  return {group:h.group,rig,meshes,pose,showRig,dispose};
 }
 function createPlayer(){
  const shell=bindShell();let pair;
  try{pair=createBeatRebuild(T).createPair();}catch(e){shell.dispose();throw e;}
  function apply(t,mode='next'){const time=clamp(t,0,duration),data=pair.apply(time,mode);shell.pose(pair.b);return data;}
  return {shell,pair,apply,dispose(){pair.dispose();shell.dispose();}};
 }
 function verify(){
  const p=createPlayer(),v=new T.Vector3(),checks=[];const check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);};
  try{
   check(p.shell.rig.skeleton.bones.length===67,'67 skin bones');
   for(const m of p.shell.meshes){const w=m.geometry.attributes.skinWeight,ix=m.geometry.attributes.skinIndex;for(let i=0;i<w.count;i++){check(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5,'normalized weight');check(ix.getX(i)<67&&ix.getY(i)<67,'valid bone indices');}}
   const arm=p.shell.meshes.find(m=>m.name==='moving-forearmR'),before=new T.Vector3(),after=new T.Vector3();p.apply(0);arm.getVertexPosition(0,before);
   let maxMove=0;for(let f=0;f<=480;f++){p.apply(f/30);check(p.shell.rig.skeleton.boneMatrices.every(Number.isFinite),'finite frame '+f);arm.getVertexPosition(0,after);maxMove=Math.max(maxMove,after.distanceTo(before));if(f%30===0)for(const m of p.shell.meshes){for(let i=0;i<m.geometry.attributes.position.count;i+=Math.max(1,Math.floor(m.geometry.attributes.position.count/12))){m.getVertexPosition(i,v);check(v.toArray().every(Number.isFinite),'finite skinned vertex');}}}
   check(maxMove>.02,'visible arm deformation');return {checks:checks.length,frames:481,bones:67,meshes:p.shell.meshes.length,maxMove};
  }finally{p.dispose();}
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');
  const d=document.createElement('dialog'),wrap=document.createElement('div'),bar=document.createElement('div'),seek=document.createElement('input'),angle=document.createElement('input'),mode=document.createElement('select'),view=document.createElement('select'),status=document.createElement('p');
  d.id='humanShellFirestarterDialog';d.style.cssText='width:min(900px,96vw);max-height:94dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:10px;overflow:auto';
  wrap.style.cssText='height:min(54dvh,480px);width:100%';bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
  seek.type=angle.type='range';seek.min=0;seek.max=480;seek.value=0;angle.min=0;angle.max=360;angle.value=0;seek.style.width=angle.style.width='100%';seek.id='humanDanceSeek';angle.id='humanDanceOrbit';
  mode.add(new Option('V3 최신 보정','next'));mode.add(new Option('V2 최종','v2'));view.add(new Option('가상인간','shell'));view.add(new Option('67본 검수형','rig'));
  const btn=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.append(b);return b;};
  let p,renderer,observer,grid,raf=0,closed=false,playing=false,serial=0,time=0,error='',dirty=true;
  const audio=new Audio(new URL('./assets/firestarter/FIRESTARTER_16s.m4a',import.meta.url));audio.preload='auto';
  function stop(){serial++;playing=false;audio.pause();dirty=true;}
  async function start(t){stop();const id=serial;time=t;error='';try{audio.currentTime=t;await audio.play();if(id!==serial||closed){if(closed)audio.pause();return;}playing=true;dirty=true;}catch(e){if(id===serial&&!closed){error='음원 재생 실패: '+e.message;dirty=true;}}}
  btn('처음부터 재생',()=>start(0));btn('일시정지',stop);btn('이어서 재생',()=>start(time>=duration?0:time));bar.append(mode,view);btn('닫기',()=>d.close());
  d.append('HUMAN SHELL V1 · FIRESTARTER 16초 음원 동시 검수',wrap,status,'재생 위치',seek,'카메라 360°',angle,bar);document.body.append(d);
  function cleanup(){if(closed)return;closed=true;stop();cancelAnimationFrame(raf);observer?.disconnect();audio.removeAttribute('src');audio.load();p?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',cleanup);d.remove();}
  function hidden(){if(document.hidden)cleanup();}
  try{
   p=createPlayer();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.01,30);scene.background=new T.Color(0x243544);scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2));const sun=new T.DirectionalLight(0xfff2e6,2.2);sun.position.set(3,4,5);scene.add(sun);grid=new T.GridHelper(6,24);scene.add(grid,p.shell.group);
   d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',cleanup);d.showModal();
   const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   seek.oninput=()=>{stop();time=Number(seek.value)/30;try{audio.currentTime=time;}catch{}dirty=true;};angle.oninput=mode.onchange=view.onchange=()=>{dirty=true;};
   audio.onended=()=>{time=duration;stop();};audio.onerror=()=>{error='음원 로딩 오류';stop();};
   function tick(){if(!canAccess()||!d.open){cleanup();return;}if(playing){time=clamp(audio.currentTime,0,duration);dirty=true;if(time>=duration)stop();}if(dirty){const data=p.apply(time,mode.value);p.shell.showRig(view.value==='rig');const target=p.shell.rig.bones.pelvis.getWorldPosition(new T.Vector3());target.y=.95;const a=Number(angle.value)*Math.PI/180,r=3.8/Math.min(1,camera.aspect);camera.position.copy(target).add(new T.Vector3(Math.sin(a)*r,.32,Math.cos(a)*r));camera.lookAt(target);renderer.render(scene,camera);seek.value=String(Math.round(time*30));status.textContent=error||time.toFixed(2)+' / 16.00초 · '+(playing?'음원 동기 재생':'정지')+' · '+(data.phase||'baseline')+' · V3 구간 보정 / 음원 오프셋 추정';d.dataset.time=String(time);d.dataset.mode=mode.value;d.dataset.audio=playing?'playing':'paused';d.dataset.rendered='1';dirty=false;}raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {bindShell,createPlayer,verify,preview};
}
