// Stage 2: indexed, vertex-colored skin using the unchanged 67-bone rig.
// Simple regional blend fields; the original stage 1 asset remains untouched.
import {createHumanShell} from './human-shell-v1-admin.js?v=1';
import {createMasterMotionV2} from './master-motion-v2-admin.js?v=1';
const S=['L','R'],F=['thumb','index','middle','ring','pinky'],D=Math.PI/180,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function createSkinnedShell(T){
 const base=createHumanShell(T),motion=createMasterMotionV2(T),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 function character(){
  const r=base.character(),{rig,parts}=r,b=rig.bones,sk=rig.skeleton,ids=new Map(sk.bones.map((n,i)=>[n.name,i])),at=n=>b[n].getWorldPosition(V()),rest=Object.fromEntries(sk.bones.map(n=>[n.name,at(n.name)]));
  const P=[],N=[],C=[],I=[],W=[],indices=[],regions={};
  const unit=n=>({[n]:1}),mix=(a,c,t)=>{t=clamp(t,0,1);const o={};for(const [k,v] of Object.entries(a))o[k]=(o[k]||0)+v*(1-t);for(const [k,v] of Object.entries(c))o[k]=(o[k]||0)+v*t;return o;};
  function curve(value,keys){if(value<=keys[0][0])return keys[0][1];for(let i=1;i<keys.length;i++)if(value<=keys[i][0])return mix(keys[i-1][1],keys[i][1],smooth((value-keys[i-1][0])/(keys[i][0]-keys[i-1][0])));return keys.at(-1)[1];}
  const torso=y=>curve(y,[[rest.pelvis.y,unit('pelvis')],[rest.spine.y,unit('spine')],[rest.spine2.y,unit('spine2')],[rest.chest.y,unit('chest')],[rest.upperChest.y,unit('upperChest')]]);
  function arm(p,s){const d=s==='R'?1:-1,x=d*p.x;return curve(x,[[.105,unit('upperChest')],[.155,mix(unit('clavicle'+s),unit('scapula'+s),.45)],[.235,unit('upperArm'+s)],[d*rest['upperArmTwist'+s].x,mix(unit('upperArm'+s),unit('upperArmTwist'+s),.35)],[d*rest['forearm'+s].x,mix(unit('upperArm'+s),unit('forearm'+s),.5)],[d*rest['forearm'+s].x+.065,unit('forearm'+s)],[d*rest['forearmTwist'+s].x,mix(unit('forearm'+s),unit('forearmTwist'+s),.35)],[d*rest['hand'+s].x,mix(unit('forearm'+s),unit('hand'+s),.5)],[d*rest['hand'+s].x+.04,unit('hand'+s)]]);}
  function leg(p,s){const y=-p.y,hip=-rest['thigh'+s].y,knee=-rest['shin'+s].y,ankle=-rest['foot'+s].y;return curve(y,[[hip-.045,unit('pelvis')],[hip+.07,unit('thigh'+s)],[hip+.20,mix(unit('thigh'+s),unit('thighTwist'+s),.33)],[knee-.07,unit('thigh'+s)],[knee,mix(unit('thigh'+s),unit('shin'+s),.5)],[knee+.07,unit('shin'+s)],[knee+.20,mix(unit('shin'+s),unit('shinTwist'+s),.33)],[ankle-.055,unit('shin'+s)],[ankle,mix(unit('shin'+s),unit('foot'+s),.5)],[ankle+.04,unit('foot'+s)]]);}
  function weights(n,p){const s=n.endsWith('L')?'L':n.endsWith('R')?'R':null,side=p.x<0?'L':'R';
   if(n==='top'){const t=torso(p.y),blend=smooth((Math.abs(p.x)-.105)/.13)*smooth((p.y-1.27)/.14);return mix(t,arm(p,side),blend);}
   if(n==='hips'){const blend=smooth((rest.pelvis.y-p.y)/.14)*smooth((Math.abs(p.x)-.025)/.08);return mix(torso(p.y),leg(p,side),blend);}
   if(n==='neck')return curve(p.y,[[rest.upperChest.y,unit('upperChest')],[rest.neck.y,unit('neck')],[rest.head.y,unit('head')]]);
   if(n==='face'||n==='mouth'){const jaw=n==='mouth'?.25:.30*smooth((rest.head.y-p.y)/.07);return mix(unit('head'),unit('jaw'),jaw);}
   if(n.startsWith('iris')||n.startsWith('pupil'))return mix(unit('head'),unit('eye'+s),.25);
   if(n==='nose'||n.startsWith('eyeWhite')||n.startsWith('ear')||n.startsWith('brow')||n.startsWith('hair')||n==='bun'||n.startsWith('templeHair'))return unit('head');
   if(/^(shoulder|upperArm|forearm|palm)[LR]$/.test(n))return arm(p,s);
   if(/^(thigh|calf)[LR]$/.test(n))return leg(p,s);
   if(/^(shoe|sole)[LR]$/.test(n))return mix(unit('foot'+s),unit('toe'+s),smooth((p.z-.08)/.09));
   const f=F.find(f=>n===f+s);if(f){const a=rest[f+'1'+s],c=rest[f+'3'+s],axis=c.clone().sub(a).normalize(),x=p.clone().sub(a).dot(axis),m=rest[f+'2'+s].clone().sub(a).dot(axis),end=c.clone().sub(a).dot(axis);return curve(x,[[-.012,unit('hand'+s)],[.005,unit(f+'1'+s)],[m,unit(f+'2'+s)],[end,unit(f+'3'+s)]]);}
   throw Error('Unknown shell region '+n);
  }
  r.group.updateMatrixWorld(true);
  for(const [n,part] of Object.entries(parts)){
   // Preserve stage 1, but close its collar gap and correct palm cross-section
   // on the new stage 2 geometry only. Recompute normals after shaping.
   const g=part.geometry.clone();g.applyMatrix4(part.matrixWorld);const p=g.attributes.position;
   if(n==='top'){for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.070*smooth((p.getY(i)-1.20)/.165));g.computeVertexNormals();}
   if(n.startsWith('palm')){const s=n.at(-1),a=rest['hand'+s];for(let i=0;i<p.count;i++){p.setY(i,a.y+(p.getY(i)-a.y)*.60);p.setZ(i,a.z+(p.getZ(i)-a.z)*1.5);}g.computeVertexNormals();}
   const start=P.length/3,normal=g.attributes.normal,c=part.material.color;regions[n]={start,count:p.count};
   for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i);P.push(...v.toArray());N.push(normal.getX(i),normal.getY(i),normal.getZ(i));C.push(c.r,c.g,c.b);
    const a=Object.entries(weights(n,v)).filter(([,w])=>w>1e-8).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=a.reduce((x,[,w])=>x+w,0);if(!sum||a.some(([name])=>!ids.has(name)))throw Error('Missing skin bone '+n);while(a.length<4)a.push(['pelvis',0]);I.push(...a.map(([name])=>ids.get(name)));W.push(...a.map(([,w])=>w/sum));}
   if(g.index)for(const i of g.index.array)indices.push(start+i);else for(let i=0;i<p.count;i++)indices.push(start+i);
   g.dispose();part.visible=false;
  }
  const geo=new T.BufferGeometry();for(const [k,a,z] of [['position',P,3],['normal',N,3],['color',C,3],['skinWeight',W,4]])geo.setAttribute(k,new T.Float32BufferAttribute(a,z));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(I,4));geo.setIndex(indices);geo.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:0}),mesh=new T.SkinnedMesh(geo,material);mesh.name='HUMAN SHELL V1 weighted';mesh.frustumCulled=false;r.shell.add(mesh);r.group.updateMatrixWorld(true);mesh.bind(sk);mesh.normalizeSkinWeights();
  const dispose=()=>{geo.dispose();material.dispose();r.dispose();};
  return {...r,mesh,regions,rest,dispose};
 }
 function apply(r,joints={}){const out=motion.apply(r.rig,joints);r.group.updateMatrixWorld(true);r.rig.skeleton.update();return out;}
 // Synthetic inspection only, independent from FIRESTARTER data.
 function pose(kind,u){u=clamp(u,0,1);const q=(x=0,y=0,z=0)=>Q().setFromEuler(new T.Euler(x*D,y*D,z*D,'XYZ')).toArray(),j={upperArmL:q(0,0,75),upperArmR:q(0,0,-75)};
  if(kind==='shoulder'){j.upperArmR=q(0,0,-75+150*u);j.clavicleR=q(0,0,8*u);}
  if(kind==='waist'){j.spine=q(0,12*u,8*u);j.spine2=q(0,18*u,10*u);j.chest=q(0,15*u,3*u);j.head=q(0,-22*u,0);}
  if(kind==='hip'){j.pelvis=q(0,22*u,9*u);j.thighR=q(-55*u,0,8*u);j.shinR=q(45*u);}
  if(kind==='knee'){j.thighL=q(-30*u);j.shinL=q(95*u);j.footL=q(-20*u);}
  if(kind==='wrist'){j.upperArmL=q(0,0,30);j.forearmL=q(0,65*u);j.handL=q(20*u,0,45*u);for(const [i,f] of F.entries())for(let k=1;k<=3;k++)j[f+k+'L']=q(0,k===1?(i-2)*6*u:0,(25+10*k)*u);}
  if(kind==='rest')return {};return j;
 }
 function verify(){const r=character(),g=r.mesh.geometry,p=g.attributes.position,w=g.attributes.skinWeight,ix=g.attributes.skinIndex,sk=r.rig.skeleton,checks=[],check=(v,n)=>{if(!v)throw Error(n);checks.push(n);};try{
   check(r.mesh.isSkinnedMesh&&r.mesh.skeleton===sk&&sk.bones.length===67,'actual shared 67-bone binding');
   const used=new Set();let maxWeightError=0;for(let i=0;i<w.count;i++){let sum=0;for(let k=0;k<4;k++){const a=w.getComponent(i,k),b=ix.getComponent(i,k);if(!Number.isFinite(a)||a<0||b<0||b>=67)throw Error('invalid weights');if(a>0)used.add(sk.bones[b].name);sum+=a;}maxWeightError=Math.max(maxWeightError,Math.abs(sum-1));}
   check(maxWeightError<1e-6,'normalized weights');check(S.every(s=>['scapula','clavicle','upperArm','forearm','hand','thigh','shin','foot',...F.flatMap(f=>[1,2,3].map(k=>f+k))].every(n=>used.has(n+s))),'shoulder/limb and all 30 finger bones weighted');
   const snap=()=>{const a=new Float64Array(p.count*3);for(let i=0;i<p.count;i++){const v=V().fromBufferAttribute(p,i);r.mesh.applyBoneTransform(i,v);if(!Number.isFinite(v.x+v.y+v.z))throw Error('nonfinite actual skinned vertex');v.toArray(a,i*3);}return a;};
   apply(r,{});const rest=snap();let restError=0;for(let i=0;i<p.count;i++)restError=Math.max(restError,Math.hypot(rest[i*3]-p.getX(i),rest[i*3+1]-p.getY(i),rest[i*3+2]-p.getZ(i)));check(restError<1e-5,'rest shape retained');
   const baseline=pose('neutral',0);apply(r,baseline);const neutral=snap();const cases={shoulder:'upperArmR',waist:'top',hip:'thighR',knee:'calfL',wrist:'palmL'},moves={};let poses=0,samples=0,maxEdgeRatio=0;const restLengths=[];for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);for(const [x,y] of [[a,b],[b,c],[c,a]]){const d=Math.hypot(rest[3*x]-rest[3*y],rest[3*x+1]-rest[3*y+1],rest[3*x+2]-rest[3*y+2]);if(d>.004)restLengths.push([x,y,d]);}}
   for(const [kind,region] of Object.entries(cases)){let move=0;for(let i=0;i<=12;i++){apply(r,pose(kind,i/12));const a=snap();poses++;samples+=p.count;const rg=r.regions[region];for(let k=rg.start;k<rg.start+rg.count;k++)move=Math.max(move,Math.hypot(a[k*3]-neutral[k*3],a[k*3+1]-neutral[k*3+1],a[k*3+2]-neutral[k*3+2]));for(const [x,y,d] of restLengths){const ratio=Math.hypot(a[3*x]-a[3*y],a[3*x+1]-a[3*y+1],a[3*x+2]-a[3*y+2])/d;maxEdgeRatio=Math.max(maxEdgeRatio,ratio);}}moves[kind]=move;check(move>.015,'actual regional motion '+kind);}
   check(maxEdgeRatio<5,'no gross edge explosion');apply(r,{});const after=snap();check(after.every((x,i)=>Math.abs(x-rest[i])<1e-6),'deterministic rest recovery');return {checks,bones:sk.bones.length,weightedBones:used.size,vertices:p.count,triangles:g.index.count/3,poses,samples,maxWeightError,restError,maxEdgeRatio,moves};
  }finally{r.dispose();}}
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),angle=document.createElement('input'),mode=document.createElement('select'),kind=document.createElement('select'),amount=document.createElement('input'),play=document.createElement('button'),close=document.createElement('button'),info=document.createElement('p'),bar=document.createElement('div');d.id='humanSkinDialog';d.style.cssText='width:min(800px,94vw);max-height:93dvh;background:#142637;color:#eaf7ff;border:1px solid #7891aa;border-radius:12px;padding:12px;overflow:auto';wrap.style.cssText='height:min(53dvh,440px);width:100%';angle.id='humanSkinOrbit';angle.type='range';angle.min=0;angle.max=360;angle.value=0;angle.style.width='100%';amount.id='humanSkinAmount';amount.type='range';amount.min=0;amount.max=100;amount.value=0;amount.style.width='100%';mode.id='humanSkinMode';mode.add(new Option('인간형 스킨','shell'));mode.add(new Option('기존 관절 검수형','rig'));kind.id='humanSkinPose';for(const [v,l] of [['neutral','기본 자세'],['shoulder','어깨·쇄골'],['waist','허리·상체'],['hip','골반·고관절'],['knee','무릎·발목'],['wrist','손목·손가락'],['rest','T 자세']])kind.add(new Option(l,v));play.textContent='자동 시연';close.textContent='닫기';bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap';bar.append(mode,kind,play);for(const [v,l] of [[0,'정면'],[90,'우측'],[180,'후면'],[270,'좌측']]){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{angle.value=String(v);dirty=true;};bar.append(b);}bar.append(close);d.append('HUMAN SHELL V1 · 2단계 골격 연결',wrap,'360° 회전',angle,'동작 강도',amount,bar,info);document.body.append(d);let r,renderer,observer,grid,raf=0,done=false,dirty=true,playing=false;
  const cleanup=()=>{if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();r?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();};function hide(){if(document.hidden)cleanup();}
  try{r=character();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,20);scene.background=new T.Color(0x243544);scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2));const sun=new T.DirectionalLight(0xfff2e6,2.2);sun.position.set(3,4,5);const fill=new T.DirectionalLight(0xbdd7ff,1);fill.position.set(-3,3,-2);scene.add(sun,fill);grid=new T.GridHelper(4,20,0x657687,0x435463);scene.add(grid,r.group);
   close.onclick=()=>d.close();mode.onchange=kind.onchange=angle.oninput=()=>{dirty=true;};amount.oninput=()=>{playing=false;play.textContent='자동 시연';dirty=true;};play.onclick=()=>{playing=!playing;play.textContent=playing?'일시정지':'자동 시연';dirty=true;};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   function tick(now){if(!canAccess()||!d.open){cleanup();return;}if(playing){amount.value=String(Math.round((1-Math.cos(now/600))*50));dirty=true;}if(dirty){r.showRig(mode.value==='rig');apply(r,pose(kind.value,Number(amount.value)/100));const a=Number(angle.value)*D,dist=Math.max(3.4,3.4/Math.max(.75,camera.aspect));camera.position.set(Math.sin(a)*dist,1.26,Math.cos(a)*dist);camera.lookAt(0,.92,0);renderer.render(scene,camera);d.dataset.angle=angle.value;d.dataset.mode=mode.value;d.dataset.pose=kind.value;d.dataset.amount=amount.value;d.dataset.rendered='1';info.textContent='67본 실시간 스킨 · 기본 관절 시연 · 실제 안무는 3단계';dirty=false;}raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {character,apply,pose,verify,preview};
}
