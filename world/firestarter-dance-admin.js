// FIRESTARTER v5 · manually retargeted from the 16.033 s reference supplied 2026-12-06.
// Time is relative to the new video; the last floor pose is preserved, not replaced by a loop.
export const FIRESTARTER_DURATION=16;
export const FIRESTARTER_REFERENCE=Object.freeze({start:0,end:16,source:'2026-12-06 221645',method:'manual visual keyframes'});
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const A={
 hip:[32,-12,76,0,0],low:[22,-6,12,0,0],back:[35,38,12,0,0],out:[88,-8,15,0,0],
 reach:[42,-70,20,0,18],cross:[-9,-68,78,7,25],face:[40,-61,94,5,15],
 up:[130,-24,25,0,0],diag:[122,-28,22,0,0],high:[150,-18,14,0,0],
 swing:[64,20,35,0,0],chest:[32,-50,75,8,15],floor:[88,0,8,0,0]
};
const L={stand:[0,8,-5,3],soft:[-13,27,-14,4],bend:[-42,72,-29,6],deep:[-76,112,-36,9],
 step:[-31,40,-12,-5],cross:[-17,22,-8,-8],back:[24,84,-18,4],
 knee:[-72,86,-12,6],kick:[-106,9,3,5],land:[-33,60,-25,6],
 floorUp:[-90,8,0,8],floorBent:[-71,105,-12,8],floorDown:[-65,92,-15,8]};
 // [time, root roll/pitch/yaw/bob, screen-left arm, screen-right arm, corresponding legs, x/z shift, air, floor blend]
