// Admin-only character proportion preview. Apply once, at original PMX load
// before parent transforms or motion bind snapshots. Original ZIP is untouched.
// Bake the weighted head surface AND head-descendant bind offsets, so
// Skeleton.pose(), animation, preview cloning and independent members keep it.
export function applyPmxHeadProportion(T,mesh,ratio=.8){
 if(!mesh?.isSkinnedMesh||!Number.isFinite(ratio)||ratio<=0||ratio>1)throw Error('Invalid head proportion');
 if(mesh.userData.withHeadProportion!=null){if(mesh.userData.withHeadProportion!==ratio)throw Error('Head proportion already baked');return mesh.userData.withHeadProportion;}
 if(mesh.parent)throw Error('Apply head proportion before attaching PMX');
 const g=mesh.geometry,p=g.getAttribute('position'),si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),sk=mesh.skeleton;
 const head=sk.bones.find(b=>b.name.normalize('NFKC')==='頭');
 if(!head||!p||!si||!sw)throw Error('Missing head/skin data');
 const desc=b=>{for(let n=b;n;n=n.parent)if(n===head)return true;return false;};
 const indices=new Set(sk.bones.map((b,i)=>desc(b)?i:-1).filter(i=>i>=0));
 mesh.updateMatrixWorld(true);
 const pivot=mesh.worldToLocal(head.getWorldPosition(new T.Vector3()));
 const weights=new Float32Array(p.count);
 let full=0,affected=0;
 for(let i=0;i<p.count;i++){
  const ids=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)],ws=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)];
  const w=Math.max(0,Math.min(1,ids.reduce((n,id,j)=>n+(indices.has(id)?ws[j]:0),0)));
  weights[i]=w;if(w>.999)full++;if(w>0)affected++;
 }
 if(!full||!affected)throw Error('No head surface found');
 const resize=(attr,relative=false)=>{
  if(attr.count!==p.count)throw Error('Head morph layout mismatch');
  for(let i=0;i<attr.count;i++){
   if(!weights[i])continue;
   const k=1-(1-ratio)*weights[i],x=relative?0:pivot.x,y=relative?0:pivot.y,z=relative?0:pivot.z;
   attr.setXYZ(i,x+(attr.getX(i)-x)*k,y+(attr.getY(i)-y)*k,z+(attr.getZ(i)-z)*k);
  }
  attr.needsUpdate=true;
 };
 // Validate before changing the model.
 for(const attr of g.morphAttributes.position??[])if(attr.count!==p.count)throw Error('Head morph layout mismatch');
 resize(p);
 for(const attr of g.morphAttributes.position??[])resize(attr,!!g.morphTargetsRelative);
 // Keep the head pivot/neck fixed. Scale child offsets, not bone.scale,
 // because the existing animation pipeline restores bind transforms.
 for(const b of sk.bones)if(b!==head&&desc(b))b.position.multiplyScalar(ratio);
 mesh.updateMatrixWorld(true);
 sk.calculateInverses();sk.update();
 g.computeBoundingBox();g.computeBoundingSphere();
 mesh.boundingBox=null;mesh.boundingSphere=null;
 mesh.userData.withHeadProportion=ratio;
 mesh.userData.withHeadProportionAudit={ratio,headVertices:affected,fullyHeadWeighted:full,headBones:indices.size};
 return ratio;
}
