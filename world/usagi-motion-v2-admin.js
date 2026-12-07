// USAGI MOTION V2 stage 1: admin-only extension of the approved continuous V3 skin.
// No production imports, extra visible meshes, or shared pose mutation.
const rad=Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,Number.isFinite(v)?v:a));
const angle=(v,a,b)=>clamp(Number.isFinite(v)?v:0,a,b)*rad;
export const LIMITS=Object.freeze({arm:1.25,leg:1.15});
export function createUsagiMotionV2(limbs){
 if(!Array.isArray(limbs)||limbs.length!==2||new Set(limbs.map(l=>l.side)).size!==2||!limbs.every(l=>[-1,1].includes(l.side)))throw Error('Expected independent left/right V3 limbs');
 const entries=limbs.map(l=>({l,parts:['arm','leg'].map(kind=>{
  const part=l[kind],b=part.bones;
  if(b.length!==3)throw Error('V3 limb requires three bones');
  return {kind,b,y1:b[1].position.y,y2:b[2].position.y,length:kind==='arm'?.50:.43};
 })}));
 function write(part,pose={}){
  const {kind,b,y1,y2,length}=part,arm=kind==='arm';
  const factor=clamp(Number.isFinite(pose.length)?pose.length:1,1,LIMITS[kind]);
  // Translate joint centers along their local bone axes; no inherited non-uniform
  // scaling, no radius inflation. Existing smooth skin weights spread the extension.
  const ratio=1+(factor-1)*length/(-y1-y2);
  b[1].position.y=y1*ratio;b[2].position.y=y2*ratio;
  b[0].rotation.set(angle(pose.pitch,-125,125),angle(pose.yaw,-65,65),angle(pose.spread,-150,150),'ZXY');
  b[1].rotation.set(angle(pose.flex,arm?-125:0,arm?0:135),angle(pose.roll,-80,80),0,'XYZ');
  b[2].rotation.set(angle(pose.tipPitch,-80,80),angle(pose.tipTwist,-90,90),angle(pose.tipSide,-55,55),'XYZ');
 }
 function apply(pose={}){
  for(const {l,parts} of entries){const side=l.side<0?'left':'right',p=pose[side]||{};for(const part of parts)write(part,p[part.kind]);}
 }
 function restoreLengths(){for(const {parts} of entries)for(const {b,y1,y2} of parts){b[1].position.y=y1;b[2].position.y=y2;}}
 function reset(){apply();restoreLengths();}
 return {apply,restoreLengths,reset};
}
// A synthetic, smooth comparison loop, NOT a retarget of either supplied video.
// Time is absolute, so sampling is independent of FPS and seeking.
export function demoPose(t){
 t=Number.isFinite(t)?t:0;const p=2*Math.PI*t/4;
 const side=(s,phase)=>{const q=p+phase,w=Math.sin(q),u=(1+w)/2,v=(1+Math.cos(q))/2;
 return {arm:{length:1+.22*u,spread:s*(24+108*u),pitch:-38*v,yaw:23*w,flex:-12-77*v,roll:38*w,tipPitch:25*Math.cos(q),tipTwist:44*w,tipSide:22*w},leg:{length:1+.12*v,pitch:32*w-18,spread:s*(3+8*u),flex:8+64*v,tipPitch:-28*v,tipTwist:7*w}};};
 return {left:side(-1,0),right:side(1,Math.PI*.86)};
}
