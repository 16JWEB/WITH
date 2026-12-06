// FIRESTARTER · stage 4 · manual reference-video keyframes, not mocap.
// Source interval 14.75–28.50 s, sampled every .25 s (56 reference poses).
// No video or audio distributed. Final .75 s is an authored return to the start.
export const FIRESTARTER_DURATION=14.5;
export const FIRESTARTER_REFERENCE=Object.freeze({start:14.75,end:28.50,step:.25,count:56});
const rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
// Arms: [spread, shoulder pitch, elbow bend, wrist pitch] in degrees.
// Legs: [hip pitch, knee bend, ankle pitch]. Root: [roll, tilt, yaw, bob, hop].
const A={
 hip:[38,-12,77,5],low:[16,-5,9,0],back:[27,38,14,-8],
 out:[86,-7,14,0],reach:[66,-67,15,0],cross:[-7,-66,76,10],
 face:[47,-57,86,8],up:[139,-19,26,0],diag:[119,-22,28,0],
 high:[151,-13,18,0],swing:[65,19,34,0],chest:[35,-47,72,7]
};
const L={
 stand:[0,8,-5],soft:[-10,25,-12],bend:[-28,54,-23],
 step:[-24,43,-15],back:[16,86,-21],knee:[-60,78,-20],
 kick:[-73,15,3],kickUp:[-96,12,0],land:[-24,47,-20]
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
// Secondary channels are intentionally bounded: the avatar has no independent human pelvis.
const keys=rows.map(unpack);
const sourceTime=i=>14.75+i*.25;
// Frame-specific shoulder yaw, hip abduction and weight transfer, based on visible silhouettes.
// [frame, left shoulder yaw, right shoulder yaw, left hip spread, right hip spread, lateral shift, fore/aft shift]
const accents=[
 [0,4,-4,3,3,0,0],[1,4,-4,1,5,-.032,0],[2,6,-5,-7,2,.031,.014],[3,4,-4,2,-6,-.031,.012],
 [4,6,-5,5,0,-.045,0],[5,5,-6,-5,3,.035,.012],[6,0,-4,3,5,-.025,0],[7,0,0,4,2,.027,0],
 [8,16,-4,3,2,-.018,0],[9,24,-12,4,3,-.032,.012],[10,6,-21,3,4,.015,0],[11,-8,0,4,3,.035,0],
 [12,5,-5,3,3,0,0],[13,0,-11,4,4,.032,0],[14,20,-14,3,4,-.029,0],[15,14,-17,4,3,-.018,0],
 [16,13,-12,3,5,-.039,0],[17,0,-13,4,3,-.031,0],[18,0,-8,4,5,-.023,0],[19,0,0,3,3,0,0],
 [20,-9,0,5,3,.043,-.021],[21,-11,0,4,4,.027,-.016],[22,0,-15,3,3,.015,0],[23,0,-16,4,3,0,.012],
 [24,14,-16,3,3,-.008,.015],[25,8,-8,3,4,.014,0],[26,8,-8,4,7,-.035,0],[27,0,0,5,8,-.045,-.025],
 [28,0,0,4,7,-.038,-.014],[29,4,-10,3,5,-.012,0],[30,-10,-13,5,4,-.018,0],[31,14,5,5,5,.029,-.016],
 [32,0,0,5,4,.035,-.023],[33,-7,7,5,4,.025,-.027],[34,14,0,4,5,.036,-.02],[35,0,0,8,4,.041,-.017],
 [36,-9,-14,5,5,.028,-.023],[37,17,-13,8,4,.041,-.015],[38,-8,0,5,5,.032,-.02],[39,8,-8,5,5,.022,-.017],
 [40,9,-9,5,5,.02,-.015],[41,-7,7,5,5,.026,-.03],[42,0,0,5,5,.014,-.023],[43,8,-8,3,5,-.015,.008],
 [44,8,-8,3,5,-.024,.016],[45,-8,8,5,6,-.023,0],[46,-12,-18,5,3,.008,.008],[47,8,-8,4,5,0,0],
 [48,12,-12,4,4,0,0],[49,8,-8,3,3,0,0],[50,0,-14,4,7,-.029,0],[51,0,0,5,8,-.044,-.025],
 [52,15,-9,4,5,-.015,0],[53,15,-9,3,3,-.014,0],[54,13,8,5,4,0,0],[55,-8,5,5,5,0,-.018],
 [56,0,0,4,4,0,0],[57,4,-4,3,3,0,0],[58,4,-4,3,3,0,0]
];
const extra=accents.map(a=>a.slice(1));
// Tighten the preparation and peak of both kicks; bend the supporting knee slightly.
// 21.25 / 21.50 / 21.75 and 27.25 / 27.50 / 27.75 from the original video.
for(const n of [26,50]){keys[n][16]=-58;keys[n][17]=80;keys[n][18]=-19;}
for(const n of [27,51]){keys[n][13]=-7;keys[n][14]=16;keys[n][15]=-9;keys[n][16]=-96;keys[n][17]=12;keys[n][18]=0;keys[n][4]=0;}
keys[28][16]=-68;keys[28][17]=39;keys[28][18]=-10;
// The visible hop is a backward heel flick, not a high forward jump.
keys[42][13]=-20;keys[42][14]=48;keys[42][16]=-22;keys[42][17]=48;
keys[43][4]=.075;keys[44][4]=.052;keys[45][4]=0;
keys[50][4]=0;
// Turn angles stay unwrapped. Keep the real turn within the observed 26.25–26.75 s span.
keys[46][2]=-43;keys[47][2]=-185;keys[48][2]=-345;
// Preserve continuous direction through the authored recovery (last .75 s).
// Monotone cubic Hermite interpolation: no artificial pauses at every sample, no overshoot.
function tangent(a,b){return a*b<=0?0:2*a*b/(a+b);}
function sample(track,i,f,j,wrapYaw=false){
 const n=track.length-1,a=track[i][j],b=track[i+1][j],d=b-a;
 let prev=i?track[i-1][j]:track[n-1][j]+(wrapYaw?720:0);
 let next=i+2<=n?track[i+2][j]:track[1][j]-(wrapYaw?720:0);
 const m0=tangent(a-prev,d),m1=tangent(d,next-b),u=f*f,v=u*f;
 return (2*v-3*u+1)*a+(v-2*u+f)*m0+(-2*v+3*u)*b+(v-u)*m1;
}
// Visual beat landmarks from 0.10 s reference-frame review; not an audio BPM fit.
// [playback time, original stage-2 pose time]. Endpoints retain the 14.5 s loop.
const timing=[[0,0],[6.35,6.25],[6.55,6.5],[6.75,6.75],[7.15,7.25],[7.50,7.5],[10.45,10.5],[10.65,10.75],[10.9,11],[11.16,11.25],[11.5,11.5],[11.75,11.75],[11.95,12],[12.35,12.25],[12.50,12.5],[12.65,12.75],[13.00,13],[13.25,13.25],[13.75,13.75],[14.5,14.5]];
const smooth01=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
function retime(t){
 let i=0;while(i<timing.length-2&&t>timing[i+1][0])i++;
 const a=timing[i],b=timing[i+1],dt=b[0]-a[0],f=clamp((t-a[0])/dt,0,1),d=(b[1]-a[1])/dt;
 const p=timing[i-1],n=timing[i+2];
 const m0=p?tangent((a[1]-p[1])/(a[0]-p[0]),d):1;
 const m1=n?tangent(d,(n[1]-b[1])/(n[0]-b[0])):1;
 return (2*f*f*f-3*f*f+1)*a[1]+(f*f*f-2*f*f+f)*dt*m0+(-2*f*f*f+3*f*f)*b[1]+(f*f*f-f*f)*dt*m1;
}
// Support weights are a soft phase hint, not a claim of tracked ground contact.
// Avoid locking two feet while turning; during the backward heel flick the lock releases.
function supportAt(t,legs,air){
 const window=(a,b,edge=.10)=>smooth01((t-a)/edge)*smooth01((b-t)/edge);
 const kick=Math.max(window(6.26,7.25,.15),window(12.25,13.12,.15));
 const turning=Math.max(window(11.43,12.15,.12),window(13.38,14.5,.14));
 const [l,r]=legs.map(([hip,knee])=>Math.max(0,knee-12)+Math.max(0,-hip)*.75+Math.max(0,hip)*.5);
 const left=smooth01((r-l+12)/24),right=1-left;
 const freedom=(1-turning)*(1-smooth01(air/.014));
 return [mix(left,1,kick)*freedom,right*(1-kick)*freedom];
}
export function firestarterDancePose(seconds){
 const t=((Number.isFinite(seconds)?seconds:0)%FIRESTARTER_DURATION+FIRESTARTER_DURATION)%FIRESTARTER_DURATION;
 const u=retime(t),i=Math.min(keys.length-2,Math.floor(u*4)),f=u*4-i;
 const k=keys[i].map((_,j)=>sample(keys,i,f,j,j===2));
 const e=extra[i].map((_,j)=>sample(extra,i,f,j));
 // A single smooth takeoff and landing envelope; do not manufacture a large jump.
 const hop=t>=10.65&&t<=11.16?Math.sin(Math.PI*(t-10.65)/.51)**2*.065:0;
 const impact=t>=11.16&&t<=11.38?Math.sin(Math.PI*(t-11.16)/.22)**2:0;
 const legs=[k.slice(13,16),k.slice(16,19)];
 for(const leg of legs){leg[0]-=5*impact;leg[1]+=10*impact;leg[2]-=5*impact;}
 const support=supportAt(t,legs,hop);
 // Ease lateral weight transfer towards the supporting side without drifting from the spawn.
 const shift=[clamp(e[4]+(support[1]-support[0])*.010,-.055,.055),clamp(e[5],-.035,.035)];
 return {roll:k[0]*rad,tilt:k[1]*rad,yaw:k[2]*rad,bob:k[3]-.012*impact,air:hop,arms:[k.slice(5,9),k.slice(9,13)],legs,ear:k[0]*rad*.45,armYaw:e.slice(0,2),hipSpread:e.slice(2,4),shift,support,retarget:true,contactV3:true};
}
