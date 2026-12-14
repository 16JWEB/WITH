// Continuous character-aware orbit framing. No camera presets, no change to
// yaw/pitch/pan gestures. Far zoom stays exactly as authored.
// Fits upper-body envelope to BOTH axes of a perspective viewport.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
export function characterZoomFrame({distance,baseY,height,width,depth,aspect,fov,pitch=0,blend,humanoid=true,small=false}){
 const safe=[distance,baseY,height,width,depth,aspect,fov,pitch].every(Number.isFinite)&&height>0&&width>0&&depth>0&&aspect>0&&fov>0&&fov<170;
 if(!safe)return {distance,focusY:baseY,blend:0};
 const w=Number.isFinite(blend)?smooth(blend):smooth((2.35-distance/height)/1.50);
 if(!w)return {distance,focusY:baseY,blend:0};
 // baseY is measured from the feet; ordinary zoom gradually lifts the aim
 // toward neck/chest. Small nonhumanoid forms target their own centre.
 const closeY=height*(small?.52:humanoid?.76:.70);
 const focusY=baseY+(closeY-baseY)*w;
 const top=height*(small?1.05:1.045),bottom=height*(small?0:humanoid?.43:.30);
 const yRadius=Math.max(top-closeY,closeY-bottom,0);
 const horizontalRadius=humanoid?Math.hypot(width*.5,depth*.5):Math.max(width,depth)*.5;
 const c=Math.abs(Math.cos(pitch)),s=Math.abs(Math.sin(pitch));
 const tanV=Math.tan(fov*Math.PI/360),tanH=tanV*aspect;
 // Conservative projection bound including near-side depth; keep ~8% margin.
 const forward=horizontalRadius*c+yRadius*s;
 const minD=forward+Math.max(horizontalRadius/(tanH*.90),(yRadius*c+horizontalRadius*s)/(tanV*.90));
 // Stable close-range distance floor prevents reversed zoom as the aim rises.
 // Preserve the far view; typical portrait/landscape bounds reach this floor continuously.
 return {distance:Math.max(distance,Math.min(minD,height*2.35)),focusY,blend:w};
}
const nativeCache=new WeakMap();
export function nativeZoomDimensions(T,mesh){
 if(!mesh?.isSkinnedMesh)return null;
 let p=nativeCache.get(mesh.geometry);
 if(!p){
  const g=mesh.geometry;g.computeBoundingBox();
  const b=g.boundingBox,h=b.max.y-b.min.y,position=g.attributes.position;
  if(!(h>0)||!position)return null;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  // Actual crown/hair/hat region; avoid T-pose extended arm width.
  for(let i=0;i<position.count;i++)if(position.getY(i)>=b.min.y+h*.79){minX=Math.min(minX,position.getX(i));maxX=Math.max(maxX,position.getX(i));minZ=Math.min(minZ,position.getZ(i));maxZ=Math.max(maxZ,position.getZ(i));}
  const bones=mesh.skeleton.bones,inv=mesh.skeleton.boneInverses;
  const shoulder=n=>{const i=bones.findIndex(b=>b.name.normalize('NFKC')===n);return i<0?null:new T.Vector3().setFromMatrixPosition(inv[i].clone().invert());};
  const l=shoulder('左腕'),r=shoulder('右腕'),shoulders=l&&r?l.distanceTo(r):h*.30;
  p={height:h,width:Math.max(h*.29,shoulders*1.30,maxX-minX),depth:Math.max(h*.20,maxZ-minZ)};
  nativeCache.set(mesh.geometry,p);
 }
 const scale=mesh.getWorldScale(new T.Vector3());
 return {height:p.height*Math.abs(scale.y),width:p.width*Math.abs(scale.x),depth:p.depth*Math.abs(scale.z),humanoid:true};
}
