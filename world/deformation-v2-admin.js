// Stage 5: independent CPU hybrid dual-quaternion skinning lab.
import {createPrecisionHandsV2} from './precision-hands-v2-admin.js?v=2';
import {createBodyIsolation} from './body-isolation-v2-admin.js?v=1';
import {anatomy} from './master-motion-v2-admin.js?v=1';
export const DEFORM_MODES=Object.freeze({elbow:'팔꿈치 굽힘',twist:'전완·손목 회전',shoulder:'어깨 회전',knee:'무릎 굽힘',hip:'골반·고관절',torso:'척추·몸통',compound:'복합 관절'});
const S=['L','R'],D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x);
export function createDeformationV2(T){
 const hands=createPrecisionHandsV2(T),iso=createBodyIsolation(T),V=()=>new T.Vector3(),Q=()=>new T.Quaternion();
 const groupsFor=(r)=>{
  const g=r.mesh.geometry,p=g.attributes.position,ix=g.attributes.skinIndex,w=g.attributes.skinWeight,groups=new Map(),parts=Object.entries(r.parts).sort((a,b)=>a[1]-b[1]);let part=0,changedWeights=0,maxWeightChange=0;
  for(let i=0;i<p.count;i++){
   while(part+1<parts.length&&i>=parts[part+1][1])part++;const name=parts[part][0],map=new Map();
   for(let j=0;j<4;j++){const id=ix.getComponent(i,j),value=w.getComponent(i,j);if(!Number.isInteger(id)||id<0||id>=67||!Number.isFinite(value)||value<0)throw Error('Invalid skin weight');if(value)map.set(id,(map.get(id)||0)+value);}
   const ids=[...map.keys()],weights=[...map.values()],sum=weights.reduce((a,b)=>a+b,0);if(sum<=0)throw Error('Empty skin influence');for(let j=0;j<weights.length;j++)weights[j]/=sum;
   // Preserve floor-contact surfaces; blend DQ more strongly at long axial twist segments.
   const protect=/^(foot|toe|hand|thumb|index|middle|ring|pinky)/.test(name),mix=protect?0:/^(upperArm|forearm|thigh|shin)/.test(name)?.85:.60;
   const adjusted=weights.map(v=>mix?(.90*v+.10*smooth(v)):v),total=adjusted.reduce((a,b)=>a+b,0);for(let j=0;j<adjusted.length;j++){adjusted[j]/=total;const d=Math.abs(adjusted[j]-weights[j]);if(d>1e-6)changedWeights++;maxWeightChange=Math.max(maxWeightChange,d);}
   const guard=/^(upperArm|forearm)/.test(name),key=JSON.stringify([ids,weights,adjusted,mix,guard]);let a=groups.get(key);if(!a){a={ids,weights,adjusted,mix,guard,vertices:[]};groups.set(key,a);}a.vertices.push(i);
  }return {groups:[...groups.values()],changedWeights,maxWeightChange};
 };
 function character(){
  const r=hands.character(),source=r.mesh,g=source.geometry,geo=new T.BufferGeometry(),p=g.attributes.position,n=g.attributes.normal;
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(p.array),3).setUsage(T.DynamicDrawUsage));geo.setAttribute('normal',new T.BufferAttribute(new Float32Array(n.array),3).setUsage(T.DynamicDrawUsage));geo.setAttribute('color',g.attributes.color.clone());const mesh=new T.Mesh(geo,source.material);mesh.frustumCulled=false;r.group.add(mesh);
  const data=groupsFor(r);r.deform={...data,mesh,geo,basePositions:new Float32Array(p.array),morphed:new Float32Array(p.array),baseline:new Float32Array(p.array),corrected:new Float32Array(p.array),guarded:0};
  const dispose=r.dispose;r.dispose=()=>{mesh.removeFromParent();geo.dispose();dispose();};return r;
 }
 function update(r,enabled=true,{strength=1,groundY=null}={}){
  if(!Number.isFinite(strength)||strength<0||strength>1||groundY!==null&&!Number.isFinite(groundY))throw Error('Invalid deformation controls');
  const d=r.deform,g=r.mesh.geometry,out=d.geo.attributes.position.array,norm=d.geo.attributes.normal.array,restN=g.attributes.normal.array,src=d.basePositions,m=d.morphed;
  m.set(src);for(let k=0;k<r.mesh.morphTargetInfluences.length;k++){const a=r.mesh.morphTargetInfluences[k];if(!a)continue;const attr=g.morphAttributes.position[k].array;for(let i=0;i<m.length;i++)m[i]+=attr[i]*a;}
  r.group.updateMatrixWorld(true);r.skeleton.update();
  const bind=r.mesh.bindMatrix,inv=r.mesh.bindMatrixInverse,mat=new T.Matrix4(),q=Q(),t=V(),dual=Q(),scale=V();
  const transforms=r.skeleton.bones.map((b,i)=>{mat.copy(inv).multiply(b.matrixWorld).multiply(r.skeleton.boneInverses[i]).multiply(bind);mat.decompose(t,q,scale);q.normalize();dual.set(t.x,t.y,t.z,0).multiply(q);return {e:mat.elements.slice(),q:q.toArray(),d:dual.toArray().map(x=>x*.5)};});
  const a=r.group.worldToLocal(r.bones.spine.getWorldPosition(V())),b=r.group.worldToLocal(r.bones.upperChest.getWorldPosition(V())),ab=b.clone().sub(a),den=Math.max(ab.lengthSq(),1e-9);
  function clearance(x,y,z){const u=clamp(((x-a.x)*ab.x+(y-a.y)*ab.y+(z-a.z)*ab.z)/den,0,1);return Math.hypot(x-a.x-ab.x*u,y-a.y-ab.y*u,z-a.z-ab.z*u)-.12;}
  let guarded=0,proxyBefore=0,proxyAfter=0,floorGuarded=0,proxyWorsened=0;const world=r.group.matrixWorld.elements;const worldY=(x,y,z)=>world[1]*x+world[5]*y+world[9]*z+world[13];const rr=Q(),dd=Q(),translation=Q(),v=V(),normal=V(),shift=V();
  for(const group of d.groups){
   const {ids,weights,adjusted,mix,guard,vertices}=group,e=new Float64Array(16),real=[0,0,0,0],du=[0,0,0,0],reference=transforms[ids[0]].q;
   for(let j=0;j<ids.length;j++){const f=transforms[ids[j]],w=weights[j],s=f.q.reduce((n,x,k)=>n+x*reference[k],0)<0?-1:1;for(let k=0;k<16;k++)e[k]+=f.e[k]*w;for(let k=0;k<4;k++){real[k]+=f.q[k]*adjusted[j]*s;du[k]+=f.d[k]*adjusted[j]*s;}}
   const len=Math.hypot(...real);if(len<1e-9)throw Error('Degenerate dual quaternion');for(let k=0;k<4;k++){real[k]/=len;du[k]/=len;}const dot=real.reduce((n,x,k)=>n+x*du[k],0);for(let k=0;k<4;k++)du[k]-=dot*real[k];
   rr.fromArray(real);dd.fromArray(du);translation.copy(dd).multiply(rr.clone().conjugate());shift.set(2*translation.x,2*translation.y,2*translation.z);
   for(const i of vertices){const k=i*3,x=m[k],y=m[k+1],z=m[k+2],bx=e[0]*x+e[4]*y+e[8]*z+e[12],by=e[1]*x+e[5]*y+e[9]*z+e[13],bz=e[2]*x+e[6]*y+e[10]*z+e[14];d.baseline[k]=bx;d.baseline[k+1]=by;d.baseline[k+2]=bz;
    let f=mix*strength;v.set(x,y,z).applyQuaternion(rr).add(shift);
    let cx=bx+(v.x-bx)*f,cy=by+(v.y-by)*f,cz=bz+(v.z-bz)*f;
    if(guard){const old=clearance(bx,by,bz),next=clearance(cx,cy,cz);if(old<0)proxyBefore++;if(next<old&&next<.01){f*=smooth(clamp(next/.01,0,1));cx=bx+(v.x-bx)*f;cy=by+(v.y-by)*f;cz=bz+(v.z-bz)*f;guarded++;}if(clearance(cx,cy,cz)<Math.min(0,old)-1e-10){f=0;cx=bx;cy=by;cz=bz;guarded++;}if(clearance(cx,cy,cz)<0)proxyAfter++;if(clearance(cx,cy,cz)<Math.min(0,old)-1e-9)proxyWorsened++;}
    if(groundY!==null){const oldY=worldY(bx,by,bz),nextY=worldY(cx,cy,cz),limit=Math.min(groundY,oldY);if(nextY<limit){const safe=clamp((oldY-limit)/Math.max(oldY-nextY,1e-12),0,1);f*=safe;cx=bx+(v.x-bx)*f;cy=by+(v.y-by)*f;cz=bz+(v.z-bz)*f;floorGuarded++;}}
    d.corrected[k]=cx;d.corrected[k+1]=cy;d.corrected[k+2]=cz;out[k]=enabled?cx:bx;out[k+1]=enabled?cy:by;out[k+2]=enabled?cz:bz;
    normal.set(restN[k],restN[k+1],restN[k+2]);const nx=e[0]*normal.x+e[4]*normal.y+e[8]*normal.z,ny=e[1]*normal.x+e[5]*normal.y+e[9]*normal.z,nz=e[2]*normal.x+e[6]*normal.y+e[10]*normal.z;normal.applyQuaternion(rr);const nf=enabled?f:0;normal.set(nx+(normal.x-nx)*nf,ny+(normal.y-ny)*nf,nz+(normal.z-nz)*nf).normalize().toArray(norm,k);
   }
  }
  d.geo.attributes.position.needsUpdate=d.geo.attributes.normal.needsUpdate=true;d.guarded=guarded;r.mesh.visible=!enabled;d.mesh.visible=enabled;return {guarded,proxyBefore,proxyAfter,proxyWorsened,floorGuarded};
 }
 function preset(mode,t){if(!Object.hasOwn(DEFORM_MODES,mode)||!Number.isFinite(t))throw Error('Invalid deformation pose');const p=(1-Math.cos(t))/2,w=Math.sin(t),joints={},body={};const rot=(n,axis,deg)=>joints[n]=anatomy.angleAxis(axis,deg);
  for(const s of S){const d=s==='L'?1:-1;if(['elbow','twist','compound'].includes(mode)){rot('forearm'+s,[0,d,0],mode==='twist'?40:125*p);if(mode!=='elbow'){const q=Q().fromArray(joints['forearm'+s]).multiply(Q().setFromAxisAngle(new T.Vector3(-d,0,0),75*w*D));joints['forearm'+s]=q.toArray();rot('hand'+s,[0,0,d],35*w);}}
   if(['shoulder','compound'].includes(mode)){rot('upperArm'+s,[0,0,d],75-145*p);body[s]={elevation:p*.7,forward:.4*w};}
   if(['knee','hip','compound'].includes(mode)){rot('thigh'+s,[1,0,0],-55*p);rot('shin'+s,[1,0,0],125*p);rot('foot'+s,[1,0,0],-25*p);}
  }
  if(mode==='hip'||mode==='compound')rot('pelvis',[0,1,0],35*w);
  if(mode==='torso'||mode==='compound'){for(const n of ['spine','spine2','chest','upperChest'])rot(n,[0,1,0],18*w);body.breath=.6*w;}
  return {joints,body};
 }
 function apply(r,mode,t,enabled=true){iso.apply(r,preset(mode,t));if(mode==='compound')for(const s of S)hands.apply(r,s,{cup:.3*(1+Math.sin(t)),curls:{index:.4,middle:.5,ring:.6,pinky:.65,thumb:.2}},{collision:false});return update(r,enabled);}
 function measure(r){const {morphed:m,baseline:a,corrected:b}=r.deform;let edgeBefore=0,edgeAfter=0,areaBefore=0,areaAfter=0,edges=0,triangles=0,maxMove=0;const u=V(),v=V();
  const length=(x,i,j)=>Math.hypot(x[i]-x[j],x[i+1]-x[j+1],x[i+2]-x[j+2]),area=(x,i)=>u.set(x[i+3]-x[i],x[i+4]-x[i+1],x[i+5]-x[i+2]).cross(v.set(x[i+6]-x[i],x[i+7]-x[i+1],x[i+8]-x[i+2])).length();
  for(let i=0;i<m.length;i+=9){for(const [j,k] of [[i,i+3],[i+3,i+6],[i+6,i]]){const l=length(m,j,k);if(l<1e-5)continue;edgeBefore+=Math.abs(length(a,j,k)/l-1);edgeAfter+=Math.abs(length(b,j,k)/l-1);edges++;}const ar=area(m,i);if(ar>1e-7){areaBefore+=Math.abs(area(a,i)/ar-1);areaAfter+=Math.abs(area(b,i)/ar-1);triangles++;}for(let k=i;k<i+9;k+=3)maxMove=Math.max(maxMove,Math.hypot(a[k]-b[k],a[k+1]-b[k+1],a[k+2]-b[k+2]));}
  return {edgeBefore,edgeAfter,areaBefore,areaAfter,edges,triangles,maxMove};
 }
 function verifyStress(r){let cases=0,proxyBefore=0,proxyAfter=0,guarded=0,proxyWorsened=0,floorGuarded=0;for(const angle of [80,100,120,140,160])for(const bend of [25,65,105]){iso.apply(r);for(const side of S){const d=side==='L'?1:-1;r.bones['upperArm'+side].quaternion.setFromAxisAngle(new T.Vector3(0,0,1),d*angle*D);r.bones['forearm'+side].quaternion.setFromAxisAngle(new T.Vector3(0,d,0),bend*D);}const a=update(r,true,{groundY:0});cases++;proxyBefore+=a.proxyBefore;proxyAfter+=a.proxyAfter;guarded+=a.guarded;proxyWorsened+=a.proxyWorsened;floorGuarded+=a.floorGuarded;}if(proxyWorsened!==0||proxyAfter>proxyBefore)throw Error('Stress capsule proxy regression');return {cases,proxyBefore,proxyAfter,guarded,proxyWorsened,floorGuarded};}
 function verify(){const r=character(),checks=[],check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);},d=r.deform,ref=V();let frames=0,vertices=0,maxLbsError=0,maxLength=0,edgeBefore=0,edgeAfter=0,areaBefore=0,areaAfter=0,edges=0,triangles=0,maxMove=0,guarded=0,proxyBefore=0,proxyAfter=0,supportError=0;const times=[];
  try{check(r.skeleton.bones.length===67,'67 bones retained');check(d.changedWeights>0&&d.maxWeightChange<.02,'bounded normalized weight redistribution');check(d.groups.every(g=>Math.abs(g.adjusted.reduce((a,b)=>a+b,0)-1)<1e-8&&g.adjusted.every(x=>x>=0)),'normalized nonnegative weights');
   for(const mode of Object.keys(DEFORM_MODES))for(let f=0;f<=30;f++){const start=performance.now(),stats=apply(r,mode,f*Math.PI*2/30);times.push(performance.now()-start);frames++;guarded+=stats.guarded;proxyBefore+=stats.proxyBefore;proxyAfter+=stats.proxyAfter;
    for(const bone of r.skeleton.bones)maxLength=Math.max(maxLength,Math.abs(bone.position.length()-r.rest[bone.name].length()));
    const n=d.geo.attributes.normal.array;for(let i=0;i<d.corrected.length;i+=3){if(![d.corrected[i],d.corrected[i+1],d.corrected[i+2],n[i],n[i+1],n[i+2]].every(Number.isFinite))throw Error('Nonfinite deformation');if(i%51===0){r.mesh.getVertexPosition(i/3,ref);maxLbsError=Math.max(maxLbsError,Math.hypot(ref.x-d.baseline[i],ref.y-d.baseline[i+1],ref.z-d.baseline[i+2]));}vertices++;}
    for(const g of d.groups.filter(g=>g.mix===0))for(const i of g.vertices){const k=i*3;supportError=Math.max(supportError,Math.hypot(d.corrected[k]-d.baseline[k],d.corrected[k+1]-d.baseline[k+1],d.corrected[k+2]-d.baseline[k+2]));}
    const a=measure(r);edgeBefore+=a.edgeBefore;edgeAfter+=a.edgeAfter;areaBefore+=a.areaBefore;areaAfter+=a.areaAfter;edges+=a.edges;triangles+=a.triangles;maxMove=Math.max(maxMove,a.maxMove);
   }
   check(maxLbsError<1e-5,'CPU baseline matches Three.js actual skin vertices');check(maxLength<1e-8,'bone lengths unchanged');check(maxMove>.001&&maxMove<.20,'visible bounded deformation');check(edgeAfter<edgeBefore*1.25&&areaAfter<areaBefore*1.25,'aggregate edge and area distortion bounded versus LBS');check(edgeAfter<edgeBefore*.995||areaAfter<areaBefore*.995,'measurable improvement in edge or area distortion');check(proxyAfter<=proxyBefore,'torso capsule proxy overlap not increased');
   iso.apply(r);update(r);const snapshot=d.corrected.slice();apply(r,'compound',1.5);iso.apply(r);update(r);check(snapshot.every((x,i)=>x===d.corrected[i]),'deterministic neutral restoration');
   check(supportError<1e-8,'protected hand and foot surfaces unchanged');
   times.sort((a,b)=>a-b);check(times[Math.floor(times.length*.95)]<100,'CPU runner p95 under 100ms');const stress=verifyStress(r);check(stress.cases===15&&stress.proxyWorsened===0,'adversarial arm poses do not worsen capsule proxy');return {checks,stress,frames,vertices,groups:d.groups.length,changedWeights:d.changedWeights,maxWeightChange:d.maxWeightChange,maxLbsError,maxLength,maxMove,edgeBefore:edgeBefore/edges,edgeAfter:edgeAfter/edges,areaBefore:areaBefore/triangles,areaAfter:areaAfter/triangles,guarded,proxyBefore,proxyAfter,supportError,cpuP50Ms:times[Math.floor(times.length*.5)],cpuP95Ms:times[Math.floor(times.length*.95)]};
  }finally{r.dispose();}
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),bar=document.createElement('div'),mode=document.createElement('select'),view=document.createElement('select'),compare=document.createElement('select'),pause=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');d.id='deformationDialog';d.style.cssText='width:min(800px,94vw);max-height:92dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:12px';wrap.style.cssText='height:min(52dvh,440px);width:100%';bar.style.cssText='display:flex;flex-wrap:wrap;gap:6px';
  for(const [k,v] of Object.entries(DEFORM_MODES))mode.add(new Option(v,k));for(const [k,v] of [['v2','V2 변형 개선'],['base','기존 스킨']])compare.add(new Option(v,k));for(const [k,v] of [['front','정면'],['side','측면'],['joint','관절 확대']])view.add(new Option(v,k));pause.textContent='일시정지';close.textContent='닫기';bar.append(mode,compare,view,pause,close);d.append('MASTER MOTION V2 · 피부 변형 비교',wrap,bar,status);document.body.append(d);
  let r,renderer,obs,raf=0,done=false,paused=false,last=0,t=0,intervals=[],cpu=[];
  function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);obs?.disconnect();r?.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',dispose);d.remove();}function hide(){if(document.hidden)dispose();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.01,20);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xeaf7ff,0x526477,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,4,5);scene.add(sun);r=character();scene.add(r.group);pause.onclick=()=>{paused=!paused;pause.textContent=paused?'재생':'일시정지';};close.onclick=()=>d.close();d.addEventListener('close',dispose);d.addEventListener('cancel',dispose);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',dispose);d.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();};obs=new ResizeObserver(resize);obs.observe(wrap);resize();
   const p95=a=>a.slice().sort((x,y)=>x-y)[Math.floor((a.length-1)*.95)]||0;
   function tick(now){if(!canAccess()||!d.open){dispose();return;}if(last){intervals.push(now-last);if(intervals.length>120)intervals.shift();if(!paused)t+=Math.min(.05,(now-last)/1000);}last=now;const start=performance.now(),a=apply(r,mode.value,t,compare.value==='v2');cpu.push(performance.now()-start);if(cpu.length>120)cpu.shift();const joint={elbow:'forearmR',twist:'forearmR',shoulder:'upperArmR',knee:'shinR',hip:'thighR',torso:'chest',compound:'pelvis'}[mode.value];const target=view.value==='joint'?r.bones[joint].getWorldPosition(V()):new T.Vector3(0,1,0);cam.position.copy(target).add(view.value==='joint'?new T.Vector3(.45,.12,.65):view.value==='side'?new T.Vector3(3.5,.25,0):new T.Vector3(0,.3,3.5));cam.lookAt(target);renderer.render(scene,cam);status.textContent='CPU p95 '+p95(cpu).toFixed(1)+' ms · 프레임 간격 p95 '+p95(intervals).toFixed(1)+' ms · 몸통 충돌 대리지표 '+a.proxyBefore+'→'+a.proxyAfter;d.dataset.frames=String(Number(d.dataset.frames||0)+1);d.dataset.cpuP95=String(p95(cpu));d.dataset.frameP95=String(p95(intervals));raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){dispose();throw e;}return {close:dispose};
 }
 return {character,update,preset,apply,measure,verify,preview};
}
