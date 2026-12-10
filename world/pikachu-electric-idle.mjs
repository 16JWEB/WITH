// Cosmetic, non-targeted Pikachu idle. No world movement, hits or projectiles.
export const PIKACHU_IDLE_WAIT=8,PIKACHU_IDLE_DURATION=4.87;
export const PIKACHU_CHEEK_TAP=.22,PIKACHU_FALL_START=4.39,PIKACHU_LAND=4.74;
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=sat(x);return x*x*(3-2*x);};
export function samplePikachuElectric(t){
 const prep=ease(t/.42)*(1-ease((t-.62)/.18));
 const ascent=sat((t-.66)/(PIKACHU_FALL_START-.66)),fall=sat((t-PIKACHU_FALL_START)/(PIKACHU_LAND-PIKACHU_FALL_START));
 // Monotonic levitation, then one fast gravity-like drop. No mid-motion descent.
 const jump=2.10*(.70*ascent+.30*ease(ascent))*(1-fall*fall);
 const tuck=ease((t-.79)/.38)*(1-ease((t-PIKACHU_FALL_START)/.30));
 const landing=ease((t-PIKACHU_LAND+.025)/.04)*(1-ease((t-PIKACHU_LAND-.015)/.115));
 const hands=ease(t/.24)*(1-ease((t-PIKACHU_FALL_START)/.32));
 const release=ease((t-.60)/.16)*(1-ease((t-.83)/.25));
 const tap=ease((t-.10)/.12)*(1-ease((t-PIKACHU_CHEEK_TAP)/.10));
 const charge=ease((t-PIKACHU_CHEEK_TAP)/.13)*(1-ease((t-PIKACHU_FALL_START)/.30));
 const burst=(.26*ease((t-.66)/.40)+.40*ease((t-1.22)/.85)+.34*ease((t-2.27)/.13))*(1-ease((t-PIKACHU_FALL_START)/.32));
 const flash=ease((t-2.30)/.12)*(1-ease((t-4.22)/.34));
 return {prep,jump,tuck,landing,hands,release,tap,charge,burst,flash,closed:(t>=.16&&t<.60)||(t>=1.06&&t<PIKACHU_FALL_START)};
}
// Original, synthesized short cheek-tap SFX; no extracted anime audio.
let cheekAudio=null,cheekBuffer=null,originalBuffer=null,originalSource=null,originalStart=0;
const ORIGINAL_KEY='with.admin.pikachu.original.v1';
let originalData=null,decodePending=null;
function stopOriginal(){if(originalSource){try{originalSource.stop();}catch{}originalSource.disconnect();originalSource=null;}}
function decodeOriginal(){
 if(!cheekAudio||!originalData||originalBuffer||decodePending)return decodePending;
 const ctx=cheekAudio,data=originalData;
 decodePending=fetch(data).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).then(b=>{if(data===originalData&&b.duration>4.6&&b.duration<5.2)originalBuffer=b;return !!originalBuffer;}).catch(()=>false).finally(()=>{decodePending=null;});return decodePending;
}
function startOriginal(){
 if(!originalBuffer||cheekAudio?.state!=='running')return false;
 stopOriginal();try{const node=cheekAudio.createBufferSource(),gain=cheekAudio.createGain();node.buffer=originalBuffer;gain.gain.value=.75;node.connect(gain);gain.connect(cheekAudio.destination);node.onended=()=>{node.disconnect();gain.disconnect();if(originalSource===node)originalSource=null;};originalStart=cheekAudio.currentTime;originalSource=node;node.start();return true;}catch{return false;}
}
export function mountPikachuOriginalAudio(parent){
 const button=document.createElement('button'),input=document.createElement('input');input.type='file';input.accept='audio/*,.m4a,.mp3,.wav';input.hidden=true;
 try{originalData=localStorage.getItem(ORIGINAL_KEY);}catch{}
 button.type='button';button.textContent=originalData?'⚡ 피카츄 원본음원 변경':'⚡ 피카츄 원본음원 등록';button.title='관리자 기기에만 저장 · 4.87초 원본 음원';button.onclick=()=>input.click();
 input.onchange=async()=>{const f=input.files?.[0];input.value='';if(!f||f.size>2*1024*1024)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;cheekAudio??=new AC();try{await cheekAudio.resume();const b=await cheekAudio.decodeAudioData(await f.arrayBuffer());if(b.duration<4.6||b.duration>5.2){button.textContent='⚡ 4.87초 음원 필요';return;}stopOriginal();originalBuffer=b;const reader=new FileReader();reader.onload=()=>{originalData=String(reader.result);try{localStorage.setItem(ORIGINAL_KEY,originalData);button.textContent='⚡ 피카츄 원본음원 등록 완료';}catch{button.textContent='⚡ 원본음원 (이번 접속만)';}};reader.readAsDataURL(f);}catch{button.textContent='⚡ 음원 등록 실패';}};
 parent.append(button,input);
}
export function armPikachuCheekAudio(){
 if(typeof window==='undefined')return;
 const AC=window.AudioContext||window.webkitAudioContext;
 if(!AC)return;
 const unlock=()=>{
  try{
   cheekAudio??=new AC();
   if(cheekAudio.state!=='running')void cheekAudio.resume().then(()=>decodeOriginal()).catch(()=>{});
   else{void decodeOriginal();window.removeEventListener('pointerdown',unlock,true);window.removeEventListener('keydown',unlock,true);}
  }catch{}
 };
 window.addEventListener('pointerdown',unlock,true);window.addEventListener('keydown',unlock,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopOriginal();});
 window.addEventListener('pagehide',e=>{stopOriginal();if(!e.persisted&&cheekAudio){void cheekAudio.close().catch(()=>{});cheekAudio=null;cheekBuffer=null;}});
}
function playCheekTap(){
 const ctx=cheekAudio;if(!ctx||ctx.state!=='running'||document.hidden)return;
 try{
  if(!cheekBuffer){
   const rate=ctx.sampleRate,n=Math.ceil(rate*.105);cheekBuffer=ctx.createBuffer(1,n,rate);
   const a=cheekBuffer.getChannelData(0);let seed=8371,previous=0;
   for(let i=0;i<n;i++){
    const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const noise=seed/2147483648-1,edge=noise-.68*previous;previous=noise;
    const hit=(.60*edge+.32*Math.sin(2*Math.PI*260*t))*Math.exp(-t*75);
    const body=.22*Math.sin(2*Math.PI*(145*t-200*t*t))*Math.exp(-t*44);
    a[i]=Math.max(-1,Math.min(1,(hit+body)*Math.min(1,t/.0015)));
   }
  }
  const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=cheekBuffer;gain.gain.value=.32;
  source.connect(gain);gain.connect(ctx.destination);source.onended=()=>{source.disconnect();gain.disconnect();};source.start();
 }catch{}
}
const states=new WeakMap(),ARCS=12,SEGMENTS=7,COUNT=ARCS*SEGMENTS;
function makeFX(T,rig){
 const group=new T.Group();group.name='Pikachu local body electricity';group.visible=false;rig.add(group);
 const geo=new T.CylinderGeometry(1,1,1,5,1,true);
 const material=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const core=new T.InstancedMesh(geo,material(0xfff9ba,.95),COUNT);
 const glow=new T.InstancedMesh(geo,material(0xffbe18,.28),COUNT);
 const halo=new T.InstancedMesh(geo,material(0xffdc56,.14),COUNT);
 const light=new T.PointLight(0xffda50,0,4.5,2);light.position.set(0,1.25,0);group.add(light);
 for(const mesh of [halo,glow,core]){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);}
 return {group,core,glow,halo,light,a:new T.Vector3(),b:new T.Vector3(),dir:new T.Vector3(),up:new T.Vector3(0,1,0),dummy:new T.Object3D()};
}
function drawFX(f,t,p){
 const power=Math.max(p.charge*.35,p.burst);f.group.visible=power>.02;
 f.light.intensity=power*1.4+p.flash*2.1;if(!f.group.visible)return;
 f.core.material.opacity=Math.min(1,.60*power+.34*p.flash);
 f.glow.material.opacity=.37*power;f.halo.material.opacity=.18*power+.09*p.flash;
 const seed=Math.floor(t*16),noise=i=>{const x=Math.sin(i*127.1+seed*311.7)*43758.5453;return (x-Math.floor(x))*2-1;};
 let n=0;
 for(let j=0;j<ARCS;j++){
  // Two arcs start just outside the cheeks; the rest cover all azimuths.
  const cheek=j<2,angle=cheek?(j===0?-.78:.78):j*2.399963+noise(j+71)*.24;
  const baseY=cheek?1.30:.50+(j%5)*.32;
  for(let k=0;k<=SEGMENTS;k++){
   const u=k/SEGMENTS,theta=angle+u*(j%2?-.75:.75)+noise(j*29+k)*.17;
   // Short charge arcs expand radially during the burst, never toward a target.
   const radius=(cheek?.68:.76)+u*(.12+1.05*p.burst)+.10*Math.sin(Math.PI*u)+.09*noise(j*37+k+11);
   f.b.set(Math.sin(theta)*radius,Math.max(.20,baseY+(u-.20)*(j%2?1:-.45)*(.45+.82*p.burst)+noise(j*43+k+19)*.20),Math.cos(theta)*radius);
   if(k){
    f.dir.subVectors(f.b,f.a);const len=Math.max(.001,f.dir.length());
    f.dummy.position.copy(f.a).addScaledVector(f.dir,.5);
    f.dummy.quaternion.setFromUnitVectors(f.up,f.dir.normalize());
    const width=.012+.030*p.burst+.013*p.flash;
    for(const [mesh,mult] of [[f.core,1],[f.glow,2.5],[f.halo,4.5]]){
     f.dummy.scale.set(width*mult,len,width*mult);f.dummy.updateMatrix();mesh.setMatrixAt(n,f.dummy.matrix);
    }
    n++;
   }
   f.a.copy(f.b);
  }
 }
 f.core.instanceMatrix.needsUpdate=f.glow.instanceMatrix.needsUpdate=f.halo.instanceMatrix.needsUpdate=true;
}
export function stepPikachuElectric(T,rig,limbs,dt,eligible,setEyes,mayResetEyes){
 let s=states.get(rig);
 if(!s){if(!eligible)return false;s={wait:0,age:-1,fx:null,eyes:false,original:false};states.set(rig,s);}
 function reset(){if(s.original)stopOriginal();s.original=false;s.wait=0;s.age=-1;if(s.fx){s.fx.group.visible=false;s.fx.light.intensity=0;};if(s.eyes&&mayResetEyes)setEyes(0);s.eyes=false;}
 if(!eligible){reset();return false;}
 dt=Math.min(.25,Math.max(0,Number.isFinite(dt)?dt:0));
 if(s.age<0){s.wait+=dt;if(s.wait<PIKACHU_IDLE_WAIT)return false;s.age=0;s.original=startOriginal();}
 const previousAge=s.age;s.age=s.original&&originalSource?Math.min(PIKACHU_IDLE_DURATION,cheekAudio.currentTime-originalStart):s.age+dt;
 if(!s.original&&previousAge<PIKACHU_CHEEK_TAP&&s.age>=PIKACHU_CHEEK_TAP)playCheekTap();
 if(s.age>=PIKACHU_IDLE_DURATION){reset();return false;}
 const p=samplePikachuElectric(s.age),mix=T.MathUtils.lerp;
 const handGain=Math.max(p.hands,p.tap);
 // The world animation has already written a fresh neutral pose this frame.
 // Offset only the cosmetic rig; leave player position and physics untouched.
 rig.position.y+=p.jump-.025*p.prep;
 rig.rotation.x+=.14*p.prep+.25*p.tuck+.12*p.landing;
 rig.scale.y*=1-.075*p.prep-.045*p.tuck-.07*p.landing;
 for(const l of limbs){
  const [shoulder,elbow,wrist]=l.arm.bones,[hip,knee,ankle]=l.leg.bones;
  shoulder.rotation.x=mix(shoulder.rotation.x,-1.35+.30*p.release-.12*p.tap,handGain);
  shoulder.rotation.z=mix(shoulder.rotation.z,l.side*(.40+.40*p.release-.22*p.tap),handGain);
  elbow.rotation.x=mix(elbow.rotation.x,-1.08+.60*p.release-.12*p.tap,handGain);
  wrist.rotation.x=mix(wrist.rotation.x,-.15,p.hands);
  const bend=Math.max(p.tuck,p.prep*.35,p.landing*.38);
  hip.rotation.x=mix(hip.rotation.x,-.78,bend);
  knee.rotation.x=mix(knee.rotation.x,1.40,bend);
  ankle.rotation.x=mix(ankle.rotation.x,-.36,bend);
 }
 for(const name of ['Ear L','Ear R']){
  const ear=rig.getObjectByName(name)?.parent;
  if(ear){ear.rotation.x+=.18*p.tuck;ear.rotation.z+=(name==='Ear L'?1:-1)*.09*p.tuck;}
 }
 if(p.closed!==s.eyes){setEyes(p.closed?2:0);s.eyes=p.closed;}
 rig.updateMatrixWorld(true);
 if(!s.fx&&p.charge>.02)s.fx=makeFX(T,rig);
 if(s.fx)drawFX(s.fx,s.age,p);
 return true;
}
