// FIRESTARTER v10 · reference frames 0–169, independent head and torso channels of the stored 16.033 s reference retarget.
// Intermediate gestures are authored from the existing reference keys and user feedback;
// they are not newly measured video frames.
// Time is relative to the new video; the last floor pose is preserved, not replaced by a loop.
export const FIRESTARTER_DURATION=16;
export const FIRESTARTER_REFERENCE=Object.freeze({start:0,end:16,source:'2026-12-06 221645',method:'frames 0–169 visually reviewed at 30 fps; first segment manually retargeted; remaining sections provisional'});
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
// Additional local-axis channels: upper arm twist, forearm roll, wrist lateral bend, wrist twist.
// Values are mirrored for the two sides at output; shoulder yaw remains independently authored.
const AX={
 hip:[-12,18,-10,5],low:[0,0,0,0],back:[18,-12,6,0],out:[8,12,-5,5],
 reach:[-15,24,12,-8],cross:[-38,50,28,-15],face:[-26,38,18,12],
 up:[12,-18,-12,5],diag:[18,-24,-16,10],high:[10,-12,-8,0],
 swing:[22,-28,-14,12],chest:[-24,34,16,-10],floor:[0,0,0,0]
};
const LX={
 stand:[0,0,0,0],soft:[4,0,3,0],bend:[8,4,5,-3],deep:[12,5,7,-5],
 step:[-7,-5,-3,4],cross:[-18,-8,-9,7],back:[8,5,4,-5],
 knee:[-5,-6,4,-3],kick:[-6,-5,5,-4],land:[5,3,5,-4],
 floorUp:[0,0,0,0],floorBent:[0,0,0,0],floorDown:[0,0,0,0]
};
function expand(r){return [...r[1],...A[r[2]],...A[r[3]],...L[r[4]],...L[r[5]],...r.slice(6)];}
// Independent arm tracks retain reference anchors but add intermediate hinge accents and
// long sweep waypoints. Each row: time, spread, pitch, elbow, wrist, yaw, upper twist,
// forearm twist, wrist lateral bend, wrist twist. Times are on the original audio clock.
const accents=[
 [
  [1.12,48,-24,24,-10,12,-14,12,-8,0],
  [1.27,16,-48,117,32,32,-32,54,30,-20],
  [1.39,11,-49,66,-24,27,-25,-24,-30,16],
  [1.62,9,-61,118,35,35,-30,60,28,-18],
  [1.78,26,-45,45,-25,18,-12,-32,-25,16],
  [1.9,3,-60,105,22,29,-28,48,24,-10],
  [2.15,34,-37,45,-18,17,-15,-20,-15,8],
  [2.31,39,-18,58,10,5,-5,12,6,0],
  [3.14,55,-68,14,-8,28,-8,18,6,-6],
  [3.30,87,-48,13,-5,28,3,7,-6,4],
  [3.67,149,-12,13,9,0,15,-15,-10,7],
  [3.84,121,13,15,6,-14,18,-18,-8,5],
  [4.15,70,24,24,9,-15,18,-15,-5,0],
  [4.33,40,18,34,-7,-7,10,-6,0,0],
  [4.75,27,-39,110,26,18,-22,42,24,-12],
  [5.18,35,-55,72,-20,20,-18,-24,-20,12],
  [5.36,40,-68,22,-8,22,-12,12,5,-4],
  [5.64,22,-54,103,20,20,-20,32,18,-10],
  [6.12,158,-12,15,0,4,10,-12,-6,0],
  [6.40,82,4,24,-12,-5,10,10,0,0],
  [6.88,40,24,38,8,-10,14,-12,-8,4],
  [7.75,26,-44,114,30,21,-28,48,26,-15],
  [8.17,32,-56,58,-28,17,-15,-36,-25,15],
  [8.33,39,-36,92,24,16,-24,43,22,-12],
  [8.76,37,19,20,-8,-8,12,-10,-8,0],
  [9.15,67,29,18,-4,-18,15,-14,-6,3],
  [9.32,112,10,15,3,-8,12,-8,-6,0],
  [9.70,119,-43,14,-8,16,-6,10,4,-5],
  [9.86,65,-58,29,9,20,-15,22,8,-5],
  [10.37,85,-45,16,-4,17,-6,12,5,-5],
  [10.88,95,-48,14,-3,12,-8,9,4,-3],
  [11.38,85,-45,17,0,8,0,5,0,0],
  [11.63,158,-15,12,0,0,12,-8,0,0],
  [12.12,55,-54,24,-6,16,-8,14,6,-4],
  [12.38,30,-35,106,25,20,-24,42,21,-10],
  [12.88,30,-53,96,16,18,-20,31,15,-8],
  [13.12,62,-32,27,-7,10,-7,12,0,0]
 ],
 [
  [1.18,28,-20,61,10,7,-8,12,9,0],
  [1.37,24,-28,89,-18,11,-12,-16,-18,10],
  [1.68,43,-16,40,10,9,-6,14,5,0],
  [1.85,32,-18,74,16,10,-10,20,10,-7],
  [2.15,30,-15,30,-8,3,-5,5,-5,0],
  [2.36,25,-12,16,0,0,0,0,0,0],
  [3.18,16,-61,105,28,30,-26,42,22,-12],
  [3.36,31,-59,82,-14,22,-24,-18,-15,8],
  [3.73,31,-37,55,8,12,-10,10,5,0],
  [4.22,28,14,15,-4,-5,8,-6,0,0],
  [4.76,41,29,26,6,-8,13,-12,-5,0],
  [5.16,36,-30,61,15,14,-12,25,12,-6],
  [5.33,27,-54,109,27,23,-25,45,24,-12],
  [5.63,32,-51,91,-14,20,-20,-15,-12,9],
  [6.12,158,-12,15,0,4,10,-12,-6,0],
  [6.40,82,4,24,-12,-5,10,10,0,0],
  [6.88,56,-6,20,-5,3,3,6,0,0],
  [7.73,42,33,24,8,-12,14,-14,-7,3],
  [8.16,46,34,25,-8,-10,18,-18,-8,4],
  [8.33,56,28,35,8,-7,18,-17,-6,3],
  [8.67,75,14,22,0,-8,12,-8,-4,0],
  [8.84,85,-2,18,-5,0,9,8,0,0],
  [9.15,105,-5,16,0,4,8,-8,0,0],
  [9.32,130,-12,13,4,2,10,-10,-5,0],
  [9.70,119,-43,14,-8,16,-6,10,4,-5],
  [9.86,65,-58,29,9,20,-15,22,8,-5],
  [10.37,85,-45,16,-4,17,-6,12,5,-5],
  [10.88,95,-48,14,-3,12,-8,9,4,-3],
  [11.38,43,-59,76,14,19,-20,30,12,-8],
  [11.63,158,-15,12,0,0,12,-8,0,0],
  [12.12,55,-54,24,-6,16,-8,14,6,-4],
  [12.38,70,-34,47,10,12,-6,12,6,-4],
  [12.88,100,-33,31,-4,8,12,-10,-8,3],
  [13.12,62,-32,27,-7,10,-7,12,0,0]
 ]
];
const armTracks=[0,1].map(i=>rows.map(r=>[r[0],...A[r[2+i]],...AX[r[2+i]]]).concat(accents[i]).sort((a,b)=>a[0]-b[0]));
const legTracks=[0,1].map(i=>rows.map(r=>[r[0],...L[r[4+i]],...LX[r[4+i]]]));
// Shape-preserving cubic with zero slope on reversals; time-based, not frame-based.
// Local extrema are retained so the fast elbow hits do not get averaged away.
function trackAt(track,t,accentStrength=0){
 let i=0;while(i<track.length-2&&t>track[i+1][0])i++;
 const a=track[i],b=track[i+1],dt=b[0]-a[0],linear=clamp((t-a[0])/dt,0,1);
 // Preserve every timed key. Fast accents reach their target early, then settle;
 // long sweeps retain continuous cubic motion. Zero offset at either endpoint.
 const f=linear+accentStrength*linear*linear*(1-linear)*(1-linear)*4,u=f*f,v=u*f;
 return a.slice(1).map((x,k)=>{
  const j=k+1,y=b[j],d=(y-x)/dt;
  const m0=i?slope((x-track[i-1][j])/(a[0]-track[i-1][0]),d):0;
  const m1=i+2<track.length?slope(d,(track[i+2][j]-y)/(track[i+2][0]-b[0])):0;
  return (2*v-3*u+1)*x+(v-2*u+f)*dt*m0+(-2*v+3*u)*y+(v-u)*dt*m1;
 });
}
// Authored direction/weight accents on the existing reference clock (not new video measurements).
// [time, face heading offset, shoulder heading offset, pelvis heading offset, roll, pitch,
//  local x weight shift, local z anticipation, left support bias (-1 right/+1 left)]
const coordination=[
 [0,0,0,0,0,0,0,0,0],
 [.5,-7,4,8,-2,1,-.015,0,.7],
 [1,7,-4,-7,2,-1,.015,0,-.7],
 [1.27,-15,-4,9,-3,2,-.025,.008,.75],
 [1.48,-9,5,8,1,-2,-.018,0,.6],
 [1.78,-17,-6,12,-4,2,-.028,.006,.65],
 [2,-10,5,12,-2,1,-.016,0,.6],
 [2.5,0,0,0,0,0,0,0,0],
 [3,-12,-7,10,-2,-2,-.016,.015,.45],
 [3.3,-19,-8,12,-4,-3,-.025,.012,.65],
 [3.67,-9,6,9,-3,-2,-.025,0,.75],
 [4,6,8,-7,0,1,.005,-.012,-.2],
 [4.5,14,-7,-10,3,2,.025,-.012,-.65],
 [5,7,-5,-9,2,1,.020,.006,-.55],
 [5.5,-10,6,8,-2,-2,-.015,.010,.4],
 [5.75,0,0,0,0,0,0,0,0],
 [6,4,-3,-7,3,-2,.025,.006,-.8],
 [6.5,0,0,-5,2,0,.028,-.008,-.9],
 [7,12,-5,-8,1,1,.010,-.004,-.45],
 [7.5,4,-8,-10,2,3,.020,-.015,-.35],
 [7.75,-12,-4,9,-3,1,-.018,.010,.55],
 [8.17,-8,5,10,-2,0,-.018,0,.55],
 [8.5,5,6,-8,2,1,.015,-.008,-.45],
 [9,14,8,-12,3,-1,.023,0,-.7],
 [9.5,3,-3,-7,0,-3,.006,.009,-.25],
 [10,-10,6,11,-2,3,-.018,-.018,.45],
 [10.25,-8,5,8,-1,2,-.008,-.012,.15],
 [10.5,-8,4,6,0,-2,0,0,0],
 [10.75,-12,6,8,0,-1,0,0,0],
 [11,-16,8,12,-1,0,0,0,0],
 [11.25,-18,8,12,0,0,0,0,0],
 [11.5,-14,6,10,0,0,0,0,0],
 [11.75,-8,3,7,0,0,0,0,0],
 [12,0,0,-4,2,-1,.022,0,-.8],
 [12.25,0,0,-4,2,0,.025,-.006,-.9],
 [12.5,-8,5,7,-1,0,.008,0,-.35],
 [12.75,-14,7,10,0,0,0,0,0],
 [13,-8,4,6,0,0,0,0,0],
 [13.25,0,0,0,0,0,0,0,0],
 [16,0,0,0,0,0,0,0,0]
];
const ease01=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const turnFade=(t,start,end)=>ease01((t-start+.12)/.12)*ease01((end+.12-t)/.12);
const keys=rows.map(expand);
function slope(a,b){return a*b<=0?0:2*a*b/(a+b);}
function sample(i,f,j){const a=keys[i][j],b=keys[i+1][j],dt=rows[i+1][0]-rows[i][0],d=(b-a)/dt;
 const m0=i?slope((a-keys[i-1][j])/(rows[i][0]-rows[i-1][0]),d):0;
 const m1=i+2<keys.length?slope(d,(keys[i+2][j]-b)/(rows[i+2][0]-rows[i+1][0])):0;
 const u=f*f,v=u*f;return (2*v-3*u+1)*a+(v-2*u+f)*dt*m0+(-2*v+3*u)*b+(v-u)*dt*m1;
}
function legacyFirestarterPose(seconds){
 const t=clamp(Number.isFinite(seconds)?seconds:0,0,FIRESTARTER_DURATION);
 let i=0;while(i<rows.length-2&&t>rows[i+1][0])i++;
 const f=clamp((t-rows[i][0])/(rows[i+1][0]-rows[i][0]),0,1);
 const k=keys[i].map((_,j)=>sample(i,f,j));
 // Phase accents follow the authored gesture times, not a newly measured beat map.
 const hit=Math.max(turnFade(t,1.12,1.90),turnFade(t,4.75,5.64),turnFade(t,7.75,8.33),turnFade(t,12.38,12.88));
 const a=trackAt(armTracks[0],t,.55*hit),b=trackAt(armTracks[1],t,.55*hit);
 const l=trackAt(legTracks[0],t),r=trackAt(legTracks[1],t);
 const floor=clamp(k[25],0,1);
 // A single continuous flight arc, zero at takeoff and touchdown, with the apex
 // aligned to the existing 10.5–10.75 second jump anchors.
 const flight=clamp((t-10.32)/.66,0,1),air=.082*4*flight*(1-flight);
 const landing=turnFade(t,10.98,11.10)*(1-ease01((t-11.10)/.12));
 const prepare=turnFade(t,10.18,10.32)*(1-ease01((t-10.32)/.08));
 const c=trackAt(coordination,t),ground=(1-ease01(floor/.10)),turn=Math.max(turnFade(t,11.05,11.95),turnFade(t,12.65,13.25));
 const freedom=ground*(1-turn)*(1-ease01(air/.012));
 // Compression and recovery are applied to the existing leg tracks, not to the audio.
 for(const leg of [l,r]){
  const flexAmount=prepare*6+landing*8;
  leg[0]=clamp(leg[0]-flexAmount*.55,-120,65);
  leg[1]=clamp(leg[1]+flexAmount,0,140);
  leg[2]=clamp(leg[2]-flexAmount*.32,-55,45);
 }
 const flex=v=>Math.max(0,-v[0])*.8+Math.max(0,v[1]-12);
 const left=clamp((flex(r)-flex(l)+20)/40+c[7]*.20,0,1);
 // Weight shift is in the facing coordinate system, before foot-lock correction.
 const weightX=clamp(c[5]+(1-2*left)*.018,-.05,.05)*freedom;
 const weightZ=c[6]*freedom;
 // Stage 6: the previous facial offset now belongs to the independent neck.
 // Preserve the main body spin angles and timed limb keys. These are provisional
 // head accents from the prior authored track, pending the reference-frame pass.
 const bodyYaw=k[2],torsoYaw=c[1]*ground,pelvisYaw=c[2]*ground;
 const anticipation=trackAt(coordination,Math.min(FIRESTARTER_DURATION,t+.08));
 const headYaw=clamp((c[0]*.72+anticipation[0]*.28)*1.3,-30,30)*ground;
 const headPitch=clamp(-c[4]*1.6+prepare*2+landing*2,-8,8)*ground;
 const headRoll=clamp(-c[3]*.85,-6,6)*ground;
 const roll=k[0]+c[3]*ground,tilt=k[1]+c[4]*ground+prepare*2+landing*3;
 return {roll:roll*rad,tilt:tilt*rad,yaw:bodyYaw*rad,neck:[headPitch,headYaw,headRoll],torsoYaw,pelvisYaw,weightShift:[weightX,weightZ],earPitch:clamp(-c[4]*.35,-4,4),earFollow:clamp(c[0]*.16,-4,4),bob:k[3],air,landing,arms:[a.slice(0,4),b.slice(0,4)],legs:[l.slice(0,3),r.slice(0,3)],ear:k[0]*rad*.3,armYaw:[a[4],-b[4]],upperArmTwist:[-a[5],b[5]],forearmTwist:[-a[6],b[6]],wristSide:[-a[7],b[7]],wristTwist:[-a[8],b[8]],hipSpread:[l[3],r[3]],hipYaw:[-l[4],r[4]],thighTwist:[-l[5],r[5]],ankleYaw:[-l[6],r[6]],ankleRoll:[-l[7],r[7]],shift:k.slice(22,24),support:[left*freedom,(1-left)*freedom],floor,retarget:true,contactV3:true};
}

