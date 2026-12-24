// Shared coordinates for the real sled course, two station platforms and the clear cable corridor.
// Cabin travels north in a separate eastern strip; the top disembark door faces west.
export const SLED_STATION=Object.freeze({x:-48.5,z:-58.5,topX:-50.2,topZ:-100.5,topFloor:13.2,landingX:-61.5,landingZ:-100.5,seconds:2});
export const SLED_FINISH=Object.freeze({x:-57,z:-54.7,heading:1.0});
export const SLED_WALK_EXIT=Object.freeze({x:-48.8,z:-52.8,heading:1.0});
export const SLED_HALF_WIDTH=3.25;
// The cabin is rotated ninety degrees, with two opposed east/west entrances.
export const SLED_PLATFORM=Object.freeze({offset:3.95,cabinHalfX:1.40,cabinHalfZ:1.65,deckTop:.135,bridgeInner:1.43,bridgeOuter:2.62,kioskZ:4.05});
export const SLED_TERRACE=Object.freeze({baseWest:10,baseEast:8.2,baseZ:7.4,topWest:8.2,topEast:7.9,topZ:5.2});
export function trailPoint(t){
 const z=SLED_STATION.landingZ+(SLED_FINISH.z-SLED_STATION.landingZ)*t;
 const x=SLED_STATION.landingX+(SLED_FINISH.x-SLED_STATION.landingX)*t-25*Math.sin(Math.PI*t);
 const q=Math.max(0,Math.min(1,(t-.10)/.90)),drop=q*q*(3-2*q),top=SLED_STATION.topFloor-.18;
 return [x,top-(top-.075)*drop,z];
}
// Stage start path follows the real platform by the east-side door, not the cabin walls.
// At most two short approach segments in the ground aisle, then one boarding step.
export function sledBoardPoint(origin,cabin,p){
 const u=Math.max(0,Math.min(1,p));
 if(u===1)return [cabin.x,cabin.y,cabin.z];
 const {x,z}=SLED_STATION,base=cabin.y-.20,entry=[x+2.05,base+SLED_PLATFORM.deckTop,z];
 const points=[[origin.x,origin.y,origin.z]];
 if(origin.x<x+1.7){const side=origin.z<z?-1:1;points.push([origin.x,base,z+side*2.20],[x+2.05,base+SLED_PLATFORM.deckTop,z+side*2.20]);}
 points.push(entry,[cabin.x,cabin.y,cabin.z]);
 const lengths=points.slice(1).map((v,i)=>Math.hypot(v[0]-points[i][0],v[1]-points[i][1],v[2]-points[i][2])),total=lengths.reduce((a,b)=>a+b,0);
 let d=u*total;
 for(let i=0;i<lengths.length;i++){const n=lengths[i];if(d<=n||i===lengths.length-1){const f=n?Math.min(1,d/n):1;return points[i].map((v,j)=>v+(points[i+1][j]-v)*f);}d-=n;}
 return [cabin.x,cabin.y,cabin.z];
}
// Limit normal summit movement to the safe terrace and keep the station kiosks solid.
export function canSledSummitWalk(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>7.2||Math.abs(z)>4.35)return false;
 const kioskX=SLED_STATION.topX-SLED_PLATFORM.offset-SLED_STATION.landingX;
 return !(Math.abs(x-kioskX)<1.55&&Math.abs(z)>2.70);
}
export function sledCabinClearance(){
 return Math.min(SLED_STATION.x,SLED_STATION.topX)-SLED_PLATFORM.cabinHalfX-(SLED_STATION.landingX+SLED_TERRACE.baseEast);
}
// Rides move their passengers explicitly. Normal walking, pathfinding and vaulting
// must never enter the solid skirt/terrace footprint, including beneath the slope.
export function sledWalkGuards(){
 const guards=[];
 const add=(x,z,r)=>guards.push({x,z,r,h:SLED_STATION.topFloor+1,vaultable:false,sledBoundary:true});
 for(let i=0;i<=80;i++){const [x,,z]=trailPoint(i/80);add(x,z,SLED_HALF_WIDTH*1.75+.24);}
 for(let x=-9;x<=6;x+=3)for(let z=-6;z<=6;z+=3)add(SLED_STATION.landingX+x,SLED_STATION.landingZ+z,2.25);
 // Only the cabin shell and the fixed kiosk wings obstruct ordinary ground walking.
 add(SLED_STATION.x,SLED_STATION.z,1.55);
 for(const side of [-1,1])add(SLED_STATION.x+SLED_PLATFORM.offset,SLED_STATION.z+side*SLED_PLATFORM.kioskZ,1.05);
 return guards;
}