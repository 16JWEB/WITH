
import {loadArrestLandmarkMotion} from '../world/arrest2-shared-motion.mjs';
import {resolveDanceSkeleton} from '../world/shared-dance-retarget.mjs';
import {createSoleProjectionProbe} from './arrest-sole-projection-probe.mjs';
import {createPivotReader,pitchAtActualContact} from './arrest-native-pressure-kit.mjs';

// Review input derived from the traced source phrase. This fixture lives
// outside the default game graph; no character identifier selects behavior.
export const ARREST_EARLY_PRESSURE_REVIEW=Object.freeze({
 firstFrame:294,lastFrame:430,rampFrames:19,anchorStart:330,anchorEnd:390,
 maximumSlewPerFrame:.0015,terrainTolerance:.0015,airMin:.02,contactMax:.008,
 observedFps:60,
});
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);
function compileReachSchedule(rows,rule){
 const {anchorStart,anchorEnd,maximumSlewPerFrame:slew}=rule;
 // Preserve the authored pelvis phase by smoothly settling on one feasible
 // bias in the main event, rather than stacking per-frame floor deltas.
 const middle=rows.filter(r=>r.i>=anchorStart&&r.i<=anchorEnd&&r.bound);
 if(!middle.length)return null;
 const stable=Math.min(...middle.map(r=>r.bound.hi));
 const limits=rows.map(r=>r.bound?[r.bound.lo,Math.min(r.bound.hi,.025)]:[r.old,r.old]);
 const lower=rows.map((r,i)=>Math.max(...rows.map((s,j)=>limits[j][0]-slew*Math.abs(i-j))));
 const upper=rows.map((r,i)=>Math.min(...rows.map((s,j)=>limits[j][1]+slew*Math.abs(i-j))));
 if(lower.some((v,i)=>v>upper[i]+1e-8))return null;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const curve=rows.map((r,i)=>clamp(r.old+(stable-r.old)*r.amount,lower[i],upper[i]));
 for(let n=0;n<8;n++)for(const sign of [1,-1])for(let j=1;j<curve.length;j++){
  const i=sign===1?j:curve.length-1-j,p=curve[i-sign];
  curve[i]=clamp(clamp(curve[i],p-slew,p+slew),lower[i],upper[i]);
 }
 if(curve.some((x,i)=>i>0&&Math.abs(x-curve[i-1])>slew+1e-8))return null;
 return Object.freeze(curve);
}
export function makeLocalArrestPressureFactory(rule=ARREST_EARLY_PRESSURE_REVIEW){
 return async function prepare({T,rig,parent,profile,groundHeightAt,canPlay,sampleBase,applyStockFloor,clearStockFloor}){
  const carrier=rig.parent,clip=await loadArrestLandmarkMotion(T);
  if(!canPlay()||!profile?.mapping||carrier?.parent!==parent||clip.fps!==rule.observedFps||clip.count<=rule.lastFrame)return null;
  const {mapping:m}=resolveDanceSkeleton(rig,profile.mapping);
  const legs=['L','R'].map(s=>['thigh','shin','foot'].map(k=>m[k+s])),toes=['L','R'].map(s=>m['toe'+s]);
  if(!legs.flat().concat(toes).every(Boolean))return null;
  parent.updateMatrixWorld(true);
  const V=()=>new T.Vector3(),q=carrier.scale.clone(),scale=parent.getWorldScale(V()).y;
  if(!Number.isFinite(scale)||scale<=0)return null;
  const feet=legs.map((leg,i)=>[leg[2],toes[i]]),datum=()=>{
   const points=feet.flat().concat([m.pelvis]).map(n=>n.getWorldPosition(V()));
   const base=points.map(p=>groundHeightAt(p.x,p.z));
   return base.every(Number.isFinite)&&Math.max(...base)-Math.min(...base)<=rule.terrainTolerance?base[0]:null;
  };
  const initialGround=datum();
  if(initialGround===null)return null;
  const pivot=createPivotReader(T,rig,legs,toes),o={mesh:rig,feet,pivot,channels:{roles:['flat','flat']}};
  const dual=createSoleProjectionProbe(T,rig,legs,{
   readHeight:i=>{const h=pivot.read(i),r=o.channels.roles[i];return r==='toe'?h[0]:r==='heel'?h[1]:Math.min(...h);},
   safetyHeight:i=>Math.min(...pivot.read(i))-initialGround,
  });
  function srcAt(f){
   const k=Math.floor(f),t=f-k,j=Math.min(clip.count-1,k+1);
   return [[15,17],[18,20]].map(pair=>pair.map(i=>T.MathUtils.lerp(clip.positions[k*210+i*3+1],clip.positions[j*210+i*3+1],t)*.0001));
  }
  function targetsAt(src,level){
   const low=Math.min(...src.flat());
   if(!Number.isFinite(low)||low>rule.airMin)return null;
   const y=src.map(h=>Math.min(...h)<=rule.contactMax?level:null);
   return y.some(v=>v!==null)?y:null;
  }
  const amount=f=>ease((f-rule.firstFrame)/rule.rampFrames)*ease((rule.lastFrame-f)/rule.rampFrames);
  const originalY=carrier.position.y,checkout=rig.skeleton.bones.map(n=>[n,n.position.clone(),n.quaternion.clone(),n.scale.clone()]);
  let plan=null;
  try{
   const rows=range(rule.firstFrame,rule.lastFrame).map(i=>{
    clearStockFloor();carrier.position.y=originalY;parent.updateMatrixWorld(true);
    sampleBase(i/clip.fps);parent.updateMatrixWorld(true);
    const source=srcAt(i),level=datum(),g=level===null?null:targetsAt(source,level),part=amount(i);
    // The prior floor adjustment is the pinned outside-window reference.
    const baseY=carrier.position.y;
    applyStockFloor(i/clip.fps);
    const old=(carrier.position.y-baseY)*scale;
    clearStockFloor();parent.updateMatrixWorld(true);
    let bound=null;
    if(g&&part>0&&Math.abs(level-initialGround)<=rule.terrainTolerance){
     const {footPlane}=pitchAtActualContact(T,o,source,part);
     bound=dual.feasible(g,footPlane);
     if(bound.lo>bound.hi)bound=null;
    }
    return {i,old,bound,amount:part};
   });
   // Refuse to construct a partially valid phrase. Runtime can still
   // return baseline for changed terrain or absent pressure.
   if(rows.slice(1,-1).every(r=>r.bound))plan=compileReachSchedule(rows,rule);
  }finally{
   clearStockFloor();carrier.position.y=originalY;
   for(const [n,p,r,s] of checkout){n.position.copy(p);n.quaternion.copy(r);n.scale.copy(s);}
   parent.updateMatrixWorld(true);rig.skeleton.update();
  }
  if(!plan)return null;
  const stats={applied:0,outside:0,terrainFallback:0,pressureFallback:0,geometryFallback:0,maxSoleResidualM:0,maxPivotHorizontalM:0};
  let offset=0;
  function clear(){if(offset){carrier.position.y-=offset;offset=0;}}
  function apply(seconds){
   const f=seconds*clip.fps;
   if(!Number.isFinite(f)||f<=rule.firstFrame||f>=rule.lastFrame){stats.outside++;return false;}
   parent.updateMatrixWorld(true);
   const level=datum();
   if(level===null||Math.abs(level-initialGround)>rule.terrainTolerance||Math.abs(parent.getWorldScale(V()).y-scale)>1e-5||
      !carrier.scale.equals(q)){stats.terrainFallback++;return false;}
   const src=srcAt(f),goals=targetsAt(src,level);
   if(!goals){stats.pressureFallback++;return false;}
   const rotations=feet.map(([a])=>[a,a.quaternion.clone()]);
   const {footPlane}=pitchAtActualContact(T,o,src,amount(f));
   const at=f-rule.firstFrame,k=Math.floor(at),shift=T.MathUtils.lerp(plan[k],plan[k+1],at-k);
   const y=carrier.position.y,trial=dual.solveWithShift(goals,1,carrier,shift,footPlane);
   if(!trial.accepted){
    for(const [a,r] of rotations)a.quaternion.copy(r);
    parent.updateMatrixWorld(true);stats.geometryFallback++;return false;
   }
   offset=carrier.position.y-y;stats.applied++;
   stats.maxSoleResidualM=Math.max(stats.maxSoleResidualM,trial.supportResidual);
   stats.maxPivotHorizontalM=Math.max(stats.maxPivotHorizontalM,trial.horizontal);
   return true;
  }
  return {apply,clear,dispose:clear,stats,plan};
 };
}
