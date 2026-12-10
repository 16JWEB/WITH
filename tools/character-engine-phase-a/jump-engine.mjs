// A04d: analytical ballistic reference and contact-confirmed kinematic jump state. No force or mesh simulation.
export function createBallisticArc({origin,velocity,gravity=9.81,landingY=origin?.[1]}={}){
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 if(!finite(origin)||!finite(velocity)||!Number.isFinite(gravity)||gravity<=0||!Number.isFinite(landingY)||velocity[1]<=0)throw Error("invalid jump arc");
 const o=[...origin],v=[...velocity],apexTime=v[1]/gravity,apexY=o[1]+v[1]*v[1]/(2*gravity);
 if(!Number.isFinite(apexY)||landingY>apexY)throw Error("landing above apex");
 const duration=apexTime+Math.sqrt(Math.max(0,2*(apexY-landingY)/gravity));
 if(!Number.isFinite(duration)||duration<=0)throw Error("invalid duration");
 function sample(t){
  if(!Number.isFinite(t)||t<0||t>duration+1e-10)throw Error("outside flight interval");
  t=Math.min(t,duration);
  const position=[o[0]+v[0]*t,o[1]+v[1]*t-.5*gravity*t*t,o[2]+v[2]*t],velocity=[v[0],v[1]-gravity*t,v[2]];
  if(!finite(position)||!finite(velocity))throw Error("flight overflow");
  return {time:t,position,velocity,phase:t>=duration?"predicted-touchdown":Math.abs(t-apexTime)<1e-9?"apex":t<apexTime?"ascending":"descending"};
 }
 return {sample,duration,apexTime,apexY,impactSpeed:Math.max(0,gravity*duration-v[1]),trajectoryOnly:true};
}
export function createJumpTracker({groundTolerance=.02,releaseHeight=.04,apexSpeed=.08,launchSpeed=.12,recoverySeconds=.18,maxGap=.25}={}){
 if(![groundTolerance,releaseHeight,apexSpeed,launchSpeed,recoverySeconds,maxGap].every(v=>Number.isFinite(v)&&v>=0)||releaseHeight<=groundTolerance||launchSpeed<=apexSpeed||maxGap<=0)throw Error("invalid jump thresholds");
 let prev=null;function reset(){prev=null;}
 function step({time,clearance,verticalVelocity,support}){
  if(![time,clearance,verticalVelocity].every(Number.isFinite)||typeof support!=="boolean"||prev&&time<=prev.time)throw Error("invalid jump sample");
  const discontinuity=!!prev&&time-prev.time>maxGap;
  if(discontinuity)reset();
  const near=clearance>=-groundTolerance&&clearance<=groundTolerance,grounded=support&&near,airborne=clearance>=releaseHeight&&!grounded;
  const wasFlight=prev?.inFlight??false;
  let phase,landed=false,launched=false,impactSpeed=null,landingTime=null,inFlight=wasFlight;
  if(grounded){
   if(wasFlight&&verticalVelocity<=apexSpeed){
    phase="landing";landed=true;impactSpeed=Math.max(0,-verticalVelocity,-(prev?.velocity??0));landingTime=time;inFlight=false;
   }else if(wasFlight){phase="ascending";}
   else if(prev?.landingTime!==null&&prev?.landingTime!==undefined&&time-prev.landingTime<recoverySeconds){phase="recovery";landingTime=prev.landingTime;}
   else phase="grounded";
  }else if(airborne||wasFlight){
   inFlight=true;launched=!wasFlight&&prev?.grounded===true&&verticalVelocity>=launchSpeed;
   phase=verticalVelocity>apexSpeed?(launched?"takeoff":"ascending"):verticalVelocity< -apexSpeed?"descending":"apex";
  }else phase="uncertain";
  prev={time,phase,inFlight,grounded,velocity:verticalVelocity,landingTime};
  return {phase,launched,landed,inFlight,impactSpeed,contactConfirmed:grounded,discontinuity,source:"kinematic-estimate",forceVerified:false};
 }
 return {step,reset};
}
export function sampleJumpPose(def,skeleton,m,{pose={},root=[0,0,0],floorY=0}={}){
 if(!m.finite(root,3)||!Number.isFinite(floorY))throw Error("invalid jump pose");
 const p=def.proportions,w=skeleton.forward(pose,root),feet={};
 for(const side of ["L","R"]){
  const f=w["foot"+side],markers=[[0,-p.ankle,-p.foot*.25],[0,-p.ankle,p.foot]].map(v=>m.add(f.position,m.rotate(f.rotation,v)));
  feet[side]={clearance:Math.min(...markers.map(v=>v[1]-floorY)),markers};
 }
 return {clearance:Math.min(feet.L.clearance,feet.R.clearance),feet,pelvis:w.pelvis.position,source:"synthetic-sole-proxy"};
}
