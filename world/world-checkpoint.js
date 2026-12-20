// A single overwrite-only checkpoint per world. Never stores paths, models or currency.
export const checkpointKey=admin=>admin?'WITH.admin.world.checkpoint.v1':'WITH.world.checkpoint.v1';
const number=(v,limit)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=limit;
const round=v=>Math.round(v*1000)/1000;
export function normalizeCheckpoint(v){
 if(!v||v.version!==1||!['meadow','christmas'].includes(v.map))return null;
 const house=v.house===null?null:typeof v.house==='string'&&/^[a-z-]{1,40}$/.test(v.house)?v.house:undefined;
 if(house===undefined)return null;
 const position=v.position===null?null:v.position&&number(v.position.x,10000)&&number(v.position.z,10000)&&number(v.position.heading,10000)?{x:round(v.position.x),z:round(v.position.z),heading:round(Math.atan2(Math.sin(v.position.heading),Math.cos(v.position.heading)))}:undefined;
 if(position===undefined)return null;
 const c=v.camera,camera=c&&number(c.yaw,10000)&&number(c.pitch,Math.PI)&&number(c.distance,1000)&&c.distance>0?{yaw:round(Math.atan2(Math.sin(c.yaw),Math.cos(c.yaw))),pitch:round(c.pitch),distance:round(c.distance)}:null;
 return {version:1,map:v.map,house,position,camera,...(v.map==='christmas'&&house==='east-south'&&v.housingFloor===2?{housingFloor:2}:{})};
}
export function createCheckpointStore({storage,key,canAccess=()=>true}){
 let last=null;
 function read(){try{if(!canAccess())return null;const raw=storage().getItem(key),value=normalizeCheckpoint(JSON.parse(raw||'null'));last=value?JSON.stringify(value):null;return value;}catch{return null;}}
 function write(value){try{if(!canAccess())return false;const valid=normalizeCheckpoint(value);if(!valid)return false;const json=JSON.stringify(valid);if(last===json)return true;storage().setItem(key,json);last=json;return true;}catch{return false;}}
 return {read,write};
}
export function safePosition(p,limit,clear){
 return !!p&&number(p.x,limit)&&number(p.z,limit)&&number(p.heading,10000)&&clear(p);
}
export function recoverPosition(p,spawn,limit,clear){
 if(safePosition(p,limit,clear))return p;
 if(p&&number(p.x,limit)&&number(p.z,limit)){
  for(let r=.5;r<=3;r+=.5)for(let i=0;i<16;i++){
   const q={x:round(p.x+r*Math.cos(i*Math.PI/8)),z:round(p.z+r*Math.sin(i*Math.PI/8)),heading:p.heading};
   if(safePosition(q,limit,clear))return q;
  }
 }
 return spawn;
}