// Stage 7: visual review of the original 30 fps video (frames 0–169).
// Angles are artist retarget estimates, not measured 3D motion capture.
// Each arm uses independently timed [spread,pitch,elbow,wrist,yaw,upper twist,
// forearm roll,wrist side,wrist twist]. Frame numbers refer to the original file.
// Where the wrist is occluded or blurred, preserve the adjacent motion direction.
const segmentOneArms=[
 [
 [0,32,-12,76,0,0,-12,18,-10,5],
 [10,36,-15,82,4,8,-10,18,-8,4],
 [17,38,-12,78,4,7,-10,20,-8,4],
 [26,30,-12,65,0,6,-8,14,-4,0],
 [34,18,-10,32,-4,3,-4,8,0,0],
 [41,10,-4,10,0,0,0,0,0,0],
 [50,12,2,9,2,0,0,3,0,0],
 [57,13,5,12,0,0,0,0,0,0],
 [65,9,3,10,0,0,0,0,0,0],
 [74,10,15,10,0,-4,6,-5,0,0],
 [80,12,0,12,0,0,0,0,0,0],
 [83,38,-5,68,0,0,-8,15,0,0],
 [86,57,-12,35,-8,8,-4,18,10,-4],
 [89,76,-14,12,-6,5,3,12,6,-3],
 [91,71,-22,13,0,15,0,8,0,0],
 [93,40,-70,23,5,35,-10,20,12,-6],
 [95,-16,-89,30,10,50,-16,28,18,-8],
 [99,-21,-82,88,20,39,-30,40,19,-10],
 [102,5,-88,104,12,28,-24,36,12,-6],
 [104,48,-103,92,-8,12,-16,20,0,0],
 [106,122,-68,60,-6,3,5,-8,-6,0],
 [108,145,-20,15,-4,0,10,-10,-7,2],
 [112,151,-12,12,-3,0,12,-10,-6,0],
 [118,150,-14,14,-3,0,12,-10,-6,0],
 [124,148,-16,15,-3,0,10,-10,-6,0],
 [126,123,-13,14,-4,0,8,-8,-6,0],
 [128,87,-9,12,-3,0,6,-6,-5,0],
 [131,50,-5,13,0,0,3,-4,-3,0],
 [134,17,8,10,0,-2,0,0,0,0],
 [140,10,5,12,0,0,0,0,0,0],
 [149,12,1,10,0,0,0,0,0,0],
 [153,25,-29,38,4,8,-5,15,4,0],
 [155,20,-72,68,12,27,-20,32,14,-6],
 [158,102,-88,32,3,23,-8,20,6,-4],
 [160,126,-64,20,0,15,5,0,-4,0],
 [162,45,-83,92,15,25,-15,22,14,-6],
 [165,32,-62,68,5,18,-10,20,8,-4],
 [169,33,-61,58,5,15,-10,16,5,0]
 ],
 [
 [0,32,-10,76,0,0,-12,18,-8,5],
 [12,36,-12,80,0,0,-12,18,-8,5],
 [20,35,-10,77,2,2,-12,20,-8,4],
 [30,30,-9,64,0,2,-10,12,-4,0],
 [36,16,17,14,0,-6,6,-6,0,0],
 [42,16,21,22,0,-8,8,-8,0,0],
 [45,16,-20,65,10,8,-12,25,10,-6],
 [48,28,-60,105,18,15,-25,45,18,-10],
 [51,8,-65,112,14,29,-30,50,20,-12],
 [54,-14,-83,58,-8,42,-15,28,-12,5],
 [56,-18,-85,35,-20,46,-12,12,-25,10],
 [59,-13,-80,42,22,42,-15,35,24,-12],
 [62,-8,-71,55,-17,35,-18,-10,-22,10],
 [65,5,-41,47,5,22,-10,10,5,-3],
 [69,11,-11,15,0,5,0,0,0,0],
 [73,34,14,12,10,-7,10,-12,-8,4],
 [77,28,10,10,5,-5,6,-8,-4,0],
 [81,10,-2,10,0,0,0,0,0,0],
 [87,13,15,16,0,-5,5,-6,0,0],
 [96,13,18,18,0,-7,8,-8,0,0],
 [105,15,20,18,0,-7,8,-8,0,0],
 [118,13,22,18,0,-7,8,-8,0,0],
 [126,15,15,28,0,-4,4,-5,0,0],
 [130,18,-34,88,12,12,-17,30,10,-5],
 [133,22,-48,90,12,15,-20,32,12,-6],
 [136,36,0,25,8,-5,4,-8,-4,0],
 [140,48,13,12,18,-8,12,-15,-12,5],
 [146,50,10,12,16,-8,12,-15,-12,5],
 [151,45,5,14,9,-5,8,-9,-6,3],
 [156,34,7,14,15,-6,10,-12,-10,5],
 [160,37,10,16,16,-7,12,-12,-10,5],
 [162,28,-24,56,6,5,-8,10,0,0],
 [165,34,-68,105,18,18,-20,35,15,-8],
 [169,30,-67,102,14,17,-18,30,12,-6]
 ]
].map(track=>track.map(([f,...v])=>[f/30,...v]));
// [frame, body roll,pitch,yaw, bob, neck pitch,yaw,roll, shoulder yaw,pelvis yaw, x/z shift, left support]
// Screen-left/right convention matches the existing rig. The exact depth of an
// occluded joint is inferred; the original image positions guide the visible path.
const segmentOneBody=[
 [0,0,0,-12,0,0,12,0,0,5,-.012,0,.65],
 [10,-2,0,-5,0,0,5,1,0,2,-.015,0,.75],
 [18,3,0,0,.008,0,0,-1,0,-4,-.025,0,.92],
 [25,2,0,0,0,0,0,-1,0,-3,-.018,0,.8],
 [32,-3,0,0,0,0,2,2,0,4,.012,0,.5],
 [40,-5,1,0,.006,0,2,3,-2,5,.023,0,.15],
 [47,-4,0,-2,.005,0,-2,2,-3,5,.022,0,.12],
 [52,-2,0,-5,0,1,-10,1,-4,5,.01,0,.5],
 [56,-2,0,-13,0,2,-22,0,-4,7,.008,0,.55],
 [60,-1,0,-22,0,3,-17,0,-4,5,.006,0,.55],
 [65,1,1,-20,0,2,-12,0,0,4,-.008,0,.75],
 [72,4,0,-3,.005,0,-3,-2,2,-4,-.022,0,.93],
 [79,0,0,0,0,0,0,0,0,0,-.008,0,.65],
 [84,1,0,0,0,0,4,0,0,0,0,0,.5],
 [89,0,0,0,0,0,-9,0,0,0,0,0,.5],
 [94,-1,0,9,.005,0,12,0,4,-3,0,0,.5],
 [99,-4,-1,20,.006,1,12,3,5,-6,.017,0,.6],
 [104,-3,-1,8,.007,0,-12,2,4,-5,.01,0,.6],
 [109,5,0,-13,.004,0,-19,-3,-4,6,-.014,0,.65],
 [116,5,1,-23,0,6,-15,-2,-3,6,-.016,0,.65],
 [124,5,1,-24,0,7,-16,-2,-3,6,-.016,0,.65],
 [130,3,2,-18,0,5,-10,0,-2,4,-.008,0,.55],
 [135,-3,3,8,0,0,16,2,3,-5,.012,-.012,.45],
 [140,-5,4,20,0,6,13,3,4,-7,.018,-.02,.4],
 [146,-4,4,19,0,4,5,2,3,-6,.014,-.02,.4],
 [151,-3,3,13,0,1,-6,1,2,-4,.01,-.015,.45],
 [156,-3,2,8,0,0,5,2,3,-3,.016,-.01,.3],
 [160,-2,0,3,.005,-3,14,1,4,-3,.017,0,.2],
 [165,2,0,0,.003,0,5,-1,0,0,-.005,0,.6],
 [169,2,0,0,0,0,0,-1,0,0,-.008,0,.6]
].map(([f,...v])=>[f/30,...v]);
const segmentOneLegs=[
 [[0,'cross'],[12,'stand'],[17,'stand'],[25,'stand'],[32,'cross'],[38,'soft'],[43,'back'],[48,'back'],[52,'stand'],[65,'stand'],[72,'stand'],[79,'stand'],[84,'stand'],[99,'stand'],[124,'stand'],[135,'soft'],[140,'bend'],[148,'bend'],[153,'soft'],[160,'back'],[164,'stand'],[169,'stand']],
 [[0,'stand'],[12,'soft'],[17,'back'],[21,'back'],[25,'soft'],[30,'stand'],[38,'stand'],[48,'stand'],[55,'stand'],[65,'soft'],[70,'back'],[75,'back'],[80,'stand'],[84,'stand'],[99,'stand'],[124,'stand'],[135,'soft'],[140,'bend'],[148,'bend'],[153,'soft'],[160,'stand'],[164,'soft'],[169,'soft']]
].map(track=>track.map(([f,k])=>[f/30,...L[k],...LX[k]]));
function segmentOnePose(t,old){
 const a=trackAt(segmentOneArms[0],t),b=trackAt(segmentOneArms[1],t),l=trackAt(segmentOneLegs[0],t),r=trackAt(segmentOneLegs[1],t),c=trackAt(segmentOneBody,t);
 const next={...old,roll:c[0]*rad,tilt:c[1]*rad,yaw:c[2]*rad,bob:c[3],neck:c.slice(4,7),torsoYaw:c[7],pelvisYaw:c[8],weightShift:c.slice(9,11),shift:[0,0],support:[c[11],1-c[11]],ear:c[0]*rad*.3,earPitch:clamp(-c[4]*.25,-4,4),earFollow:clamp(c[5]*.12,-4,4),arms:[a.slice(0,4),b.slice(0,4)],legs:[l.slice(0,3),r.slice(0,3)],armYaw:[a[4],-b[4]],upperArmTwist:[-a[5],b[5]],forearmTwist:[-a[6],b[6]],wristSide:[-a[7],b[7]],wristTwist:[-a[8],b[8]],hipSpread:[l[3],r[3]],hipYaw:[-l[4],r[4]],thighTwist:[-l[5],r[5]],ankleYaw:[-l[6],r[6]],ankleRoll:[-l[7],r[7]]};
 // Stage 8 will replace the temporary overlap. Do not alter the remaining clip.
 const w=1-ease01((t-160/30)/(9/30));
 const blend=(x,y)=>Array.isArray(x)?x.map((v,i)=>blend(v,y[i])):typeof x==='number'?lerp(x,y,w):y;
 for(const key of Object.keys(next))next[key]=blend(old[key],next[key]);
 return next;
}
// First segment: the reference dancer advances with three crossing steps, then
// settles into mostly stationary arm gestures. Distances are retarget estimates
// in world units, not calibrated metres from the single camera.
const segmentOneTravel=[
 [0,0,0],[10,0,.025],[18,-.035,.12],[25,-.04,.18],[32,0,.25],
 [40,.045,.36],[48,.045,.46],[56,.012,.53],[65,-.018,.60],
 [72,-.035,.70],[80,0,.79],[90,0,.81],[100,0,.81],[124,0,.81],
 [135,.025,.81],[140,.045,.81],[150,.045,.81],[160,.015,.81],[169,.015,.81]
].map(([f,x,z])=>[f/30,x,z]);
export function firestarterRootTravel(seconds){
 const t=clamp(Number.isFinite(seconds)?seconds:0,0,FIRESTARTER_DURATION);
 // Until segments 2/3 are reviewed, hold the endpoint; never rewind to the start.
 return trackAt(segmentOneTravel,Math.min(t,169/30));
}
export function firestarterDancePose(seconds){
 const t=clamp(Number.isFinite(seconds)?seconds:0,0,FIRESTARTER_DURATION),old=legacyFirestarterPose(t);
 return {...(t<169/30?segmentOnePose(t,old):old),rootTravel:firestarterRootTravel(t)};
}
