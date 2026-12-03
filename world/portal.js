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
 const gRings=[flatRing(ground,2.18,.045,0x8edfff),flatRing(ground,2.07,.025,0xc2f2ff),flatRing(ground,1.65,.028,0xa6adff)];
 const runes=new T.Group();ground.add(runes);const runeSeg=[];
 function line(a,b){runeSeg.push(...a,...b)}
 for(let i=0;i<24;i++){const a=i*Math.PI/12,px=Math.cos(a)*1.86,pz=Math.sin(a)*1.86,ux=Math.cos(a),uz=Math.sin(a),vx=-uz,vz=ux;const p=(x,z)=>[px+ux*x+vx*z,.008,pz+uz*x+vz*z];line(p(-.085,-.045),p(.08,-.045));line(p(.08,-.045),p(.035,.065));line(p(.035,.065),p(-.085,-.045));if(i%3===0)line(p(-.07,.06),p(.08,.06));}
 for(let i=0;i<2;i++){const p=k=>{const a=k*Math.PI*2/3+i*Math.PI;return [Math.cos(a)*1.60,.009,Math.sin(a)*1.60]};for(let k=0;k<3;k++)line(p(k),p(k+1));}
 const runeMesh=lines(runes,runeSeg,0xc8eaff);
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
    float band=exp(-pow((r-.62)*2.4,2.0));
    float rimRadius=.84+.022*sin(a*5.0+t*3.1)+.014*sin(a*11.0-t*2.7);
    float rim=exp(-pow((r-rimRadius)*39.0,2.0));
    float rimGlow=exp(-pow((r-rimRadius)*11.0,2.0));
    float rimBreak=.17+.83*pow(.5+.5*sin(a*8.0-t*3.8+sin(a*3.0+t)*.8),2.0);
    float inner=exp(-pow((r-.24)*20.0,2.0))*pow(.5+.5*sin(a*4.0+r*15.0+t*5.0),5.0);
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
 const N=matchMedia('(any-pointer:coarse)').matches?440:760,positions=new Float32Array(N*3),colors=new Float32Array(N*3),pointsGeo=new T.BufferGeometry(),pa=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),ca=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);
 pointsGeo.setAttribute('position',pa);pointsGeo.setAttribute('color',ca);
 const pointsMat=new T.PointsMaterial({map:sprite,size:.105,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const points=new T.Points(pointsGeo,pointsMat);points.frustumCulled=false;root.add(points);
 const original=[];rig.traverse(m=>{if(m.isMesh){original.push({mesh:m,material:m.material,shadow:m.castShadow,fade:null});}});
 function restore(){for(const o of original){o.mesh.material=o.material;o.mesh.castShadow=o.shadow;if(o.fade){o.fade.dispose();o.fade=null;}}rig.visible=true;}
 function dissolve(amount){amount=sat(amount);if(amount<=.001){restore();return;}for(const o of original){if(!o.fade){o.fade=o.material.clone();o.fade.onBeforeCompile=o.material.onBeforeCompile;o.fade.customProgramCacheKey=o.material.customProgramCacheKey;o.fade.transparent=true;o.fade.depthWrite=false;o.mesh.material=o.fade;}o.fade.opacity=1-amount;if(o.fade.emissive){o.fade.emissive.setHex(0x9bdfff);o.fade.emissiveIntensity=amount*.85;}o.mesh.castShadow=amount<.25&&o.shadow;}rig.visible=amount<.985;}
 let seed=481;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
 const noise=Array.from({length:N},()=>[rand(),rand(),rand(),rand()]);
 // Sample triangle surfaces in current world pose, then convert to coordinates relative to cast origin.
 const samples=new Float32Array(N*3),tmp=new T.Vector3(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),origin=new T.Vector3();
 function capture(){
  player.updateMatrixWorld(true);origin.setFromMatrixPosition(player.matrixWorld);
  const list=original.map(o=>{const g=o.mesh.geometry,p=g.getAttribute('position'),idx=g.index;return {mesh:o.mesh,p,idx,count:Math.floor((idx?idx.count:p.count)/3),weight:Math.max(.01,o.mesh.scale.x*o.mesh.scale.y+o.mesh.scale.y*o.mesh.scale.z+o.mesh.scale.z*o.mesh.scale.x)}});let total=list.reduce((v,o)=>v+o.weight,0);
  for(let i=0;i<N;i++){let k=noise[i][0]*total,o=list[0];for(const a of list){o=a;k-=a.weight;if(k<=0)break;}const j=Math.min(o.count-1,Math.floor(noise[i][1]*o.count))*3,at=n=>o.idx?o.idx.getX(j+n):j+n;o.mesh.getVertexPosition(at(0),va);o.mesh.getVertexPosition(at(1),vb);o.mesh.getVertexPosition(at(2),vc);const r=Math.sqrt(noise[i][2]),q=noise[i][3];tmp.copy(va).multiplyScalar(1-r).addScaledVector(vb,r*(1-q)).addScaledVector(vc,r*q).applyMatrix4(o.mesh.matrixWorld).sub(origin);samples.set([tmp.x,tmp.y,tmp.z],i*3);}
 }
 let previous={g:0,p:0,b:0,d:0,time:0},departureCaptured=false;
 function render(g,p,b,d,time,particleMode='cast',fade=1){
  root.visible=true;ground.visible=g>.001;portal.visible=p>.001;beam.visible=b>.001;
  ground.scale.setScalar(.30+.70*ease(g));runes.rotation.y=time*.75;
  for(const m of gRings)m.material.opacity=g*.94*fade;runeMesh.material.opacity=g*.86*fade;
  const portalSize=(.08+.92*ease(p))*(1+.018*Math.sin(time*3.2)*p);
  portal.scale.setScalar(portalSize);portal.rotation.y=-time*.28;
  for(let i=0;i<portalRings.length;i++){const m=portalRings[i];m.material.opacity=p*fade*(.16+.11*Math.sin(time*(2.2+i*.7)+i*2.1));m.scale.setScalar(1+.012*Math.sin(time*2.7+i*2.4));}
  discMat.uniforms.opacity.value=p*fade;discMat.uniforms.clock.value=time;beamMat.uniforms.opacity.value=b*fade;beamMat.uniforms.clock.value=time;
  const intensity=Math.max(g*.28,p*.45,b);points.visible=intensity*fade>.002;pointsMat.opacity=fade;
  for(let i=0;i<N;i++){const k=i*3,[r,u,v,w]=noise[i];let x,y,z,alpha;
   if(particleMode==='cast'&&time>=4&&i<N*.76){const q=sat((d-r*.35)/.65),travel=ease(q),ang=r*6.283+travel*3.4;x=samples[k]*(1-travel)+Math.cos(ang)*.32*Math.sin(Math.PI*travel);z=samples[k+2]*(1-travel)+Math.sin(ang)*.32*Math.sin(Math.PI*travel);y=samples[k+1]+(4.22-samples[k+1])*travel;alpha=ease((d-r*.25)*5)*(1-ease((q-.85)/.15));}
   else if(particleMode==='arrival'&&i<N*.76){const q=ease(d),ang=r*6.283+(1-q)*3.4;x=samples[k]*q+Math.cos(ang)*.45*(1-q);z=samples[k+2]*q+Math.sin(ang)*.45*(1-q);y=4.22+(samples[k+1]-4.22)*q;alpha=(1-q)*.95;}
   else if(i>=N*.76&&p>.001){
    // Reuse the existing particle pool for flowing sparks that spiral across the aperture.
    const q=(u+time*(.28+.16*w))%1,ang=r*6.283+time*(1.6+.7*v)+q*7.2;
    const rad=(1.86+.13*v)*(1-.82*q)*portalSize;
    x=Math.cos(ang)*rad;z=Math.sin(ang)*rad;y=4.22+.11*Math.sin(ang*2.0+time)*Math.sin(q*Math.PI)+.12*(v-.5);
    alpha=Math.sin(q*Math.PI)*p*(.45+.40*w);
   }
   else{const q=(u+time*(b>.01?1.35:.27))%1,ang=r*6.283+time*2.1+q*4.5,rad=(.7+v*.85)*(1-.48*q);x=Math.cos(ang)*rad;z=Math.sin(ang)*rad;y=.08+q*(p>.01?4.1:1.0);alpha=Math.sin(q*Math.PI)*intensity;}
   positions[k]=x;positions[k+1]=y;positions[k+2]=z;colors[k]=alpha*(.48+.52*w);colors[k+1]=alpha*(.77+.23*w);colors[k+2]=alpha;
  }
  pa.needsUpdate=ca.needsUpdate=true;previous={g,p,b,d,time};
 }
 function resetAtPlayer(){restore();root.position.copy(player.position);departureCaptured=false;capture();previous={g:0,p:0,b:0,d:0,time:0};}
 return {
  start(){resetAtPlayer();render(0,0,0,0,0)},
  cast(t){if(t>=4&&!departureCaptured){capture();departureCaptured=true;}const g=ease(t),p=ease((t-1)/3),q=sat(t-4);const b=t>=4?Math.sin(Math.PI*sat(q*.94))* .7+.30*q:0;render(g,p,b,q,t);dissolve(ease(q/.86));},
  arrive(){resetAtPlayer();render(1,1,.65,0,0,'arrival');dissolve(1);},
  arrival(t){const q=sat(t);render(1-ease(q),1-ease(q),1-ease(q),ease(q),t,'arrival');dissolve(1-ease(q/.83));},
  cancel(){restore();},
  cancelFrame(t){const snapshot=previous;const {g,p,b,d,time}=snapshot;render(g,p,b,d,time+t,'cancel',1-ease(t/.3));previous=snapshot;},
  hide(){restore();root.visible=false;},
 };
}
