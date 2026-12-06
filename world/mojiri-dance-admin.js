// WITH Mojiri stage 6 — original comedy dance inspired by the supplied still pose.
const DURATION=3.2,TAU=Math.PI*2,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
export function mojiriDancePose(seconds){
 const t=((seconds%DURATION)+DURATION)%DURATION,phase=t/DURATION*TAU;
 const sway=Math.sin(phase*2),beat=Math.sin(phase*4+.35),pulse=.5-.5*Math.cos(phase*8);
 const legs=[-1,1].map(side=>{
  const lift=smooth(Math.max(0,side*sway));
  return [-42*lift+5,12+67*lift,-9-15*lift];
 });
 const arms=[-1,1].map(side=>{
  const cross=.5+.5*side*beat;
  return [mix(72,-38,cross),mix(-24,-61,cross),mix(72,96,cross),side*(9+7*pulse)];
 });
 return {roll:.13*sway,tilt:-.045+.035*beat,yaw:.10*sway,bob:.028*pulse,arms,legs,ear:.045*beat};
}
export function createMojiriDance(T,{rig,limbs,ears,heightAt,footMeshes=()=>[],pose=mojiriDancePose,duration=DURATION}){
 const bones=limbs.flatMap(l=>[...l.arm.bones,...l.leg.bones]),nodes=[rig,...bones,...ears];
 const temp=new T.Vector3(),q=new T.Quaternion(),e=new T.Euler();
 let rest=null,time=0,entry=0,stopping=false,exit=0,exitWeight=0;
 const snapshot=()=>nodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}));
 const restore=()=>{if(rest)nodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.quaternion.copy(rest[i].q);n.scale.copy(rest[i].s);});};
 function joint(node,x,y,z,w,order='XYZ'){
  e.set(x*rad,y*rad,z*rad,order);q.setFromEuler(e);node.quaternion.slerp(q,w);
 }
 function contact(air=0){
  rig.parent?.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);
  let low=Infinity;
  const skins=limbs.map(l=>l.leg.skin).concat(footMeshes());
  for(const skin of skins){
   if(!skin?.isSkinnedMesh)continue;
   const count=skin.geometry.attributes.position.count;
   // Same subsampling strategy as production locomotion; no geometry allocation per vertex.
   for(let i=0;i<count;i+=3){
    skin.getVertexPosition(i,temp);temp.applyMatrix4(skin.matrixWorld);
    low=Math.min(low,temp.y-heightAt(temp.x,temp.z));
   }
   skin.getVertexPosition(count-1,temp);temp.applyMatrix4(skin.matrixWorld);
   low=Math.min(low,temp.y-heightAt(temp.x,temp.z));
  }
  if(Number.isFinite(low)){rig.position.y+=clamp(.012+clamp(air,0,.10)-low,-.32,.32);rig.updateMatrixWorld(true);}
 }
 function start(){if(rest)return false;rest=snapshot();time=entry=exit=exitWeight=0;stopping=false;return true;}
 function stop(immediate=false){
  if(!rest)return false;
  if(immediate){restore();rest=null;stopping=false;rig.updateMatrixWorld(true);}
  else if(!stopping){stopping=true;exit=0;exitWeight=smooth(entry/.25);}
  return true;
 }
 function tick(dt){
  if(!rest)return false;
  dt=clamp(Number.isFinite(dt)?dt:0,0,.04);entry+=dt;
  if(stopping){exit+=dt;if(exit>=.24){stop(true);return false;}}
  const w=stopping?exitWeight*(1-smooth(exit/.24)):smooth(entry/.25);
  time=(time+dt)%duration;const p=pose(time);
  restore();
  e.set(p.tilt,p.yaw,p.roll);q.setFromEuler(e);rig.quaternion.slerp(q,w);rig.position.y+=p.bob*w;
  // Optional retarget channels belong to the FIRESTARTER track only. Legacy dance is unchanged.
  if(p.retarget&&p.shift){rig.position.x+=clamp(p.shift[0],-.06,.06)*w;rig.position.z+=clamp(p.shift[1],-.06,.06)*w;}
  for(let i=0;i<2;i++){
   const l=limbs[i],side=l.side,[spread,shoulder,elbow,wrist]=p.arms[i],[hip,knee,ankle]=p.legs[i];
   joint(l.arm.bones[0],shoulder,p.retarget?clamp(p.armYaw?.[i]||0,-25,25):0,side*spread,w,'ZXY');
   joint(l.arm.bones[1],-elbow,0,0,w);joint(l.arm.bones[2],wrist,0,0,w);
   joint(l.leg.bones[0],hip,0,side*(p.retarget?clamp(p.hipSpread?.[i]??3.15,-8,9):3.15),w);joint(l.leg.bones[1],knee,0,0,w);joint(l.leg.bones[2],ankle,0,0,w);
   ears[i].rotateZ(side*p.ear*w+p.roll*.24*w);
  }
  contact((p.air||0)*w);return true;
 }
 return {get active(){return !!rest;},get stopping(){return stopping;},start,stop,tick};
}
