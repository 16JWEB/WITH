// Collision-aware formation motion. No renderer, animation, or spell FX.
// Initial placement must be validated separately by planClonePlacement.
// Update targets with the recovery clock; use world collision and terrain callbacks.
// On blocked movement keep the current position and retry safe placement; never warp.
// Reset the clock and initialize positions explicitly after a world transition.
// The caller must separately handle invalid current positions and route around obstacles.
export function advanceCloneFormation({current,targets,dt,project,segmentClear,origin=null,minSpacing=.65,maxSpeed=6,response=10,maxStep=.1,maxHeightDelta=.8}) {
  if(!Array.isArray(current)||!Array.isArray(targets)||typeof project!=="function"||typeof segmentClear!=="function"||![dt,minSpacing,maxSpeed,response,maxStep,maxHeightDelta].every(Number.isFinite)||dt<0||minSpacing<0||maxSpeed<=0||response<=0||maxStep<=0||maxStep>.25||maxHeightDelta<0)throw new TypeError("Invalid formation motion inputs");
  const valid=p=>p&&p.id!=null&&[p.x,p.y,p.z].every(Number.isFinite);
  const unique=arr=>arr.every(valid)&&new Set(arr.map(p=>p.id)).size===arr.length;
  if(!unique(current)||!unique(targets))throw new TypeError("Invalid or duplicate formation members");
  if(origin&&![origin.x,origin.z].every(Number.isFinite))throw new TypeError("Invalid player position");
  const old=new Map(current.map(p=>[p.id,p])),goal=new Map(targets.map(p=>[p.id,p]));
  if(old.size!==goal.size||targets.some(p=>!old.has(p.id)))throw new Error("Formation roster changed; explicit initialization required");
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const result=new Map(current.map(p=>[p.id,{...p}]));
  const clearance=(a,b,q)=>{
    const dx=b.x-a.x,dz=b.z-a.z,d=dx*dx+dz*dz;
    const t=d?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/d)):0;
    return Math.hypot(a.x+t*dx-q.x,a.z+t*dz-q.z);
  };
  const elapsed=Math.min(dt,.25),count=Math.max(1,Math.ceil(elapsed/maxStep)),h=elapsed/count;
  const blocked=new Set();
  for(let sub=0;sub<count;sub++){
    blocked.clear();
    for(const target of targets){
      const p=result.get(target.id),d=distance(p,target);
      if(d<.002||h===0)continue;
      const amount=Math.min(d,maxSpeed*h,d*(-Math.expm1(-response*h)));
      const q=project({x:p.x+(target.x-p.x)*amount/d,z:p.z+(target.z-p.z)*amount/d},target);
      if(!q||![q.x,q.y,q.z].every(Number.isFinite)||Math.abs(q.y-p.y)>maxHeightDelta||Math.hypot(q.x-(p.x+(target.x-p.x)*amount/d),q.z-(p.z+(target.z-p.z)*amount/d))>.001||!segmentClear(p,q,target)){
        blocked.add(target.id);continue;
      }
      let clear=true;
      for(const other of [...result.values()].filter(o=>o.id!==p.id).concat(origin?[origin]:[])){
        const initial=distance(p,other);
        if(clearance(p,q,other)<minSpacing-1e-8){
          // A player may have moved into a clone; allow escape, never deeper overlap.
          if(initial>=minSpacing||distance(q,other)<=initial||clearance(p,q,other)<initial-1e-8){clear=false;break;}
        }
      }
      if(!clear){blocked.add(target.id);continue;}
      result.set(p.id,{...p,x:q.x,y:q.y,z:q.z});
    }
  }
  const members=targets.map(t=>{const p=result.get(t.id);return {...p,moving:distance(old.get(t.id),p)>.0001,remaining:distance(p,t)};});
  return {members,blockedIds:[...blocked],settled:members.every(p=>p.remaining<.02)};
}

export function createFormationRecoveryClock({retryMs=160,moveThreshold=.18,turnThreshold=.12}={}){
  if(![retryMs,moveThreshold,turnThreshold].every(Number.isFinite)||retryMs<=0||moveThreshold<0||turnThreshold<0)throw new TypeError("Invalid recovery clock options");
  let last=null;
  return {
    shouldPlan({now,origin,heading,revision=0,force=false}){
      if(!Number.isFinite(now)||!Number.isFinite(heading)||!origin||![origin.x,origin.z].every(Number.isFinite))throw new TypeError("Invalid recovery sample");
      const angle=last?Math.abs(Math.atan2(Math.sin(heading-last.heading),Math.cos(heading-last.heading))):0;
      const changed=!last||revision!==last.revision||Math.hypot(origin.x-last.x,origin.z-last.z)>=moveThreshold||angle>=turnThreshold;
      const elapsed=last?now-last.now:Infinity;
      // Periodic retries recover original formation even without player motion.
      if(!force&&last&&elapsed>=0&&elapsed<retryMs&&(!changed||elapsed<retryMs/2))return false;
      last={now,x:origin.x,z:origin.z,heading,revision};return true;
    },
    reset(){last=null;}
  };
}
