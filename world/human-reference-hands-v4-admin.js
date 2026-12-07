// Admin-only V4 hands. Reference-derived gesture shapes; individual hidden
// finger angles and depth are authored estimates, not motion capture.
import {createHandEngine} from './master-motion-hands-admin.js?v=1';
export const FINGERS=['thumb','index','middle','ring','pinky'];
const D=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
// Shapes: separate flexion at each of the 15 joints per hand, degrees.
export const SHAPES={
 relaxed:[[13,17,12],[8,13,9],[10,16,12],[14,21,15],[19,26,19]],
 fan:[[10,9,6],[1,3,2],[2,4,3],[4,6,4],[7,9,6]],
 edge:[[18,12,8],[4,7,4],[5,8,5],[9,13,8],[14,19,12]],
 hook:[[23,19,13],[14,20,12],[19,30,19],[27,39,26],[34,48,32]],
};
// audio time, R shape, L shape, R/L spread scale, R/L wrist flex, R/L deviation.
// Timing inherited from human V3 five-beat landmarks, not matched to cartoon cuts.
export const HAND_KEYS=[
 [4.25,'relaxed','relaxed',.5,.5,0,0,0,0],
 [4.55,'edge','fan',.75,.85,4,-5,2,-2],
 [5.05,'fan','fan',1,.85,-6,5,-3,3],
 [5.25,'fan','fan',1,1,0,0,0,0],
 [5.55,'fan','edge',.9,.7,3,-4,2,-3],
 [5.85,'edge','edge',.7,.7,-5,4,0,0],
 [6.25,'relaxed','relaxed',.5,.5,0,0,0,0],
 [6.65,'edge','fan',.7,1,-5,6,-3,3],
 [6.87,'hook','fan',.5,1,-7,5,3,-2],
 [7.02,'edge','edge',.7,.75,-2,3,0,2],
 [7.18,'fan','hook',1,.55,6,-7,-2,3],
 [7.33,'edge','edge',.75,.7,0,0,2,-1],
 [7.53,'hook','fan',.5,.95,-6,5,3,-2],
 [7.65,'edge','edge',.7,.7,-4,2,1,1],
 [7.79,'hook','fan',.55,1,-7,6,2,-2],
 [7.90,'edge','edge',.75,.7,1,-2,0,1],
 [8.01,'fan','hook',1,.5,6,-7,-2,3],
 [8.20,'edge','relaxed',.7,.5,2,0,1,0],
 [8.55,'relaxed','relaxed',.5,.5,0,0,0,0]
];
export function sampleHands(t,s){
 if(!Number.isFinite(t)||!['R','L'].includes(s))throw Error('Invalid hand sample');
 if(t<=4.25||t>=8.55)return null;
 let i=0;while(t>HAND_KEYS[i+1][0])i++;
 const a=HAND_KEYS[i],b=HAND_KEYS[i+1],u=ease((t-a[0])/(b[0]-a[0])),j=s==='R'?0:1,mix=(x,y)=>x+(y-x)*u;
 const weight=ease((t-4.25)/.3)*ease((8.55-t)/.35),spread=mix(a[3+j],b[3+j]),angles={};
 for(let f=0;f<5;f++)for(let k=0;k<3;k++){
  const name=FINGERS[f]+(k+1)+s,flex=mix(SHAPES[a[1+j]][f][k],SHAPES[b[1+j]][f][k]);
  angles[name]=[flex,k===0?(f===0?-12:(2-f)*5)*spread:0,k===0&&f===0?10*spread:0];
 }
 return {angles,weight,flex:mix(a[5+j],b[5+j]),deviation:mix(a[7+j],b[7+j])};
}
export function createReferenceHands(T){
 const engine=createHandEngine(T),Q=()=>new T.Quaternion();
 function apply(r,t){
  const results={};
  for(const s of ['L','R']){
   const pose=sampleHands(t,s);if(!pose)continue;
   const d=s==='L'?1:-1,names=Object.keys(pose.angles),bones=r.bones,hand=bones['hand'+s];
   const saved=Object.fromEntries(names.map(n=>[n,bones[n].quaternion.clone()])),oldHand=hand.quaternion.clone();
   const decode=q=>{const e=new T.Euler().setFromQuaternion(q,'ZYX');return [d*e.z/D,d*e.y/D,d*e.x/D];};
   const encode=a=>Q().setFromEuler(new T.Euler(d*a[2]*D,d*a[1]*D,d*a[0]*D,'ZYX'));
   const measure=()=>engine.metrics(engine.geometry(bones,s,Object.fromEntries(names.map(n=>[n,decode(bones[n].quaternion)]))),null).penetration;
   const before=measure();
   // Backtrack against existing finger overlap proxy rather than introduce
   // new crossing. Small independent angular targets preserve choreography.
   let fraction=pose.weight*.85,after=before,accepted=false;
   for(let tries=0;tries<6;tries++){
    for(const n of names){const q=encode(pose.angles[n]),delta=saved[n].angleTo(q);bones[n].quaternion.copy(saved[n]).slerp(q,fraction*Math.min(1,28*D/Math.max(delta,1e-8))).normalize();}
    after=measure();if(Number.isFinite(after)&&after<=before+1e-10){accepted=true;break;}fraction*=.5;
   }
   if(!accepted){for(const n of names)bones[n].quaternion.copy(saved[n]);after=before;}
   // Local wrist offset keeps hand origin fixed. Preserve baseline palm
   // normal during the explicit forward-palms landmark at t=5.25.
   const q=Q().setFromEuler(new T.Euler(0,d*pose.deviation*D,d*pose.flex*D,'ZYX'));
   hand.quaternion.copy(oldHand).multiply(Q().slerp(q,pose.weight)).normalize();
   const maxFinger=Math.max(...names.map(n=>bones[n].quaternion.angleTo(saved[n]))),wrist=hand.quaternion.angleTo(oldHand);
   results[s]={before,after,maxFinger,wrist,accepted};
  }
  r.group.updateMatrixWorld(true);r.skeleton.update();return results;
 }
 return {apply};
}
