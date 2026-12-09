// Original authored 481-frame Usagi track; no re-interpretation as human mocap.
import {firestarterDancePose,FIRESTARTER_DURATION} from './firestarter-dance-admin.js';
import {createMojiriDance} from './usagi-firestarter-elastic-controller-admin.js';
// User review: profile turn is reversed in the current admin playback.
// Localized candidate only; preserve all limb keys and the later full spin.
export function reviewedFirestarterPose(t){
 const p=firestarterDancePose(t),f=t*30;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const w=smooth((f-205)/11)*smooth((335-f)/6);
 // Reference frames 158–173: staggered face-level palm frame.
 // Preserve the authored arm ownership; adjust only distal joint accents.
 const frameCue=smooth((f-153)/7)*smooth((177-f)/4);
 const accent=Math.max(...[222,247,260].map(k=>smooth(1-Math.abs(f-k)/5)));
 const wristSide=p.wristSide.map((v,i)=>v+frameCue*(i===0?6:-6)+accent*(i===1?-5:0));
 const wristTwist=p.wristTwist.map((v,i)=>v+frameCue*(i===0?8:-8)+accent*(i===1?-6:0));
 const arms=p.arms.map((a,i)=>a.map((v,j)=>j===2?v+accent*(i===1?5:-2):v));
 const distal={...p,arms,wristSide,wristTwist};
 if(!w)return distal;
 // Frames 220–265: reference keeps a side-on pelvis while the face
 // looks back toward the camera. Keep the head counter-turn independent.
 const yaw=p.yaw*(1-2*w);
 const faceWindow=smooth((f-216)/7)*smooth((270-f)/5);
 const neckYaw=p.neck[1]*(1-2*w);
 const cameraFacing=Math.max(-45,Math.min(45,-yaw*180/Math.PI));
 const head=neckYaw+(cameraFacing-neckYaw)*faceWindow*.65;
 return {...distal,yaw,torsoYaw:p.torsoYaw*(1-2*w),pelvisYaw:p.pelvisYaw*(1-2*w),neck:[p.neck[0],head,p.neck[2]],earFollow:p.earFollow*(1-2*w)+(Math.max(-4,Math.min(4,head*.12))-p.earFollow*(1-2*w))*faceWindow};
}
export function createUsagiFirestarter(T,{rig,limbs,ears,hands,bodyClearance,bodyGroundPoints,floorMeshes,player,groundAt=()=>0}){
 const origin=player.position.clone();
 const ctl=createMojiriDance(T,{rig,limbs,ears,pose:reviewedFirestarterPose,duration:FIRESTARTER_DURATION,oneShot:true,advancedContact:true,elasticLimbs:true,heightAt:groundAt,bodyClearance,bodyGroundPoints,floorMeshes,canFloor:()=>true,moveRoot(x,z){player.position.x+=x;player.position.z+=z;player.updateMatrixWorld(true);return {x,z};}});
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
