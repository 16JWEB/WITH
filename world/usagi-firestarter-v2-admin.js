// Original authored 481-frame Usagi track; no re-interpretation as human mocap.
import {firestarterDancePose,FIRESTARTER_DURATION} from './firestarter-dance-admin.js';
import {createMojiriDance} from './usagi-firestarter-elastic-controller-admin.js';
export function createUsagiFirestarter(T,{rig,limbs,ears,hands,bodyClearance,bodyGroundPoints,floorMeshes,player,groundAt=()=>0}){
 const origin=player.position.clone();
 const ctl=createMojiriDance(T,{rig,limbs,ears,pose:firestarterDancePose,duration:FIRESTARTER_DURATION,oneShot:true,advancedContact:true,elasticLimbs:true,heightAt:groundAt,bodyClearance,bodyGroundPoints,floorMeshes,canFloor:()=>true,moveRoot(x,z){player.position.x+=x;player.position.z+=z;player.updateMatrixWorld(true);return {x,z};}});
 let last=0;
 function start(){hands.forEach(h=>h.reset());last=0;player.position.copy(origin);return ctl.start();}
 function apply(t){if(!Number.isFinite(t))throw Error('Invalid source time');t=Math.max(0,Math.min(16,t));if(t<last||t-last>.25){ctl.stop(true);player.position.copy(origin);ctl.start();last=0; // deterministic replay for seeking and long jumps
  for(let k=1;k/60<t-1e-8;k++){ctl.tick(1/60,1/60,k/60);last=k/60;}
 }
 const dt=Math.max(0,t-last);last=t;return ctl.tick(Math.min(.04,dt),dt,t);
 }
 function stop(){ctl.stop(true);hands.forEach(h=>h.reset());player.position.copy(origin);player.updateMatrixWorld(true);last=0;}
 return {start,apply,stop,get active(){return ctl.active;},get time(){return last;}};
}
