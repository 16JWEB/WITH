// Magic charge: independent character pose and reusable, bounded energy effect.
export const CHARGE={id:'magic-charge',name:'마력 응축형',duration:5};
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=sat(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
export function chargePose(seconds){
 const t=Math.max(0,Math.min(5,seconds)),enter=ease(t/.8),growth=ease((t-.65)/3.50),pull=ease((t-4.30)/.70),burst=ease((t-4.15)/.18);
 const pulse=Math.sin(t*8)*.015*growth*(1-pull);
 return {enter,growth,pull,spread:mix(22,12+32*growth,enter),shoulder:mix(0,-62+9*growth,enter),elbow:mix(8,30-12*growth,enter),lift:.19*pull,tilt:enter*(.035-.085*growth)-.10*pull-.045*burst*(1-pull),roll:pulse,ear:enter*(.018+.038*growth)*Math.sin(t*12),eye:enter,orbRadius:(.045+.53*growth)*(1+.12*burst),power:ease((t-.55)/.65)*(1-burst),burst,absorb:ease((t-.8)/1.1),link:ease((t-3.5)/.8),pulse};
}
export function createChargeController({rig,arms,feet,ears,setEyes,articulatedRig}){
 const nodes=[rig,...arms,...feet,...ears],rest=nodes.map(n=>({p:n.position.clone(),r:n.rotation.clone(),s:n.scale.clone()}));
 function resetPose(){nodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.rotation.copy(rest[i].r);n.scale.copy(rest[i].s);});}
 function reset(){resetPose();setEyes(0);}
 function apply(t){resetPose();const p=chargePose(t);rig.position.y+=p.lift;rig.rotation.x+=p.tilt;rig.rotation.z+=p.roll;for(let i=0;i<2;i++){ears[i].rotation.z+=(i?1:-1)*p.ear;ears[i].rotation.x+=p.ear*.4;}setEyes(p.eye);return p;}
 // Use the approved articulated limbs directly, after the shared motion bridge.
 function hands(t){const p=chargePose(t),rad=Math.PI/180;for(const l of articulatedRig.limbs){l.arm.bones[0].rotation.set((p.shoulder-19*p.pull)*rad,0,l.side*p.spread*rad,'ZXY');l.arm.bones[1].rotation.set(-p.elbow*rad,0,0);l.arm.bones[2].rotation.set(12*p.enter*rad,0,0);}rig.updateMatrixWorld(true);}
 return {apply,reset,hands};
}
export function createChargeEffects(T,scene,player,rig,articulatedRig){
 const root=new T.Group();root.name='Magic charge energy';root.visible=false;scene.add(root);
 const orb=new T.Group();root.add(orb);
 const shellMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{clock:{value:0},power:{value:0}},
 vertexShader:`varying vec3 vP;varying vec3 vN;varying vec3 vEye;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.0);vEye=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 vP;varying vec3 vN;varying vec3 vEye;uniform float clock;uniform float power;void main(){vec3 n=normalize(vP);float a=atan(n.z,n.x);float r=1.0-clamp(abs(dot(normalize(vN),normalize(vEye))),0.0,1.0);float rim=r*r;float w=.5+.5*sin(a*5.0+n.y*17.0+clock*5.0);float wave=w*w*w*w;float f=.5+.5*sin(a*8.0-n.y*23.0-clock*4.0);float fine=f*f*f*f;vec3 col=mix(vec3(.35,.78,1.0),vec3(.66,.36,1.0),fine*.7);float alpha=power*clamp(.22*rim+.38*wave+.19*fine,0.0,.7);gl_FragColor=vec4(col,alpha);}`});
 const mobile=typeof matchMedia==='function'&&matchMedia('(any-pointer:coarse)').matches;
 const shell=new T.Mesh(new T.SphereGeometry(1,mobile?16:24,mobile?12:16),shellMat);orb.add(shell);
 const coreMat=new T.MeshBasicMaterial({color:0xc9f5ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const core=new T.Mesh(new T.SphereGeometry(.25,12,8),coreMat);orb.add(core);
 const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d'),grad=c.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.25,'rgba(195,233,255,.85)');grad.addColorStop(.55,'rgba(110,170,255,.24)');grad.addColorStop(1,'rgba(110,170,255,0)');c.fillStyle=grad;c.fillRect(0,0,64,64);const tex=new T.CanvasTexture(cv);
 const haloMat=new T.SpriteMaterial({map:tex,color:0x9acbff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const halo=new T.Sprite(haloMat);halo.scale.setScalar(3.2);orb.add(halo);
 // Sprite glow replaces a transient point light, avoiding global lighting shader variants.
 const rings=[];for(let i=0;i<(mobile?1:2);i++){const m=new T.Mesh(new T.RingGeometry(1.07,1.095,32,1,0,Math.PI*(1.35+i*.25)),new T.MeshBasicMaterial({color:i?0xb49aff:0x8eefff,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));orb.add(m);rings.push(m);}
 const N=mobile?64:112,positions=new Float32Array(N*3),colors=new Float32Array(N*3),geo=new T.BufferGeometry();
 const pa=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),ca=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pa);geo.setAttribute('color',ca);
 const pm=new T.PointsMaterial({map:tex,size:.11,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),points=new T.Points(geo,pm);points.frustumCulled=false;root.add(points);
 // Four curved streams, rendered as softly fading line segments instead of opaque tubes.
 const K=mobile?12:18,L=mobile?2:3,rp=new Float32Array(K*L*6),rc=new Float32Array(K*L*6),rg=new T.BufferGeometry(),rpa=new T.BufferAttribute(rp,3).setUsage(T.DynamicDrawUsage),rca=new T.BufferAttribute(rc,3).setUsage(T.DynamicDrawUsage);rg.setAttribute('position',rpa);rg.setAttribute('color',rca);
 const streams=new T.LineSegments(rg,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));streams.frustumCulled=false;root.add(streams);
 let seed=931;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}const noise=Array.from({length:N},()=>[rnd(),rnd(),rnd(),rnd()]);
 const center=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),forward=new T.Vector3(),origin=new T.Vector3(),frozen=new T.Vector3();let captured=false,lastTick=-Infinity;
 const burstFrom=new Float32Array(N*3),burstDir=new Float32Array(N*3),burstRadius=new Float32Array(N);
 // Precompute spherical burst directions, no per-frame random generation.
 for(let i=0;i<N;i++){const [r,u,v,w]=noise[i],az=r*Math.PI*2,yy=u*2-1,rr=Math.sqrt(Math.max(0,1-yy*yy)),k=i*3;burstDir[k]=Math.cos(az)*rr;burstDir[k+1]=yy;burstDir[k+2]=Math.sin(az)*rr;burstRadius[i]=.85+1.05*v;}
 function hide(){root.visible=false;captured=false;lastTick=-Infinity;}
 function start(){hide();root.position.copy(player.position);}
 function update(t){
  const p=chargePose(t),bursting=t>=4.15;root.visible=t>.55&&t<5;if(!root.visible)return;
  const firstBurst=bursting&&!captured;
  orb.visible=p.power>.001;streams.visible=!bursting&&p.absorb>.001;
  if(!captured){
   // The controller already updated world matrices. Read them without another skeleton traversal.
   origin.setFromMatrixPosition(player.matrixWorld);a.setFromMatrixPosition(articulatedRig.limbs[0].arm.bones[2].matrixWorld);b.setFromMatrixPosition(articulatedRig.limbs[1].arm.bones[2].matrixWorld);
   forward.set(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));
   center.copy(a).add(b).multiplyScalar(.5).sub(origin).addScaledVector(forward,.28+.15*p.growth);center.y+=.07;
  }
  if(orb.visible){orb.position.copy(center);orb.scale.setScalar(p.orbRadius*(1+.025*Math.sin(t*12)));shellMat.uniforms.clock.value=t;shellMat.uniforms.power.value=p.power;coreMat.opacity=p.power*(.65+.18*p.growth);core.scale.setScalar(.8+.65*p.growth);haloMat.opacity=p.power*(.40+.25*p.growth);for(let i=0;i<rings.length;i++){rings[i].rotation.set(.8+i*1.5,t*(i?-1.8:2.5),t*.7+i);rings[i].material.opacity=p.power*(.42+.22*p.growth);}}
  // Keep the burst boundary exact even if the normal particle update is throttled.
  if(firstBurst){frozen.copy(center);captured=true;burstFrom.set(positions);}
  if(!firstBurst&&t-lastTick<(mobile?1/30:1/40))return;lastTick=t;
  const absorb=p.absorb*p.power,radius=1.25+1.05*p.growth;
  for(let i=0;i<N;i++){
   const [r,u,v,w]=noise[i],k=i*3;let x,y,z,alpha;
   if(bursting){
    // First scatter outward, then curve towards the portal. Every fragment reaches the same aperture.
    const q=sat((t-4.15)/.85),scatter=ease(q/.24),suck=ease((q-.20)/.80),angle=suck*(3.0+v*2.0);
    const fromX=mix(burstFrom[k],frozen.x+burstDir[k]*.53,.68),fromY=mix(burstFrom[k+1],frozen.y+burstDir[k+1]*.53,.68),fromZ=mix(burstFrom[k+2],frozen.z+burstDir[k+2]*.53,.68);
    const dx=fromX-frozen.x+burstDir[k]*burstRadius[i]*scatter,dz=fromZ-frozen.z+burstDir[k+2]*burstRadius[i]*scatter;
    const cs=Math.cos(angle),sn=Math.sin(angle);
    x=(frozen.x+dx*cs-dz*sn)*(1-suck);z=(frozen.z+dx*sn+dz*cs)*(1-suck);
    y=mix(Math.max(.12,fromY+burstDir[k+1]*burstRadius[i]*scatter+.22*scatter),4.22,suck);
    alpha=(.64+.36*w)*(.65+.35*scatter)*(1-ease((q-.82)/.18));
   }else{
    const phase=(u+t*(.34+.42*p.growth+.13*w))%1,travel=phase*phase,ang=r*6.283+t*(1.6+v*.9)+travel*6.4,rad=mix(radius*(.72+.4*v),p.orbRadius*.82,travel);
    x=center.x+Math.cos(ang)*rad;y=center.y+mix((w-.36)*2.25,0,travel)+.25*Math.sin(ang*1.5)*Math.sin(Math.PI*phase);z=center.z+Math.sin(ang)*rad;
    alpha=sat(Math.sin(Math.PI*phase)*absorb);
   }
   positions[k]=x;positions[k+1]=y;positions[k+2]=z;colors[k]=alpha*(.44+.48*w);colors[k+1]=alpha*(.62+.38*v);colors[k+2]=alpha;
  }
  pa.needsUpdate=ca.needsUpdate=true;
  if(!streams.visible)return;
  for(let j=0;j<L;j++)for(let i=0;i<K;i++)for(let e=0;e<2;e++){
   const u=(i+e)/K,ang=j*Math.PI*2/L+t*2.2+u*6.6,rad=mix(radius,p.orbRadius,u*u),k=(j*K+i)*6+e*3;
   rp[k]=center.x+Math.cos(ang)*rad;rp[k+1]=center.y+(1-u)*(.42+.50*Math.sin(ang*.5+j));rp[k+2]=center.z+Math.sin(ang)*rad;
   const alpha=Math.sin(Math.PI*u)*absorb*(.30+.18*Math.sin(t*5-u*9+j));rc[k]=alpha*.56;rc[k+1]=alpha*.85;rc[k+2]=alpha;
  }
  rpa.needsUpdate=rca.needsUpdate=true;
 }
 return {start,update,hide};
}
