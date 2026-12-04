// Overlap 9 only: translate complete lower-hem cross sections forward.
// A C1 taper keeps the upper cloth, width, thickness and printed artwork unchanged.
export function scarfOverlapHemOffsets(positions,section){
 const rows=positions.length/(3*section),offsets=new Float32Array(rows);
 for(let i=0;i<rows;i++){
  const t=i/(rows-1),first=t<.065,last=t>.935;
  if(!first&&!last)continue;
  let y=0,maxY=-Infinity;
  for(let j=0;j<section;j++){const v=positions[(i*section+j)*3+1];y+=v/section;maxY=Math.max(maxY,v);}
  if(maxY>=.48)continue;
  const u=Math.max(0,Math.min(1,(.48-y)/(.48-(first?.245:.280))));
  offsets[i]=.110*u*u;
 }
 return offsets;
}
export function straightenOverlapHems(T,mesh,compact,motion){
 const g=mesh.geometry,p=g.getAttribute('position'),section=compact?24:32,offsets=scarfOverlapHemOffsets(p.array,section);
 for(let i=0;i<p.count;i++)p.setZ(i,p.getZ(i)+offsets[Math.floor(i/section)]);
 p.needsUpdate=true;g.computeVertexNormals();
 motion.installScarfMotionTargets(T,g,compact,.85);mesh.updateMorphTargets();
 g.computeBoundingBox();g.computeBoundingSphere();mesh.userData.scarfOverlapStraightened=true;
}
