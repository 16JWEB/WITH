// Magic charge: independent character pose and reusable, bounded energy effect.
export const CHARGE={id:'magic-charge',name:'마력 응축형',duration:5};
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=sat(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
export function chargePose(seconds){
 const t=Math.max(0,Math.min(5,seconds)),enter=ease(t/.8),growth=ease((t-.65)/3.65),pull=ease((t-4.3)/.7);
 const pulse=Math.sin(t*8)*.015*growth*(1-pull);
 return {enter,growth,pull,spread:mix(22,12+32*growth,enter),shoulder:mix(0,-62+9*growth,enter),elbow:mix(8,30-12*growth,enter),lift:.19*pull,tilt:enter*(.035-.085*growth)-.10*pull,roll:pulse,ear:enter*(.018+.038*growth)*Math.sin(t*12),eye:enter,orbRadius:(.045+.53*growth)*(1-.8*pull),power:ease((t-.55)/.65)*(1-ease((t-4.62)/.38)),absorb:ease((t-.8)/1.1),link:ease((t-3.5)/.8),pulse};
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
 const shellMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false,uniforms:{clock:{value:0},power:{value:0}},
 vertexShader:`varying vec3 vP;varying vec3 vN;varying vec3 vEye;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.0);vEye=normalize(-p.xyz);gl_Position=projectionMatrix*p;}`,
 fragmentShader:`varying vec3 vP;varying vec3 vN;varying vec3 vEye;uniform float clock;uniform float power;void main(){vec3 n=normalize(vP);float a=atan(n.z,n.x);float rim=pow(1.0-abs(dot(normalize(vN),normalize(vEye))),2.4);float wave=pow(.5+.5*sin(a*5.0+n.y*17.0+clock*5.0+.7*sin(n.y*16.0-clock*2.0)),7.0);float fine=pow(.5+.5*sin(a*9.0-n.y*28.0-clock*6.0),10.0);vec3 col=mix(vec3(.35,.78,1.0),vec3(.66,.36,1.0),fine*.7);float alpha=power*clamp(.22*rim+.38*wave+.19*fine,0.0,.7);gl_FragColor=vec4(col,alpha);}`});
 const shell=new T.Mesh(new T.SphereGeometry(1,40,28),shellMat);orb.add(shell);
 const coreMat=new T.MeshBasicMaterial({color:0xc9f5ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const core=new T.Mesh(new T.SphereGeometry(.25,24,16),coreMat);orb.add(core);
 const cv=document.createElement('canvas');cv.width=cv.height=64;const c=cv.getContext('2d'),grad=c.createRadialGradient(32,32,0,32,32,32);grad.addColorStop(0,'rgba(255,255,255,1)');grad.addColorStop(.25,'rgba(195,233,255,.85)');grad.addColorStop(.55,'rgba(110,170,255,.24)');grad.addColorStop(1,'rgba(110,170,255,0)');c.fillStyle=grad;c.fillRect(0,0,64,64);const tex=new T.CanvasTexture(cv);
 const haloMat=new T.SpriteMaterial({map:tex,color:0x9acbff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const halo=new T.Sprite(haloMat);halo.scale.setScalar(3.2);orb.add(halo);
 const light=new T.PointLight(0x89c9ff,0,3.4,2);orb.add(light);
 const rings=[];for(let i=0;i<2;i++){const m=new T.Mesh(new T.RingGeometry(1.07,1.095,72,1,0,Math.PI*(1.35+i*.25)),new T.MeshBasicMaterial({color:i?0xb49aff:0x8eefff,transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));orb.add(m);rings.push(m);}
 const N=matchMedia('(any-pointer:coarse)').matches?112:192,positions=new Float32Array(N*3),colors=new Float32Array(N*3),geo=new T.BufferGeometry();
 const pa=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),ca=new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pa);geo.setAttribute('color',ca);
 const pm=new T.PointsMaterial({map:tex,size:.11,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),points=new T.Points(geo,pm);points.frustumCulled=false;root.add(points);
 // Four curved streams, rendered as softly fading line segments instead of opaque tubes.
 const K=30,L=4,rp=new Float32Array(K*L*6),rc=new Float32Array(K*L*6),rg=new T.BufferGeometry(),rpa=new T.BufferAttribute(rp,3).setUsage(T.DynamicDrawUsage),rca=new T.BufferAttribute(rc,3).setUsage(T.DynamicDrawUsage);rg.setAttribute('position',rpa);rg.setAttribute('color',rca);
 const streams=new T.LineSegments(rg,new T.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));streams.frustumCulled=false;root.add(streams);
 let seed=931;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}const noise=Array.from({length:N},()=>[rnd(),rnd(),rnd(),rnd()]);
 const center=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),forward=new T.Vector3(),qrot=new T.Quaternion(),origin=new T.Vector3(),frozen=new T.Vector3();let captured=false;
 function hide(){root.visible=false;light.intensity=0;captured=false;}
 function start(){hide();root.position.copy(player.position);}
 function update(t){
  const p=chargePose(t);root.visible=p.power>.001;light.intensity=0;if(!root.visible)return;
  player.updateMatrixWorld(true);origin.setFromMatrixPosition(player.matrixWorld);articulatedRig.limbs[0].arm.bones[2].getWorldPosition(a);articulatedRig.limbs[1].arm.bones[2].getWorldPosition(b);
  player.getWorldQuaternion(qrot);forward.set(0,0,1).applyQuaternion(qrot);
  center.copy(a).add(b).multiplyScalar(.5).sub(origin).addScaledVector(forward,.28+.15*p.growth);center.y+=.07;
  if(t>=4.3){if(!captured){frozen.copy(center);captured=true;}center.copy(frozen);center.x*=1-p.pull;center.z*=1-p.pull;center.y=mix(frozen.y,4.22,p.pull);}
  orb.position.copy(center);orb.scale.setScalar(p.orbRadius*(1+.025*Math.sin(t*12)));shellMat.uniforms.clock.value=t;shellMat.uniforms.power.value=p.power;
  coreMat.opacity=p.power*(.65+.18*p.growth);core.scale.setScalar(.8+.65*p.growth);haloMat.opacity=p.power*(.34+.25*p.growth);light.intensity=p.power*(.35+2.2*p.growth)*Math.max(.25,p.orbRadius/.575);
  for(let i=0;i<rings.length;i++){rings[i].rotation.set(.8+i*1.5,t*(i? -1.8:2.5),t*.7+i);rings[i].material.opacity=p.power*(.42+.22*p.growth);}
  const absorb=p.absorb*p.power*(1-p.pull),radius=1.25+1.05*p.growth;
  for(let i=0;i<N;i++){const [r,u,v,w]=noise[i],phase=(u+t*(.34+.42*p.growth+.13*w))%1,travel=phase*phase,ang=r*6.283+t*(1.6+v*.9)+travel*6.4;
   const rad=mix(radius*(.72+.4*v),p.orbRadius*.82,travel)*(1-.52*p.pull),k=i*3;
   positions[k]=center.x+Math.cos(ang)*rad;positions[k+1]=center.y+mix((w-.36)*2.25,0,travel)+.25*Math.sin(ang*1.5)*Math.sin(Math.PI*phase);positions[k+2]=center.z+Math.sin(ang)*rad;
   const alpha=sat(Math.sin(Math.PI*phase)*(absorb+.75*p.link*p.power*p.pull));colors[k]=alpha*(.44+.48*w);colors[k+1]=alpha*(.62+.38*v);colors[k+2]=alpha;
  }
  pa.needsUpdate=ca.needsUpdate=true;
  for(let j=0;j<L;j++)for(let i=0;i<K;i++)for(let e=0;e<2;e++){
   const u=(i+e)/K,ang=j*Math.PI/2+t*2.2+u*6.6,rad=mix(radius,p.orbRadius,u*u)*(1-.65*p.pull),k=(j*K+i)*6+e*3;
   rp[k]=center.x+Math.cos(ang)*rad;rp[k+1]=center.y+(1-u)*(.42+.50*Math.sin(ang*.5+j));rp[k+2]=center.z+Math.sin(ang)*rad;
   const alpha=Math.sin(Math.PI*u)*absorb*(.30+.18*Math.sin(t*5-u*9+j));rc[k]=alpha*.56;rc[k+1]=alpha*.85;rc[k+2]=alpha;
  }
  rpa.needsUpdate=rca.needsUpdate=true;
 }
 return {start,update,hide};
}
