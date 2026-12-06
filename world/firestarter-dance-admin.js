// FIRESTARTER · stage 1 · manual reference-video keyframes, not mocap.
// Source interval 14.75–28.50 s, sampled every .25 s (56 reference poses).
// No video or audio distributed. Final .75 s is an authored return to the start.
export const FIRESTARTER_DURATION=14.5;
export const FIRESTARTER_REFERENCE=Object.freeze({start:14.75,end:28.50,step:.25,count:56});
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
// Arms: [spread, shoulder pitch, elbow bend, wrist pitch] in degrees.
// Legs: [hip pitch, knee bend, ankle pitch]. Root: [roll, tilt, yaw, bob, hop].
const A={
 hip:[29,-18,66,7],low:[12,-8,12,0],back:[25,22,17,-8],
 out:[86,-7,14,0],reach:[83,-52,20,0],cross:[15,-74,85,12],
 face:[48,-63,91,8],up:[137,-12,25,0],diag:[119,-22,28,0],
 high:[151,-8,22,0],swing:[65,19,34,0],chest:[35,-47,72,7]
};
const L={
 stand:[0,8,-5],soft:[-10,25,-12],bend:[-28,54,-23],
 step:[-24,43,-15],back:[20,58,-12],knee:[-60,78,-20],
 kick:[-80,13,4],kickUp:[-88,12,2],land:[-24,47,-20]
};
// One row per sampled reference time. Screen-left is mapped to avatar right.
// [root, left arm, right arm, left leg, right leg]; all poses retargeted to short limbs.
const rows=[
 [[0,0,0,0,0],'hip','hip','stand','soft'], // 14.75
 [[-4,0,0,.01,0],'hip','hip','soft','stand'],
 [[5,0,-9,.01,0],'hip','hip','step','stand'],
 [[-4,0,5,.01,0],'hip','hip','stand','step'],
 [[-5,-2,0,.02,0],'hip','hip','stand','back'],
 [[5,0,-8,0,0],'hip','hip','step','stand'],
 [[-3,0,0,.01,0],'low','hip','stand','soft'],
 [[4,-1,7,.02,0],'low','low','back','stand'],
 [[-2,0,0,0,0],'cross','low','stand','soft'], // 16.75
 [[-5,0,-34,0,0],'cross','reach','soft','stand'],
 [[-3,0,-25,0,0],'low','cross','stand','soft'],
 [[4,0,0,.02,0],'swing','low','stand','back'],
 [[0,0,0,0,0],'hip','hip','stand','stand'],
 [[4,-2,7,.01,0],'low','out','soft','stand'],
 [[-5,0,-23,.01,0],'cross','reach','stand','soft'],
 [[-4,0,-35,0,0],'face','cross','soft','stand'],
 [[-8,0,-40,.02,0],'face','diag','stand','soft'], // 18.75
 [[-6,0,-50,0,0],'low','diag','soft','stand'],
 [[-5,1,-37,0,0],'low','out','stand','soft'],
 [[0,0,0,.01,0],'low','low','stand','stand'],
 [[7,5,13,0,0],'back','low','bend','soft'],
 [[6,2,8,0,0],'out','low','soft','bend'],
 [[3,0,0,0,0],'low','face','soft','stand'],
 [[0,0,0,.01,0],'low','reach','stand','soft'],
 [[-2,0,0,0,0],'face','reach','soft','stand'], // 20.75
 [[3,-2,0,.015,0],'up','up','stand','soft'],
 [[3,-3,0,.02,0],'high','high','stand','knee'],
 [[7,-5,0,.03,0],'low','low','stand','kickUp'],
 [[5,-4,0,.01,0],'low','low','stand','kick'],
 [[0,0,0,0,0],'hip','out','stand','land'],
 [[-4,-1,20,.02,0],'out','face','back','stand'],
 [[7,4,37,0,0],'face','back','bend','bend'],
 [[6,4,42,0,0],'back','low','bend','soft'], // 22.75
 [[4,4,38,0,0],'back','back','bend','soft'],
 [[6,3,37,.01,0],'face','low','bend','bend'],
 [[4,1,43,.015,0],'back','low','knee','soft'],
 [[7,4,40,0,0],'swing','face','bend','bend'],
 [[4,3,37,.02,0],'cross','reach','knee','soft'],
 [[6,3,40,0,0],'out','low','bend','bend'],
 [[3,1,40,.01,0],'up','up','bend','bend'],
 [[2,2,42,0,0],'high','up','bend','bend'], // 24.75
 [[5,5,42,0,0],'back','back','bend','bend'],
 [[3,5,40,0,0],'low','low','bend','bend'],
 [[-2,-3,30,.02,.09],'up','up','soft','back'],
 [[0,-3,10,.025,.07],'high','high','stand','back'],
 [[-4,0,-15,.01,0],'out','out','step','land'],
 [[-4,1,-43,0,0],'reach','cross','soft','step'],
 [[0,0,-165,.01,0],'up','up','step','soft'],
 [[0,0,-345,.015,0],'face','face','land','soft'], // 26.75
 [[0,-2,-360,.02,0],'high','high','stand','soft'],
 [[4,-3,-360,.03,.07],'low','face','stand','knee'],
 [[5,-4,-360,.02,0],'low','low','stand','kickUp'],
 [[0,0,-360,0,0],'face','up','stand','land'],
 [[-3,0,-360,0,0],'face','diag','soft','stand'],
 [[-4,0,-445,.01,0],'face','swing','step','soft'],
 [[0,4,-540,0,0],'out','back','bend','bend'] // 28.50
];
// Smooth loop recovery; yaw stays continuous until the equivalent full-turn orientation.
rows.push([[0,0,-630,0,0],'low','low','soft','soft'],[[0,0,-700,0,0],'hip','hip','stand','soft'],[[0,0,-720,0,0],'hip','hip','stand','soft']);
function unpack(row){const [r,a,b,l,m]=row;return [...r,...A[a],...A[b],...L[l],...L[m]];}
const keys=rows.map(unpack);
export function firestarterDancePose(seconds){
 const t=((Number.isFinite(seconds)?seconds:0)%FIRESTARTER_DURATION+FIRESTARTER_DURATION)%FIRESTARTER_DURATION;
 const i=Math.min(keys.length-2,Math.floor(t*4)),f=t*4-i,u=f*f*(3-2*f);
 const k=keys[i].map((v,j)=>mix(v,keys[i+1][j],u));
 return {roll:k[0]*rad,tilt:k[1]*rad,yaw:k[2]*rad,bob:k[3],air:k[4],arms:[k.slice(5,9),k.slice(9,13)],legs:[k.slice(13,16),k.slice(16,19)],ear:k[0]*rad*.45};
}
