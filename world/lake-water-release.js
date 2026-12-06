// Stage 3 · analytic emerald water, depth absorption, Fresnel sky and synchronized impact waves. No reflection render passes.
export function waterOptics(depth,cosView){
 const d=Math.max(0,depth),mu=Math.max(0,Math.min(1,cosView)),f=.025+.975*Math.pow(1-mu,5),absorb=1-Math.exp(-d*.66/Math.max(.46,mu));
 return {fresnel:f,absorption:absorb,opacity:Math.min(.97,Math.max(.025,.035+.83*absorb+.46*f))};
}
export function buildLakeWater(T,{spec:L,point,impact,basin,compact=false}){
 const root=new T.Group();root.name='Emerald lake · analytic water and underwater light';const clock={value:0},detail={value:1};
 const center=new T.Vector2(L.x,L.z),radii=new T.Vector2(L.rx,L.rz),hit=new T.Vector2(impact.x+2.8,impact.z);
 const shared=`
 uniform float lakeClock;
 uniform float lakeDetail;
 uniform vec2 lakeCenter;
 uniform vec2 lakeRadii;
 uniform vec2 lakeImpact;
 float lakeRadius(vec2 p){
  vec2 u=(p-lakeCenter)/lakeRadii;
  float len=length(u),a=len<.00001?0.0:atan(u.y,u.x);
  return len/(.968+.018*sin(3.0*a+.55)+.011*cos(5.0*a-.7)+.003*sin(8.0*a));
 }
 float lakeDepth(vec2 p){
  float t=clamp((1.0-lakeRadius(p))/.20,0.0,1.0);
  return 3.4*t*t*(3.0-2.0*t);
 }
 float causticPattern(vec2 p,float t){
  vec2 q=p*.85;
  float a=sin(q.x*1.65+sin(q.y*1.4+t*.52)*1.4+t*.36);
  float b=sin(q.y*1.9+sin(q.x*1.32-t*.38)*1.3-t*.28);
  float k=1.0-abs(a*b);
  return pow(clamp(k,0.0,1.0),9.0)*(.65+.35*sin(q.x*.71+q.y*.92+t*.5));
 }
 `;
 const u={lakeClock:clock,lakeDetail:detail,lakeCenter:{value:center},lakeRadii:{value:radii},lakeImpact:{value:hit}};
 // Basin remains an opaque, lit terrain mesh. Caustics are applied to its actual vertices/material,
 // rather than a floating overlay that could cover shore objects.
 const bed=basin.material.clone();bed.name='Lake floor · depth-masked animated caustics';basin.material=bed;
 bed.onBeforeCompile=s=>{
  Object.assign(s.uniforms,u);
  s.vertexShader='varying vec2 vBedXZ;\n'+s.vertexShader;
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vBedXZ=(modelMatrix*vec4(transformed,1.0)).xz;');
  s.fragmentShader=shared+'\nvarying vec2 vBedXZ;\n'+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
  float bd=lakeDepth(vBedXZ);
  float mask=smoothstep(.025,.22,bd)*exp(-bd*.57);
  if(lakeDetail>.5&&mask>.005){float ca=causticPattern(vBedXZ,lakeClock);diffuseColor.rgb*=1.0+mask*ca*.56;}
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.69,.90,.87),smoothstep(.3,3.4,bd)*.62);`);
 };bed.customProgramCacheKey=()=> 'with-lake-floor-stage3';bed.needsUpdate=true;
 const n=compact?96:144,rings=compact?10:18,verts=[L.x,.043,L.z],indices=[];
 for(let k=1;k<=rings;k++)for(let i=0;i<n;i++){const a=i*Math.PI*2/n,p=point(a,L),r=k/rings;verts.push(L.x+(p.x-L.x)*r,.043,L.z+(p.z-L.z)*r);}
 for(let i=0;i<n;i++)indices.push(0,1+(i+1)%n,1+i);
 for(let k=1;k<rings;k++)for(let i=0;i<n;i++){const a=1+(k-1)*n+i,b=1+(k-1)*n+(i+1)%n,c=a+n,d=b+n;indices.push(a,b,c,b,d,c);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setIndex(indices);geo.computeVertexNormals();
 const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),...u};
 const shader=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,depthTest:true,side:T.FrontSide,fog:true,toneMapped:true,
 vertexShader:shared+`
 varying vec3 vLakeWorld;
 #include <fog_pars_vertex>
 void main(){
  vec3 p=position;
  float d=lakeDepth(p.xz);
  // Very small displacement, damped near the shore; waves are mainly optical so the bridge stays dry.
  p.y+=smoothstep(.04,.40,d)*(.009*sin(p.x*.65+p.z*.27+lakeClock*1.1)+.006*sin(p.z*.91-p.x*.32-lakeClock*.83));
  vec4 world=modelMatrix*vec4(p,1.0);vLakeWorld=world.xyz;
  vec4 mvPosition=viewMatrix*world;gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }`,
 fragmentShader:shared+`
 varying vec3 vLakeWorld;
 #include <fog_pars_fragment>
 void main(){
  vec2 p=vLakeWorld.xz;
  float depth=lakeDepth(p);
  vec3 V=normalize(cameraPosition-vLakeWorld);
  vec2 q=p-lakeImpact;
  vec2 e=vec2(q.x,q.y/1.65);
  float rr=length(e);
  // Matches the stage-two expanding 1–4m rings and 0.39 cycle/s clock.
  float envelope=smoothstep(.55,1.15,rr)*(1.0-smoothstep(3.5,4.6,rr));
  float phase=6.2831853*3.0*((rr-1.0)/3.0-lakeClock*.39);
  float ripple=cos(phase)*envelope;
  vec2 radial=vec2(e.x,e.y/1.65)/max(rr,.08);
  float a=p.x*.65+p.y*.27+lakeClock*1.1,b=p.y*.91-p.x*.32-lakeClock*.83;
  vec2 slope=vec2(.65,.27)*(.048*cos(a))+vec2(-.32,.91)*(.039*cos(b));
  if(lakeDetail>.5){
   slope+=vec2(2.14,-1.02)*(.013*cos(p.x*2.14-p.y*1.02+lakeClock*1.72));
   slope+=vec2(.76,2.38)*(.009*cos(p.x*.76+p.y*2.38-lakeClock*1.44));
  }
  slope+=radial*(ripple*.11);
  slope*=smoothstep(.015,.25,depth);
  vec3 N=normalize(vec3(-slope.x,1.0,-slope.y));
  float mu=clamp(dot(N,V),0.0,1.0);
  float fresnel=.025+.975*pow(1.0-mu,5.0);
  float absorb=1.0-exp(-depth*.66/max(.46,mu));
  vec3 shallow=vec3(.055,.46,.35),deep=vec3(.018,.22,.19);
  vec3 body=mix(shallow,deep,smoothstep(.2,3.4,depth));
  vec3 R=reflect(-V,N);
  vec3 sky=mix(vec3(.49,.70,.79),vec3(.12,.39,.70),clamp(R.y,0.0,1.0));
  vec3 col=mix(body,sky,fresnel*.82);
  // Procedural sky/sun reflectance only, no render target, reflection camera or scene capture.
  vec3 sunDir=normalize(vec3(8.0,14.0,7.0));
  float spec=pow(max(dot(reflect(-sunDir,N),V),0.0),lakeDetail>.5?115.0:65.0);
  float spark=spec*(.75+.25*sin(a*3.0+b*2.0));
  col+=vec3(1.0,.88,.57)*spark*1.35;
  col+=vec3(.30,.48,.43)*max(0.0,ripple)*.11;
  float alpha=clamp(.035+.83*absorb+.46*fresnel,.025,.97);
  alpha*=smoothstep(-.003,.045,depth);
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }`});
 const water=new T.Mesh(geo,shader);water.name='Emerald depth water';water.renderOrder=1;water.castShadow=false;water.receiveShadow=false;root.add(water);
 let last=-Infinity;
 return {root,water,bed,update(camera,t){const d=Math.hypot(camera.position.x-L.x,camera.position.z-L.z);const near=d<(compact?55:90);detail.value=near?1:0;const hz=near?(compact?30:60):(compact?12:20);if(t-last>=1/hz||t<last){clock.value=t;last=t;}}};
}
