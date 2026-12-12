// Independent clone-world continuity foundation. No renderer or spell FX.
// Caller supplies world-space slot offsets and a terrain projection plus an
// isSafe check for bounds, floor, collision, same-room reachability and footprint.
// Initial summon is atomic. Temporary hiding is not an explicit dismissal.
// World adapter must hide/recreate models according to snapshot.visible, retry
// placement at a bounded cadence, and complete only the latest transition token.
// Placement must be recomputed for the destination, not reused from the old map.
export function planClonePlacement({origin, slots, project, isSafe, minSpacing=0.65, searchRadius=2, step=0.5, allowPartial=false}) {
  if (!origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.z) || !Array.isArray(slots) || typeof project!=="function" || typeof isSafe!=="function" || !Number.isFinite(step) || step<=0 || !Number.isFinite(searchRadius) || searchRadius<0 || searchRadius>10 || step<0.1 || !Number.isFinite(minSpacing) || minSpacing<0) throw new TypeError("Invalid placement inputs");
  const offsets=[{x:0,z:0,d:0}];
  const n=Math.floor(searchRadius/step);
  for(let x=-n;x<=n;x++) for(let z=-n;z<=n;z++) {const d=Math.hypot(x*step,z*step);if(d>0&&d<=searchRadius+1e-8)offsets.push({x:x*step,z:z*step,d});}
  offsets.sort((a,b)=>a.d-b.d||a.x-b.x||a.z-b.z);
  const occupied=[origin], placements=[], missingIds=[], ids=new Set();
  for(const slot of slots){
    if(slot.id==null||ids.has(slot.id)||!Number.isFinite(slot.x)||!Number.isFinite(slot.z))throw new TypeError("Invalid or duplicate slot");
    ids.add(slot.id);
    let found=null;
    for(const offset of offsets){
      const raw={x:origin.x+slot.x+offset.x,z:origin.z+slot.z+offset.z};
      const p=project(raw,slot);
      if(!p||![p.x,p.y,p.z].every(Number.isFinite)||Math.hypot(p.x-raw.x,p.z-raw.z)>0.05)continue;
      if(occupied.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<minSpacing))continue;
      if(!isSafe(p,slot,origin))continue;
      found={id:slot.id,x:p.x,y:p.y,z:p.z};break;
    }
    if(!found){if(!allowPartial)return {ok:false,reason:"insufficient-space",placements:[]};missingIds.push(slot.id);continue;}
    placements.push(found);occupied.push(found);
  }
  return missingIds.length?{ok:false,reason:"insufficient-space",placements,missingIds}:{ok:true,placements};
}

export function createCloneWorldState() {
  let desired=false, form="usagi", transition=null, sequence=0, config=null, visible=false, reason=null;
  const normal=new Set(["usagi","leni","felix"]);
  const copy=value=>value==null?null:JSON.parse(JSON.stringify(value));
  const snapshot=()=>({desired,visible,form,transition,reason,config:copy(config)});
  return {
    snapshot,
    summon(nextConfig,placement){
      if(!nextConfig||!normal.has(form)||transition!==null)return {ok:false,reason:"unavailable",state:snapshot()};
      if(!placement?.ok)return {ok:false,reason:"insufficient-space",state:snapshot()};
      config=copy(nextConfig);desired=true;visible=true;reason=null;
      return {ok:true,state:snapshot()};
    },
    dismiss(){desired=false;visible=false;reason=null;return snapshot();},
    beginTransition(){transition=++sequence;visible=false;reason=desired?"transition":null;return transition;},
    completeTransition(token){if(transition!==token||token===null)return false;transition=null;reason=desired?(normal.has(form)?"awaiting-placement":"special-form"):null;return true;},
    setForm(next){form=next;if(!normal.has(form)){visible=false;reason=desired?"special-form":null;}else if(desired&&!visible){reason=transition!==null?"transition":"awaiting-placement";}return snapshot();},
    reconcile(placement){
      if(!desired||transition!==null||!normal.has(form)){visible=false;return snapshot();}
      visible=Boolean(placement?.ok);reason=visible?null:"insufficient-space";return snapshot();
    }
  };
}
