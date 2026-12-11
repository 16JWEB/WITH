// Static scenery only: preserve every original instance and its material.
export function partitionTreeRows(rows,size=24){
 const cells=new Map();
 for(const row of rows){
  const x=Math.floor(row[0]/size),z=Math.floor(row[2]/size),key=x+','+z;
  let cell=cells.get(key);
  if(!cell){cell={x:x*size+size/2,z:z*size+size/2,rows:[]};cells.set(key,cell);}
  cell.rows.push(row);
 }
 return [...cells.values()];
}
export function buildTreeChunks(batch,geometry,material,rows,size=24){
 return partitionTreeRows(rows,size).map(cell=>{
  const mesh=batch(geometry,material,cell.rows,false);
  mesh.name='Meadow tree chunk '+cell.x+','+cell.z;
  return {mesh,x:cell.x,z:cell.z,size};
 });
}
export function updateTreeShadows(chunks,central,focus,sun,compact){
 const p=focus;let changed=false;
 const radius=compact?42:58;
 for(const c of chunks){
  const dx=Math.max(0,Math.abs(p.x-c.x)-c.size/2-3);
  const dz=Math.max(0,Math.abs(p.z-c.z)-c.size/2-3);
  const r=radius+(c.mesh.castShadow?4:0),next=dx*dx+dz*dz<=r*r;
  if(c.mesh.castShadow!==next){c.mesh.castShadow=next;changed=true;}
 }
 if(central){
  const near=Math.hypot(p.x,p.z)<(compact?46:65);
  central.traverse(o=>{if(o.isMesh&&o.castShadow!==near){o.castShadow=near;changed=true;}});
 }
 if(changed&&sun?.shadow)sun.shadow.needsUpdate=true;
}
