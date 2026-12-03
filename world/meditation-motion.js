// Reusable meditation motion. Visual lift only: never modifies player collision or jump state.
export const MEDITATION={id:'air-meditation',name:'공중 명상형',duration:5};
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const mix=(a,b,k)=>a+(b-a)*k;
export function meditationPose(seconds,holdForTeleport=false){
 const t=Math.max(0,Math.min(holdForTeleport?4:5,seconds));
 const enter=ease(t/.85),exit=holdForTeleport?1:1-ease((t-4.12)/.88),w=enter*exit,breath=Math.sin((t-.85)*Math.PI*1.25);
 return {weight:w,lift:w*(.58+.045*breath),eye:w,tilt:w*.055,roll:w*.025*Math.sin(t*2.3),breath:w*.012*breath,
 armX:w*.28,armY:w*.075,armZ:w*.62,armRot:w*.25,footX:w*.055,footY:w*.10,footZ:w*.18,footRot:-w*.40,earX:w*(.095+.035*Math.sin(t*2.4)),earZ:w*.035*Math.sin(t*2.1)};
}
export function createMeditationController({rig,arms,feet,ears,setEyes}){
 const nodes=[rig,...arms,...feet,...ears],rest=nodes.map(n=>({p:n.position.clone(),r:n.rotation.clone(),s:n.scale.clone()}));
 function resetPose(){nodes.forEach((n,i)=>{n.position.copy(rest[i].p);n.rotation.copy(rest[i].r);n.scale.copy(rest[i].s)});}
 function reset(){resetPose();setEyes(0);}
 function apply(t,holdForTeleport=false){
  resetPose();const p=meditationPose(t,holdForTeleport);rig.position.y+=p.lift;rig.rotation.x+=p.tilt;rig.rotation.z+=p.roll;rig.scale.set(1-p.breath*.4,1+p.breath,1-p.breath*.4);
  for(let i=0;i<2;i++){const side=i?1:-1;
   arms[i].position.x-=side*p.armX;arms[i].position.y+=p.armY;arms[i].position.z+=p.armZ;arms[i].rotation.z+=side*p.armRot;arms[i].rotation.x-=p.armRot;
   feet[i].position.x-=side*p.footX;feet[i].position.y+=p.footY;feet[i].position.z+=p.footZ;feet[i].rotation.x+=p.footRot;
   ears[i].rotation.x+=p.earX;ears[i].rotation.z+=side*p.earZ;
  }setEyes(p.eye);return p;
 }
 return {apply,reset};
}
