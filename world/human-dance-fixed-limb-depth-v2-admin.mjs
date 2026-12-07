// Weak-perspective diagnostic, not a calibrated 3D reconstruction.
// Fixed avatar bone length in avatar units; projected delta in pixels.
export function fixedBoneCandidates(dx,dy,pixelsPerUnit,length,depthSign=0){
 if(![dx,dy,pixelsPerUnit,length].every(Number.isFinite)||pixelsPerUnit<=0||length<=0||![-1,0,1].includes(depthSign))throw Error('invalid projection');
 const x=dx/pixelsPerUnit,y=-dy/pixelsPerUnit,r2=x*x+y*y,L2=length*length;
 if(r2>L2+1e-10)return {status:'inconsistent_projection',vectors:[]};
 const z=Math.sqrt(Math.max(0,L2-r2));
 const signs=z===0?[0]:depthSign?[depthSign]:[-1,1];
 return {status:z===0?'planar':depthSign?'depth_sign_assumed':'depth_ambiguous',vectors:signs.map(s=>[x,y,s*z])};
}
// Apply only an explicitly selected direction. Preserve local translation and scale.
// Caller must supply the actual rest child offset and parent's world quaternion.
export function aimFixedBone(T,bone,restChildOffset,parentWorldQ,direction){
 const length=restChildOffset.length(),v=new T.Vector3(...direction);
 if(!(length>0)||!Number.isFinite(v.length())||Math.abs(v.length()-length)>1e-6)throw Error('bone length mismatch');
 v.normalize().applyQuaternion(parentWorldQ.clone().invert());
 bone.quaternion.setFromUnitVectors(restChildOffset.clone().normalize(),v);
 // Axial twist is not observable from one direction. Caller must solve it separately.
}
