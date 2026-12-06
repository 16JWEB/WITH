// Outdoor atmosphere: four time presets, winter-only pooled snow, no extra scene render.
export const TIMES=Object.freeze(['morning','day','sunset','night']);
export const WEATHERS=Object.freeze(['clear','light','snow','heavy']);
const presets={
 morning:{sky:[0x759ed0,0xc4d8ed,0xffdfbe],hemi:0xfff1df,ground:0xd2c9ba,sun:0xffd3a5,ambient:1.8,key:2.05,festival:.46,stars:0},
 day:{sky:[0x398bd9,0x72b9ed,0xc2e4fa],hemi:0xfffaf3,ground:0xd9d3c9,sun:0xfff5e6,ambient:2.1,key:2.4,festival:.26,stars:0},
 sunset:{sky:[0x625c94,0xd897b4,0xffc28d],hemi:0xffdec3,ground:0xbfa6a4,sun:0xffb57d,ambient:1.48,key:1.75,festival:.80,stars:.12},
 night:{sky:[0x182b50,0x405a82,0x7b98bc],hemi:0xc3dbff,ground:0x9faabf,sun:0xc7d8ff,ambient:1.38,key:1.15,festival:1,stars:.85}
};
export function normalizeSettings(value,winter,allowMeadowTime=false){
 // Christmas is a permanent winter night, regardless of saved or requested settings.
 if(winter)return {time:'night',weather:'light'};
 return {time:allowMeadowTime&&TIMES.includes(value?.time)?value.time:'day',weather:'clear'};
}
export function snowBudget(compact,weather){return (compact?{clear:0,light:64,snow:128,heavy:200}:{clear:0,light:150,snow:320,heavy:520})[weather]||0;}
const fogFactor={clear:1,light:.96,snow:.85,heavy:.61};
const densitySpeed={clear:0,light:1.15,snow:1.6,heavy:2.15};
const mix=(a,b,k)=>a+(b-a)*k;
function seeded(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function createSnow(T,scene,compact){
 const max=snowBudget(compact,'heavy'),rand=seeded(17391),pos=new Float32Array(max*3),speeds=new Float32Array(max),phases=new Float32Array(max),span=compact?24:32,top=13,bottom=.20;
 const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);geo.setDrawRange(0,0);
 const n=32,data=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const r=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5),a=Math.max(0,1-r*r);data.set([255,255,255,Math.round(a*a*255)],(y*n+x)*4);}
 const tex=new T.DataTexture(data,n,n,T.RGBAFormat);tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.needsUpdate=true;
 const material=new T.PointsMaterial({color:0xffffff,map:tex,size:compact?.105:.12,transparent:true,opacity:0,depthWrite:false,alphaTest:.02,sizeAttenuation:true});
 const points=new T.Points(geo,material);points.name='Pooled outdoor snowfall';points.frustumCulled=false;points.visible=false;scene.add(points);
 let initialized=false,acc=0,lastX=0,lastZ=0,clock=0;
 const wrap=(v,c)=>c+((v-c+span/2)%span+span)%span-span/2;
 for(let i=0;i<max;i++){speeds[i]=.65+rand()*.75;phases[i]=rand()*6.283;}
 return {update(dt,player,count,speed){
  const draw=Math.max(0,Math.min(max,Math.round(count)));
  if(!draw){points.visible=false;geo.setDrawRange(0,0);initialized=false;acc=0;return;}
  const cx=player.x,cz=player.z;
  if(!initialized||Math.hypot(cx-lastX,cz-lastZ)>span*.8){for(let i=0;i<max;i++){pos[i*3]=cx+(rand()-.5)*span;pos[i*3+1]=bottom+rand()*(top-bottom);pos[i*3+2]=cz+(rand()-.5)*span;}initialized=true;attr.needsUpdate=true;}
  lastX=cx;lastZ=cz;points.visible=true;geo.setDrawRange(0,draw);material.opacity=Math.min(.88,count/Math.max(1,draw)*.88);
  acc+=dt;if(acc<(compact?.05:1/30))return;const step=Math.min(.10,acc);acc=0;clock+=step;
  // Recycle all slots so increasing density never exposes stale positions.
  for(let i=0;i<max;i++){const j=i*3;pos[j]=wrap(pos[j]+(.28+.24*Math.sin(clock*.9+phases[i]))*step,cx);pos[j+2]=wrap(pos[j+2]+(.10+.16*Math.cos(clock*.7+phases[i]))*step,cz);pos[j+1]-=speeds[i]*speed*step;if(pos[j+1]<bottom)pos[j+1]=top-(bottom-pos[j+1]);}
  attr.needsUpdate=true;
 }};
}
export function createAtmosphere(T,{scene,hemisphere,sun,winter,compact,sky,festival,storageKey,skyRadius=145,allowMeadowTime=false}){
 let saved;try{saved=JSON.parse(localStorage.getItem(storageKey)||'null');}catch{}
 let settings=normalizeSettings(saved,winter,allowMeadowTime),target=presets[settings.time],progress=1;
 const ice=scene.getObjectByName('Ice surface')?.material?.userData?.withIceAtmosphere;
 const baseNear=scene.fog?.near??32,baseFar=scene.fog?.far??75;
 // Reuse Christmas sky; meadow gets only a lightweight single sky sphere.
 if(!sky){
  const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,toneMapped:false,uniforms:{upper:{value:new T.Color()},middle:{value:new T.Color()},lower:{value:new T.Color()}},vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 vDir;uniform vec3 upper;uniform vec3 middle;uniform vec3 lower;void main(){float h=normalize(vDir).y;vec3 c=mix(lower,middle,smoothstep(-.08,.33,h));c=mix(c,upper,smoothstep(.25,.92,h));gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
  const mesh=new T.Mesh(new T.SphereGeometry(skyRadius,24,16),material);mesh.name='Meadow atmospheric sky';mesh.renderOrder=-100;scene.add(mesh);sky={uniforms:material.uniforms};
 }
 const state={colors:[new T.Color(),new T.Color(),new T.Color(),new T.Color(),new T.Color(),new T.Color()],ambient:0,key:0,festival:0,stars:0,count:0,speed:0,fog:1};
 const start={...state,colors:state.colors.map(c=>c.clone())},goal={...state,colors:state.colors.map(c=>c.clone())};
 const snow=winter?createSnow(T,scene,compact):null;
 function setGoal(){const p=presets[settings.time];[...p.sky,p.hemi,p.ground,p.sun].forEach((c,i)=>goal.colors[i].setHex(c));goal.ambient=p.ambient;goal.key=p.key;goal.festival=p.festival;goal.stars=p.stars;goal.count=snowBudget(compact,settings.weather);goal.speed=densitySpeed[settings.weather];goal.fog=fogFactor[settings.weather];}
 const numeric=['ambient','key','festival','stars','count','speed','fog'];
 function apply(){
  const [upper,middle,lower,h,g,s]=state.colors;sky.uniforms.upper.value.copy(upper);sky.uniforms.middle.value.copy(middle);sky.uniforms.lower.value.copy(lower);
  scene.background.copy(lower);if(scene.fog){scene.fog.color.copy(lower);scene.fog.near=baseNear*state.fog;scene.fog.far=baseFar*state.fog;}
  hemisphere.color.copy(h);hemisphere.groundColor.copy(g);hemisphere.intensity=state.ambient;sun.color.copy(s);sun.intensity=state.key;
  if(ice){ice.upper.value.copy(upper);ice.lower.value.copy(lower);}
  sky.setStars?.(state.stars);festival?.(state.festival);
 }
 setGoal();state.colors.forEach((c,i)=>c.copy(goal.colors[i]));numeric.forEach(k=>state[k]=goal[k]);apply();
 return {get settings(){return {...settings};},set(next){
  const normalized=normalizeSettings({...settings,...next},winter,allowMeadowTime);if(normalized.time===settings.time&&normalized.weather===settings.weather)return;
  settings=normalized;state.colors.forEach((c,i)=>start.colors[i].copy(c));numeric.forEach(k=>start[k]=state[k]);setGoal();progress=0;try{localStorage.setItem(storageKey,JSON.stringify(settings));}catch{}
 },update(dt,player){
  if(progress<1){progress=Math.min(1,progress+Math.min(.1,dt)/1.8);const k=progress*progress*(3-2*progress);state.colors.forEach((c,i)=>c.copy(start.colors[i]).lerp(goal.colors[i],k));numeric.forEach(key=>state[key]=mix(start[key],goal[key],k));apply();}
  snow?.update(dt,player,state.count,state.speed);
 }};
}