const rows=[
 [0,[0,0,0,0],'hip','hip','cross','stand',0,0,0,0],
 [.5,[-5,0,-6,0],'hip','hip','stand','back',-.04,0,0,0],
 [1,[4,0,4,0],'low','hip','step','stand',.03,.01,0,0],
 [1.5,[-5,0,-8,0],'cross','low','stand','cross',-.03,0,0,0],
 [2,[-4,0,-36,0],'cross','low','soft','stand',-.025,0,0,0],
 [2.5,[0,0,0,0],'hip','low','stand','stand',0,0,0,0],
 [3,[4,0,-14,.01],'reach','cross','stand','soft',.02,0,0,0],
 [3.5,[-8,-3,-28,.015],'diag','face','stand','stand',-.04,0,0,0],
 [4,[-6,0,-30,0],'out','low','stand','soft',-.03,0,0,0],
 [4.5,[7,4,18,0],'low','back','bend','soft',.03,-.02,0,0],
 [5,[6,3,8,0],'face','back','soft','bend',.02,0,0,0],
 [5.5,[0,0,0,0],'reach','face','stand','soft',0,0,0,0],
 [5.75,[0,0,0,0],'chest','chest','soft','stand',0,0,0,0],
 [6,[2,-3,0,.01],'high','high','knee','stand',.04,0,0,0],
 [6.25,[5,-5,0,.015],'up','up','knee','stand',.045,0,0,0],
 [6.5,[6,-6,0,.015],'low','low','kick','stand',.04,0,0,0],
 [6.75,[4,-3,0,0],'low','low','knee','stand',.04,0,0,0],
 [7,[0,0,15,0],'back','out','land','stand',.02,0,0,0],
 [7.5,[4,8,62,0],'low','back','bend','bend',0,-.03,0,0],
 [8,[4,8,65,0],'face','back','bend','bend',.03,-.03,0,0],
 [8.5,[5,6,65,0],'low','swing','bend','bend',.03,-.03,0,0],
 [9,[5,6,65,0],'back','out','bend','bend',.03,-.03,0,0],
 [9.5,[0,4,65,0],'high','high','bend','bend',0,-.03,0,0],
 [10,[3,8,65,0],'low','low','deep','bend',0,-.03,0,0],
 [10.25,[1,3,54,0],'chest','chest','bend','bend',0,0,0,0],
 [10.5,[0,-3,40,.01],'high','high','stand','back',-.03,0,.065,0],
 [10.75,[0,-3,27,.01],'up','up','soft','back',-.03,0,.045,0],
 [11,[-3,0,-18,0],'reach','reach','step','land',0,0,0,0],
 [11.25,[-2,0,-90,0],'reach','cross','soft','step',0,0,0,0],
 [11.5,[0,0,-210,.01],'high','high','step','soft',0,0,0,0],
 [11.75,[0,0,-340,0],'high','high','land','stand',0,0,0,0],
 [12,[3,-3,-360,.015],'reach','reach','knee','stand',.03,0,0,0],
 [12.25,[4,-4,-360,.015],'low','low','kick','stand',.04,0,0,0],
 [12.5,[0,0,-360,0],'face','diag','land','stand',0,0,0,0],
 [12.75,[-3,0,-390,0],'face','diag','soft','step',0,0,0,0],
 [13,[0,0,-470,0],'chest','chest','step','soft',0,0,0,0],
 [13.25,[0,8,-540,0],'out','out','deep','deep',0,0,0,.10],
 [13.5,[0,15,-540,0],'out','out','deep','deep',0,0,0,.35],
 [13.75,[0,-30,-540,0],'floor','floor','floorDown','floorDown',0,0,0,.70],
 [14,[0,-68,-540,0],'floor','floor','floorBent','floorBent',0,0,0,1],
 [14.25,[0,-90,-540,0],'floor','floor','floorBent','floorBent',0,0,0,1],
 [14.5,[0,-90,-540,0],'floor','floor','floorUp','floorBent',0,0,0,1],
 [15,[0,-90,-540,0],'floor','floor','floorUp','floorBent',0,0,0,1],
 [16,[0,-90,-540,0],'floor','floor','floorUp','floorBent',0,0,0,1]
];
function expand(r){return [...r[1],...A[r[2]],...A[r[3]],...L[r[4]],...L[r[5]],...r.slice(6)];}
const keys=rows.map(expand);
function slope(a,b){return a*b<=0?0:2*a*b/(a+b);}
function sample(i,f,j){const a=keys[i][j],b=keys[i+1][j],dt=rows[i+1][0]-rows[i][0],d=(b-a)/dt;
 const m0=i?slope((a-keys[i-1][j])/(rows[i][0]-rows[i-1][0]),d):0;
 const m1=i+2<keys.length?slope(d,(keys[i+2][j]-b)/(rows[i+2][0]-rows[i+1][0])):0;
 const u=f*f,v=u*f;return (2*v-3*u+1)*a+(v-2*u+f)*dt*m0+(-2*v+3*u)*b+(v-u)*dt*m1;
}
export function firestarterDancePose(seconds){
 const t=clamp(Number.isFinite(seconds)?seconds:0,0,FIRESTARTER_DURATION);
 let i=0;while(i<rows.length-2&&t>rows[i+1][0])i++;
 const f=clamp((t-rows[i][0])/(rows[i+1][0]-rows[i][0]),0,1);
 const k=keys[i].map((_,j)=>sample(i,f,j)),a=k.slice(4,9),b=k.slice(9,14),l=k.slice(14,18),r=k.slice(18,22);
 const floor=clamp(k[25],0,1),air=clamp(k[24],0,.08),turn=t>=11.05&&t<=11.95||t>=12.65&&t<=13.25;
 const flex=v=>Math.max(0,-v[0])*.8+Math.max(0,v[1]-12);
 const left=clamp((flex(r)-flex(l)+20)/40,0,1),freedom=(turn||floor>.02||air>.008)?0:1;
 return {roll:k[0]*rad,tilt:k[1]*rad,yaw:k[2]*rad,bob:k[3],air,arms:[a.slice(0,4),b.slice(0,4)],legs:[l.slice(0,3),r.slice(0,3)],ear:k[0]*rad*.3,armYaw:[a[4],-b[4]],hipSpread:[l[3],r[3]],shift:k.slice(22,24),support:[left*freedom,(1-left)*freedom],floor,retarget:true,contactV3:true};
}
