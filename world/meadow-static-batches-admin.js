// Static opaque instance partition: same transforms/colors/geometry, tighter frustum bounds.
// Coordinates are local to the common parent. No distance-based hiding or density change.
export function partitionStaticInstances(items,cell,position){
 if(!Number.isFinite(cell)||cell<=0)throw Error('invalid cell size');
 const groups=new Map();
 for(const item of items){const [x,y,z]=position(item);if(![x,y,z].every(Number.isFinite))throw Error('invalid instance position');
  const key=[Math.floor(x/cell),Math.floor(y/cell),Math.floor(z/cell)].join(':');
  let group=groups.get(key);if(!group)groups.set(key,group=[]);group.push(item);
 }
 return [...groups.values()];
}
