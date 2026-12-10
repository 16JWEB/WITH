// A05d: original continuous regional weight fields and bounded pose-driven offsets; synthetic bind reference only.
export function regionalBlendMath(){
 const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
 function field(t,keys){
  if(!Number.isFinite(t)||!Array.isArray(keys)||keys.length<2||keys.some((k,i)=>!Array.isArray(k)||k.length!==2||!Number.isFinite(k[0])||typeof k[1]!=="string"||!k[1]||i>0&&k[0]<=keys[i-1][0]))throw Error("invalid regional field");
  if(t<=keys[0][0])return [{joint:keys[0][1],weight:1}];
  if(t>=keys.at(-1)[0])return [{joint:keys.at(-1)[1],weight:1}];
  const i=keys.findIndex(k=>k[0]>=t),a=keys[i-1],b=keys[i],w=smooth((t-a[0])/(b[0]-a[0]));
  if(a[1]===b[1])return [{joint:a[1],weight:1}];
  return [{joint:a[1],weight:1-w},{joint:b[1],weight:w}].filter(v=>v.weight>0);
 }
 function mix(a,b,t){
  if(!Number.isFinite(t)||t<0||t>1||![a,b].every(v=>Array.isArray(v)&&v.length>0&&v.every(x=>x&&typeof x.joint==="string"&&Number.isFinite(x.weight)&&x.weight>=0)&&Math.abs(v.reduce((s,x)=>s+x.weight,0)-1)<1e-9))throw Error("invalid regional mix");
  const map=new Map();
  for(const [list,k] of [[a,1-t],[b,t]])for(const v of list)map.set(v.joint,(map.get(v.joint)??0)+v.weight*k);
  return [...map].filter(([,weight])=>weight>0).map(([joint,weight])=>({joint,weight})).sort((a,b)=>b.weight-a.weight||(a.joint<b.joint?-1:a.joint>b.joint?1:0));
 }
 function correctiveEnvelope({angleDeg,coordinate,startDeg=15,fullDeg=100,amplitude=0,maxOffset=.02}){
  if(![angleDeg,coordinate,startDeg,fullDeg,amplitude,maxOffset].every(Number.isFinite)||angleDeg<0||angleDeg>180||startDeg<0||fullDeg<=startDeg||fullDeg>180||maxOffset<0)throw Error("invalid corrective envelope");
  const activation=smooth((angleDeg-startDeg)/(fullDeg-startDeg)),falloff=1-smooth(Math.abs(coordinate)),offset=Math.max(-maxOffset,Math.min(maxOffset,amplitude*activation*falloff));
  return {activation,falloff,offset,capped:Math.abs(amplitude*activation*falloff)>maxOffset};
 }
 return {smooth,field,mix,correctiveEnvelope};
}
export function createRegionalDeformation(def,skeleton,m,geo){
 const p=def.proportions,w=skeleton.forward(),I=[0,0,0,1],D=Math.PI/180;
 const {add,sub,scale,dot,len,rotate,inv,qnorm,finite}=m;
 const unit=n=>[{joint:n,weight:1}];
 function frame(region,side,position){
  if(!["shoulder","hip"].includes(region)||!["L","R"].includes(side)||!finite(position,3))throw Error("invalid region sample");
  const d=side==="L"?1:-1,n=region==="shoulder"?"upperChest":"pelvis",f=w[n];
  const local=rotate(inv(f.rotation),sub(position,f.position));
  return {local,sideSign:d,frame:n};
 }
 function weights({region,side,position}){
  const {local,sideSign:d}=frame(region,side,position),x=d*local[0];
  if(region==="shoulder"){
   const t=x/p.shoulder;
   const arm=geo.field(t,[[.15,"upperChest"],[.42,"clavicle"+side],[.66,"scapula"+side],[1.35,"upperArm"+side]]);
   // Keep lower chest/axilla on torso, blend smoothly into girdle.
   const upper=geo.smooth((local[1]+p.torso*.30)/(p.torso*.27));
   const outer=geo.smooth((t-.50)/.65);
   const torso=geo.field(local[1]/p.torso,[[-.4,"chest"],[-.12,"upperChest"]]);
   return geo.mix(torso,arm,upper+(1-upper)*outer);
  }
  const lateral=geo.smooth((x/p.hip-.15)/.70),down=geo.smooth((-local[1]/p.thigh+.04)/.33);
  // Groin retains pelvis influence, lateral upper thigh transitions into leg.
  const thigh=geo.field(-local[1]/p.thigh,[[-.08,"pelvis"],[.25,"thigh"+side],[.65,"thighTwist"+side]]);
  const torso=geo.field(local[1]/p.torso,[[0,"pelvis"],[.4,"spine"]]);
  return geo.mix(torso,thigh,lateral*down);
 }
 function corrective({region,side,bindPosition,deformedPosition,pose={},root=[0,0,0],localDirection,amplitude=0,maxOffset=null}){
  const f=frame(region,side,bindPosition);
  if(!finite(deformedPosition,3)||!finite(localDirection,3)||len(localDirection)<1e-10||!Number.isFinite(amplitude))throw Error("invalid corrective sample");
  const joint=(region==="shoulder"?"upperArm":"thigh")+side,base=region==="shoulder"?p.shoulder:p.thigh;
  const q=qnorm(pose[joint]??I),axis=region==="shoulder"?[f.sideSign,0,0]:[0,-1,0],v=rotate(q,axis),angleDeg=Math.acos(Math.max(-1,Math.min(1,dot(axis,v))))/D;
  const coordinate=region==="shoulder"?(f.local[0]*f.sideSign-p.shoulder)/(p.shoulder*.55):f.local[1]/(p.thigh*.30);
  const envelope=geo.correctiveEnvelope({angleDeg,coordinate,amplitude,maxOffset:maxOffset??base*.08});
  const current=skeleton.forward(pose,root),direction=rotate(current[f.frame].rotation,scale(localDirection,1/len(localDirection)));
  return {position:add(deformedPosition,scale(direction,envelope.offset)),angleDeg,...envelope,meshVerified:false};
 }
 return {weights,corrective};
}
