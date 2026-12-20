
import {aimArrest2Arm} from '../world/arrest2-quick-fix.mjs';
import {createStandingSoleSampler} from '../world/firestarter-standing-soles.mjs';

// Offline comparison only. No game module imports this probe.
export function createSoleProjectionProbe(T,rig,chains,{readHeight=null,safetyHeight=readHeight}={}){
 const read0=readHeight??createStandingSoleSampler(T,rig,chains.map(c=>({ankle:c[2]})),{syncAttachedBind:true});
 if(!read0)throw Error('Native skin required');
 const read=()=>chains.map((_,i)=>read0(i)),Q=()=>new T.Quaternion(),V=()=>new T.Vector3();
 function apply(targets,weight){
  const before=read();
  if(!targets||weight<=0)return {accepted:false,before,after:before,trial:false};
  const q=chains.flat().map(n=>[n,n.quaternion.clone()]), goals=chains.map(c=>c[2].getWorldPosition(V()));
  const desired=targets.map((y,i)=>y==null?null:before[i]+(y-before[i])*weight);
  if(desired.some((y,i)=>y!=null&&(!Number.isFinite(before[i])||Math.abs(y-before[i])>.12)))return {accepted:false,before,after:before,trial:true,rejected:'limit'};
  for(let i=0;i<chains.length;i++)if(desired[i]!=null){
   const c=chains[i],target=goals[i].clone(),wq=c[2].getWorldQuaternion(Q());
   target.y+=desired[i]-before[i];
   aimArrest2Arm(T,...c,target,1);
   c[2].quaternion.copy(c[2].parent.getWorldQuaternion(Q()).invert().multiply(wq)).normalize();
   c[2].updateWorldMatrix(false,true);
  }
  rig.updateMatrixWorld(true); const after=read();
  const residual=Math.max(0,...after.map((y,i)=>desired[i]==null?0:Math.abs(y-desired[i])));
  const horizontal=Math.max(0,...chains.map((c,i)=>{
   const p=c[2].getWorldPosition(V()),g=goals[i];return Math.hypot(p.x-g.x,p.z-g.z);
  }));
  const accepted=residual<=.006&&horizontal<=.006;
  if(!accepted){for(const [n,qq] of q)n.quaternion.copy(qq);rig.updateMatrixWorld(true);}
  return {accepted,before,after:accepted?after:before,trial:true,residual,horizontal,rejected:accepted?null:'reach'};
 }
 function feasible(targets,footPlane=null){
  const soles=read(), ankle=chains.map(c=>c[2].getWorldPosition(V()));
  let lo=-Infinity,hi=Infinity;
  for(let i=0;i<chains.length;i++){
   const c=chains[i],hip=c[0].getWorldPosition(V()),knee=c[1].getWorldPosition(V()),a=ankle[i];
   const reach=hip.distanceTo(knee)+knee.distanceTo(a)-.001;
   const xz=Math.hypot(a.x-hip.x+(footPlane?.[i]?.[0]??0),a.z-hip.z+(footPlane?.[i]?.[1]??0));
   if(xz>=reach)return {lo:Infinity,hi:-Infinity};
   // Preserve the swing ankle's original XYZ if its leg is not asked to plant.
   const goalY=a.y+(targets[i]==null?0:targets[i]-soles[i]);
   const span=Math.sqrt(reach*reach-xz*xz);
   lo=Math.max(lo,goalY-hip.y-span);hi=Math.min(hi,goalY-hip.y+span);
  }
  return {lo,hi};
 }
 function solveWithShift(targets,w,carrier,shift,footPlane=null){
  const before=read(), saved=chains.flat().map(n=>[n,n.quaternion.clone()]);
  const goals=chains.map((c,i)=>{const a=c[2].getWorldPosition(V());a.x+=w*(footPlane?.[i]?.[0]??0);a.z+=w*(footPlane?.[i]?.[1]??0);return a;});
  const rots=chains.map(c=>c[2].getWorldQuaternion(Q()));
  const y=carrier.position.y, scale=carrier.parent.getWorldScale(V()).y;
  carrier.position.y+=shift/scale;carrier.updateMatrixWorld(true);
  for(let i=0;i<chains.length;i++){
   const c=chains[i],goal=goals[i].clone();goal.y+=targets[i]==null?0:w*(targets[i]-before[i]);
   aimArrest2Arm(T,...c,goal,1);
   c[2].quaternion.copy(c[2].parent.getWorldQuaternion(Q()).invert().multiply(rots[i])).normalize();
   c[2].updateWorldMatrix(false,true);
  }
  carrier.updateMatrixWorld(true);
  const after=read(),supportResidual=Math.max(...after.map((h,i)=>targets[i]==null?0:Math.abs(h-(before[i]+w*(targets[i]-before[i])))));
  const swingResidual=Math.max(...chains.map((c,i)=>targets[i]==null?c[2].getWorldPosition(V()).distanceTo(goals[i]):0));
  const horizontal=Math.max(...chains.map((c,i)=>{const a=c[2].getWorldPosition(V()),b=goals[i];return Math.hypot(a.x-b.x,a.z-b.z);}));
  const accepted=supportResidual<=.006&&swingResidual<=.006&&horizontal<=.006&&Math.min(...chains.map((_,i)=>safetyHeight?safetyHeight(i):after[i]))>=-.005;
  if(!accepted){carrier.position.y=y;for(const [n,v] of saved)n.quaternion.copy(v);carrier.updateMatrixWorld(true);}
  return {trial:true,accepted,before,after:accepted?after:before,shift,supportResidual,swingResidual,horizontal,rejected:accepted?null:'dual-skin-or-swing'};
 }
 return {apply,read,feasible,solveWithShift};
}
