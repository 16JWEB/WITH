// Production motion bridge for the approved V3 1.2 limb geometry.
// Existing motion controllers write invisible pose channels; only skinned limbs are rendered.
import {makeLimb} from './rig-v3.js?v=3';
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sat=x=>clamp(x,0,1),ease=x=>{x=sat(x);return x*x*(3-2*x);},mix=(a,b,t)=>a+(b-a)*t;
export function createWorldRig(T,rig,material,arms,feet,{heightAt=null,existing=false}={}){
 const restA=arms.map(a=>a.position.clone()),restF=feet.map(f=>f.position.clone());
 function limb(side,kind){if(!existing)return makeLimb(T,material,{side,kind});const name=(side<0?'L ':'R ')+kind,group=rig.getObjectByName(name),skin=group?.getObjectByName(name+' skin');if(!skin?.skeleton||skin.skeleton.bones.length!==3)throw Error('Preview limb missing: '+name);return {group,skin,bones:skin.skeleton.bones};}
 const limbs=[-1,1].map(side=>({side,arm:limb(side,'arm'),leg:limb(side,'leg')}));
 const legRest=limbs.map(l=>l.leg.group.position.clone());
 const contacts=limbs.map(l=>{if(!existing)rig.add(l.arm.group,l.leg.group);let point=l.leg.bones[2].getObjectByName('Foot contact');if(!point){point=new T.Object3D();point.name='Foot contact';point.position.set(0,-.075,.036);l.leg.bones[2].add(point);}return {children:[point]};});
 const tmp=new T.Vector3();
 // All angles are degrees and use the same axes as the approved V3 preview.
 const neutral=[22,0,8,0,0,7,0],crouch=[30,-15,34,0,-48,85,-30],takeoff=[72,-5,12,0,-12,18,-8],tuck=[-10,-35,105,12,-12,26,-12];
 const blend=(a,b,t)=>a.map((x,i)=>mix(x,b[i],sat(t)));
 function write(l,v){const [spread,shoulder,elbow,wrist,hip,knee,ankle]=v.map(x=>x*rad);
  l.arm.bones[0].rotation.set(shoulder,0,l.side*spread,'ZXY');l.arm.bones[1].rotation.set(-elbow,0,0);l.arm.bones[2].rotation.set(wrist,0,0);
  l.leg.bones[0].rotation.set(hip,0,l.side*.055);l.leg.bones[1].rotation.set(knee,0,0);l.leg.bones[2].rotation.set(ankle,0,0);
 }
 function basePose(i){
  const a=arms[i],f=feet[i],side=limbs[i].side,ax=a.position.x-restA[i].x,ay=a.position.y-restA[i].y,az=a.position.z-restA[i].z,fy=f.position.y-restF[i].y,fz=f.position.z-restF[i].z;
  return [clamp(22+side*a.rotation.z/rad*.9+side*ax*65,-15,135),clamp(a.rotation.x/rad-az*45-ay*38,-95,85),clamp(8+Math.abs(a.rotation.x/rad)*.45+Math.max(0,ay)*65,8,85),0,clamp(-fz*155+f.rotation.x/rad*.25,-75,85),clamp(7+Math.max(0,fy)*230,7,100),clamp(-f.rotation.x/rad*.35-Math.max(0,fy)*45,-50,40)];
 }
 function sampleSole(l){
  const skin=l.leg.skin,n=skin.geometry.attributes.position.count;let y=Infinity;
  // Subsample the continuous skin during live play; no temporary meshes or arrays.
  for(let j=0;j<n;j+=5){skin.getVertexPosition(j,tmp);tmp.applyMatrix4(skin.matrixWorld);y=Math.min(y,tmp.y-(heightAt?.(tmp.x,tmp.z)??0));}
  skin.getVertexPosition(n-1,tmp);tmp.applyMatrix4(skin.matrixWorld);return Math.min(y,tmp.y-(heightAt?.(tmp.x,tmp.z)??0));
 }
 let skateGroundY=null;
 let lastBlendKey=null,lastPose=[null,null],blendFrom=[null,null],blendAge=.16;
 function sync({dash=null,axel=null,landing=null,air=false,airDash=false,seat=0,seatExtend=false,cast=null,castTime=0,ground=true,blendKey=null,dt=0}={}){
  if(blendKey===null){lastBlendKey=null;lastPose=[null,null];blendAge=.16;}else if(blendKey!==lastBlendKey){const bridge=lastBlendKey!==null&&(blendKey.startsWith('basic')||lastBlendKey.startsWith('basic'));blendFrom=lastPose.map(v=>v?.slice()??null);blendAge=bridge?0:.16;lastBlendKey=blendKey;}
  const alpha=ease(blendAge/.16);
  for(let i=0;i<2;i++){
   const l=limbs[i];let v=basePose(i);
   // Seated paws must reach past the round belly without shifting the seat or stand pose.
   // Only ordinary seats use this offset; ride seats retain their tucked legs.
   const seatReach=seatExtend?sat(seat):0;
   l.leg.group.position.copy(legRest[i]);
   l.leg.group.position.y-=.064*seatReach;
   l.leg.group.position.z+=.251*seatReach;
   if(cast==='air-meditation'){const q=ease(castTime/.85);v=blend(neutral,[-10,-35,100,l.side*12,-45,95,-35],q);}
   else if(cast==='magic-dance'){const raise=clamp((arms[i].position.y-restA[i].y)*2.8,0,1);v[0]=clamp(v[0]+raise*18,0,130);v[2]=mix(v[2],55,raise);}
   else if(seat>0){v=blend(neutral,seatExtend?[15,-10,25,0,-84,24,-14]:[15,-10,25,0,-82,83,-5],seat);}
   else if(axel){const q=sat(axel.age/1.20),t=ease(q/.16)*(1-ease((q-.80)/.20));v=blend(takeoff,tuck,t);v[3]=l.side*12*t;}
   else if(landing){const q=1-ease((landing.age-.14)/(.52-.14)),planted=i===landing.support;v=blend(neutral,planted?[72,-10,12,0,-35,64,-25]:[72,-10,12,0,48,22,-12],q);}
   else if(dash){
    const q=ease(dash.age/.15)*(1-ease((dash.age-.67)/.23))*(dash.releaseAge==null?1:1-ease(dash.releaseAge/.32)),planted=i===dash.support;
    v=blend(neutral,planted?[90,-4,8,0,-12,22,-8]:[90,-4,8,0,72,12,-12],q);
    if(dash.prep){const p=dash.prep,enter=ease(p.age/.20),release=ease((p.age-p.turn-p.hold)/p.forward);v=blend(blend(v,crouch,enter),takeoff,release);}
   }else if(air){v=blend(v,airDash?[14,35,16,0,32,36,-15]:[28,-25,28,0,-30,62,-25],.5);}
   if(blendKey!==null){if(blendFrom[i]&&alpha<1)v=blend(blendFrom[i],v,alpha);lastPose[i]=v.slice();}
   write(l,v);
  }
  if(blendKey!==null)blendAge=Math.min(.16,blendAge+Math.max(0,Math.min(.04,dt)));
  // Use the visible foot skin rather than the legacy spherical contact shape.
  // Refresh ancestors first, then use updateMatrixWorld so attached SkinnedMesh bind matrices are refreshed too.
  if(heightAt){if(rig.parent)rig.parent.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);}else rig.updateMatrixWorld(true);
  if(ground&&!air&&!cast&&seat===0){
   const sole=Math.min(...limbs.map(sampleSole));
   if(Number.isFinite(sole)){
    let lift=clamp(.012-sole,-.36,.32);
    if(heightAt&&dash&&!dash.prep&&dash.releaseAge==null&&dt>0){
     // Small discontinuities at meadow road edges enter through both the avatar
     // root and sampled soles. Filter the *combined* visual height, not physics.
     const target=rig.matrixWorld.elements[13]+lift;
     if(skateGroundY===null||Math.abs(target-skateGroundY)>.025)skateGroundY=target;
     else skateGroundY=target+clamp((skateGroundY-target)*Math.exp(-dt*24),-.008,.008);
     lift+=skateGroundY-target;
    }else skateGroundY=null;
    rig.position.y+=lift;rig.updateMatrixWorld(true);
   }else skateGroundY=null;
  }else skateGroundY=null;
 }
 return {sync,contacts,limbs};
}
