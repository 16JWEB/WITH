// Environment graphics only. No movement, character, or map coordinate changes.
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function texture(T,kind,rx,ry=rx){
 const n=128,rand=rng(673),data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*6.283,v=y/n*6.283,b=kind==='wood'?Math.sin(u*3+Math.sin(v*2)*.85)*.08:Math.sin(u*3+v*2)*.025+Math.cos(v*5-u*2)*.022;
 const q=Math.max(0,Math.min(255,Math.round(232+b*255+(rand()-.5)*24))),i=(y*n+x)*4;data.set([q,q,q,255],i);}
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(rx,ry);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
}
export function cottageLayout(plots,winter=true){return plots.filter(p=>p.id==='east-north'||winter&&p.id==='east-south').map(p=>({x:p.x,z:p.z,id:p.id,r:5.15,h:6.1,...(p.facingZ===-1?{facingZ:-1}:{})}));}
function cottageFestiveLayout(){
 const snow=[],bulbs=[],leaves=[],berries=[],bows=[],pine=[],gold=[];
 const slope=1.85/3.1;
 for(const face of [-1,1]){
  for(let i=0;i<=24;i++){const x=-3.38+i*6.76/24,y=5.65-Math.abs(x)*slope;
   snow.push([x,y+.045+.035*Math.sin(i*2.2),face*3.15,.25+.035*Math.cos(i*1.7),.14+.04*Math.sin(i*2.1)**2,.21]);
   if(i%2===0)bulbs.push([x,y-.22,face*3.19,.076,.10,.076]);
  }
 }
 for(const side of [-1,1])for(let i=0;i<13;i++){
  const z=-2.95+i*5.9/12;bulbs.push([side*3.43,3.50,z,.085,.11,.085]);
  snow.push([side*3.43,3.76,z,.23,.18+.05*Math.sin(i*1.8)**2,.34]);
 }
 // Festive wreaths and evergreen window boxes, all attached to the facade.
 for(const [x,y,z,r] of [[0,1.25,2.91,.30],[0,4.91,2.74,.35]]){
  for(let i=0;i<16;i++){const a=i*Math.PI*2/16;leaves.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z,.12,.10,.075,a]);
   if(i%3===0)berries.push([x+Math.cos(a)*r,y+Math.sin(a)*r,z+.065,.047,.047,.047]);}
  for(const side of [-1,1])bows.push([x+side*.075,y+r*.92,z+.085,.10,.057,.055,-side*.45]);
  berries.push([x,y+r*.92,z+.10,.052,.052,.045]);
 }
 for(const x of [-1.95,1.95])for(let i=0;i<9;i++){
  const dx=(i-4)*.135;pine.push([x+dx,1.43+.045*Math.sin(i*2.2),2.91,.12,.10,.13]);
  if(i%3===0)berries.push([x+dx,1.49,3.01,.047,.047,.047]);
 }
 return {snow,bulbs,leaves,berries,bows,pine,gold};
}
function addCottageFestive(T,group,std,glowMap,orb){
 const d=cottageFestiveLayout(),dummy=new T.Object3D();
 function instances(name,geo,mat,parts){
  const mesh=new T.InstancedMesh(geo,mat,parts.length);mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=true;
  parts.forEach(([x,y,z,sx,sy,sz,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,rz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
 }
 instances('Rounded snowy eaves',orb,std(0xf5f8ff),d.snow);
 instances('Warm eave lights',orb,new T.MeshBasicMaterial({color:0xffdca2,toneMapped:false}),d.bulbs);
 const greens=std(0x284f36,{roughness:.93}),red=std(0xb62e37,{roughness:.62});
 instances('Evergreen wreaths and window sprigs',orb,greens,[...d.leaves,...d.pine]);
 instances('Holly berries and ribbons',orb,red,[...d.berries,...d.bows]);
 const gp=[];for(const [x,y,z] of d.bulbs)gp.push(x,y,z);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(gp,3));
 const halo=new T.Points(geo,new T.PointsMaterial({map:glowMap,color:0xffc477,size:.88,transparent:true,opacity:.88,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));halo.name='Soft warm fairy light halos';group.add(halo);
}
function cottageDetails(T,scene,layout,existing,compact,winter=true,replaceCottage=null){
 const root=new T.Group();root.name=winter?'Snowy timber cottages and rink lights':'Meadow game cottage';const obstacles=[];
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.86,...extra}),wood=texture(T,'wood',3,1);
 const mats={wall:std(0xb78457,{map:wood}),beam:std(0x70442b,{map:wood}),roof:std(winter?0x684334:0x59765b,{map:wood}),snow:std(0xf4f8ff),stone:std(winter?0x8e97a4:0xaaa394),glass:std(winter?0xffd79c:0xffe5b8,{emissive:0xffb15a,emissiveIntensity:winter?1.25:.35,roughness:.45}),door:std(winter?0x6e3733:0x76533a),metal:std(0x3c4856)};
 const box=new T.BoxGeometry(1,1,1),dummy=new T.Object3D();
 let gableGeometry=null,archGeometry=null,festiveOrb=null;
 function batch(group,items){for(const [key,parts] of Object.entries(items)){if(!parts.length)continue;const mesh=new T.InstancedMesh(box,mats[key],parts.length);mesh.castShadow=key!=='glass';mesh.receiveShadow=true;parts.forEach(([x,y,z,sx,sy,sz,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,rz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}}
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,207,133,.30)');g.addColorStop(.35,'rgba(255,194,111,.15)');g.addColorStop(1,'rgba(255,180,90,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const glowMap=new T.CanvasTexture(cv);glowMap.colorSpace=T.SRGBColorSpace;const glowMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,toneMapped:false});const poolGeo=new T.PlaneGeometry(1,1);
 function pool(x,z,w,d){const m=new T.Mesh(poolGeo,glowMat);m.rotation.x=-Math.PI/2;m.position.set(x,.045,z);m.scale.set(w,d,1);root.add(m);}
 for(const [index,p] of cottageLayout(layout.plots,winter).entries()){
  const replacement=replaceCottage?.(p);if(replacement){root.add(replacement.root);obstacles.push(...replacement.obstacles);continue;}
  const group=new T.Group();group.name='Timber cottage '+p.id;group.position.set(p.x,0,p.z);const face=p.facingZ??1;if(face<0)group.rotation.y=Math.PI;root.add(group);
  const items=Object.fromEntries(Object.keys(mats).map(k=>[k,[]]));const put=(k,...a)=>{if(k!=='snow'||winter)items[k].push(a);};
  put('stone',0,.20,0,6.8,.4,5.8);put('wall',0,1.95,0,6.2,3.3,5.2);
  const gable=new T.Shape();gable.moveTo(-3.1,0);gable.lineTo(3.1,0);gable.lineTo(0,1.85);gable.closePath();
  if(!gableGeometry){gableGeometry=new T.ExtrudeGeometry(gable,{depth:5.2,bevelEnabled:false});gableGeometry.translate(0,3.6,-2.6);}const wall=new T.Mesh(gableGeometry,mats.wall);wall.castShadow=true;wall.receiveShadow=true;group.add(wall);
  const ang=Math.atan2(1.85,3.1),span=4.1;
  for(const side of [-1,1]){put('roof',side*1.64,4.62,0,span,.20,6.25,-side*ang);put('snow',side*1.64,4.79,0,span+.14,.32,6.35,-side*ang);put('beam',side*3.06,1.95,0,.20,3.4,5.25);put('beam',side*3.08,1.92,2.66,.22,3.4,.18);}
  put('snow',0,5.71,0,.48,.30,6.38);put('beam',0,3.56,2.65,6.35,.20,.19);
  for(let i=0;i<10;i++)for(const side of [-1,1])put('beam',0,.48+i*.30,side*2.61,6.2,.038,.035);
  function windowFront(x,y,z,side=1){put('glass',x,y,z,1.10,1.18,.07);for(const dx of [-.62,.62,0])put('beam',x+dx,y,z+side*.055,.11,1.34,.11);for(const dy of [-.64,.64,0])put('beam',x,y+dy,z+side*.055,1.35,.105,.11);put('snow',x,y-.72,z+side*.07,1.42,.10,.27);}
  for(const x of [-1.95,1.95])windowFront(x,2.10,2.68);windowFront(0,4.12,2.68);if(face<0)for(const x of [-1.95,1.95])windowFront(x,2.10,-2.68,-1);
  for(const side of [-1,1]){put('glass',side*3.15,2.08,0,.07,1.22,1.40);for(const z of [-.75,0,.75])put('beam',side*3.20,2.08,z,.12,1.35,.10);for(const y of [1.42,2.08,2.74])put('beam',side*3.20,y,0,.12,.10,1.56);}
  put('door',0,1.22,2.69,1.34,2.12,.12);for(const x of [-.75,.75])put('beam',x,1.28,2.78,.15,2.22,.18);put('beam',0,2.42,2.78,1.65,.18,.18);put('metal',.45,1.10,2.80,.11,.11,.08);
  put('stone',0,.15,3.10,2.20,.30,.88);put('snow',0,.32,3.12,2.22,.08,.88);
  put('stone',index?1.8:-1.8,5.0,-1.1,.70,1.8,.70);put('snow',index?1.8:-1.8,5.96,-1.1,.86,.18,.86);
  // Arched front-door glass and matching warm timber mullions.
  const arch=new T.Shape();arch.moveTo(-.32,0);arch.lineTo(.32,0);arch.lineTo(.32,.20);arch.absarc(0,.20,.32,0,Math.PI,false);arch.lineTo(-.32,0);
  archGeometry??=new T.ExtrudeGeometry(arch,{depth:.035,bevelEnabled:false,curveSegments:12});const aw=new T.Mesh(archGeometry,mats.glass);aw.position.set(0,1.63,2.77);group.add(aw);
  put('beam',0,1.88,2.82,.046,.52,.045);put('beam',0,1.83,2.82,.67,.046,.045);
  // Decorative gable beams, warm shutters and window boxes.
  for(const side of [-1,1]){
   put('beam',side*1.55,4.53,2.72,3.65,.15,.18,-side*ang);
   put('beam',side*3.28,1.95,0,.12,3.12,5.22);
   for(const x of [-1.95,1.95]){
    put('beam',x+side*.87,2.08,2.69,.27,1.16,.14);
    put('beam',x+side*.87,2.08,2.78,.28,.09,.045);
   }
  }
  for(const x of [-1.95,1.95]){
   put('beam',x,1.38,2.85,1.34,.22,.34);
   put('snow',x,1.49,2.87,1.30,.10,.33);
  }
  // Two amber wall sconces flank the existing entry without touching its trigger.
  for(const x of [-1.04,1.04]){
   put('metal',x,2.08,2.76,.13,.12,.23);
   put('glass',x,2.03,2.94,.19,.29,.18);
   put('metal',x,2.23,2.94,.25,.07,.24);put('metal',x,1.86,2.94,.23,.07,.22);
  }
  // Plain timber trim and green roof in the meadow; no snow, wreaths, ribbons or festive light pools.
  if(!winter)put('roof',0,5.59,0,.34,.18,6.25);
  batch(group,items);if(winter){festiveOrb??=new T.SphereGeometry(1,compact?8:12,compact?6:8);addCottageFestive(T,group,std,glowMap,festiveOrb);pool(p.x,p.z+face*3.8,6.2,4.4);}
  // Cover the rectangular footprint with overlapping circles, allowing a closer door approach.
  for(const dx of [-2.65,-1.325,0,1.325,2.65])for(const dz of [-2.1,-.7,.7,2.1]){
   const cameraSpheres=dx===0&&dz===.7?[{x:p.x,y:1.7,z:p.z,r:4.15},{x:p.x,y:4.1,z:p.z,r:3.6}]:[];
   // The canal home had a sphere that extended about 1.5 m ahead of its actual facade.
   // Use a camera-only wall profile here; preserve the existing walking footprint.
   const cameraProxy=winter&&p.id==='east-south'&&dx===0&&dz===.7
    ?{cameraRadius:4.8,cameraBoxes:[{x:p.x,z:p.z,w:6.65,d:5.65,bottom:0,top:3.65},{x:p.x,z:p.z,w:3.6,d:6.25,bottom:3.65,top:5.45}]}
    :{cameraSpheres};
   obstacles.push({x:p.x+face*dx,z:p.z+face*dz,r:1.12,h:p.h,...cameraProxy});
  }
 }
 // Road lanterns are now built exclusively by christmas.js.
 const snow=winter?scene.getObjectByName('Snow terrain'):null;if(snow?.material?.map){snow.material.bumpMap=snow.material.map;snow.material.bumpScale=.032;snow.material.needsUpdate=true;}
 return {root,obstacles,update(){}};
}
export function meadowGrassAllowed(x,z,layout,obstacles){
 if(layout.gardenClear?.(x,z))return false;
 if(Math.abs(x)>layout.limit-.6||Math.abs(z)>layout.limit-.6)return false;
 if(Math.abs(x)<2.75&&Math.abs(z)<20.1||Math.abs(z)<1.95&&Math.abs(x)<14.6||Math.hypot(x,z)<3.85)return false;
 if(layout.roads.some(p=>Math.abs(x-p.x)<p.w/2+.42&&Math.abs(z-p.z)<p.d/2+.42))return false;
 if(layout.plots.some(p=>p.id!=='windmill-hill'&&!(p.id==='lake-reserve'&&layout.lakeClear)&&Math.abs(x-p.x)<p.half+.15&&Math.abs(z-p.z)<p.half+.15))return false;
 return !obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.45);
}
function meadowDetails(T,scene,layout,obstacles,compact){
 const root=new T.Group();root.name='Meadow · wind-swept grass';const rand=rng(67317),chunks=[],size=12,vertices=[],colors=[],idx=[];
 const ground=scene.getObjectByName('Meadow park')?.children.find(o=>o.isMesh&&o.geometry?.parameters?.width===340&&o.geometry?.parameters?.height===340);
 if(ground){if(layout.heightAt){const n=128,rand=rng(87131),data=new Uint8Array(n*n*4);for(let i=0;i<n*n;i++){const q=Math.round(235+(rand()-.5)*25);data.set([q,q,q,255],i*4);}const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(42,42);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=compact?2:4;tex.needsUpdate=true;ground.material.map=tex;ground.material.bumpMap=compact?null:tex;ground.material.bumpScale=.008;}else{ground.material.map=texture(T,'grass',170,170);ground.material.bumpMap=ground.material.map;ground.material.bumpScale=.025;}ground.material.needsUpdate=true;}
 for(let b=0;b<3;b++){const a=b*2.094,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux,k=vertices.length/3;
  for(const [l,y,width] of [[0,0,.10],[.10,.45,.075],[.25,.80,.035],[.38,1,0]])for(const side of [-1,1]){vertices.push(ux*l+vx*width*side,y,uz*l+vz*width*side);const shade=.58+y*.42;colors.push(shade,shade,shade);}
  for(let j=0;j<3;j++){const i=k+j*2;idx.push(i,i+1,i+2,i+1,i+3,i+2);}
 }
 // Distant grass keeps all three blades and every original tuft, with fewer bend subdivisions.
 const distantVertices=[],distantColors=[],distantIndices=[];
 for(let b=0;b<3;b++){
  const a=b*2.094,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux,k=distantVertices.length/3;
  for(const [l,y,width] of [[0,0,.10],[.16,.55,.065],[.38,1,0]])for(const side of [-1,1]){distantVertices.push(ux*l+vx*width*side,y,uz*l+vz*width*side);const shade=.58+y*.42;distantColors.push(shade,shade,shade);}
  for(let j=0;j<2;j++){const i=k+j*2;distantIndices.push(i,i+1,i+2,i+1,i+3,i+2);}
 }
 const distantGeo=new T.BufferGeometry();distantGeo.setAttribute('position',new T.Float32BufferAttribute(distantVertices,3));distantGeo.setAttribute('color',new T.Float32BufferAttribute(distantColors,3));distantGeo.setIndex(distantIndices);distantGeo.computeVertexNormals();
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
 const wind={value:0},material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,roughness:.94});
 material.onBeforeCompile=shader=>{shader.uniforms.meadowWindTime=wind;shader.vertexShader='uniform float meadowWindTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 #ifdef USE_INSTANCING
 vec2 meadowP=instanceMatrix[3].xz;
 float breeze=sin(meadowWindTime*1.8+meadowP.x*.37+meadowP.y*.21)*.17+sin(meadowWindTime*2.7+meadowP.y*.7)*.05;
 transformed.x+=breeze*position.y*position.y;
 transformed.z+=breeze*.46*position.y*position.y;
 #endif`);};material.customProgramCacheKey=()=> 'with-grass-wind-v1';
 const dummy=new T.Object3D(),palette=[0x678f4d,0x7ca65a,0x8cb565,0x9cbf71,0x59864c].map(x=>new T.Color(x));
 const step=compact?1.05:.70,lim=layout.limit;
 // The hill preview is large: index expanded obstacle bounds once for exact local grass clearance.
 const cells=layout.heightAt?new Map():null,cellSize=6,cellKey=(x,z)=>Math.floor(x/cellSize)+':'+Math.floor(z/cellSize);
 if(cells)for(const o of obstacles){const r=o.r+.45;for(let ix=Math.floor((o.x-r)/cellSize);ix<=Math.floor((o.x+r)/cellSize);ix++)for(let iz=Math.floor((o.z-r)/cellSize);iz<=Math.floor((o.z+r)/cellSize);iz++){const key=ix+':'+iz;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push(o);}}
 const localObstacles=(x,z)=>cells?(cells.get(cellKey(x,z))??[]):obstacles;
 for(let cx=-lim;cx<lim;cx+=size)for(let cz=-lim;cz<lim;cz+=size){
  const points=[];for(let x=cx+.25;x<Math.min(cx+size,lim);x+=step)for(let z=cz+.25;z<Math.min(cz+size,lim);z+=step){
   const xx=x+(rand()-.5)*step*.82,zz=z+(rand()-.5)*step*.82;
   if(rand()<.78&&meadowGrassAllowed(xx,zz,layout,localObstacles(xx,zz)))points.push([xx,zz,.15+rand()*.26,.65+rand()*.65,rndAngle(),Math.floor(rand()*palette.length)]);
  }
  function rndAngle(){return rand()*6.283;}
  if(!points.length)continue;const mesh=new T.InstancedMesh(geo,material,points.length);mesh.receiveShadow=true;mesh.castShadow=false;
  points.forEach(([x,z,h,w,a,c],i)=>{dummy.position.set(x,(layout.heightAt?.(x,z)??0)+.005,z);dummy.scale.set(w*.40,h,w*.40);dummy.rotation.set(0,a,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,palette[c]);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.visible=false;root.add(mesh);chunks.push({mesh,x:cx+size/2,z:cz+size/2});
 }
 return {root,obstacles:[],update(camera,t){wind.value=t;const scenic=!!camera.userData?.withScenicView,zoom=Math.tan((camera.fov||54)*Math.PI/360)/Math.tan(54*Math.PI/360),near=compact?27:43,max=scenic?(compact?90:125):(compact?60:85);for(const c of chunks){const dx=camera.position.x-c.x,dz=camera.position.z-c.z,d=Math.hypot(dx,dz),r=max+(c.mesh.visible?2:-2),visible=d<r;if(c.mesh.visible!==visible)c.mesh.visible=visible;if(visible){const wanted=d*zoom<near+(c.mesh.geometry===geo?2:-2)?geo:distantGeo;if(c.mesh.geometry!==wanted)c.mesh.geometry=wanted;}}}};
}
// Single-pass static environment approximation. No Reflector, render targets, camera
// duplication, environment capture, extra meshes or per-frame JS work.
export function applyLightweightIce(T,scene){
 const ice=scene.getObjectByName('Ice surface');if(!ice?.material)return false;
 const material=ice.material;
 // Preserve the original baked ice color and skate scratches. Remove per-pixel bump
 // sampling as well: the existing texture and ordinary PBR highlights supply detail.
 material.bumpMap=null;material.bumpScale=0;material.roughness=.31;material.metalness=.025;
 const atmosphere=material.userData.withIceAtmosphere={upper:{value:new T.Color(0x879fc5)},lower:{value:new T.Color(0xc5d7e8)}};
 const previous=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  if(typeof previous==='function')previous.call(this,shader,renderer);
  const marker='#include <opaque_fragment>';
  if(!shader.fragmentShader.includes(marker))return;
  shader.uniforms.withIceUpper=atmosphere.upper;shader.uniforms.withIceLower=atmosphere.lower;
  shader.fragmentShader='uniform vec3 withIceUpper; uniform vec3 withIceLower;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace(marker,`
  // Static reflected sky gradient evaluated from the existing PBR view normal.
  // Transform the reflected view-space direction to world space, without a texture lookup.
  vec3 withIceV = normalize(vViewPosition);
  vec3 withIceR = reflect(-withIceV, normal);
  vec3 withIceWorldR = vec3(dot(viewMatrix[0].xyz, withIceR),dot(viewMatrix[1].xyz, withIceR),dot(viewMatrix[2].xyz, withIceR));
  float withIceHeight = clamp(withIceWorldR.y,0.0,1.0);
  vec3 withIceSky = mix(withIceLower,withIceUpper,withIceHeight);
  // Broad warm horizon highlight, fixed to the environment rather than the camera.
  float withIceWarm = max(0.0,dot(withIceWorldR,vec3(-0.69,0.18,0.70)));
  withIceWarm *= withIceWarm;
  withIceSky += vec3(0.13,0.07,0.025)*withIceWarm*(1.0-withIceHeight);
  float withIceF = 1.0-clamp(dot(normal,withIceV),0.0,1.0);
  withIceF *= withIceF;
  // A restrained grazing-angle sheen keeps scratches and existing shadows visible.
  outgoingLight = mix(outgoingLight, withIceSky, 0.045+0.18*withIceF);
  `+marker);
 };
 material.customProgramCacheKey=()=> 'with-ice-static-sky-v2';
 material.needsUpdate=true;return true;
}
export async function upgradeScenery(T,scene,layout,obstacles,winter,compact,replaceCottage=null){
 const cottages=cottageDetails(T,scene,layout,obstacles,compact,winter,replaceCottage);
 if(winter){scene.add(cottages.root);applyLightweightIce(T,scene);return cottages;}
 const details=meadowDetails(T,scene,layout,[...obstacles,...cottages.obstacles],compact);
 details.root.add(cottages.root);details.obstacles.push(...cottages.obstacles);scene.add(details.root);return details;
}
