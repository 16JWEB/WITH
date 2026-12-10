// Cosmetic, non-targeted Pikachu idle. No world movement, hits or projectiles.
export const PIKACHU_IDLE_WAIT=8,PIKACHU_IDLE_DURATION=2.05;
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=sat(x);return x*x*(3-2*x);};
export function samplePikachuElectric(t){
 const prep=ease(t/.32)*(1-ease((t-.32)/.20));
 const air=sat((t-.32)/.90),jump=t>.32&&t<1.22?.66*4*air*(1-air):0;
 const tuck=ease((t-.32)/.20)*(1-ease((t-.88)/.30));
 const landing=ease((t-1.12)/.12)*(1-ease((t-1.24)/.28));
 const hands=ease(t/.32)*(1-ease((t-1.06)/.40));
 const charge=ease((t-.12)/.30)*(1-ease((t-1.23)/.33));
 const burst=ease((t-.49)/.13)*(1-ease((t-.94)/.38));
 return {prep,jump,tuck,landing,hands,charge,burst,closed:t>=.28&&t<1.08};
}
const states=new WeakMap(),ARCS=9,SEGMENTS=6,COUNT=ARCS*SEGMENTS;
function makeFX(T,rig){
 const group=new T.Group();group.name='Pikachu local body electricity';group.visible=false;rig.add(group);
 const geo=new T.CylinderGeometry(1,1,1,5,1,true);
 const material=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const core=new T.InstancedMesh(geo,material(0xfff9ba,.95),COUNT);
 const glow=new T.InstancedMesh(geo,material(0xffb600,.28),COUNT);
 for(const mesh of [glow,core]){mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);}
 return {group,core,glow,a:new T.Vector3(),b:new T.Vector3(),dir:new T.Vector3(),up:new T.Vector3(0,1,0),dummy:new T.Object3D()};
}
function drawFX(f,t,p){
 const power=Math.max(p.charge*.45,p.burst);f.group.visible=power>.02;if(!f.group.visible)return;
 f.core.material.opacity=.88*power;f.glow.material.opacity=.31*power;
 const seed=Math.floor(t*13),noise=i=>{const x=Math.sin(i*127.1+seed*311.7)*43758.5453;return (x-Math.floor(x))*2-1;};
 let n=0;
 for(let j=0;j<ARCS;j++){
  const angle=j*2.399963+noise(j+71)*.24;
  const baseY=j<2?1.30:.65+(j%4)*.34;
  for(let k=0;k<=SEGMENTS;k++){
   const u=k/SEGMENTS,theta=angle+u*(j%2?-.85:.85)+noise(j*29+k)*.20;
   const radius=.62+u*(.21+.48*p.burst)+.12*Math.sin(Math.PI*u)+.09*noise(j*37+k+11);
   f.b.set(Math.cos(theta)*radius,Math.max(.17,baseY+(u-.3)*(.45+.45*p.burst)+noise(j*43+k+19)*.17),Math.sin(theta)*radius);
   if(k){
    f.dir.subVectors(f.b,f.a);const len=f.dir.length();
    f.dummy.position.copy(f.a).addScaledVector(f.dir,.5);
    f.dummy.quaternion.setFromUnitVectors(f.up,f.dir.normalize());
    const width=.018+.013*p.burst;
    f.dummy.scale.set(width,len,width);f.dummy.updateMatrix();f.core.setMatrixAt(n,f.dummy.matrix);
    f.dummy.scale.set(width*2.6,len,width*2.6);f.dummy.updateMatrix();f.glow.setMatrixAt(n,f.dummy.matrix);n++;
   }
   f.a.copy(f.b);
  }
 }
 f.core.instanceMatrix.needsUpdate=f.glow.instanceMatrix.needsUpdate=true;
}
export function stepPikachuElectric(T,rig,limbs,dt,eligible,setEyes,mayResetEyes){
 let s=states.get(rig);
 if(!s){if(!eligible)return false;s={wait:0,age:-1,fx:null,eyes:false};states.set(rig,s);}
 function reset(){s.wait=0;s.age=-1;if(s.fx)s.fx.group.visible=false;if(s.eyes&&mayResetEyes)setEyes(0);s.eyes=false;}
 if(!eligible){reset();return false;}
 dt=Math.min(.25,Math.max(0,Number.isFinite(dt)?dt:0));
 if(s.age<0){s.wait+=dt;if(s.wait<PIKACHU_IDLE_WAIT)return false;s.age=0;}
 s.age+=dt;if(s.age>=PIKACHU_IDLE_DURATION){reset();return false;}
 const p=samplePikachuElectric(s.age),mix=T.MathUtils.lerp;
 // The world animation has already written a fresh neutral pose this frame.
 // Offset only the cosmetic rig; leave player position and physics untouched.
 rig.position.y+=p.jump-.025*p.prep;
 rig.rotation.x+=.12*p.prep+.22*p.tuck+.10*p.landing;
 rig.scale.y*=1-.075*p.prep-.07*p.landing;
 for(const l of limbs){
  const [shoulder,elbow,wrist]=l.arm.bones,[hip,knee,ankle]=l.leg.bones;
  shoulder.rotation.x=mix(shoulder.rotation.x,-.95,p.hands);
  shoulder.rotation.z=mix(shoulder.rotation.z,-l.side*.10,p.hands);
  elbow.rotation.x=mix(elbow.rotation.x,-1.05,p.hands);
  wrist.rotation.x=mix(wrist.rotation.x,-.15,p.hands);
  const bend=Math.max(p.tuck,p.prep*.28,p.landing*.25);
  hip.rotation.x=mix(hip.rotation.x,-.60,bend);
  knee.rotation.x=mix(knee.rotation.x,1.16,bend);
  ankle.rotation.x=mix(ankle.rotation.x,-.36,bend);
 }
 if(p.closed!==s.eyes){setEyes(p.closed?2:0);s.eyes=p.closed;}
 rig.updateMatrixWorld(true);
 if(!s.fx&&p.charge>.02)s.fx=makeFX(T,rig);
 if(s.fx)drawFX(s.fx,s.age,p);
 return true;
}
