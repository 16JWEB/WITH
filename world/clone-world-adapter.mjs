// World adapter helpers for clone continuity. No rendering or spell animation.
// Use separate sessionStorage keys for normal/admin worlds and player identity.
// save immediately before location.replace; cancel on navigation failure or exit.
// take only after destination is ready and authorization has been revalidated.
// A successful take returns configuration, not old world coordinates.
// Validate character unlocks and avatar ownership using the clone inventory layer.
export function createCloneHandoff({storage,key,now=()=>Date.now(),ttl=60000,validateConfig=()=>true}) {
  if(!storage||!key||!Number.isFinite(ttl)||ttl<=0)throw new TypeError("Invalid handoff options");
  const destination=(map,house)=>({map,house:house||null});
  const same=(a,b)=>a?.map===b.map&&a?.house===b.house;
  const valid=record=>record?.version===1&&record.desired===true&&typeof record.target?.map==="string"&&Number.isFinite(record.expires)&&record.expires>=now()&&record.expires<=now()+ttl&&validateConfig(record.config);
  return {
    save(snapshot,map,house){
      try{
        if(!snapshot?.desired){storage.removeItem(key);return true;}
        if(typeof map!=="string"||!map||!validateConfig(snapshot.config)){storage.removeItem(key);return false;}
        storage.setItem(key,JSON.stringify({version:1,desired:true,target:destination(map,house),config:snapshot.config,expires:now()+ttl}));return true;
      }catch{return false;}
    },
    take(map,house){
      try{
        const raw=storage.getItem(key);if(!raw)return null;
        storage.removeItem(key);
        const record=JSON.parse(raw);
        if(!valid(record)||!same(record.target,destination(map,house)))return null;
        return record.config;
      }catch{return null;}
    },
    cancel(){try{storage.removeItem(key);return true;}catch{return false;}}
  };
}

// Bind segmentClear(a,b,margin) to the existing world segmentClear(a,b,obstacles,margin).
// Rotate formation offsets by the live heading; apply conservative floor/edge checks.
export function createWorldPlacementInputs({origin,heading,slots,worldLimit,groundHeightAt,segmentClear,margin=.12,maxHeightDelta=.8}) {
  if(!Number.isFinite(heading)||!Number.isFinite(worldLimit)||worldLimit<=0||!Number.isFinite(margin)||margin<0||!Number.isFinite(maxHeightDelta)||maxHeightDelta<0||typeof groundHeightAt!=="function"||typeof segmentClear!=="function")throw new TypeError("Invalid world placement options");
  const sin=Math.sin(heading),cos=Math.cos(heading);
  return {
    origin,
    slots:slots.map(s=>({...s,x:s.x*cos+s.z*sin,z:-s.x*sin+s.z*cos})),
    project(p){
      const edge=.43+margin;
      if(Math.abs(p.x)>worldLimit-edge||Math.abs(p.z)>worldLimit-edge)return null;
      const y=groundHeightAt(p.x,p.z);
      return Number.isFinite(y)?{...p,y}:null;
    },
    isSafe(p,slot,base){
      const ground=groundHeightAt(base.x,base.z);
      return Number.isFinite(ground)&&Math.abs(p.y-ground)<=maxHeightDelta&&segmentClear(p,p,margin)&&segmentClear(base,p,margin);
    }
  };
}
