// Stage 3 admin candidate. Synthetic lower-body lab; no original clip or V1 mutation.
import {createBodyIsolation} from './body-isolation-v2-admin.js?v=1';
export const MODES=Object.freeze({sway:'골반 좌우',circle:'골반 원운동',bounce:'무릎 바운스',roll:'발목·발가락 롤',weight:'좌우 체중 이동',compound:'하체 복합 아이솔레이션'});
export function createLowerBodyV2(T){
 const base=createBodyIsolation(T),S=['L','R'],D=Math.PI/180;
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion(),rot=(x=0,y=0,z=0)=>Q().setFromEuler(new T.Euler(x*D,y*D,z*D,'YXZ'));
 const pos=b=>b.getWorldPosition(V()),ori=b=>b.getWorldQuaternion(Q()),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const channel=(v=0)=>{if(!Number.isFinite(v))throw Error('Invalid lower body channel');return clamp(v,-1,1);};
 function setQ(b,q){b.quaternion.copy(ori(b.parent).invert().multiply(q)).normalize();b.updateMatrixWorld(true);}
 function character(){const r=base.character();base.apply(r);r.lowerRest={pelvis:r.bones.pelvis.position.clone(),spineQ:ori(r.bones.spine),feet:{},toe:{}};for(const s of S){r.lowerRest.feet[s]=pos(r.bones['foot'+s]);r.lowerRest.toe[s]=pos(r.bones['toe'+s]);}r.soleRanges={L:[r.parts.footL,r.parts.eyeR],R:[r.parts.footR,r.mesh.geometry.attributes.position.count]};return r;}
 // Solve both rigid leg segments analytically, using an explicit forward knee pole.
 // The two local frames share the hinge X axis, preventing arbitrary knee twist.
 function solve(r,s,target,footQ){
  const b=r.bones,h=b['thigh'+s],k=b['shin'+s],f=b['foot'+s],toe=b['toe'+s],a=pos(h),l1=k.position.length(),l2=f.position.length(),delta=target.clone().sub(a),raw=delta.length();
  if(raw<1e-8)throw Error('Degenerate leg target');
  const dir=delta.divideScalar(raw),dist=clamp(raw,Math.abs(l1-l2)+.0001,l1+l2-.0001);
  const pole=V(0,0,1).applyQuaternion(ori(b.pelvis));pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-8)throw Error('Degenerate knee pole');pole.normalize();
  const along=(l1*l1-l2*l2+dist*dist)/(2*dist),height=Math.sqrt(Math.max(0,l1*l1-along*along));
  const end=a.clone().addScaledVector(dir,dist),mid=a.clone().addScaledVector(dir,along).addScaledVector(pole,height);
  const u=mid.clone().sub(a).normalize(),v=end.clone().sub(mid).normalize(),axis=u.clone().cross(v).normalize();
  const basis=d=>{const y=d.clone().negate(),z=axis.clone().cross(y).normalize();return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(axis,y,z));};
  setQ(h,basis(u));setQ(k,basis(v));setQ(f,footQ);setQ(toe,Q());
  // Twist helpers are skin-only branches, not length-changing chain links.
  b['thighTwist'+s].quaternion.identity();b['shinTwist'+s].quaternion.identity();
  return {residual:pos(f).distanceTo(target),knee:Math.acos(clamp(u.dot(v),-1,1))/D,reachError:Math.abs(raw-dist)};
 }
 function soleY(r,s){const v=V(),[a,b]=r.soleRanges[s];let y=Infinity;for(let i=a;i<b;i++){r.mesh.getVertexPosition(i,v).applyMatrix4(r.mesh.matrixWorld);y=Math.min(y,v.y);}if(!Number.isFinite(y))throw Error('Invalid sole geometry');return y;}
 // Clip adaptation: preserve the authored knee plane, world ankle/toe orientation,
 // root and horizontal foot position. Do not apply the synthetic lab pose to a dance.
 function correctDanceContact(r,s,weight){
  if(!Number.isFinite(weight)||weight<0||weight>1)throw Error('Invalid contact weight');
  const b=r.bones,h=b['thigh'+s],k=b['shin'+s],f=b['foot'+s],toe=b['toe'+s],start=r.parts['foot'+s],end=s==='L'?r.parts.eyeR:r.mesh.geometry.attributes.position.count;
  const scan=()=>{let y=Infinity;const v=V();for(let i=start;i<end;i++){r.mesh.getVertexPosition(i,v).applyMatrix4(r.mesh.matrixWorld);y=Math.min(y,v.y);}return y;};
  const before=scan(),saved=[h,k,f,toe].map(b=>b.quaternion.clone()),a=pos(h),m=pos(k),old=pos(f),target=old.clone(),footQ=ori(f),toeQ=ori(toe),l1=k.position.length(),l2=f.position.length();
  // Limit corrections to nearby support surfaces; a high lifted foot is not a ground contact.
  if(weight<=0||before>.035||before<-.06)return {applied:false,before,after:before};
  target.y+=clamp(.0002-before,-.025,.025)*weight;
  const dir=target.clone().sub(a),dist=dir.length();
  if(dist<Math.abs(l1-l2)+.0001||dist>l1+l2-.0001)return {applied:false,before,after:before};
  dir.divideScalar(dist);const pole=m.clone().sub(a);pole.addScaledVector(dir,-pole.dot(dir));
  if(pole.lengthSq()<1e-8)return {applied:false,before,after:before};pole.normalize();
  const along=(l1*l1-l2*l2+dist*dist)/(2*dist),mid=a.clone().addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
  const align=(bone,child,p)=>{const u=pos(child).sub(pos(bone)).normalize(),v=p.clone().sub(pos(bone)).normalize();setQ(bone,Q().setFromUnitVectors(u,v).multiply(ori(bone)));};
  align(h,k,mid);align(k,f,target);setQ(f,footQ);setQ(toe,toeQ);
  r.group.updateMatrixWorld(true);r.skeleton.update();
  const after=scan(),delta=Math.max(...[h,k,f,toe].map((b,i)=>b.quaternion.angleTo(saved[i])));
  if(!Number.isFinite(after)||delta>12*D||Math.abs(after-.0002)>Math.abs(before-.0002)+1e-7||pos(f).distanceTo(target)>.001){
   [h,k,f,toe].forEach((b,i)=>b.quaternion.copy(saved[i]));r.group.updateMatrixWorld(true);r.skeleton.update();return {applied:false,before,after:before};
  }
  return {applied:true,before,after,delta,drift:Math.hypot(pos(f).x-old.x,pos(f).z-old.z)};
 }
 function apply(r,input={}){
  const c=Object.fromEntries(['x','z','bounce','yaw','tilt','rollL','rollR','toeL','toeR'].map(n=>[n,channel(input[n])]));
  base.apply(r);const b=r.bones,rest=r.lowerRest;
  // A slightly flexed baseline provides reach for lateral transfer without stretching.
  b.pelvis.position.copy(rest.pelvis).add(V(c.x*.045,-.065-.035*c.bounce,c.z*.035));
  b.pelvis.quaternion.copy(rot(4*c.z,12*c.yaw,6*c.tilt));
  r.group.updateMatrixWorld(true);setQ(b.spine,rest.spineQ);
  const legs={};
  for(const s of S){
   const roll=Math.max(0,c['roll'+s])*25,footQ=rot(roll),toe=b['toe'+s];
   // For heel lift, preserve the toe-joint anchor; for flat foot preserve ankle.
   const target=roll>0?rest.toe[s].clone().sub(toe.position.clone().applyQuaternion(footQ)):rest.feet[s].clone();
   const toeQ=rot(-clamp(c['toe'+s]*20,-12,20));
   legs[s]=solve(r,s,target,footQ);setQ(toe,toeQ);
   // Foot/toe mesh is entirely weighted to ankle and toe. Adjust only vertical
   // IK target, retaining the authored horizontal contact point and rigid leg lengths.
   r.group.updateMatrixWorld(true);r.skeleton.update();
   const lift=.0002-soleY(r,s);target.y+=lift;
   legs[s]=solve(r,s,target,footQ);setQ(toe,toeQ);
   r.group.updateMatrixWorld(true);r.skeleton.update();
   const anchor=roll>0?pos(toe):pos(b['foot'+s]),reference=roll>0?rest.toe[s]:rest.feet[s];
   legs[s].anchorError=Math.hypot(anchor.x-reference.x,anchor.z-reference.z);
   legs[s].soleY=soleY(r,s);legs[s].verticalCorrection=lift;
  }
  r.group.updateMatrixWorld(true);r.skeleton.update();
  return {legs,upperAngle:ori(b.spine).angleTo(rest.spineQ),pelvis:pos(b.pelvis).toArray()};
 }
 function preset(mode,t){if(!Number.isFinite(t))throw Error('Invalid time');const x=Math.sin(t*2),z=Math.cos(t*2);switch(mode){
  case 'sway':return {x,tilt:x};case 'circle':return {x,z,yaw:x*.7,tilt:x*.5};case 'bounce':return {bounce:x};
  case 'roll':return {rollL:Math.max(0,x),rollR:Math.max(0,-x),toeL:Math.max(0,x)*.5,toeR:Math.max(0,-x)*.5};
  case 'weight':return {x,tilt:x*.6,bounce:.3*z,rollL:Math.max(0,x)*.65,rollR:Math.max(0,-x)*.65};
  case 'compound':return {x:x*.8,z:z*.8,bounce:.6*z,yaw:x,tilt:x*.5,rollL:Math.max(0,x)*.5,rollR:Math.max(0,-x)*.5};
  default:throw Error('Unknown lower body mode');}}
 function verify(){const r=character(),checks=[],check=(ok,n)=>{if(!ok)throw Error(n);checks.push(n);},p=r.mesh.geometry.attributes.position,v=V();let frames=0,vertices=0,maxAnchor=0,maxUpper=0,maxKnee=0,minKnee=180,maxLength=0,maxReach=0,minMeshY=Infinity,maxSoleGap=0,maxCorrection=0;
  try{check(r.skeleton.bones.length===67&&r.mesh.isSkinnedMesh,'67 weighted bones');
   for(const mode of Object.keys(MODES))for(let f=0;f<=120;f++){const a=apply(r,preset(mode,f*Math.PI/120));frames++;maxUpper=Math.max(maxUpper,a.upperAngle);
    for(const s of S){const l=a.legs[s];maxAnchor=Math.max(maxAnchor,l.anchorError);maxSoleGap=Math.max(maxSoleGap,Math.abs(l.soleY));maxCorrection=Math.max(maxCorrection,Math.abs(l.verticalCorrection));maxReach=Math.max(maxReach,l.reachError);maxKnee=Math.max(maxKnee,l.knee);minKnee=Math.min(minKnee,l.knee);
     for(const n of ['shin','foot','toe']){const b=r.bones[n+s];maxLength=Math.max(maxLength,Math.abs(b.position.length()-r.rest[b.name].length()));}}
    if(!r.skeleton.boneMatrices.every(Number.isFinite))throw Error('Nonfinite bone matrices');
    if(f%4===0)for(let i=0;i<p.count;i++){r.mesh.getVertexPosition(i,v);if(![v.x,v.y,v.z].every(Number.isFinite))throw Error('Nonfinite skin');minMeshY=Math.min(minMeshY,v.y);vertices++;}
   }
   check(maxAnchor<.001,'horizontal ankle/toe anchor drift <1mm');check(minMeshY>=-.001,'actual mesh floor penetration <1mm');check(maxSoleGap<.001,'sole contact gap <1mm');check(maxCorrection<.04,'bounded vertical sole correction');check(maxReach<.001,'reachable targets');check(maxUpper<1e-6,'upper body orientation lock');check(maxLength<1e-8,'rigid segment length');check(minKnee>=0&&maxKnee<155,'knee flexion limits');
   const left=apply(r,{x:-1}).pelvis,right=apply(r,{x:1}).pelvis;check(right[0]-left[0]>.08,'independent pelvis sway');
   const high=apply(r,{bounce:-1}).legs.L.knee,low=apply(r,{bounce:1}).legs.L.knee;check(low>high+10,'knee bounce');
   apply(r);const a=pos(r.bones.footL);apply(r,{rollL:1});apply(r);check(pos(r.bones.footL).distanceTo(a)<1e-8,'neutral reset');
   return {checks,frames,vertices,maxAnchor,maxReach,maxUpper,minKnee,maxKnee,maxLength,minMeshY,maxSoleGap,maxCorrection};
  }finally{r.dispose();}}
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),title=document.createElement('h3'),mode=document.createElement('select'),view=document.createElement('select'),pause=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');d.id='lowerBodyDialog';d.style.cssText='width:min(760px,94vw);max-height:92dvh;background:#142637;color:white;border:1px solid #7891aa;border-radius:12px;padding:12px';wrap.style.cssText='height:min(56dvh,440px)';title.textContent='MASTER MOTION V2 · 하체 아이솔레이션';for(const [k,v] of Object.entries(MODES))mode.add(new Option(v,k));for(const [k,v] of [['front','정면'],['side','측면'],['three','사선']])view.add(new Option(v,k));pause.textContent='일시정지';close.textContent='닫기';d.append(title,wrap,mode,view,pause,close,status);document.body.append(d);
  let r,renderer,grid,obs,raf=0,done=false,paused=false,last=0,time=0;
  function dispose(){if(done)return;done=true;cancelAnimationFrame(raf);obs?.disconnect();r?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',dispose);d.remove();}
  function hide(){if(document.hidden)dispose();}
  try{renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));wrap.append(renderer.domElement);const scene=new T.Scene(),cam=new T.PerspectiveCamera(38,1,.01,40);scene.background=new T.Color(0x142637);scene.add(new T.HemisphereLight(0xe9f7ff,0x506478,2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);grid=new T.GridHelper(6,24);scene.add(grid);r=character();scene.add(r.group);pause.onclick=()=>{paused=!paused;pause.textContent=paused?'재생':'일시정지';};close.onclick=()=>d.close();d.addEventListener('close',dispose);d.addEventListener('cancel',dispose);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',dispose);d.showModal();
   const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix();};obs=new ResizeObserver(resize);obs.observe(wrap);resize();
   function tick(t){if(!canAccess()||!d.open){dispose();return;}if(!paused&&last)time+=Math.min(.05,(t-last)/1000);last=t;const a=apply(r,preset(mode.value,time));cam.position.copy(view.value==='front'?V(0,1.25,3.1):view.value==='side'?V(3.1,1.25,0):V(2.3,1.5,2.6));cam.lookAt(0,.9,0);renderer.render(scene,cam);status.textContent='수평 접지 오차 '+(Math.max(...S.map(s=>a.legs[s].anchorError))*1000).toFixed(2)+' mm · 무릎 '+a.legs.L.knee.toFixed(1)+'° / '+a.legs.R.knee.toFixed(1)+'°';d.dataset.frames=String(Number(d.dataset.frames||0)+1);raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){dispose();throw e;}return {close:dispose};
 }
 return {character,apply,preset,verify,preview,correctDanceContact};
}
