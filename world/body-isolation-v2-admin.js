// Isolated stage 2 candidate. No V1/clip changes. Metres, radians internally.
import {createMasterMotionV2,anatomy} from './master-motion-v2-admin.js?v=1';
export const PRESETS=Object.freeze({shrug:'양쪽 어깨 으쓱',left:'왼쪽만 으쓱',right:'오른쪽만 으쓱',alternate:'좌우 교차',forward:'어깨 전후',circle:'어깨 원형 회전',chest:'가슴 전후·좌우',wave:'척추 웨이브',compound:'상체 복합 회전',manual:'독립 수동 제어'});
export function createBodyIsolation(T){
 const base=createMasterMotionV2(T),S=['L','R'],rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),bounded=x=>{if(x===undefined)return 0;if(!Number.isFinite(x))throw Error('Invalid isolation channel');return clamp(x,-1,1);};
 const Q=(axis,degrees)=>new T.Quaternion().setFromAxisAngle(new T.Vector3(...axis),degrees*rad);
 const world=b=>b.getWorldPosition(new T.Vector3()),wq=b=>b.getWorldQuaternion(new T.Quaternion()),setWorldQ=(b,q)=>{b.quaternion.copy(wq(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);};
 const neutralArms=Object.fromEntries(S.map(s=>['upperArm'+s,Q([0,0,1],s==='L'?75:-75).toArray()]));
 function character(){
  const r=base.character(),{bones,mesh}=r,g=mesh.geometry,p=g.attributes.position;
  // Reposition the already weighted scapular helper at the shoulder centre.
  // Its bounded glide is an arc about the medial clavicle, not a stretched humerus.
  for(const s of S){const a=bones['upperArm'+s],b=bones['scapula'+s];b.position.copy(a.position);a.position.set(0,0,0);}
  r.group.updateMatrixWorld(true);r.skeleton.calculateInverses();mesh.bind(r.skeleton);
  const rest=Object.fromEntries(r.skeleton.bones.map(b=>[b.name,b.position.clone()]));
  const morphNames=['raiseL','lowerL','raiseR','lowerR','forwardL','backL','forwardR','backR','expand','compress'];
  const morphs=morphNames.map(n=>{const a=new Float32Array(p.count*3),shoulder=n!=='expand'&&n!=='compress',s=n.endsWith('L')?'L':'R',d=s==='L'?-1:1,c=world(bones['scapula'+s]);
   for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(shoulder){const mask=Math.exp(-((x-c.x)**2/.010+(y-c.y)**2/.007+z*z/.008))*clamp((d*x-.04)/.10,0,1);const k=i*3;
    if(n.startsWith('raise')||n.startsWith('lower')){const sign=n.startsWith('raise')?1:-1;a[k]=-d*.006*mask*sign;a[k+1]=-.009*mask*sign;a[k+2]=z*.14*mask*sign;}
    else {const sign=n.startsWith('forward')?1:-1;a[k]=-d*.004*mask*sign;a[k+2]=.008*mask*sign;}
   }else {const mask=Math.exp(-(x*x/.045+(y-1.31)**2/.035+z*z/.035)),sign=n==='expand'?1:-1;a[i*3]=x*.035*mask*sign;a[i*3+2]=z*.13*mask*sign;}}
   const attr=new T.BufferAttribute(a,3);attr.name=n;return attr;});
  g.morphAttributes.position=morphs;g.morphTargetsRelative=true;mesh.updateMorphTargets();mesh.frustumCulled=false;
  return {...r,rest,morphNames};
 }
 function align(b,child,target){const current=world(child).sub(world(b)).normalize(),wanted=target.clone().sub(world(b)).normalize();const delta=new T.Quaternion().setFromUnitVectors(current,wanted);setWorldQ(b,delta.multiply(wq(b)));}
 // Exact two-link construction; all four spinal link lengths are preserved.
 function elbow(a,b,l1,l2,bend){const v=b.clone().sub(a),dist=v.length();if(dist<1e-8||dist>l1+l2+1e-7||dist<Math.abs(l1-l2)-1e-7)throw Error('Spine target out of reach');v.divideScalar(dist);const along=(l1*l1-l2*l2+dist*dist)/(2*dist),h=Math.sqrt(Math.max(0,l1*l1-along*along)),perp=bend.clone().addScaledVector(v,-bend.dot(v));if(perp.lengthSq()<1e-10)perp.set(1,0,0).addScaledVector(v,-v.x);return a.clone().addScaledVector(v,along).addScaledVector(perp.normalize(),h);}
 function torso(r,channels){
  const b=r.bones,names=['pelvis','spine','spine2','chest','upperChest','neck'],p=world(b.pelvis),pq=wq(b.pelvis),up=new T.Vector3(0,1,0).applyQuaternion(pq),right=new T.Vector3(1,0,0).applyQuaternion(pq),front=new T.Vector3(0,0,1).applyQuaternion(pq),neckQ=wq(b.neck),headQ=wq(b.head);
  const l=names.slice(1).map(n=>r.rest[n].length()),total=l.slice(0,4).reduce((a,x)=>a+x,0),wave=bounded(channels.wave),side=bounded(channels.chestX),forward=bounded(channels.chestZ);
  // Relaxed torso baseline is 30 mm shorter than fully extended V1. Exact
  // head locking and a sideways thorax shift are geometrically incompatible at full extension.
  const neck=p.clone().addScaledVector(up,total+l[4]-.030);
  const shift=right.clone().multiplyScalar(side*.038).addScaledVector(front,forward*.038);if(shift.length()>.045)shift.setLength(.045);
  const target=neck.clone().add(shift).addScaledVector(up,-Math.sqrt(l[4]*l[4]-shift.lengthSq()));
  // Keep the pelvis and the first spine link unchanged so the hips and feet
  // cannot drift when the thorax is isolated. Solve the remaining three links.
  const start=world(b.spine),dir=target.clone().sub(start).normalize(),bend=front.clone().addScaledVector(right,wave*.7);
  bend.addScaledVector(dir,-bend.dot(dir)).normalize();
  const mid=start.clone().addScaledVector(dir,l[1]*Math.cos(.12*wave)).addScaledVector(bend,l[1]*Math.sin(.12*wave));
  const c=elbow(mid,target,l[2],l[3],front.clone().multiplyScalar(-1).addScaledVector(right,wave*.8));
  for(const [i,t] of [mid,c,target,neck].entries())align(b[names[i+1]],b[names[i+2]],t);
  setWorldQ(b.neck,neckQ);setWorldQ(b.head,headQ);
  return neck;
 }
 function apply(r,input={}){
  for(const [n,v] of Object.entries(r.rest))r.bones[n].position.copy(v);
  r.mesh.morphTargetInfluences.fill(0);base.apply(r,{...neutralArms,...input.joints});
  const channels=input.body||{},neckTarget=channels.torso?torso(r,channels):world(r.bones.neck);
  const shoulder={};
  for(const s of S){const d=s==='L'?-1:1,b=r.bones,c=b['clavicle'+s],sc=b['scapula'+s],arm=b['upperArm'+s],u=channels[s]||{},e=bounded(u.elevation),f=bounded(u.forward),roll=bounded(u.roll),saved=wq(arm);
   // SC joint elevation/protraction plus scapular glide along a bounded arc.
   c.quaternion.multiply(Q([0,0,d],e*(e>=0?22:12))).multiply(Q([0,-d,0],f*16)).normalize();
   sc.position.copy(r.rest[sc.name]).applyQuaternion(Q([0,0,d],e*9)).applyQuaternion(Q([0,-d,0],f*8));
   sc.quaternion.multiply(Q([0,0,d],e*12)).multiply(Q([d,0,0],roll*18)).normalize();
   r.group.updateMatrixWorld(true);setWorldQ(arm,saved);
   const vals={['raise'+s]:Math.max(0,e),['lower'+s]:Math.max(0,-e),['forward'+s]:Math.max(0,f),['back'+s]:Math.max(0,-f)};
   for(const [n,v] of Object.entries(vals))r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary[n]]=v;
   shoulder[s]=world(arm);
  }
  const breath=bounded(channels.breath);r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary.expand]=Math.max(0,breath);r.mesh.morphTargetInfluences[r.mesh.morphTargetDictionary.compress]=Math.max(0,-breath);
  r.group.updateMatrixWorld(true);r.skeleton.update();return {neckTarget,shoulder};
 }
 function preset(mode,t){if(!Number.isFinite(t))throw Error('Invalid time');const x=Math.sin(t*2),y=Math.cos(t*2),p=(1+x)/2,L={},R={},body={L,R};let joints={};
  switch(mode){case 'shrug':L.elevation=R.elevation=p;break;case 'left':L.elevation=p;break;case 'right':R.elevation=p;break;case 'alternate':L.elevation=x;R.elevation=-x;break;case 'forward':L.forward=R.forward=x;break;case 'circle':L.elevation=R.elevation=x;L.forward=R.forward=y;L.roll=R.roll=.5*y;break;case 'chest':Object.assign(body,{torso:true,chestX:x,chestZ:y,breath:x});break;case 'wave':Object.assign(body,{torso:true,chestZ:x*.85,wave:y,breath:x*.6});break;case 'compound':Object.assign(body,{torso:true,chestX:.4*x,chestZ:.6*y,wave:x,breath:y});L.elevation=x;R.elevation=-x;L.forward=y;R.forward=-y;for(const s of S){const d=s==='L'?-1:1;joints['upperArm'+s]=Q([0,0,1],-d*(75-60*p)).multiply(Q([d,0,0],45*x)).toArray();joints['forearm'+s]=Q([0,-d,0],120*p).multiply(Q([d,0,0],65*y)).toArray();joints['hand'+s]=Q([0,0,-d],45*x).toArray();}break;
  }return {body,joints};
 }
 function verify(){const r=character(),b=r.bones,checks=[],check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);},p=r.mesh.geometry.attributes.position,V=new T.Vector3();let maxLengthError=0,maxNeckError=0,maxHeadError=0,vertices=0,poses=0;try{
  apply(r);const rest={neck:world(b.neck),head:world(b.head),headQ:wq(b.head),L:world(b.upperArmL),R:world(b.upperArmR)};
  apply(r,{body:{L:{elevation:1},R:{elevation:1}}});const both=S.map(s=>world(b['upperArm'+s]).y-rest[s].y);check(both.every(x=>x>.045),'bilateral shoulder rise >45mm');check(world(b.neck).distanceTo(rest.neck)<1e-8&&world(b.head).distanceTo(rest.head)<1e-8,'neck/head locked during shrug');
  apply(r,{body:{L:{elevation:1}}});check(world(b.upperArmL).y-rest.L.y>.045&&world(b.upperArmR).distanceTo(rest.R)<1e-8,'one shoulder independent');
  apply(r,{body:{L:{forward:1},R:{forward:1}}});check(S.every(s=>world(b['upperArm'+s]).z-rest[s].z>.035),'bilateral protraction >35mm');
  apply(r,{body:{torso:true}});const relaxedHead=world(b.head),relaxedNeck=world(b.neck),relaxedChest=world(b.upperChest),relaxedQ=wq(b.head),pelvisQ=wq(b.pelvis),hips=S.map(s=>world(b['thigh'+s])),feet=S.map(s=>world(b['foot'+s]));
  apply(r,{body:{torso:true,chestX:1,chestZ:.5,wave:1}});check(world(b.upperChest).distanceTo(relaxedChest)>.035,'independent chest translation >35mm');check(world(b.head).distanceTo(relaxedHead)<1e-7&&world(b.neck).distanceTo(relaxedNeck)<1e-7&&wq(b.head).angleTo(relaxedQ)<1e-6,'torso counter-motion head lock');check(wq(b.pelvis).angleTo(pelvisQ)<1e-6&&S.every((s,i)=>world(b['thigh'+s]).distanceTo(hips[i])<1e-8&&world(b['foot'+s]).distanceTo(feet[i])<1e-8),'pelvis hips and feet remain fixed');
  apply(r,{body:{L:{elevation:1},breath:1}});let morphMove=0;for(let i=0;i<p.count;i++){r.mesh.getVertexPosition(i,V);const before=V.clone(),saved=r.mesh.morphTargetInfluences.slice();r.mesh.morphTargetInfluences.fill(0);r.mesh.getVertexPosition(i,V);r.mesh.morphTargetInfluences.splice(0,saved.length,...saved);morphMove=Math.max(morphMove,before.distanceTo(V));}check(morphMove>.003,'corrective morph changes actual skinned vertices');
  for(const mode of Object.keys(PRESETS).filter(n=>n!=='manual'))for(let f=0;f<32;f++){const input=preset(mode,f*Math.PI/32),result=apply(r,input);poses++;maxNeckError=Math.max(maxNeckError,world(b.neck).distanceTo(result.neckTarget));maxHeadError=Math.max(maxHeadError,world(b.head).distanceTo(input.body.torso?relaxedHead:rest.head));
   for(const bone of r.skeleton.bones){const n=bone.name;if(n==='root')continue;maxLengthError=Math.max(maxLengthError,Math.abs(bone.position.length()-r.rest[n].length()));}
   for(let i=0;i<p.count;i++){r.mesh.getVertexPosition(i,V);if(![V.x,V.y,V.z].every(Number.isFinite))throw Error('Nonfinite mesh '+mode);vertices++;}
  }
  check(maxLengthError<1e-7,'all bone offsets preserve length');check(maxNeckError<1e-7&&maxHeadError<1e-7,'head/neck isolation across presets');check(r.skeleton.boneMatrices.every(Number.isFinite),'finite bone matrices');
  apply(r);check(r.mesh.morphTargetInfluences.every(x=>x===0)&&world(b.upperArmL).distanceTo(rest.L)<1e-8,'restore neutral');return {checks,bones:r.skeleton.bones.length,morphs:r.morphNames.length,poses,vertices,maxLengthError,maxNeckError,maxHeadError,morphMove,shoulderRise:both};
 }finally{r.dispose();}}
 function preview(canAccess){if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),title=document.createElement('h3'),bar=document.createElement('div'),mode=document.createElement('select'),manual=document.createElement('div'),status=document.createElement('p'),close=document.createElement('button'),pause=document.createElement('button'),view=document.createElement('select');
  d.id='bodyIsolationDialog';d.style.cssText='width:min(800px,94vw);max-height:92dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:12px';title.textContent='MASTER MOTION V2 · BODY ISOLATION';wrap.style.cssText='height:min(49dvh,410px);width:100%';bar.style.cssText='display:flex;gap:8px;flex-wrap:wrap';mode.id='isolationMode';for(const [k,v] of Object.entries(PRESETS))mode.add(new Option(v,k));for(const [k,v] of [['front','정면'],['side','측면'],['three','사선']])view.add(new Option(v,k));close.textContent='닫기';pause.textContent='일시정지';bar.append(mode,view,pause,close);
  const values={},fields=[['le','왼쪽 어깨 상하'],['re','오른쪽 어깨 상하'],['lf','왼쪽 어깨 전후'],['rf','오른쪽 어깨 전후'],['cx','가슴 좌우'],['cz','가슴 전후'],['w','척추 웨이브'],['b','가슴 수축·확장']];manual.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:5px';for(const [k,l] of fields){const label=document.createElement('label'),input=document.createElement('input');label.textContent=l;input.type='range';input.min=-100;input.max=100;input.value=0;input.style.width='100%';input.oninput=()=>{values[k]=Number(input.value)/100;};label.append(input);manual.append(label);}d.append(title,wrap,bar,manual,status);document.body.append(d);
  let renderer,r,grid,obs,raf=0,done=false,paused=false,time=0,last=0;const cleanup=()=>{if(done)return;done=true;cancelAnimationFrame(raf);obs?.disconnect();r?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();};function hide(){if(document.hidden)cleanup();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.01,40);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xe9f7ff,0x506478,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);grid=new T.GridHelper(6,24);scene.add(grid);r=character();scene.add(r.group);close.onclick=()=>d.close();pause.onclick=()=>{paused=!paused;pause.textContent=paused?'재생':'일시정지';};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};obs=new ResizeObserver(resize);obs.observe(wrap);resize();
   function frame(t){if(!canAccess()||!d.open){cleanup();return;}if(!paused&&last)time+=Math.min(.05,(t-last)/1000);last=t;manual.style.display=mode.value==='manual'?'grid':'none';const a=mode.value==='manual'?{body:{L:{elevation:values.le,forward:values.lf},R:{elevation:values.re,forward:values.rf},torso:true,chestX:values.cx,chestZ:values.cz,wave:values.w,breath:values.b}}:preset(mode.value,time);apply(r,a);if(view.value==='front')camera.position.set(0,1.43,2.65);else if(view.value==='side')camera.position.set(2.65,1.43,0);else camera.position.set(2.1,1.55,2.6);camera.lookAt(0,1.25,0);renderer.render(scene,camera);status.textContent=PRESETS[mode.value]+' · 67본 / 10 보정 변형 · V1 별도 유지';d.dataset.frames=String(Number(d.dataset.frames||0)+1);raf=requestAnimationFrame(frame);}raf=requestAnimationFrame(frame);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {character,apply,preset,verify,preview};
}
