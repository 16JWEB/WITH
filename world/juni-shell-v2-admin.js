// HUMAN SHELL V1: stage 1 static anatomy shell, +Y up, +Z front, metres.
// Existing 67-bone rig is used only as rest-landmark reference. No skin binding yet.
import {createMasterMotionV2} from './master-motion-v2-admin.js?v=1';
export function createHumanShell(T){
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),S=['L','R'];
 function character(){
  const rig=createMasterMotionV2(T).character(),group=new T.Group(),shell=new T.Group(),geometries=[],materials=[],parts={};group.name='HUMAN SHELL V1';group.add(rig.group,shell);rig.group.visible=false;
  const at=n=>rig.bones[n].getWorldPosition(V());
  const mat=(color,roughness=.82)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness:0});materials.push(m);return m;};
  const skin=mat(0xd1a58c,.8),shirt=mat(0x343b47,.92),pants=mat(0x23282e,.94),shoe=mat(0x36383d),hair=mat(0x322822,.83),white=mat(0xe0d9cf),iris=mat(0x493b33),pupil=mat(0x211c1b),lip=mat(0xad7569),brow=mat(0x504039),sole=mat(0x52565c);
  function add(n,g,m){geometries.push(g);const mesh=new T.Mesh(g,m);mesh.name=n;shell.add(mesh);parts[n]=mesh;return mesh;}
  // Closed indexed ring geometry, along an arbitrary axis. Each ring has
  // local x/z radii and optional lateral/forward offset. Smooth normals.
  function rings(n,origin,axis,rows,m,N=24){
   const y=axis.clone().normalize(),z=V(0,0,1);if(Math.abs(y.dot(z))>.98)z.set(0,1,0);z.addScaledVector(y,-z.dot(y)).normalize();const x=y.clone().cross(z).normalize();
   const p=[],idx=[];for(const [h,rx,rz,ox=0,oz=0] of rows)for(let k=0;k<N;k++){const a=2*Math.PI*k/N,v=origin.clone().addScaledVector(y,h).addScaledVector(x,ox+rx*Math.cos(a)).addScaledVector(z,oz+rz*Math.sin(a));p.push(...v.toArray());}
   for(let j=0;j<rows.length-1;j++)for(let k=0;k<N;k++){const a=j*N+k,b=j*N+(k+1)%N,c=a+N,d=b+N;idx.push(a,c,b,b,c,d);}
   for(const [j,reverse] of [[0,true],[rows.length-1,false]]){const [h,, ,ox=0,oz=0]=rows[j],v=origin.clone().addScaledVector(y,h).addScaledVector(x,ox).addScaledVector(z,oz),center=p.length/3;p.push(...v.toArray());for(let k=0;k<N;k++){const a=j*N+k,b=j*N+(k+1)%N;idx.push(center,...(reverse?[a,b]:[b,a]));}}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();return add(n,g,m);
  }
  function ell(n,center,scale,m,segments=24,rings=16){const a=add(n,new T.SphereGeometry(1,segments,rings),m);a.position.copy(center);a.scale.set(...scale);return a;}
  function limb(n,a,b,profile,m,N=24){const A=at(a),B=at(b),axis=B.clone().sub(A),len=axis.length();return rings(n,A,axis,profile.map(([t,x,z])=>[t*len,x,z]),m,N);}
  const pelvis=at('pelvis'),chest=at('upperChest'),head=at('head');
  // A single smooth torso surface from hips to shoulder line with a
  // waist taper. Shirt and trousers have a clean overlapping hem.
  rings('top',pelvis,V(0,1,0),[[-.055,.148,.096,0,-.004],[.012,.149,.095],[.075,.123,.085],[.14,.111,.081],[.20,.121,.089],[.26,.143,.103,0,.012],[.31,.161,.108,0,.012],[.36,.181,.096],[.395,.166,.081],[.425,.080,.061]],shirt,36);
  rings('hips',pelvis,V(0,1,0),[[-.14,.145,.081,0,-.009],[-.105,.164,.106,0,-.014],[-.05,.165,.108,0,-.012],[.005,.15,.096],[.055,.133,.087]],pants,36);
  rings('neck',at('neck'),V(0,1,0),[[-.085,.065,.057],[-.03,.054,.049],[.025,.044,.042],[.075,.045,.044],[.10,.050,.047]],skin);
  // Oval head with tapered jaw, rounded cranium and small facial features.
  rings('face',head,V(0,1,0),[[-.075,.029,.042,0,.025],[-.057,.052,.061,0,.018],[-.025,.073,.076,0,.009],[.014,.083,.084],[.055,.087,.086],[.095,.075,.079],[.122,.052,.058],[.133,.008,.010]],skin,36);
  // A shaped bridge, tip and tapered base instead of a spherical button nose.
  rings('nose',head,V(0,1,0),[[-.023,.003,.003,0,.079],[-.017,.011,.009,0,.081],[-.010,.014,.013,0,.086],[.001,.010,.016,0,.088],[.018,.006,.009,0,.082],[.037,.004,.004,0,.078],[.047,.002,.002,0,.075]],skin,20);
  const mouth=ell('mouth',head.clone().add(V(0,-.037,.076)),[.022,.0045,.005],lip,24,12);
  // Subtle cupid's bow; keep the single mouth region and original jaw binding.
  {const p=mouth.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setY(i,y*(.82+.18*Math.cos(x*Math.PI/2))-.16*Math.exp(-x*x*13)*Math.max(0,y));p.setZ(i,z*(.70+.30*(1-Math.abs(x))));}p.needsUpdate=true;mouth.geometry.computeVertexNormals();}
  for(const s of S){const d=s==='L'?-1:1;
   ell('ear'+s,head.clone().add(V(d*.081,.009,-.004)),[.011,.025,.015],skin,16,12);
   const eye=ell('eyeWhite'+s,head.clone().add(V(d*.032,.035,.075)),[.0165,.0061,.0082],white,24,14);eye.rotation.y=d*.22;eye.rotation.z=d*.055;
   // Almond-shaped opening: narrow the outer corners, not the eyeball centre.
   {const p=eye.geometry.attributes.position;for(let i=0;i<p.count;i++){p.setY(i,p.getY(i)*(.65+.35*(1-Math.abs(p.getX(i)))));}p.needsUpdate=true;eye.geometry.computeVertexNormals();}
   ell('iris'+s,head.clone().add(V(d*.032,.035,.082)),[.0065,.0061,.003],iris,16,10);
   ell('pupil'+s,head.clone().add(V(d*.032,.035,.0848)),[.003,.0035,.0015],pupil,12,8);
   const eyebrow=ell('brow'+s,head.clone().add(V(d*.033,.050,.076)),[.0185,.0024,.003],brow,18,10);eyebrow.rotation.y=d*.22;eyebrow.rotation.z=-d*.075;
   {const p=eyebrow.geometry.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+.32*(1-p.getX(i)*p.getX(i)));p.needsUpdate=true;eyebrow.geometry.computeVertexNormals();}
   // Smooth shoulder cap transitions into a tapered arm and wrist.
   ell('shoulder'+s,at('upperArm'+s),[.070,.073,.069],skin);
   limb('upperArm'+s,'upperArm'+s,'forearm'+s,[[0,.064,.063],[.18,.068,.064],[.42,.059,.057],[.70,.045,.045],[1.04,.039,.040]],skin);
   limb('forearm'+s,'forearm'+s,'hand'+s,[[-.04,.041,.042],[.18,.049,.045],[.43,.045,.042],[.75,.032,.030],[1.05,.025,.024]],skin);
   const wrist=at('hand'+s),mid=at('middle1'+s),ax=mid.clone().sub(wrist),len=ax.length();
   rings('palm'+s,wrist,ax,[[-.008,.025,.023],[.02,.034,.024],[len*.75,.041,.024],[len+.012,.035,.019]],skin,20);
   for(const f of ['thumb','index','middle','ring','pinky']){
    const a=at(f+'1'+s),b=at(f+'2'+s),c=at(f+'3'+s),axis=c.clone().sub(a),length=axis.length(),rad=f==='thumb'?.010:.0085;
    rings(f+s,a,axis,[[-.008,rad,rad],[0,rad,rad],[a.distanceTo(b),rad*.87,rad*.86],[length,rad*.76,rad*.75],[length+.012,rad*.58,rad*.58],[length+.018,.002,.002]],skin,12);
   }
   limb('thigh'+s,'thigh'+s,'shin'+s,[[-.08,.085,.093],[.10,.092,.097],[.28,.087,.088],[.55,.073,.071],[.82,.054,.057],[1.04,.046,.050]],pants,28);
   limb('calf'+s,'shin'+s,'foot'+s,[[-.04,.046,.050],[.16,.058,.065],[.36,.059,.065],[.61,.045,.048],[.84,.033,.035],[1.02,.030,.030]],pants,28);
   const f=at('foot'+s);ell('shoe'+s,f.clone().add(V(0,-.014,.065)),[.047,.040,.116],shoe);ell('sole'+s,f.clone().add(V(0,-.031,.065)),[.049,.018,.119],sole);
  }
  // Rounded scalp cap with a front hairline, back volume and a small bun.
  const cap=ell('hairCap',head.clone().add(V(0,.084,-.022)),[.089,.066,.090],hair,32,20);
  // A swept crown and low gathered back, kept close to the head for dance.
  {const p=cap.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setY(i,y+.055*x*Math.max(0,z));}p.needsUpdate=true;cap.geometry.computeVertexNormals();}
  ell('hairBack',head.clone().add(V(0,.009,-.061)),[.079,.094,.043],hair,28,20);
  // Juni concept 2: high ponytail, simplified closed mesh; rigid head-bound in first pass.
  ell('bun',head.clone().add(V(0,.117,-.076)),[.029,.028,.030],hair,16,12);
  rings('hairPonytail',head,V(0,-1,0),[[-.123,.019,.022,0,-.087],[-.095,.032,.032,0,-.112],[-.050,.037,.031,0,-.145],[.005,.035,.029,0,-.163],[.061,.030,.025,0,-.169],[.112,.022,.018,0,-.175],[.155,.013,.011,0,-.181],[.182,.002,.003,0,-.187]],hair,16);
  ell('hairTie',head.clone().add(V(0,.107,-.096)),[.026,.011,.026],shirt,14,8);
  for(const s of S){const d=s==='L'?-1:1;const lock=ell('templeHair'+s,head.clone().add(V(d*.076,.041,-.016)),[.014,.061,.048],hair,20,14);lock.rotation.z=d*.12;}
  // Small swept fringe pieces, with muted highlights, not a helmet-like cap.
  const hairLight=mat(0x41332b,.86);
  for(let i=0;i<3;i++){const fringe=ell('hairSweep'+i,head.clone().add(V(-.035+i*.025,.090+i*.006,.041-i*.006)),[.028,.027,.035],i===1?hairLight:hair,14,10);fringe.rotation.z=-.30;}
  group.updateMatrixWorld(true);
  function showRig(on){rig.group.visible=on;shell.visible=!on;}
  function dispose(){group.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();rig.dispose();}
  return {group,shell,rig,parts,showRig,dispose};
 }
 function verify(){
  const r=character(),checks=[],check=(v,n)=>{if(!v)throw Error(n);checks.push(n);};try{
   let vertices=0,triangles=0;const box=new T.Box3().setFromObject(r.shell);for(const mesh of Object.values(r.parts)){const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;vertices+=p.count;triangles+=(g.index?g.index.count:p.count)/3;check(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite),'finite '+mesh.name);if(g.index)check(g.index.array.every(x=>x>=0&&x<p.count),'valid index '+mesh.name);}
   check(r.rig.skeleton.bones.length===67,'existing 67-bone reference');check(box.min.y>=-.015&&box.max.y>1.65&&box.max.y<1.95,'human rest height and floor');check(triangles<35000,'lightweight geometry budget');check(['top','hips','face','hairCap','bun','palmL','palmR','shoeL','shoeR'].every(n=>r.parts[n]),'required visible anatomy and outfit');r.showRig(true);check(r.rig.group.visible&&!r.shell.visible,'reference toggle');r.showRig(false);check(!r.rig.group.visible&&r.shell.visible,'shell toggle');return {checks:checks.length,bones:67,parts:Object.keys(r.parts).length,vertices,triangles,bounds:{min:box.min.toArray(),max:box.max.toArray()}};
  }finally{r.dispose();}
 }
 function preview(canAccess){
  if(!canAccess())throw Error('Admin required');const d=document.createElement('dialog'),wrap=document.createElement('div'),angle=document.createElement('input'),mode=document.createElement('select'),bar=document.createElement('div'),close=document.createElement('button'),info=document.createElement('p');d.id='humanShellDialog';d.style.cssText='width:min(780px,94vw);max-height:93dvh;background:#142637;color:#eaf7ff;border:1px solid #7891aa;border-radius:12px;padding:12px;overflow:auto';wrap.style.cssText='height:min(58dvh,460px);width:100%';angle.id='humanShellOrbit';angle.type='range';angle.min='0';angle.max='360';angle.value='0';angle.style.width='100%';mode.id='humanShellMode';mode.add(new Option('HUMAN SHELL V1','shell'));mode.add(new Option('기존 67본 검수형','rig'));close.textContent='닫기';bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap';bar.append(mode);for(const [v,l] of [[0,'정면'],[90,'우측'],[180,'후면'],[270,'좌측']]){const b=document.createElement('button');b.textContent=l;b.onclick=()=>{angle.value=String(v);dirty=true;};bar.append(b);}bar.append(close);d.append('HUMAN SHELL V1 · 1단계 외형',wrap,'360° 회전',angle,bar,info);document.body.append(d);let r,renderer,observer,grid,raf=0,done=false,dirty=true;
  const cleanup=()=>{if(done)return;done=true;cancelAnimationFrame(raf);observer?.disconnect();r?.dispose();grid?.geometry.dispose();grid?.material.dispose();renderer?.dispose();renderer?.forceContextLoss();document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',cleanup);d.remove();};function hide(){if(document.hidden)cleanup();}
  try{r=character();renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.25));wrap.append(renderer.domElement);const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.01,20);scene.background=new T.Color(0x243544);scene.add(new T.HemisphereLight(0xfff4e8,0x74859c,2));const sun=new T.DirectionalLight(0xfff2e6,2.2);sun.position.set(3,4,5);const fill=new T.DirectionalLight(0xbdd7ff,1);fill.position.set(-3,3,-2);scene.add(sun,fill);grid=new T.GridHelper(4,20,0x657687,0x435463);scene.add(grid,r.group);
   close.onclick=()=>d.close();mode.onchange=angle.oninput=()=>{dirty=true;};d.addEventListener('close',cleanup);d.addEventListener('cancel',cleanup);document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',cleanup);d.showModal();const resize=()=>{const w=Math.max(1,wrap.clientWidth),h=Math.max(1,wrap.clientHeight);renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;};observer=new ResizeObserver(resize);observer.observe(wrap);resize();
   function tick(){if(!canAccess()||!d.open){cleanup();return;}if(dirty){r.showRig(mode.value==='rig');const a=Number(angle.value)*Math.PI/180,dist=Math.max(3.4,3.4/Math.max(.75,camera.aspect));camera.position.set(Math.sin(a)*dist,1.26,Math.cos(a)*dist);camera.lookAt(0,.92,0);renderer.render(scene,camera);d.dataset.angle=angle.value;d.dataset.mode=mode.value;d.dataset.rendered='1';info.textContent='외형 1차 · 67본 위치 기준 · 스킨 연결 및 안무는 다음 단계';dirty=false;}raf=requestAnimationFrame(tick);}raf=requestAnimationFrame(tick);
  }catch(e){cleanup();throw e;}return {close:cleanup};
 }
 return {character,verify,preview};
}
