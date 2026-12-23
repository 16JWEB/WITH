// Shared coordinates for the real sled course and its non-walkable ground footprint.
export const SLED_STATION=Object.freeze({x:-48.5,z:-58.5,topX:-58.2,topZ:-103.3,topFloor:13.2,landingX:-61.5,landingZ:-100.5,seconds:3});
export const SLED_FINISH=Object.freeze({x:-57,z:-54.7,heading:1.0});
export const SLED_WALK_EXIT=Object.freeze({x:-48.8,z:-52.8,heading:1.0});
export const SLED_HALF_WIDTH=3.25;
export function trailPoint(t){
 const z=SLED_STATION.landingZ+(SLED_FINISH.z-SLED_STATION.landingZ)*t;
 const x=SLED_STATION.landingX+(SLED_FINISH.x-SLED_STATION.landingX)*t-25*Math.sin(Math.PI*t);
 const q=Math.max(0,Math.min(1,(t-.10)/.90)),drop=q*q*(3-2*q),top=SLED_STATION.topFloor-.18;
 return [x,top-(top-.075)*drop,z];
}
// Rides move their passengers explicitly. Normal walking, pathfinding and vaulting
// must never enter the solid skirt/terrace footprint, including beneath the slope.
export function sledWalkGuards(){
 const guards=[];
 const add=(x,z,r)=>guards.push({x,z,r,h:SLED_STATION.topFloor+1,vaultable:false,sledBoundary:true});
 for(let i=0;i<=80;i++){const [x,,z]=trailPoint(i/80);add(x,z,SLED_HALF_WIDTH*1.75+.24);}
 for(let x=-9;x<=9;x+=3)for(let z=-6;z<=6;z+=3)add(SLED_STATION.landingX+x,SLED_STATION.landingZ+z,2.25);
 return guards;
}
