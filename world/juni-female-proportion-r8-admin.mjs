// Opt-in proportion trial. Preserve 67 named joints and distal limb lengths.
// Prepare at original bind pose; activate only after caching original motion.
export function prepareJuniFemaleR8(T,target,visible,{shoulderScale=.84}={}){
 if(shoulderScale<.75||shoulderScale>1||!visible?.mesh||!visible?.hands)throw Error('Invalid proportion setup');
 const g=target.group,sk=target.rig.skeleton,b=target.rig.bones,V=()=>new T.Vector3();
 if(sk.bones.length!==67)throw Error('Expected 67 joints');
 const update=()=>{g.updateMatrixWorld(true);sk.update();};
 const capture=()=>({p:g.position.clone(),q:g.quaternion.clone(),s:g.scale.clone(),j:sk.bones.map(n=>({p:n.position.clone(),q:n.quaternion.clone(),s:n.scale.clone()}))});
 const restore=f=>{g.position.copy(f.p);g.quaternion.copy(f.q);g.scale.copy(f.s);sk.bones.forEach((n,i)=>{n.position.copy(f.j[i].p);n.quaternion.copy(f.j[i].q);n.scale.copy(f.j[i].s);});update();};
 const rest=capture(),pos=n=>n.getWorldPosition(V()),width=()=>pos(b.upperArmL).distanceTo(pos(b.upperArmR));
 const originalWidth=width(),offsets=new Map();for(const s of ['L','R'])for(const name of ['clavicle','scapula','upperArm']){const n=b[name+s];offsets.set(n,n.position.x*(shoulderScale-1));}
 const shift=originalWidth*(1-shoulderScale)/2,smooth=(a,z,v)=>T.MathUtils.smoothstep(v,a,z);
 const meshes=[...new Set([target.mesh,visible.mesh,visible.hands])];
 function warp(mesh){const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x),sign=Math.sign(x);const upper=smooth(1.08,1.36,y)*(1-smooth(1.48,1.545,y));const arm=smooth(.19,.29,a);const armBand=smooth(1.23,1.32,y)*(1-smooth(1.55,1.63,y));const w=Math.max(upper,arm*armBand);const dx=shift*smooth(.035,.25,a)*w;const waist=.007*smooth(.94,1.04,y)*(1-smooth(1.13,1.22,y))*smooth(.025,.12,a);const narrow=.09*smooth(.21,.31,a)*(1-smooth(.62,.72,a))*armBand;p.setXYZ(i,x-sign*(dx+waist),y-(y-1.435)*narrow,z*(1-narrow-.045*upper*(1-arm)));}p.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();}
 const visibleObjects=[];for(const root of [visible.mesh,visible.hands,visible.head])root.traverse(o=>{if(o.isMesh){const a=o.geometry.attributes.position,idx=o.geometry.index;visibleObjects.push({o,a,ids:idx?[...new Set(idx.array)]:Array.from({length:a.count},(_,i)=>i)});}});
 const tmp=V();function floorMin(){visible.syncHead();let low=Infinity;for(const {o,a,ids} of visibleObjects)for(const i of ids){tmp.fromBufferAttribute(a,i);if(o.isSkinnedMesh)o.applyBoneTransform(i,tmp);tmp.applyMatrix4(o.matrixWorld);low=Math.min(low,tmp.y);}return low;}
 let active=false,newWidth;
 function activate(){if(active)throw Error('Already active');restore(rest);for(const [n,dx] of offsets)n.position.x+=dx;update();newWidth=width();for(const m of meshes)warp(m);sk.calculateInverses();sk.update();active=true;visible.syncHead();return {originalWidth,newWidth,bones:sk.bones.length};}
 function apply(pose){if(!active)throw Error('Activate first');restore(pose);for(const [n,dx] of offsets)n.position.x+=dx;update();const low=floorMin();if(low<0){g.position.y-=low;update();visible.syncHead();}return {floorMin:Math.max(0,low),shoulderWidth:width()};}
 return {capture,activate,apply,floorMin};
}
