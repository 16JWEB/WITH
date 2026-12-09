// Admin preview only: independent JUNI 2E visual geometry on the existing 67-bone motion rig.
// Retarget weights from the old shell's rest-space body surface; old palms/fingers are temporary.
// The motion trial owns the original skeleton and contact proxy. This adapter never changes its bone offsets.
import {createJuniV3Joined} from './juni-v3-joined-admin.mjs';
export function attachJuniV3Preview(T,target,headAsset=null){
 const old=target.mesh,sk=target.rig.skeleton,src=old.geometry,bodyCount=target.bodyCount;
 if(sk.bones.length!==67||!bodyCount||!old.isSkinnedMesh)throw Error('JUNI preview requires 67-bone connected shell');
 const visual=createJuniV3Joined(T),body=visual.getObjectByName('juni-v3-joined-body-face');
 if(!body)throw Error('JUNI body missing');
 const g=body.geometry,mat=body.material,p=g.attributes.position,sp=src.attributes.position,si=src.attributes.skinIndex,sw=src.attributes.skinWeight;
 const cell=.04,key=(x,y,z)=>x+','+y+','+z,bin=new Map(),cellOf=(x)=>Math.floor(x/cell);
 for(let i=0;i<bodyCount;i++){const k=key(cellOf(sp.getX(i)),cellOf(sp.getY(i)),cellOf(sp.getZ(i)));if(!bin.has(k))bin.set(k,[]);bin.get(k).push(i);}
 const ids=[],weights=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=cellOf(x),b=cellOf(y),c=cellOf(z),candidates=[];
  for(let radius=1;radius<=4;radius++){
   candidates.length=0;
   for(let dx=-radius;dx<=radius;dx++)for(let dy=-radius;dy<=radius;dy++)for(let dz=-radius;dz<=radius;dz++)
    for(const j of bin.get(key(a+dx,b+dy,c+dz))??[]){
     if(Math.abs(x)>.10&&x*sp.getX(j)<0)continue;
     const d=(x-sp.getX(j))**2+(y-sp.getY(j))**2+(z-sp.getZ(j))**2;candidates.push([d,j]);
    }
   if(candidates.length>=4)break;
  }
  if(!candidates.length)throw Error('No skin source for JUNI vertex '+i);
  candidates.sort((a,b)=>a[0]-b[0]);const mix=new Map();
  for(const [d,j] of candidates.slice(0,4)){const w=1/Math.max(d,1e-6);for(let k=0;k<4;k++){const n=si.getComponent(j,k);mix.set(n,(mix.get(n)??0)+w*sw.getComponent(j,k));}}
  const pairs=[...mix].filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1]).slice(0,4),sum=pairs.reduce((a,b)=>a+b[1],0);
  if(!sum)throw Error('Empty skin weights');
  while(pairs.length<4)pairs.push([0,0]);ids.push(...pairs.map(a=>a[0]));weights.push(...pairs.map(a=>a[1]/sum));
 }
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 // 2I-5 is a head-only asset: keep the proven body and hand binding.
 if(headAsset){
  const idx=[];for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);if([a,b,c].every(j=>p.getY(j)<=1.54271))idx.push(a,b,c);}
  if(!idx.length)throw Error('2I5 body neck boundary missing');g.setIndex(idx);
 }
 const mesh=new T.SkinnedMesh(g,mat);mesh.name='JUNI V3 2E experimental skin';mesh.frustumCulled=false;
 // Reuse the exact bind-space transform; never recalculate skeleton inverse matrices from an animated pose.
 old.parent.add(mesh);mesh.bind(sk,old.bindMatrix);mesh.normalizeSkinWeights();
 // Temporary articulated palm/finger mesh only, not a replacement V3 body.
 const handsGeo=src.clone(),indices=[];
 const handVertex=i=>Math.abs(sp.getX(i))>=.725&&sp.getY(i)>1.28&&sp.getY(i)<1.59;
 for(let k=0;k<src.index.count;k+=3){const a=src.index.getX(k),b=src.index.getX(k+1),c=src.index.getX(k+2);if([a,b,c].every(handVertex))indices.push(a,b,c);}
 if(!indices.length)throw Error('Missing temporary hand geometry');
 handsGeo.setIndex(indices);const handMat=new T.MeshStandardMaterial({color:0xd2a68e,roughness:.73});const hands=new T.SkinnedMesh(handsGeo,handMat);hands.name='JUNI temporary articulated hands';hands.frustumCulled=false;old.parent.add(hands);hands.bind(sk,old.bindMatrix);
 // The 2E facial accessories are rigid to the head in rest space; the continuous skin remains skinned.
 const previousHead=visual.children.find(o=>o!==body),bone=target.rig.bones.head;
 let head=previousHead;
 if(headAsset){
  // GLB is in metres, Y up, +Z forward. Measured native neck at Y=1.44.
  // Clip the shoulder crop; approximate registration to existing neck ring.
  head=headAsset.clone(true);
  head.traverse(o=>{
   if(!o.isMesh)return;
   o.geometry=o.geometry.clone();o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();
   if(/head and neck|head_and_neck/i.test(o.name)){
    const geo=o.geometry,src=geo.index,pos=geo.attributes.position,ix=[];
    const count=src?.count??pos.count;
    for(let k=0;k<count;k+=3){const ids=[0,1,2].map(i=>src?src.getX(k+i):k+i);if(ids.every(i=>pos.getY(i)>=1.437))ix.push(...ids);}
    if(!ix.length)throw Error('2I5 head crop empty');geo.setIndex(ix);
   }
  });
  const skin=[];head.traverse(o=>{if(o.isMesh&&/head and neck|head_and_neck/i.test(o.name))skin.push(o);});
  if(skin.length!==1)throw Error('2I5 head skin not identified');
  head.scale.set(.86,.98,.86);head.position.set(0,1.5427-1.44*.98,-.028);
  previousHead.traverse(o=>{if(o.isMesh){o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
 }

 if(!head||!bone)throw Error('Missing head accessory group');
 head.updateMatrix();const local=sk.boneInverses[sk.bones.indexOf(bone)].clone().multiply(old.bindMatrix).multiply(head.matrix);
 // The skeleton's debug group is hidden by showRig(false). Parenting visible hair
 // there hides every facial accessory. Keep accessories in the visible shell and
 // reproduce the bone world transform after every pose, without exposing debug meshes.
 old.parent.add(head);head.matrixAutoUpdate=false;
 const inverseParent=new T.Matrix4();
 function syncHead(){target.group.updateMatrixWorld(true);inverseParent.copy(old.parent.matrixWorld).invert();head.matrix.copy(inverseParent).multiply(bone.matrixWorld).multiply(local);head.matrixWorldNeedsUpdate=true;head.updateMatrixWorld(true);}
 syncHead();
 old.visible=false;target.group.updateMatrixWorld(true);sk.update();
 let disposed=false;
 return {mesh,hands,head,stage:headAsset?'2I-5-head/2E-body':'2E',syncHead,dispose(){if(disposed)return;disposed=true;mesh.removeFromParent();hands.removeFromParent();head.removeFromParent();g.dispose();mat.dispose();handsGeo.dispose();handMat.dispose();const geometries=new Set(),materials=new Set();head.traverse(o=>{if(o.isMesh){geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m);}});geometries.forEach(x=>x.dispose());materials.forEach(x=>x.dispose());old.visible=true;}};
}
