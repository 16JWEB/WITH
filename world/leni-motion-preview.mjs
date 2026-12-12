import {readOriginalPmxZip,loadOriginalPmx} from './original-pmx-local-admin.mjs';
import {loadFirestarterMotion,bindHumanoidFirestarter,FIRESTARTER_AUDIO} from './firestarter-motion.mjs';
import {createArrest2Pose} from './arrest2-world-admin.js';
const $=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const access=()=>{try{return query.get('admin')==='1'&&parent!==window&&parent.withWorldAccess?.(window)===true;}catch{return false;}};
if(!access())location.replace('../index.html#admin');
else {
 const stage=$('stage'),status=$('status'),seek=$('seek'),play=$('play'),pause=$('pause'),dance=$('dance'),audio=new Audio();
 $('app').hidden=false;dance.value=query.get('dance')==='arrest'?'arrest':'firestarter';audio.preload='auto';
 let renderer,scene,camera,mesh,root,group,driver,raf,observer,disposed=false,revision=0,angle=0,duration=0,ready=false,T,rest;
 const alive=()=>!disposed&&access();
 const back=()=>{if(alive())parent.location.hash='admin-tests';};
 $('back').onclick=back;window.withWorldHardwareBack=back;
 $('source').onclick=()=>location.assign(dance.value==='arrest'?'./human-arrest-preview.html?admin=1&sourceRig=1&hub=1':'./master-motion-v2-preview.html?admin=1');
 const fail=e=>{status.textContent='레니 모션 준비 실패: '+(e?.message||e);ready=false;play.disabled=pause.disabled=seek.disabled=true;};
 const pose=t=>{if(driver&&alive()){driver.apply(Math.max(0,Math.min(duration,t)));group.updateMatrixWorld(true);mesh.skeleton.update();}};
 const reset=()=>{audio.pause();audio.removeAttribute('src');audio.load();driver?.dispose();driver=null;};
 function restore(){if(!rest)return;for(const x of rest.bones){x.b.position.copy(x.p);x.b.quaternion.copy(x.q);x.b.scale.copy(x.s);}mesh.position.copy(rest.p);mesh.quaternion.copy(rest.q);group.position.set(0,0,0);root.updateMatrixWorld(true);}
 async function select(){const ticket=++revision;ready=false;delete stage.dataset.ready;play.disabled=pause.disabled=seek.disabled=true;dance.disabled=true;reset();restore();status.textContent='안무 준비 중';
 let next;try{if(dance.value==='arrest')next=await createArrest2Pose(T,{parent:root,original:mesh,characterId:'leni',canPlay:()=>alive()&&ticket===revision,groundHeightAt:()=>0});
 else{const clip=await loadFirestarterMotion();if(!alive()||ticket!==revision)return;next=bindHumanoidFirestarter(T,mesh,clip,group,{rootTravel:true});}
 if(!alive()||ticket!==revision){next?.dispose();return;}driver=next;duration=next.duration;audio.src=dance.value==='arrest'?new URL('./assets/motion/arrest-41s.m4a',import.meta.url).href:FIRESTARTER_AUDIO;audio.playbackRate=Number($('speed').value);seek.max=String(duration);seek.value='0';pose(0);ready=true;play.disabled=pause.disabled=seek.disabled=false;status.textContent='레니 · '+duration.toFixed(2)+'초 · 재생 준비 완료';stage.dataset.character='leni';stage.dataset.ready='true';
 }catch(e){next?.dispose();driver=null;if(alive())fail(e);}finally{if(alive()&&ticket===revision)dance.disabled=false;}}
 function cleanup(){if(disposed)return;disposed=true;revision++;cancelAnimationFrame(raf);observer?.disconnect();reset();if(mesh){const textures=new Set();for(const m of [].concat(mesh.material)){for(const v of Object.values(m))if(v?.isTexture)textures.add(v);m.dispose();}textures.forEach(t=>t.dispose());mesh.geometry.dispose();mesh.skeleton.dispose();}renderer?.dispose();renderer?.forceContextLoss();}
 window.addEventListener('pagehide',cleanup,{once:true});
 try{T=await import('three');const file=await readOriginalPmxZip('leni',alive);if(!alive())throw Error('관리자 인증 만료');mesh=await loadOriginalPmx(T,file);if(!alive()){mesh.geometry.dispose();mesh.skeleton.dispose();throw Error('관리자 인증 만료');}
 mesh.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(mesh,true),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());if(!Number.isFinite(size.y)||size.y<.001)throw Error('레니 모델 크기 오류');root=new T.Group();group=new T.Group();root.add(group);group.scale.setScalar(2.5/size.y);mesh.position.set(-center.x,-bounds.min.y,-center.z);mesh.frustumCulled=false;group.add(mesh);
 scene=new T.Scene();scene.background=new T.Color(0x243544);scene.add(root,new T.GridHelper(12,24),new T.HemisphereLight(0xfff4e8,0x74859c,2));const sun=new T.DirectionalLight(0xfff2e6,2.2);sun.position.set(3,4,5);scene.add(sun);root.updateMatrixWorld(true);rest={p:mesh.position.clone(),q:mesh.quaternion.clone(),bones:mesh.skeleton.bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()}))};
 renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));stage.append(renderer.domElement);camera=new T.PerspectiveCamera(35,1,.01,100);const resize=()=>{renderer.setSize(Math.max(1,stage.clientWidth),Math.max(1,stage.clientHeight),false);camera.aspect=Math.max(1,stage.clientWidth)/Math.max(1,stage.clientHeight);camera.updateProjectionMatrix();};observer=new ResizeObserver(resize);observer.observe(stage);resize();
 function frame(){if(!alive()){cleanup();return;}if(ready&&!audio.paused){pose(audio.currentTime);seek.value=String(Math.min(duration,audio.currentTime));status.textContent='레니 · '+Number(seek.value).toFixed(2)+' / '+duration.toFixed(2)+'초';}const dist=Math.max(6,6/Math.max(.65,camera.aspect)),center=new T.Vector3();const hips=mesh.skeleton.bones.find(b=>/^(センター|腰|center|pelvis)$/i.test(b.name.normalize('NFKC')));if(hips)hips.getWorldPosition(center);else group.getWorldPosition(center);camera.position.set(center.x+Math.sin(angle)*dist,1.65,center.z+Math.cos(angle)*dist);camera.lookAt(center.x,1.25,center.z);renderer.render(scene,camera);raf=requestAnimationFrame(frame);}frame();
 dance.onchange=()=>void select();play.onclick=async()=>{if(!ready||!alive())return;try{if(audio.ended||audio.currentTime>=duration-.02)audio.currentTime=0;await audio.play();}catch(e){status.textContent='음원 재생 실패: '+e.message;}};pause.onclick=()=>audio.pause();audio.onended=()=>{if(ready){pose(duration);seek.value=String(duration);status.textContent='레니 · 재생 완료';}};seek.oninput=()=>{if(ready){try{audio.currentTime=Number(seek.value);}catch{}pose(Number(seek.value));}};$('speed').onchange=()=>audio.playbackRate=Number($('speed').value);$('front').onclick=()=>angle=0;$('side').onclick=()=>angle=Math.PI/2;$('rear').onclick=()=>angle=Math.PI;await select();
 }catch(e){if(alive())fail(e);else cleanup();}
}
