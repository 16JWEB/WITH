// PMX-specific fitting: derive attachment coordinates from the actual bind skeleton.
// The native outfit stays intact; rigid held props are the first supported category.
export const FITTED_PMX_ITEMS=Object.freeze(['moon-wand','royal-fan','gamst-watergun']);
export function fitGripScale(palmWidth,sourceRadius){
 if(!Number.isFinite(palmWidth)||palmWidth<=0||!Number.isFinite(sourceRadius)||sourceRadius<=0)throw Error('Invalid grip dimensions');
 return palmWidth*.42/sourceRadius;
}
export function createPmxFitProfile(T,mesh){
 const bones=mesh?.skeleton?.bones,inv=mesh?.skeleton?.boneInverses;
 if(!bones?.length||inv?.length!==bones.length)throw Error('PMX bind skeleton unavailable');
 const find=names=>{for(const n of names){const i=bones.findIndex(b=>b.name===n);if(i>=0)return i;}return -1;};
 const bind=i=>{if(i<0)throw Error('Missing fitting bone');return inv[i].clone().invert();};
 const point=(i,reference)=>new T.Vector3().setFromMatrixPosition(bind(i)).applyMatrix4(inv[reference]);
 const wrist=find(['左手首']),index=find(['左人指１','左人指1']),middle=find(['左中指１','左中指1']),pinky=find(['左小指１','左小指1']),elbow=find(['左ひじ']);
 if([wrist,index,middle,pinky,elbow].some(i=>i<0))throw Error('PMX left palm landmarks missing');
 const a=point(index,wrist),b=point(pinky,wrist),m=point(middle,wrist),e=point(elbow,wrist),width=a.distanceTo(b),forearm=e.length();
 if(!Number.isFinite(width)||!Number.isFinite(forearm)||width<forearm*.04||width>forearm*.85)throw Error('Unreliable palm proportions');
 const axis=b.clone().sub(a).normalize(),center=m.clone().multiplyScalar(.62).addScaledVector(a.clone().add(b).multiplyScalar(.5),.25);
 const along=m.clone().normalize(),normal=axis.clone().cross(along).normalize();
 if(normal.lengthSq()<.8)throw Error('Degenerate palm basis');
 const shoulderL=find(['左腕']),shoulderR=find(['右腕']),head=find(['頭']),hips=find(['下半身']),footL=find(['左足首D','左足首']);
 const distance=(a,b)=>a>=0&&b>=0?new T.Vector3().setFromMatrixPosition(bind(a)).distanceTo(new T.Vector3().setFromMatrixPosition(bind(b))):null;
 return {wrist:bones[wrist],center,axis,normal,palmWidth:width,forearmLength:forearm,shoulderWidth:distance(shoulderL,shoulderR),torsoLength:distance(head,hips),legLength:distance(hips,footL)};
}
export function attachPmxHeldProp(T,profile,prop){
 if(!prop?.userData?.nativeGripCenter||!prop.userData.nativeGripAxis)throw Error('Accessory grip metadata missing');
 const sourceCenter=new T.Vector3().fromArray(prop.userData.nativeGripCenter),sourceAxis=new T.Vector3().fromArray(prop.userData.nativeGripAxis).normalize();
 if(sourceAxis.lengthSq()<.8)throw Error('Invalid accessory grip axis');
 const scale=fitGripScale(profile.palmWidth,prop.userData.nativeGripRadius);
 const mount=new T.Group();mount.name='PMX fitted held accessory';mount.userData.danceAttachment='hands';mount.scale.setScalar(scale);
 mount.quaternion.setFromUnitVectors(sourceAxis,profile.axis);
 mount.position.copy(profile.center).sub(sourceCenter.multiplyScalar(scale).applyQuaternion(mount.quaternion));
 // Keep the source prop's authored wrist-local offset, including fan handle origin.
 prop.removeFromParent();mount.add(prop);profile.wrist.add(mount);mount.updateMatrixWorld(true);
 return mount;
}
