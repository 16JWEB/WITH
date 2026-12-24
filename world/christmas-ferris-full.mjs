// Full-size Winter Land wheel; promoted from the test layout.
/** Rotation sign is relative to the west-facing wheel face, not world Y. */
export function ferrisWheelPose(spec,t,i=0){
 const angle=-t*Math.PI*2/spec.seconds,phase=i*Math.PI/6+angle;
 return {angle,x:spec.r*Math.cos(phase),y:spec.hub+spec.r*Math.sin(phase),z:0};
}
/** Golden winter wheel: batched static geometry, twelve upright instanced cabins,
 * continuous physical light strips, additive joint-star shader, zero real-time lights. */
export function buildGoldenFerrisWheel(T,root,w,{compact=false}={}){
 const seg=compact?64:112,radial=compact?8:12,detail=compact?16:28;
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.42,...extra});
 const mats={
  frame:std(0xc49345,{metalness:.56,roughness:.30}),
  trim:std(0xf7cc79,{metalness:.36,roughness:.27}),
  enamel:std(0x87333c,{metalness:.15,roughness:.44}),
  ivory:std(0xffe3ac,{roughness:.46}),
  snow:std(0xeaf3fc,{roughness:.88}),
  glass:std(0xdcefff,{roughness:.15,metalness:.02,transparent:true,opacity:.13,depthWrite:false,side:T.DoubleSide}),
  light:new T.MeshBasicMaterial({color:0xffe5a8,toneMapped:false})
 };
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0);
 // Merge geometry once per material. All pieces are authored in their parent's local coordinates.
 function batch(){
  const bins={};
  function add(key,g,x=0,y=0,z=0,sx=1,sy=1,sz=1,q=null){
   dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.quaternion.identity();if(q)dummy.quaternion.copy(q);dummy.updateMatrix();
   g.applyMatrix4(dummy.matrix);const h=g.index?g.toNonIndexed():g;
   const p=h.getAttribute('position'),n=h.getAttribute('normal'),b=bins[key]||(bins[key]={p:[],n:[]});
   for(let i=0;i<p.count;i++){b.p.push(p.getX(i),p.getY(i),p.getZ(i));b.n.push(n.getX(i),n.getY(i),n.getZ(i));}
   if(h!==g)h.dispose();g.dispose();
  }
  function box(k,x,y,z,a,b,d){add(k,new T.BoxGeometry(1,1,1),x,y,z,a,b,d);}
  function sphere(k,x,y,z,a,b,d){add(k,new T.SphereGeometry(1,detail,compact?8:14),x,y,z,a,b,d);}
  function lathe(k,profile,x=0,y=0,z=0){add(k,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),detail),x,y,z);}
  function rod(k,a,b,r){const A=new T.Vector3(...a),B=new T.Vector3(...b),v=B.clone().sub(A),len=v.length();if(len<1e-5)return;const q=new T.Quaternion().setFromUnitVectors(up,v.normalize());A.add(B).multiplyScalar(.5);add(k,new T.CylinderGeometry(r,r,len,radial),A.x,A.y,A.z,1,1,1,q);}
  function ring(k,r,t,x=0,y=0,z=0,horizontal=false,segments=seg){const q=horizontal?new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2):null;add(k,new T.TorusGeometry(r,t,radial,segments),x,y,z,1,1,1,q);}
  function finish(parent,instances=0){return Object.entries(bins).map(([k,b])=>{
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));g.computeBoundingSphere();
   const m=instances?new T.InstancedMesh(g,mats[k],instances):new T.Mesh(g,mats[k]);m.name='Ferris · '+k;m.castShadow=false;m.receiveShadow=k!=='light';parent.add(m);
   if(instances){m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;}return m;
  });}
  return {add,box,sphere,lathe,rod,ring,finish};
 }
 // Shared welcome-chest light ribbon profile: three batches, including instanced cabins.
 const wheelRibbon=new T.ShaderMaterial({
  uniforms:{strength:{value:.55},tint:{value:new T.Color(0xffb840)}},
  vertexShader:`
   attribute vec3 tangentDir;attribute vec2 stripUV;varying vec2 vStrip;
   void main(){
    vec4 local=vec4(position,1.0);
    #ifdef USE_INSTANCING
     local=instanceMatrix*local;
    #endif
    vec4 p=modelViewMatrix*local;
    vec3 t=normalize(mat3(modelViewMatrix)*tangentDir),viewDir=normalize(-p.xyz);
    vec3 across=cross(t,viewDir);if(dot(across,across)<.00001)across=vec3(1.0,0.0,0.0);
    float s=length(modelViewMatrix[0].xyz);
    p.xyz+=normalize(across)*stripUV.x*stripUV.y*s+viewDir*.025*s;
    vStrip=stripUV;gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform float strength;uniform vec3 tint;varying vec2 vStrip;
   void main(){float x=abs(vStrip.x),halo=exp(-5.0*x*x)*(1.0-smoothstep(.62,1.0,x)),core=exp(-55.0*x*x);
    gl_FragColor=vec4(mix(tint,vec3(1.0,.90,.64),core*.38),strength*(.58*halo+.27*core));
    #include <colorspace_fragment>
   }`,transparent:true,depthWrite:false,depthTest:true,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false
 });
 function wheelGlowBatch(parent,curves,name,instances=0){
  const pos=[],dir=[],uv=[],indices=[];
  for(const {points,width,closed=false} of curves){
   const offset=pos.length/3,n=points.length;
   for(let i=0;i<n;i++){
    const p=points[i],a=points[i===0?(closed?n-2:0):i-1],b=points[i===n-1?(closed?1:n-1):i+1];
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dy,dz)||1;
    for(const side of [-1,1]){pos.push(...p);dir.push(dx/l,dy/l,dz/l);uv.push(side,width);}
    if(i<n-1){const k=offset+i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
   }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('tangentDir',new T.Float32BufferAttribute(dir,3));g.setAttribute('stripUV',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeBoundingSphere();if(g.boundingSphere)g.boundingSphere.radius+=.6;
  const mesh=instances?new T.InstancedMesh(g,wheelRibbon,instances):new T.Mesh(g,wheelRibbon);if(instances){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;}mesh.name=name;mesh.receiveShadow=false;mesh.castShadow=false;parent.add(mesh);return mesh;
 }


 function wheelGlowRing(r,y,z,width,horizontal=false,n=seg){return {closed:true,width,points:Array.from({length:n+1},(_,i)=>{const a=i/n*Math.PI*2;return horizontal?[r*Math.cos(a),y,z+r*Math.sin(a)]:[r*Math.cos(a),y+r*Math.sin(a),z];})};}
 const standCurves=[],rotorCurves=[],cabCurves=[];
 const R=w.r,H=w.hub,stand=batch();
 // Sculpted double A-frame with layered plinths, gold edges and luminous front ribs.
 for(const side of [-1,1])for(const foot of [-1,1]){
  const x=foot*10.7,z=side===1?.65:-3.2,top=[0,H,side===1?.75:-1.05],base=[x,.65,z];
  stand.box('frame',x,.31,z,1.75,.62,1.65);stand.box('trim',x,.66,z,1.46,.13,1.38);
  stand.rod('enamel',base,top,.46);stand.rod('frame',[x-.27,.7,z],[ -.18,H-.12,top[2]],.12);
  stand.rod('trim',[x+.27,.7,z],[.18,H-.12,top[2]],.12);
  for(const offset of [-.24,.24]){const a=[x+offset,.83,z+side*.39],b=[offset*.45,H-.3,top[2]+side*.39];stand.rod('light',a,b,.055);standCurves.push({points:[a,b],width:.24});}
 }
 stand.rod('frame',[0,H,-3.6],[0,H,1.0],.53);
 for(const side of [-1,1]){
  const z=side===1?.95:-3.35;
  stand.sphere('trim',0,H,z,.85,.85,.32);
  stand.ring('light',.61,.045,0,H,z+side*.25);
  standCurves.push(wheelGlowRing(.61,H,z+side*.25,.19,false,detail));
  stand.rod('frame',[-8.3,5,z],[8.3,5,z],.16);
 }
 const standMeshes=stand.finish(root);wheelGlowBatch(root,standCurves,'Ferris · fixed support golden ribbons');
 const rotor=new T.Group();rotor.name='Golden truss rotor';rotor.position.y=H;root.add(rotor);
 const frame=batch(),stars=[];
 const point=(r,a,z)=>[r*Math.cos(a),r*Math.sin(a),z];
 // Two full circular frames and two inner decorative rings, linked by a structural truss.
 for(const side of [-1,1]){
  const z=side*.88,face=side*1.11;
  for(const [r,t] of [[R,.165],[R-.72,.10],[R*.64,.105],[R*.31,.075]]){
   frame.ring('frame',r,t,0,0,z);
   frame.ring('light',r,.095,0,0,face);
   rotorCurves.push(wheelGlowRing(r,0,face,r===R?.33:.21));
  }
  frame.ring('trim',R-.36,.065,0,0,z);
  frame.ring('trim',1.16,.16,0,0,z);
  frame.ring('light',.96,.06,0,0,side*1.19);rotorCurves.push(wheelGlowRing(.96,0,side*1.19,.20,false,detail));
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6,b=a+Math.PI/12;
   frame.rod('frame',point(1.05,a,z),point(R,a,z),.115);
   frame.rod('light',point(1.15,a,face),point(R-.12,a,face),.080);
   rotorCurves.push({points:[point(1.15,a,face),point(R-.12,a,face)],width:.22});
   frame.rod('trim',point(R*.31,b,z),point(R*.64,a,z),.055);
   frame.rod('trim',point(R*.64,b,z),point(R-.72,a,z),.055);
   for(const rr of [R,R*.64,R*.31]){
    const [x,y]=point(rr,a,z);frame.sphere('trim',x,y,z,.22,.22,.15);
    stars.push([x,y,face+side*.09,rr===R?1.15:rr===R*.64?.83:.60,i*.73+rr+side]);
   }
   if(side===1){
    frame.rod('frame',point(R,a,-.88),point(R,a,.88),.13);
    frame.rod('frame',point(R-.72,a,-.88),point(R,a+Math.PI/12,.88),.065);
   }
  }
 }
 frame.sphere('trim',0,0,0,.89,.89,1.25);
 for(const side of [-1,1]){stars.push([0,0,side*1.34,2.05,0]);frame.ring('light',.53,.062,0,0,side*1.25);}
 const rotorMeshes=frame.finish(rotor);wheelGlowBatch(rotor,rotorCurves,'Ferris · rotating golden rings and spokes');
 // Rounded enclosed gondola: domed cap, sculpted lower shell, amber panoramic windows,
 // fine mullions, beaded bands and continuous luminous rims. Shared geometry for all 12.
 const cab=batch();
 // Full-size cabin: widened floor, tall panoramic windows, curved canopy and open doorway.
 cab.rod('frame',[0,0,-w.cabinOffset],[0,0,0],.18);
 cab.rod('frame',[0,0,0],[0,-.48,0],.18);
 cab.rod('trim',[-.64,-.23,0],[.64,-.23,0],.11);
 cab.lathe('trim',[[2.04,-1.15],[1.98,-.93],[1.75,-.66],[1.27,-.46],[.65,-.37],[0,-.35]]);
 cab.lathe('snow',[[1.81,-.66],[1.55,-.54],[1.04,-.38],[.58,-.29],[0,-.27]]);
 cab.lathe('enamel',[[0,-5.8],[.8,-5.77],[1.5,-5.56],[1.87,-5.35],[2.01,-5.15]]);
 cab.lathe('ivory',[[0,-5.24],[1.82,-5.24],[1.82,-5.15],[0,-5.15]]);
 // Panoramic lounge: four sculpted corner posts instead of a cage of vertical bars.
 // Cylinder angles are measured from local +Z, the west-facing boarding door.
 const door=Math.PI/4,arc=Math.PI*2-door*2;
 cab.add('glass',new T.CylinderGeometry(1.94,1.98,2.82,compact?24:48,1,true,door,arc),0,-2.62,0);
 cab.add('ivory',new T.CylinderGeometry(1.98,2.01,1.12,compact?24:48,1,true,door,arc),0,-4.59,0);
 cab.add('enamel',new T.CylinderGeometry(2.005,2.025,.36,compact?24:48,1,true,door,arc),0,-4.87,0);
 for(const [y,r] of [[-1.15,2.04],[-5.15,2.01],[-5.46,1.78]]){
  cab.ring('trim',r,.075,0,y,0,true,detail);
  cab.ring('light',r,.075,0,y-.065,0,true,detail);
 }
 for(const theta of [door,Math.PI*.75,Math.PI*1.25,Math.PI*1.75]){
  const x=Math.sin(theta),z=Math.cos(theta);
  cab.rod('trim',[1.96*x,-5.13,1.96*z],[1.98*x,-1.18,1.98*z],.085);
  cab.sphere('trim',1.98*x,-1.20,1.98*z,.16,.20,.16);
  cab.sphere('trim',1.96*x,-4.05,1.96*z,.13,.14,.13);
 }
 // Warm upholstered bench with rounded edges and gold details.
 cab.box('enamel',0,-4.47,-.93,2.65,.22,1.2);
 cab.sphere('enamel',0,-4.42,-.90,1.32,.16,.57);
 cab.box('trim',0,-4.64,-.93,2.65,.12,1.2);
 cab.box('enamel',0,-3.89,-1.46,2.65,.94,.18);
 cab.sphere('enamel',0,-3.89,-1.37,1.31,.49,.17);
 for(const x of [-1.24,1.24]){cab.box('trim',x,-4.17,-.93,.12,.49,.98);cab.sphere('ivory',x,-3.93,-.93,.12,.10,.49);}
 cab.sphere('trim',0,-5.76,0,.45,.07,.45);
 for(const [y,r] of [[-1.215,2.04],[-5.215,2.01],[-5.525,1.78]])cabCurves.push(wheelGlowRing(r,y,0,.19,true,detail));
 const cabinMeshes=cab.finish(root,12),matrix=new T.Matrix4();
 cabinMeshes.push(wheelGlowBatch(root,cabCurves,'Ferris · instanced cabin golden rims',12));
 // Procedural golden star flares. Single draw, no texture assets or bloom render pass.
 // The dynamic cabin matrices have a known analytic swept volume. Give every
 // batch a conservative fixed local-space bound instead of submitting all
 // cabins when the entire wheel is outside the camera. Geometry and time stay exact.
 for(const m of cabinMeshes){
  const g=m.geometry.boundingSphere,scale=w.cabinWidthScale??1;
  m.boundingSphere=new T.Sphere(new T.Vector3(g.center.x*scale,w.hub+g.center.y,w.cabinOffset+g.center.z),w.r+g.radius*Math.max(1,scale)+1.0);
  m.frustumCulled=true;
 }
 const selected=compact?stars.filter((p,i)=>i%2===0||p[3]>1.5):stars;
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(selected.flatMap(p=>p.slice(0,3)),3));
 geometry.setAttribute('spark',new T.Float32BufferAttribute(selected.flatMap(p=>p.slice(3)),2));geometry.computeBoundingSphere();
 const uniforms={clock:{value:0},night:{value:0},pixelScale:{value:compact?230:360}};
 const glow=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`
  attribute vec2 spark;uniform float clock,night,pixelScale;varying float vGlow;
  void main(){vec4 p=modelViewMatrix*vec4(position,1.);float d=max(1.,-p.z);
   float tw=.78+.22*sin(clock*1.9+spark.y);vGlow=tw*mix(.76,1.22,night)*(1.-.70*smoothstep(195.,310.,d));
   gl_PointSize=clamp(pixelScale*spark.x/d,4.5,${compact?'22.':'34.'});gl_Position=projectionMatrix*p;}
 `,
 fragmentShader:`
  varying float vGlow;
  void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
   float halo=exp(-r*r*9.)*.55;float core=exp(-r*r*65.);
   float rays=(exp(-abs(p.x)*30.)*exp(-abs(p.y)*4.)+exp(-abs(p.y)*30.)*exp(-abs(p.x)*4.))*.62;
   float a=(halo+core+rays)*(1.-smoothstep(.76,1.,r))*vGlow;
   if(a<.008)discard;gl_FragColor=vec4(mix(vec3(1.,.55,.12),vec3(1.,.96,.76),clamp(core+rays,0.,1.)),a);}
 `});
 const flares=new T.Points(geometry,glow);flares.name='Golden star joints';rotor.add(flares);
 // Per-frame: one rotor angle, 12 translation matrices reused across instanced materials.
 let last=-Infinity,lastNight=null;
 function update(t,night,force=false){
  if(!Number.isFinite(t))return;
  const pose=ferrisWheelPose(w,t);rotor.rotation.z=pose.angle;
  if(t!==last&&(force||t<last||t-last>=(compact?1/30:1/60)||last===-Infinity)){
   last=t;for(let i=0;i<12;i++){const p=ferrisWheelPose(w,t,i);matrix.makeScale(w.cabinWidthScale??1,1,1);matrix.setPosition(p.x,p.y,w.cabinOffset);for(const mesh of cabinMeshes)mesh.setMatrixAt(i,matrix);}
   for(const mesh of cabinMeshes)mesh.instanceMatrix.needsUpdate=true;
  }
  uniforms.clock.value=t;
  if(night!==lastNight){lastNight=night;uniforms.night.value=night?1:0;wheelRibbon.uniforms.strength.value=night?.94:.55;mats.light.color.setHex(night?0xfff2ce:0xffe2a1);mats.glass.opacity=night?.17:.13;}
 }
 update(0,false);
 return {update,rotor,cabinMeshes,stats:{staticBatches:standMeshes.length+rotorMeshes.length+2,cabinBatches:cabinMeshes.length,stars:selected.length,cabins:12,lights:0,compact}};
}


export function winterCabinView(p,yaw,pitch,distance){
 const cx=p.x-.53,cz=p.z;
 // Keep a stable viewpoint inside the cabin, away from the passenger.
 const r=1.32+Math.max(0,Math.min(1,(distance-.25)/.60))*.14;
 const x=cx-r,y=p.y+1.77,z=cz+.22;
 // Drag controls direction independently of eye position: all 360 degrees are available.
 const cp=Math.cos(pitch),dx=-Math.sin(yaw)*cp,dy=-Math.sin(pitch),dz=-Math.cos(yaw)*cp;
 return {x,y,z,target:{x:x+8*dx,y:y+8*dy,z:z+8*dz}};
}
