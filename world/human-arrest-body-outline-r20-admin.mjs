// R20: provisional torso centerline constraints derived from source pixels.
// Original video SHA256 7d874fb1b11dab4e45e1a8327aa60fc87486dfc936a2cea4f1149db4ed5f5feb.
// 112 original frames 774..885, source crop x0:1214,y222:908 -> 864x438 + 42px top.
// GrabCut seeded by user-marked donor anchors; NOT an independent person detector.
// Cross-sections at .18/.35/.52 along torso. Fit foreground centerline, exclude
// marked uncertain frames / narrow or very wide sections / large regression residuals.
// Only 52 nonzero candidate corrections; each bounded to +/-6 review-plane pixels.
// Clothes silhouette is not anatomical ground truth; no hand/boot/depth measurements.
const encoded='AAgLAQcMAgcLAwcLBAkLBQkLBgoLBwsKCAoKGAgNGQoIGgwEGwwFHQ4HMAoCMQgFMgkEMwQJOAIOOQcNPAIOPgIOPwIOQQIOTgQKUAINUQcIUgYJUwkGVAgJVQUJVgYHVwUHWAYFWQcFWgcDWwgDXAoCXQoDXgsCXwoDYAsCYQUIYwsCZAoDZQoDZgoCZwgDaAcHaQUIagcIawcK';
const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
const corrections=new Map();
for(let i=0;i<bytes.length;i+=3){
 const f=774+bytes[i],shoulder=bytes[i+1]-8,hip=bytes[i+2]-8;
 if(f<774||f>885||Math.abs(shoulder)>6||Math.abs(hip)>6||corrections.has(f))throw Error('invalid R20 outline correction');
 corrections.set(f,[shoulder,hip]);
}
if(corrections.size!==52)throw Error('R20 outline count');
export function outlineTorsoFit(frame,points){
 const exact=corrections.get(frame);
 if(!exact)return {points,applied:false,source:'unavailable'};
 const sh=points[0].map((v,k)=>(v+points[3][k])/2),hip=points[6].map((v,k)=>(v+points[9][k])/2);
 const dx=hip[0]-sh[0],dy=hip[1]-sh[1],n=Math.hypot(dx,dy);
 if(n<20)return {points,applied:false,source:'degenerate'};
 // Only modify shoulder and hip centers, preserve their widths and leave the
 // visible elbow/knee/wrist/ankle targets fixed. Smooth with adjacent candidates.
 const avg=[0,0];let sum=0;
 for(let d=-2;d<=2;d++){const a=corrections.get(frame+d),w=3-Math.abs(d);if(a){avg[0]+=a[0]*w;avg[1]+=a[1]*w;sum+=w;}}
 const p=points.map(a=>a.slice());
 for(const j of [0,3,6,9]){const d=avg[j<6?0:1]/sum;p[j][0]+=dy/n*d;p[j][1]-=dx/n*d;}
 return {points:p,applied:true,source:'pixel_outline_torso_estimate'};
}
export function verifyOutlineFit(){
 let count=0,maxShift=0;
 const p=[[0,0],[0,25],[0,50],[40,0],[40,25],[40,50],[5,100],[5,140],[5,180],[35,100],[35,140],[35,180]];
 for(let f=774;f<=885;f++){const r=outlineTorsoFit(f,p);if(r.applied)count++;for(let j=0;j<12;j++){const e=Math.hypot(r.points[j][0]-p[j][0],r.points[j][1]-p[j][1]);maxShift=Math.max(maxShift,e);if(e>6.000001||(![0,3,6,9].includes(j)&&e!==0))throw Error('R20 changed fixed endpoint');}}
 if(count!==52)throw Error('R20 candidate count');
 return {count,maxShift};
}
