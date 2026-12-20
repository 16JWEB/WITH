// One running cycle per foot, driven by world distance rather than a fixed timer.
// Positions/dimensions are mesh-local; phase and pitch have no character dependency.
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,w)=>a+(b-a)*w;
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function humanGroundDashCycle(height,fast=1){
 const f=clamp(fast),stance=mix(.60,.41,f),travel=height*mix(.30,.53,f);
 return {stance,travel,cycleDistance:travel/stance};
}
export function humanGroundDashFoot(phase,sideIndex,fast=1){
 const f=clamp(fast),{stance}=humanGroundDashCycle(1,f),t=((phase+sideIndex*.5)%1+1)%1;
 const support=t<stance,u=support?t/stance:(t-stance)/(1-stance);
 // Equal slopes through toe-off and strike; the airborne return is smooth
 // rather than snapping position or skating linearly through the floor.
 const k=(1-stance)/stance;
 const slide=support?.5-u:-.5+(1+k)*smooth(u)-k*u;
 const lift=support?0:Math.sin(Math.PI*u)**2*mix(.043,.105,f);
 const heel=support?mix(.125,.105,f)*(1-smooth(u/.24)):mix(.125,.105,f)*smooth((u-.72)/.28);
 const toe=support?mix(.19,.38,f)*smooth((u-.64)/.36):mix(.19,.38,f)*(1-smooth(u/.39));
 const pitch=toe-heel;
 const armDrive=-Math.sin((t+.20)*Math.PI*2);
 return {support,progress:u,slide,lift,pitch,armDrive};
}
export function solveHumanLeg(T,{hip,ankle,thigh,shin,front,side}){
 const dir=ankle.clone().sub(hip);
 const scale=thigh+shin;
 const reach=clamp(dir.length(),Math.abs(thigh-shin)+scale*.0001,scale*.994);
 if(dir.lengthSq()<1e-12)dir.set(0,-1,0);else dir.normalize();
 const bend=new T.Vector3(side*.08,0,front);
 bend.addScaledVector(dir,-bend.dot(dir)).normalize();
 const along=(thigh*thigh+reach*reach-shin*shin)/(2*reach);
 return {
  knee:hip.clone().addScaledVector(dir,along).addScaledVector(bend,Math.sqrt(Math.max(0,thigh*thigh-along*along))),
  ankle:hip.clone().addScaledVector(dir,reach)
 };
}
