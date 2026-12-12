// Admin meadow only · 3D gravity-profile waterfall with shader flow and batched effects.
export function waterfallProfile(L,u,v){
 const c=L.cliff,across=(u-.5)*2,edge=Math.abs(across),width=c.waterfallWidth;
 // v is travel time, not distance. Falling distance increases quadratically.
 const crest=.20,q=Math.max(0,(v-crest)/(1-crest)),drop=q*(.12+.88*q),y=v<=crest?c.lipY+.035*(1-v/crest):c.lipY-(c.lipY-.10)*drop;
 const z=c.z+across*width*.5*(v<crest?.51+.49*v/crest:1+.045*q);
 // At each height the curtain remains on the lake-facing side of the rock profile.
 const levels=[[0,1.04],[2,1.02],[5,.98],[8,.96],[11,.91],[14,.88],[17,.84],[20,.79],[23,.75],[24.5,.71],[25,.69]];
 let r=.69;for(let i=1;i<levels.length;i++)if(y<=levels[i][0]){const a=levels[i-1],b=levels[i],t=Math.max(0,(y-a[0])/(b[0]-a[0]));r=a[1]+(b[1]-a[1])*t;break;}
 const surface=c.x+c.rx*Math.sqrt(Math.max(0,(r*1.075)**2-((z-c.z)/c.rz)**2));
 const crestX=c.x+c.rx*Math.sqrt(Math.max(0,(.69*1.075)**2-((z-c.z)/c.rz)**2))+.22;
 const x=v<=crest?c.x+2.0+(crestX-c.x-2.0)*(v/crest):Math.max(crestX,surface+.34) +2.15*q*q+.13*Math.sin(u*35)*Math.sin(Math.PI*q);
 return {x,y,z,thickness:.13+.22*q+.11*(1-edge),fallTime:Math.sqrt(2*(c.lipY-.10)/9.81)};
}
export function waterfallImpact(L){return {x:waterfallProfile(L,.5,1).x+.6,z:L.cliff.z,y:.075};}
export function buildWaterfall(T,{spec:L,containsWater,compact=false}){
 const root=new T.Group(),clock={value:0},impact=waterfallImpact(L),c=L.cliff;root.name='Living waterfall · volumetric curtain and impact';
 const dummy=new T.Object3D(),tau=Math.PI*2;
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.62,...extra});
 function flowMaterial(){
  const m=mat(0xffffff,{roughness:.32,metalness:.04,side:T.DoubleSide});
  m.onBeforeCompile=s=>{s.uniforms.fallClock=clock;s.vertexShader='uniform float fallClock; varying vec2 vFallUV;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 vFallUV=uv;
 float edgeMask=sin(uv.x*3.14159265);
 transformed.x+=.075*sin(uv.x*55.0+uv.y*19.0-fallClock*8.0)*edgeMask*smoothstep(.19,.35,uv.y);`);
  s.fragmentShader='uniform float fallClock; varying vec2 vFallUV;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 float u=vFallUV.x,v=vFallUV.y;
 float t=v-fallClock*.36;
 float strand=sin(u*95.0+sin(t*23.0+u*17.0)*.65);
 float fine=sin(u*231.0+sin(t*51.0)*.65);
 float surge=.5+.5*sin(t*36.0+sin(u*27.0)*2.1);
 float bright=smoothstep(.12,.86,.48+.24*strand+.10*fine+.20*surge);
 float foam=smoothstep(.80,1.0,v)*.45;
 vec3 base=mix(vec3(.15,.48,.61),vec3(.88,.98,1.0),clamp(bright+foam,.0,1.0));
 diffuseColor.rgb*=base;`);
  };m.customProgramCacheKey=()=> 'with-waterfall-flow-stage2';return m;
 }
 function curtain(nx,ny){
  const positions=[],uv=[],idx=[];
  // Two curved surfaces, connected at the edges and bottom, form a thin 3D water volume.
  const count=(nx+1)*(ny+1);
  for(let side=0;side<2;side++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const u=i/nx,v=j/ny,p=waterfallProfile(L,u,v),bend=Math.sin(Math.PI*u);
   positions.push(p.x+(side===0?1:-1)*p.thickness*.5+.09*bend*Math.sin(v*22+u*18),p.y+(side===0?.028:-.028),p.z);uv.push(u,v);
  }
  for(let side=0;side<2;side++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const a=side*count+j*(nx+1)+i,b=a+1,d=a+nx+1,e=d+1;if(side===0)idx.push(a,b,d,b,e,d);else idx.push(a,d,b,b,d,e);
  }
  for(let j=0;j<ny;j++)for(const i of [0,nx]){const a=j*(nx+1)+i,b=a+nx+1;idx.push(a,b,a+count,b,b+count,a+count);}
  for(const j of [0,ny])for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1;idx.push(a,b,a+count,b,b+count,a+count);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
 }
 const waterMat=flowMaterial(),near=new T.Mesh(curtain(compact?24:48,compact?28:56),waterMat),far=new T.Mesh(curtain(compact?16:24,compact?20:28),waterMat);
 near.name='Near 3D falling water';far.name='Distant 3D falling water';near.receiveShadow=true;far.receiveShadow=true;near.castShadow=false;far.castShadow=false;root.add(near,far);near.visible=false;
 let seed=12837;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function pool(count,geo,material,name){const m=new T.InstancedMesh(geo,material,count);m.name=name;m.frustumCulled=false;m.castShadow=false;m.receiveShadow=false;if(T.DynamicDrawUsage!==undefined)m.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(m);return m;}
 const foamN=compact?34:70,sprayN=compact?40:100,mistN=compact?18:36;
 const foam=pool(foamN,new T.SphereGeometry(1,8,5),mat(0xeafcff,{roughness:.86}), 'Impact foam');
 const spray=pool(sprayN,new T.SphereGeometry(1,6,4),mat(0xe8faff,{roughness:.35}), 'Ballistic spray');
 // Soft circular alpha sprite; only one points draw call, no scene reflection or secondary camera.
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),gradient=ctx.createRadialGradient(32,32,1,32,32,32);
 gradient.addColorStop(0,'rgba(255,255,255,.60)');gradient.addColorStop(.45,'rgba(255,255,255,.25)');gradient.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;const mistPos=new Float32Array(mistN*3),mg=new T.BufferGeometry();mg.setAttribute('position',new T.BufferAttribute(mistPos,3));
 const mist=new T.Points(mg,new T.PointsMaterial({color:0xf1fbff,map:tex,size:compact?2.9:3.7,transparent:true,opacity:.48,depthWrite:false,sizeAttenuation:true}));mist.name='Soft rising waterfall mist';mist.frustumCulled=false;mist.renderOrder=3;root.add(mist);
 const foamSeeds=Array.from({length:foamN},()=>({phase:rand(),z:(rand()-.5)*12.2,x:rand()*4.8,s:.16+rand()*.31}));
 const spraySeeds=Array.from({length:sprayN},()=>({phase:rand(),z:(rand()-.5)*12.8,vx:1.0+rand()*3.1,vy:2.4+rand()*4.1,vz:(rand()-.5)*2.8,s:.025+rand()*.065,life:.65+rand()*.6}));
 const mistSeeds=Array.from({length:mistN},()=>({phase:rand(),x:rand()*4,z:(rand()-.5)*13,s:rand()}));
 // Three expanding elongated wavefronts within the verified water boundary.
 const rings=[],ringGeo=new T.RingGeometry(.93,1,compact?48:80);
 for(let i=0;i<3;i++){const m=new T.MeshBasicMaterial({color:0xc1eef3,transparent:true,opacity:.30,depthWrite:false,side:T.DoubleSide});const o=new T.Mesh(ringGeo,m);o.rotation.x=-Math.PI/2;o.position.set(impact.x+2.8,.083+i*.004,impact.z);o.renderOrder=2;root.add(o);rings.push(o);}
 // Small rainbow ribbon on the lake side of the mist, with angle-dependent visibility.
 const rv=[],rc=[],ri=[],rainColors=[0xf7a3a6,0xffc28a,0xffe49a,0xbde5ad,0xa7d9f5,0xc9b6e9].map(v=>new T.Color(v));
 for(let i=0;i<=48;i++){const a=Math.PI*i/48;for(let j=0;j<rainColors.length;j++){const r=4.5+j*.16;rv.push(impact.x+3.0, .2+Math.sin(a)*r,impact.z+Math.cos(a)*r);const co=rainColors[j];rc.push(co.r,co.g,co.b);}}
 for(let i=0;i<48;i++)for(let j=0;j<rainColors.length-1;j++){const a=i*rainColors.length+j,b=a+rainColors.length;ri.push(a,b,a+1,b,b+1,a+1);}
 const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(rv,3));rg.setAttribute('color',new T.Float32BufferAttribute(rc,3));rg.setIndex(ri);
 const rainbow=new T.Mesh(rg,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.18,depthWrite:false}));rainbow.name='Subtle mist rainbow';rainbow.renderOrder=4;root.add(rainbow);
 let last=-Infinity;function put(m,i,x,y,z,sx,sy,sz){dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(0,0,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
 function update(camera,t){
  const dx=camera.position.x-impact.x,dz=camera.position.z-impact.z,d=Math.hypot(dx,dz);root.visible=!!camera.userData?.withScenicView||d<(compact?155:215);if(!root.visible){last=-Infinity;return;}
  clock.value=t;const zoom=Math.tan((camera.fov||54)*Math.PI/360)/Math.tan(54*Math.PI/360),threshold=compact?48:76;near.visible=d*zoom<threshold+(near.visible?4:-4);far.visible=!near.visible;
  const wasActive=foam.visible,wasDetail=spray.visible;
  const inView=camera.userData?.withEffectVisible?.(impact.x+4,3,impact.z,20)??true;
  const active=inView&&d<(compact?62:95),detail=inView&&d<(compact?36:58);
  foam.visible=active;spray.visible=detail;mist.visible=active;rainbow.visible=active&&dx>2;rings.forEach(o=>o.visible=active);
  if(!active){last=-Infinity;return;}
  rainbow.material.opacity=.21*Math.max(0,dx/Math.max(1,d))*Math.max(0,1-d/95);
  if(wasActive&&wasDetail===detail&&t>=last&&t-last<(compact?1/22:1/35))return;last=t;
  for(let i=0;i<foamN;i++){const f=foamSeeds[i],a=(t*.52+f.phase)%1,x=impact.x+f.x+a*2.7,z=impact.z+f.z+.25*Math.sin(t*2+i),s=f.s*(.5+.5*Math.sin(Math.PI*a));if(!containsWater(x,z))put(foam,i,x,-10,z,0,0,0);else put(foam,i,x,.073,z,s*1.7,s*.28,s);}
  foam.instanceMatrix.needsUpdate=true;
  if(detail){for(let i=0;i<sprayN;i++){const f=spraySeeds[i],a=((t/f.life+f.phase)%1)*f.life,x=impact.x+f.vx*a,z=impact.z+f.z+f.vz*a,y=.12+f.vy*a-4.905*a*a,s=y>.06?f.s:0;put(spray,i,x,Math.max(.06,y),z,s,s*(1.2+a),s);}spray.instanceMatrix.needsUpdate=true;}
  for(let i=0;i<mistN;i++){const f=mistSeeds[i],a=(t*.33+f.phase)%1;mistPos[i*3]=impact.x+f.x+a*3.2;mistPos[i*3+1]=.55+a*4.6;mistPos[i*3+2]=impact.z+f.z+Math.sin(a*3+i)*.8;}mg.attributes.position.needsUpdate=true;
  for(let i=0;i<rings.length;i++){const a=(t*.39+i/3)%1,o=rings[i],r=1.0+a*3.0;o.scale.set(r,r*1.65,1);o.material.opacity=.27*(1-a);}
 }
 return {root,update,impact,counts:{foam:foamN,spray:sprayN,mist:mistN}};
}
