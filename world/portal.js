// Portal magic: one reusable, bounded effect rig and a deterministic five-second cast.
export const CAST_SECONDS=5, ARRIVAL_SECONDS=1.0, CANCEL_SECONDS=.3;
export function createCastClock(){
 let mode='idle',elapsed=0;
 return {
  get mode(){return mode},get elapsed(){return elapsed},
  start(){if(mode==='casting'||mode==='departed'||mode==='arrival')return false;mode='casting';elapsed=0;return true},
  arrive(){mode='arrival';elapsed=0},
  cancel(){if(mode!=='casting')return false;mode='cancel';elapsed=0;return true},
  finish(){mode='idle';elapsed=0},
  tick(dt){if(!Number.isFinite(dt)||dt<0)return mode;elapsed+=dt;
   if(mode==='casting'&&elapsed+1e-7>=CAST_SECONDS){elapsed=CAST_SECONDS;mode='departed'}
   else if(mode==='arrival'&&elapsed+1e-7>=ARRIVAL_SECONDS||mode==='cancel'&&elapsed+1e-7>=CANCEL_SECONDS){mode='idle';elapsed=0}
   return mode;
  }
 };
}
const sat=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=sat(x);return x*x*(3-2*x)};
export function castPhase(t){return t<1?'마법진 생성':t<4?'공간이동 포탈 생성 · 정신집중':t<5?'빛무리 변환 · 순간이동':'순간이동 완료'}
export function createPortalEffects(T,scene,player,rig){
 const root=new T.Group();root.name='Teleport magic';root.visible=false;scene.add(root);
 const ground=new T.Group(),portal=new T.Group();ground.position.y=.065;portal.position.y=4.22;root.add(ground,portal);
 function glow(color,opacity=1){return new T.MeshBasicMaterial({color,transparent:true,opacity,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});}
 function flatRing(parent,r,w,color){const m=new T.Mesh(new T.RingGeometry(r-w,r,96),glow(color));m.rotation.x=-Math.PI/2;parent.add(m);return m;}
 function lines(parent,segments,color){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(segments,3));const m=new T.LineSegments(g,new T.LineBasicMaterial({color,transparent:true,opacity:1,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));parent.add(m);return m;}
 const gRings=[flatRing(ground,2.18,.025,0x8edfff),flatRing(ground,2.07,.015,0xc2f2ff),flatRing(ground,1.65,.022,0xa6adff),flatRing(ground,1.34,.015,0x9f8fff)];
 const runes=new T.Group(),stars=new T.Group();ground.add(runes,stars);runes.position.y=.009;stars.position.y=.016;
 const runeSeg=[],starSeg=[];
 function line(a,b){runeSeg.push(...a,...b)}
 // A ring of stylised glyphs rather than repeated triangles.
 const glyphs=[
  [[-.085,-.06],[.075,0],[.085,.06],[-.085,-.06],[.025,-.075],[.025,.075]],
  [[-.07,-.065],[.07,-.065],[.07,-.065],[.07,.065],[.07,.065],[-.07,.065],[-.07,.065],[-.07,-.065],[-.06,0],[.06,0]],
  [[-.09,0],[0,.075],[0,.075],[.09,0],[.09,0],[0,-.075],[0,-.075],[-.09,0]],
  [[-.08,-.075],[.08,.075],[-.08,.075],[.08,-.075],[0,-.075],[0,.075]]
 ];
 for(let i=0;i<32;i++){const a=i*Math.PI/16,px=Math.cos(a)*1.86,pz=Math.sin(a)*1.86,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux;const p=(x,z)=>[px+ux*x+vx*z,0,pz+uz*x+vz*z];
  const g=glyphs[i%glyphs.length];for(let j=0;j<g.length;j+=2)line(p(...g[j]),p(...g[j+1]));
  if(i%4===0)line(p(.155,-.045),p(.155,.045));
 }
 for(let i=0;i<2;i++){const p=k=>{const a=k*Math.PI*2/3+i*Math.PI;return [Math.cos(a)*1.57,0,Math.sin(a)*1.57]};for(let k=0;k<3;k++)starSeg.push(...p(k),...p(k+1));}
 const runeMesh=lines(runes,runeSeg,0xc8eaff),starMesh=lines(stars,starSeg,0xa4abff);
 const sigilMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
 uniforms:{clock:{value:0},opacity:{value:0},charge:{value:0}},
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`varying vec2 vUv;uniform float clock;uniform float opacity;uniform float charge;
 float bell(float x){return exp(-x*x);}
 void main(){
  vec2 xy=vUv*2.0-1.0;float r=length(xy),a=r>.0001?atan(xy.y,xy.x):0.0,t=clock;
  float moving=fract(r*2.0-t*.72);
  float wave=bell((moving-.52)*12.0)*smoothstep(.16,.45,r)*(1.0-smoothstep(.84,1.0,r));
  float outer=bell((r-.92)*31.0),inner=bell((r-.69)*38.0);
  float dots=pow(.5+.5*sin(a*32.0-t*3.1),6.0)*bell((r-.79)*42.0);
  float arc=pow(.5+.5*sin(a*6.0+t*2.8),4.0)*outer;
  float innerArc=pow(.5+.5*sin(a*5.0-t*2.4),3.0)*inner;
  float bloom=bell((r-.92)*12.0)*.075+bell((r-.69)*14.0)*.045;
  float alpha=opacity*clamp(.19*wave+.45*arc+.25*innerArc+.35*dots+bloom,0.0,.65)*(1.0-smoothstep(.96,1.0,r));
  vec3 c=mix(vec3(.36,.75,1.0),vec3(.75,.5,1.0),clamp(.6*innerArc+.35*wave,0.0,1.0));
  gl_FragColor=vec4(c,alpha*(.85+.15*charge));
 }`});
 const sigil=new T.Mesh(new T.CircleGeometry(2.36,96),sigilMat);sigil.rotation.x=-Math.PI/2;sigil.position.y=-.004;ground.add(sigil);
 // Airy energy vortex: additive light only, with open gaps and a transparent center.
 const portalRings=[flatRing(portal,1.73,.025,0xc8dfff),flatRing(portal,1.87,.018,0x9a83ff),flatRing(portal,1.56,.016,0x8ce9ff)];
 const discMat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,
  uniforms:{clock:{value:0},opacity:{value:0}},
  vertexShader:`varying vec2 vUv; void main(){
   vUv=uv;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
  }`,
  fragmentShader:`varying vec2 vUv;
   uniform float clock;
   uniform float opacity;
   void main(){
    vec2 xy=vUv*2.0-1.0;
    float r=length(xy);
    float a=r>0.00001?atan(xy.y,xy.x):0.0;
    float t=clock;
    float envelope=(1.0-smoothstep(.91,1.0,r))*smoothstep(.035,.16,r);
    // Counter-moving fine filaments, broken into drifting luminous wisps.
    float warp=.52*sin(a*3.0+r*12.0-t*1.8)+.28*sin(a*7.0-r*18.0+t*2.5);
    float spiral=a*5.0+r*22.0+t*4.6+warp;
    float filament=pow(.5+.5*sin(spiral),9.0);
    float fine=pow(.5+.5*sin(a*9.0+r*35.0+t*6.0-warp*1.6),13.0);
    float gaps=.28+.72*pow(.5+.5*sin(a*3.0-r*7.0+t*2.2),2.0);
    float br=(r-.62)*2.4;float band=exp(-br*br);
    float rimRadius=.84+.022*sin(a*5.0+t*3.1)+.014*sin(a*11.0-t*2.7);
    float dr=r-rimRadius;float rim=exp(-dr*dr*1521.0);
    float rimGlow=exp(-dr*dr*121.0);
    float rimBreak=.17+.83*pow(.5+.5*sin(a*8.0-t*3.8+sin(a*3.0+t)*.8),2.0);
    float ir=(r-.24)*20.0;float inner=exp(-ir*ir)*pow(.5+.5*sin(a*4.0+r*15.0+t*5.0),5.0);
    float cyan=filament*gaps*band*.43+rim*rimBreak*.62+inner*.14;
    float violet=fine*band*.24+rimGlow*.075;
    vec3 color=mix(vec3(.42,.55,1.0),vec3(.48,.92,1.0),clamp(cyan*1.5,0.0,1.0));
    color=mix(color,vec3(.72,.43,1.0),violet/(cyan+violet+.001)*.75);
    float pulse=.93+.07*sin(t*3.4);
    float alpha=clamp((cyan+violet)*envelope*opacity*pulse,0.0,.75);
    gl_FragColor=vec4(color,alpha);
   }`
 });
 const disc=new T.Mesh(new T.CircleGeometry(1.96,96),discMat);disc.rotation.x=-Math.PI/2;disc.position.y=-.014;portal.add(disc);
 const beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{opacity:{value:0},clock:{value:0}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec2 vUv; uniform float opacity; uniform float clock; void main(){float edge=sin(vUv.y*3.14159265);float streak=0.4+0.6*pow(0.5+0.5*sin(vUv.x*75.0+vUv.y*18.0-clock*14.0),3.0);gl_FragColor=vec4(0.35,0.68,1.0,opacity*edge*streak*0.20);}'});
 const beam=new T.Mesh(new T.CylinderGeometry(1.48,1.72,4.16,48,1,true),beamMat);beam.position.y=2.14;root.add(beam);
 const cv=document.createElement('canvas');cv.width=cv.height=64;const ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.2,'rgba(235,248,255,.95)');grad.addColorStop(.48,'rgba(150,210,255,.38)');grad.addColorStop(1,'rgba(120,180,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);const sprite=new T.CanvasTexture(cv);
 const mobile=matchMedia('(any-pointer:coarse)').matches,N=mobile?440:760,chargeN=mobile?224:400,positions=new Float32Array(N*3),colors=new Float32Array(N*3),sizes=new Float32Array(N),pointsGeo=new T.BufferGeometry(),pa=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),ca=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);
 const sa=new T.BufferAttribute(sizes,1).setUsage(T.DynamicDrawUsage);pointsGeo.setAttribute('position',pa);pointsGeo.setAttribute('color',ca);pointsGeo.setAttribute('sparkleSize',sa);
 const pointsMat=new T.PointsMaterial({map:sprite,size:.105,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 pointsMat.onBeforeCompile=shader=>{shader.vertexShader='attribute float sparkleSize;\n'+shader.vertexShader.replace('gl_PointSize = size;','gl_PointSize = size * sparkleSize;');};
 const points=new T.Points(pointsGeo,pointsMat);points.frustumCulled=false;root.add(points);
 // Snapshot the current equipped materials at the start of each fade, not at world boot.
 const original=[];
 function snapshot(){original.length=0;rig.traverseVisible(m=>{if(m.isMesh&&m.geometry?.getAttribute('position'))original.push({mesh:m,material:m.material,shadow:m.castShadow,fade:null});});}
 const fadeMaterials=new Map();let fading=false;
 function restore(){if(!fading)return;for(const o of original){if(o.mesh.material===o.fade)o.mesh.material=o.material;o.mesh.castShadow=o.shadow;o.fade=null;}for(const m of fadeMaterials.values())m.dispose();fadeMaterials.clear();rig.visible=true;fading=false;}
 function cloneFadeMaterial(source){
  if(typeof source?.clone!=='function')return source;
  let material=fadeMaterials.get(source);
  if(!material){
   material=source.clone();material.onBeforeCompile=source.onBeforeCompile;
   material.customProgramCacheKey=source.customProgramCacheKey;material.transparent=true;material.depthWrite=false;
   fadeMaterials.set(source,material);
  }
  return material;
 }
 function dissolve(amount){amount=sat(amount);if(amount<=.001){restore();return;}
  if(!fading){
   snapshot();
   for(const o of original){
    // Material arrays are per-geometry-group slots, not clonable Material instances.
    o.fade=Array.isArray(o.material)?o.material.map(cloneFadeMaterial):cloneFadeMaterial(o.material);
    o.mesh.material=o.fade;
   }
   fading=true;
  }
  for(const [source,m] of fadeMaterials){m.opacity=source.opacity*(1-amount);if(m.emissive){m.emissive.setHex(0x9bdfff);m.emissiveIntensity=amount*.85;}}
  for(const o of original)o.mesh.castShadow=amount<.25&&o.shadow;rig.visible=amount<.985;
 }
 let seed=481;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const noise=Array.from({length:N},()=>[rand(),rand(),rand(),rand()]);
 // Sample triangle surfaces in current world pose, then convert to coordinates relative to cast origin.
 const samples=new Float32Array(N*3),tmp=new T.Vector3(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),origin=new T.Vector3();
 function capture(count=N){
  if(!fading)snapshot();
  player.updateMatrixWorld(true);origin.setFromMatrixPosition(player.matrixWorld);
  const list=original.map(o=>{const g=o.mesh.geometry,p=g.getAttribute('position'),idx=g.index;return {mesh:o.mesh,p,idx,count:Math.floor((idx?idx.count:p.count)/3),weight:Math.max(.01,o.mesh.scale.x*o.mesh.scale.y+o.mesh.scale.y*o.mesh.scale.z+o.mesh.scale.z*o.mesh.scale.x)}});let total=list.reduce((v,o)=>v+o.weight,0);if(!list.length)return;
  for(let i=0;i<count;i++){let k=noise[i][0]*total,o=list[0];for(const a of list){o=a;k-=a.weight;if(k<=0)break;}const j=Math.min(o.count-1,Math.floor(noise[i][1]*o.count))*3,at=n=>o.idx?o.idx.getX(j+n):j+n;o.mesh.getVertexPosition(at(0),va);o.mesh.getVertexPosition(at(1),vb);o.mesh.getVertexPosition(at(2),vc);const r=Math.sqrt(noise[i][2]),q=noise[i][3];tmp.copy(va).multiplyScalar(1-r).addScaledVector(vb,r*(1-q)).addScaledVector(vc,r*q).applyMatrix4(o.mesh.matrixWorld).sub(origin);samples[i*3]=tmp.x;samples[i*3+1]=tmp.y;samples[i*3+2]=tmp.z;}
 }
 let previous={g:0,p:0,b:0,d:0,time:0},departureCaptured=false;
 function render(g,p,b,d,time,particleMode='cast',fade=1,charge=false){
  root.visible=true;ground.visible=g>.001;portal.visible=p>.001;beam.visible=b>.001;
  ground.scale.setScalar((.30+.70*ease(g))*(1+.014*g*Math.sin(time*3.1)));runes.rotation.y=time*.43;stars.rotation.y=-time*.31;
  for(let i=0;i<gRings.length;i++){const m=gRings[i];m.material.opacity=g*fade*(.47+.15*Math.sin(time*2.2+i*1.3));}
  runeMesh.material.opacity=g*fade*(.68+.18*Math.sin(time*3.1));starMesh.material.opacity=g*fade*(.39+.13*Math.sin(time*2.0+.8));
  sigilMat.uniforms.clock.value=time;sigilMat.uniforms.opacity.value=g*fade;sigilMat.uniforms.charge.value=p;
  const portalSize=(.08+.92*ease(p))*(1+.018*Math.sin(time*3.2)*p);
  portal.scale.setScalar(portalSize);portal.rotation.y=-time*.28;
  for(let i=0;i<portalRings.length;i++){const m=portalRings[i];m.material.opacity=p*fade*(.16+.11*Math.sin(time*(2.2+i*.7)+i*2.1));m.scale.setScalar(1+.012*Math.sin(time*2.7+i*2.4));}
  discMat.uniforms.opacity.value=p*fade;discMat.uniforms.clock.value=time;beamMat.uniforms.opacity.value=b*fade;beamMat.uniforms.clock.value=time;
  const intensity=Math.max(g*.28,p*.45,b);points.visible=intensity*fade>.002;pointsMat.opacity=fade;
  const count=charge?chargeN:N;pointsGeo.setDrawRange(0,count);
  for(let i=0;i<count;i++){const k=i*3,[r,u,v,w]=noise[i];let x,y,z,alpha;
   let sparkle=.72+.68*w;
   if(particleMode==='cast'&&time>=(charge?4.3:4)&&i<count*.76){
    // Start at the actual character surface, curl into a rising narrow spiral.
    const q=sat((d-r*.26)/.74),travel=ease(q),turn=(4.1+v*2.1)*travel;
    const sx=samples[k],sy=samples[k+1],sz=samples[k+2],c=Math.cos(turn),sn=Math.sin(turn),curl=Math.sin(q*Math.PI);
    const spread=(1-travel)*(1+.36*curl),ang=r*6.283+turn;
    x=(sx*c-sz*sn)*spread+Math.cos(ang)*.23*curl;
    z=(sx*sn+sz*c)*spread+Math.sin(ang)*.23*curl;
    y=sy+(4.22-sy)*travel+.13*Math.sin(q*Math.PI*2)*curl;
    alpha=ease((d-r*.20)*8)*(1-ease((q-.80)/.20))*(.70+.30*w);
    sparkle=(.50+.75*w)*(1+.58*curl)*(1-.65*ease((q-.76)/.24));
   }
   else if(particleMode==='arrival'&&i<count*.76){
    // Inverse spiral, settling exactly on the sampled surface before fading.
    const q=ease(d),turn=(1-q)*(4.1+v*2.1),c=Math.cos(turn),sn=Math.sin(turn),curl=Math.sin(q*Math.PI);
    const sx=samples[k],sz=samples[k+2],ang=r*6.283+turn;
    x=(sx*c-sz*sn)*q+Math.cos(ang)*.23*curl;
    z=(sx*sn+sz*c)*q+Math.sin(ang)*.23*curl;
    y=4.22+(samples[k+1]-4.22)*q;
    alpha=ease(d*8)*(1-ease((d-.55)/.45))*(.72+.28*w);
    sparkle=(.5+.8*w)*(.6+.7*curl);
   }
   else if(i>=count*.76&&p>.001){
    // Reuse the existing particle pool for flowing sparks that spiral across the aperture.
    const q=(u+time*(.28+.16*w))%1,ang=r*6.283+time*(1.6+.7*v)+q*7.2;
    const rad=(1.86+.13*v)*(1-.82*q)*portalSize;
    x=Math.cos(ang)*rad;z=Math.sin(ang)*rad;y=4.22+.11*Math.sin(ang*2.0+time)*Math.sin(q*Math.PI)+.12*(v-.5);
    alpha=Math.sin(q*Math.PI)*p*(.45+.40*w);
   }
   else{
    // Soft wisps rise along the sigil perimeter, then curve inward.
    const q=(u+time*(.24+.25*w+.65*b))%1,ang=r*6.283+time*(1.2+v*.65)+q*5.2;
    const rad=(1.42+v*.75)*(1-.58*ease(q))*(.30+.70*ease(g));
    x=Math.cos(ang)*rad;z=Math.sin(ang)*rad;y=.08+q*(.55+3.5*p)+.08*Math.sin(ang*2)*Math.sin(q*Math.PI);
    alpha=Math.sin(q*Math.PI)*intensity*(.56+.44*w);sparkle*=.58+.45*Math.sin(q*Math.PI);
   }
   const twinkle=.82+.18*Math.sin(time*(5.0+w*6.0)+r*19.0);alpha=sat(alpha*twinkle);positions[k]=x;positions[k+1]=y;positions[k+2]=z;sizes[i]=sparkle;colors[k]=alpha*(.48+.52*w);colors[k+1]=alpha*(.64+.36*(1-v));colors[k+2]=alpha;
  }
  pa.needsUpdate=ca.needsUpdate=sa.needsUpdate=true;previous={g,p,b,d,time,charge};
 }
 function resetAtPlayer(arrival=false){restore();root.position.copy(player.position);departureCaptured=false;if(arrival)capture();previous={g:0,p:0,b:0,d:0,time:0,charge:false};}
 return {
  get isFading(){return fading;},
  start(){resetAtPlayer();render(0,0,0,0,0)},
  cast(t,charge=false){const depart=charge?4.3:4;if(t>=depart&&!departureCaptured){capture(charge?chargeN:N);departureCaptured=true;}const g=ease(t),p=ease((t-1)/3),q=sat((t-depart)/(5-depart));const b=t>=depart?Math.sin(Math.PI*sat(q*.94))*.7+.30*q:charge?.16*ease((t-3.5)/.8):0;render(g,p,b,q,t,'cast',1,charge);dissolve(ease(q/.86));},
  arrive(){resetAtPlayer(true);render(1,1,.65,0,0,'arrival');dissolve(1);},
  arrival(t){const q=sat(t);render(1-ease(q),1-ease(q),1-ease(q),ease(q),t,'arrival');dissolve(1-ease(q/.83));},
  cancel(){restore();},
  cancelFrame(t){const snapshot=previous;const {g,p,b,d,time,charge}=snapshot;render(g,p,b,d,time+t,'cancel',1-ease(t/.3),charge);previous=snapshot;},
  hide(){restore();root.visible=false;},
 };
}
