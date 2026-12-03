// Environment graphics only. No movement, character, or map coordinate changes.
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function texture(T,kind,rx,ry=rx){
 const n=128,rand=rng(673),data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){const u=x/n*6.283,v=y/n*6.283,b=kind==='wood'?Math.sin(u*3+Math.sin(v*2)*.85)*.08:Math.sin(u*3+v*2)*.025+Math.cos(v*5-u*2)*.022;
 const q=Math.max(0,Math.min(255,Math.round(232+b*255+(rand()-.5)*24))),i=(y*n+x)*4;data.set([q,q,q,255],i);}
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(rx,ry);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=4;tex.needsUpdate=true;return tex;
}
export function cottageLayout(plots){return plots.filter(p=>p.id==='east-north'||p.id==='east-south').map(p=>({x:p.x,z:p.z,id:p.id,r:5.15,h:6.1}));}
function winterDetails(T,scene,layout,existing){
 const root=new T.Group();root.name='Snowy timber cottages and rink lights';const obstacles=[];
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.86,...extra}),wood=texture(T,'wood',3,1);
 const mats={wall:std(0xb77b50,{map:wood}),beam:std(0x694632,{map:wood}),roof:std(0x3b535f),snow:std(0xf4f8ff),stone:std(0x8e97a4),glass:std(0xffd79c,{emissive:0xffb15a,emissiveIntensity:1.6,roughness:.45}),door:std(0x6e3733),metal:std(0x3c4856)};
 const box=new T.BoxGeometry(1,1,1),dummy=new T.Object3D();
 function batch(group,items){for(const [key,parts] of Object.entries(items)){if(!parts.length)continue;const mesh=new T.InstancedMesh(box,mats[key],parts.length);mesh.castShadow=key!=='glass';mesh.receiveShadow=true;parts.forEach(([x,y,z,sx,sy,sz,rz=0],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,rz);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);}}
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,207,133,.30)');g.addColorStop(.35,'rgba(255,194,111,.15)');g.addColorStop(1,'rgba(255,180,90,0)');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const glowMap=new T.CanvasTexture(cv);glowMap.colorSpace=T.SRGBColorSpace;const glowMat=new T.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,toneMapped:false});const poolGeo=new T.PlaneGeometry(1,1);
 function pool(x,z,w,d){const m=new T.Mesh(poolGeo,glowMat);m.rotation.x=-Math.PI/2;m.position.set(x,.045,z);m.scale.set(w,d,1);root.add(m);}
 for(const [index,p] of cottageLayout(layout.plots).entries()){
  const group=new T.Group();group.name='Timber cottage '+p.id;group.position.set(p.x,0,p.z);root.add(group);
  const items=Object.fromEntries(Object.keys(mats).map(k=>[k,[]]));const put=(k,...a)=>items[k].push(a);
  put('stone',0,.20,0,6.8,.4,5.8);put('wall',0,1.95,0,6.2,3.3,5.2);
  const gable=new T.Shape();gable.moveTo(-3.1,0);gable.lineTo(3.1,0);gable.lineTo(0,1.85);gable.closePath();
  const geo=new T.ExtrudeGeometry(gable,{depth:5.2,bevelEnabled:false});geo.translate(0,3.6,-2.6);const wall=new T.Mesh(geo,mats.wall);wall.castShadow=true;wall.receiveShadow=true;group.add(wall);
  const ang=Math.atan2(1.85,3.1),span=4.1;
  for(const side of [-1,1]){put('roof',side*1.64,4.62,0,span,.20,6.25,-side*ang);put('snow',side*1.64,4.79,0,span+.09,.20,6.35,-side*ang);put('beam',side*3.06,1.95,0,.20,3.4,5.25);put('beam',side*3.08,1.92,2.66,.22,3.4,.18);}
  put('snow',0,5.65,0,.40,.22,6.38);put('beam',0,3.56,2.65,6.35,.20,.19);
  for(let i=0;i<10;i++)for(const side of [-1,1])put('beam',0,.48+i*.30,side*2.61,6.2,.038,.035);
  function windowFront(x,y,z){put('glass',x,y,z,1.10,1.18,.07);for(const dx of [-.62,.62,0])put('beam',x+dx,y,z+.055,.11,1.34,.11);for(const dy of [-.64,.64,0])put('beam',x,y+dy,z+.055,1.35,.105,.11);put('snow',x,y-.72,z+.07,1.42,.10,.27);}
  for(const x of [-1.95,1.95])windowFront(x,2.10,2.68);windowFront(0,4.12,2.68);
  for(const side of [-1,1]){put('glass',side*3.15,2.08,0,.07,1.22,1.40);for(const z of [-.75,0,.75])put('beam',side*3.20,2.08,z,.12,1.35,.10);for(const y of [1.42,2.08,2.74])put('beam',side*3.20,y,0,.12,.10,1.56);}
  put('door',0,1.22,2.69,1.34,2.12,.12);for(const x of [-.75,.75])put('beam',x,1.28,2.78,.15,2.22,.18);put('beam',0,2.42,2.78,1.65,.18,.18);put('glass',0,1.78,2.77,.67,.48,.04);put('metal',.45,1.10,2.80,.11,.11,.08);
  put('stone',0,.15,3.10,2.20,.30,.88);put('snow',0,.32,3.12,2.22,.08,.88);
  put('stone',index?1.8:-1.8,5.0,-1.1,.70,1.8,.70);put('snow',index?1.8:-1.8,5.96,-1.1,.86,.18,.86);
  batch(group,items);pool(p.x,p.z+3.8,6.2,4.4);
  obstacles.push({x:p.x,z:p.z,r:p.r,h:p.h,cameraSpheres:[{x:p.x,y:1.7,z:p.z,r:4.15},{x:p.x,y:4.1,z:p.z,r:3.6}]});
 }
 const lamps={metal:[],glass:[],snow:[]};
 for(const z of [30,42,54,66]){const x=4.8;if(existing.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+1))continue;lamps.metal.push([x,1.18,z,.14,2.36,.14],[x,.10,z,.48,.20,.48],[x,2.64,z,.43,.13,.43]);lamps.glass.push([x,2.41,z,.28,.38,.28]);lamps.snow.push([x,2.74,z,.45,.08,.45]);pool(x,z,5.5,5.5);obstacles.push({x,z,r:.30,h:2.8,cameraSpheres:[{x,y:1.4,z,r:.24},{x,y:2.45,z,r:.36}]});}
 batch(root,lamps);
 const snow=scene.getObjectByName('Snow terrain');if(snow?.material?.map){snow.material.bumpMap=snow.material.map;snow.material.bumpScale=.032;snow.material.needsUpdate=true;}
 return {root,obstacles,update(){}};
}
export function meadowGrassAllowed(x,z,layout,obstacles){
 if(Math.abs(x)>layout.limit-.6||Math.abs(z)>layout.limit-.6)return false;
 if(Math.abs(x)<2.75&&Math.abs(z)<20.1||Math.abs(z)<1.95&&Math.abs(x)<14.6||Math.hypot(x,z)<3.85)return false;
 if(layout.roads.some(p=>Math.abs(x-p.x)<p.w/2+.42&&Math.abs(z-p.z)<p.d/2+.42))return false;
 if(layout.plots.some(p=>Math.abs(x-p.x)<p.half+.15&&Math.abs(z-p.z)<p.half+.15))return false;
 return !obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+.45);
}
function meadowDetails(T,scene,layout,obstacles,compact){
 const root=new T.Group();root.name='Meadow · wind-swept grass';const rand=rng(67317),chunks=[],size=12,vertices=[],colors=[],idx=[];
 const ground=scene.getObjectByName('Meadow park')?.children.find(o=>o.isMesh&&o.geometry?.parameters?.width===340&&o.geometry?.parameters?.height===340);
 if(ground){ground.material.map=texture(T,'grass',170,170);ground.material.bumpMap=ground.material.map;ground.material.bumpScale=.025;ground.material.needsUpdate=true;}
 for(let b=0;b<3;b++){const a=b*2.094,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux,k=vertices.length/3;
  for(const [l,y,width] of [[0,0,.10],[.10,.45,.075],[.25,.80,.035],[.38,1,0]])for(const side of [-1,1]){vertices.push(ux*l+vx*width*side,y,uz*l+vz*width*side);const shade=.58+y*.42;colors.push(shade,shade,shade);}
  for(let j=0;j<3;j++){const i=k+j*2;idx.push(i,i+1,i+2,i+1,i+3,i+2);}
 }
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
 for(let cx=-lim;cx<lim;cx+=size)for(let cz=-lim;cz<lim;cz+=size){
  const points=[];for(let x=cx+.25;x<Math.min(cx+size,lim);x+=step)for(let z=cz+.25;z<Math.min(cz+size,lim);z+=step){
   const xx=x+(rand()-.5)*step*.82,zz=z+(rand()-.5)*step*.82;
   if(rand()<.78&&meadowGrassAllowed(xx,zz,layout,obstacles))points.push([xx,zz,.15+rand()*.26,.65+rand()*.65,rndAngle(),Math.floor(rand()*palette.length)]);
  }
  function rndAngle(){return rand()*6.283;}
  if(!points.length)continue;const mesh=new T.InstancedMesh(geo,material,points.length);mesh.receiveShadow=true;mesh.castShadow=false;
  points.forEach(([x,z,h,w,a,c],i)=>{dummy.position.set(x,.005,z);dummy.scale.set(w*.40,h,w*.40);dummy.rotation.set(0,a,0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,palette[c]);});
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.visible=false;root.add(mesh);chunks.push({mesh,x:cx+size/2,z:cz+size/2});
 }
 return {root,obstacles:[],update(camera,t){wind.value=t;const max=compact?27:43;for(const c of chunks)c.mesh.visible=Math.hypot(camera.position.x-c.x,camera.position.z-c.z)<max;}};
}
async function attachIceReflection(T,scene,compact){
 const ice=scene.getObjectByName('Ice surface');if(!ice)return false;
 const bump=texture(T,'ice',30,20);ice.material.bumpMap=bump;ice.material.bumpScale=.012;ice.material.roughness=.23;ice.material.needsUpdate=true;
 try{
  const {Reflector}=await import('three/addons/objects/Reflector.js');
  const shader={name:'WITH ice reflection',uniforms:{color:{value:new T.Color(0xffffff)},tDiffuse:{value:null},textureMatrix:{value:new T.Matrix4()},ready:{value:0}},
 vertexShader:`uniform mat4 textureMatrix;varying vec4 projected;varying vec2 iceUV;varying vec3 eyeVector;
 void main(){iceUV=uv;projected=textureMatrix*vec4(position,1.0);vec4 world=modelMatrix*vec4(position,1.0);eyeVector=cameraPosition-world.xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform sampler2D tDiffuse;uniform float ready;varying vec4 projected;varying vec2 iceUV;varying vec3 eyeVector;
 void main(){vec2 uv=projected.xy/max(projected.w,.0001);
 vec2 ripple=vec2(sin(iceUV.x*420.0+iceUV.y*170.0),cos(iceUV.y*370.0-iceUV.x*130.0))*.00075;
 vec3 reflected=texture2D(tDiffuse,clamp(uv+ripple,vec2(.001),vec2(.999))).rgb;
 float grazing=pow(1.0-clamp(normalize(eyeVector).y,0.0,1.0),2.0);
 float valid=smoothstep(0.0,.025,uv.x)*smoothstep(0.0,.025,uv.y)*smoothstep(0.0,.025,1.0-uv.x)*smoothstep(0.0,.025,1.0-uv.y);
 float edge=smoothstep(0.0,.018,min(min(iceUV.x,1.0-iceUV.x),min(iceUV.y,1.0-iceUV.y)));
 float distanceFade=1.0-smoothstep(45.0,95.0,length(eyeVector));
 gl_FragColor=vec4(reflected*vec3(.88,.95,1.0),ready*valid*edge*distanceFade*(.16+.44*grazing));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`};
  const size=compact?256:768,mirror=new Reflector(ice.geometry.clone(),{textureWidth:size,textureHeight:size,clipBias:.003,shader,multisample:0});
  mirror.name='Ice · real-time planar reflection';mirror.position.copy(ice.position);mirror.position.y+=.008;mirror.quaternion.copy(ice.quaternion);mirror.scale.copy(ice.scale);mirror.material.transparent=true;mirror.material.depthWrite=false;mirror.renderOrder=1;
  const original=mirror.onBeforeRender;let last=-Infinity;
  mirror.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
   if(renderer.getRenderTarget()!==null||camera.position.y<=mirror.position.y+.03)return;
   const now=performance.now();if(now-last<(compact?66:33))return;
   original.call(this,renderer,scene,camera,geometry,material,group);last=now;mirror.material.uniforms.ready.value=1;
  };
  ice.parent.add(mirror);return true;
 }catch(error){console.warn('Ice reflection unavailable; using textured ice.',error);return false;}
}
export async function upgradeScenery(T,scene,layout,obstacles,winter,compact){
 const details=winter?winterDetails(T,scene,layout,obstacles):meadowDetails(T,scene,layout,obstacles,compact);
 scene.add(details.root);if(winter)await attachIceReflection(T,scene,compact);return details;
}
