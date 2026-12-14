// Reusable native skinned-surface profile. Region assignment uses skin
// influences, not bone centres. Extrema + distributed vertex samples;
// conservative band envelopes, NOT exact triangle intersection.
export function createMotionMeshProfile(T,mesh,{headBone,neckBone,sides}){
 if(!mesh?.isSkinnedMesh||!headBone||!neckBone)return null;
 const g=mesh.geometry,pos=g.getAttribute('position'),si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),bones=mesh.skeleton.bones;
 if(!pos||!si||!sw)return null;
 const desc=(b,p)=>{for(let n=b;n;n=n.parent)if(n===p)return true;return false;};
 const headSet=new Set(bones.map((b,i)=>desc(b,headBone)?i:-1).filter(i=>i>=0));
 const sets=sides.map(s=>({hand:new Set(bones.map((b,i)=>desc(b,s.arm[2])?i:-1).filter(i=>i>=0)),forearm:new Set(bones.map((b,i)=>b===s.arm[1]?i:-1).filter(i=>i>=0)),palm:bones.indexOf(s.arm[2]),tips:s.fingers.slice(1,3).map(chain=>new Set(bones.map((b,i)=>desc(b,chain[2])?i:-1).filter(i=>i>=0)))}));
 const footSets=sides.map(s=>new Set(bones.map((b,i)=>s.leg?.[2]&&desc(b,s.leg[2])?i:-1).filter(i=>i>=0)));
 const pools={head:[],feet:sides.map(()=>[]),hands:sides.map(()=>({hand:[],forearm:[],palm:[],tips:[[],[]]}))};
 const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material],membership=new Map();
 for(const group of g.groups?.length?g.groups:[{start:0,count:g.index?.count??pos.count,materialIndex:0}]){
  for(let i=group.start;i<group.start+group.count;i++){const id=g.index?g.index.getX(i):i;let m=membership.get(id);if(!m)membership.set(id,m=new Set());m.add(group.materialIndex);}
 }
 const visible=i=>{const ids=membership.get(i);return !ids||[...ids].some(k=>materials[k]?.visible!==false);};
 for(let i=0;i<pos.count;i++){
  const ids=[si.getX(i),si.getY(i),si.getZ(i),si.getW(i)],ws=[sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)];
  const sum=set=>ids.reduce((v,k,j)=>v+(set.has(k)?ws[j]:0),0);
  if(sum(headSet)>=.5)pools.head.push(i);
  footSets.forEach((set,j)=>{if(sum(set)>=.5)pools.feet[j].push(i);});
  sets.forEach((s,j)=>{const a=pools.hands[j];if(sum(s.hand)>=.5)a.hand.push(i);else if(sum(s.forearm)>=.5)a.forearm.push(i);if(ids.reduce((v,k,l)=>v+(k===s.palm?ws[l]:0),0)>=.5)a.palm.push(i);s.tips.forEach((set,k)=>{if(sum(set)>=.5)a.tips[k].push(i);});});
 }
 const sample=(ids,max)=>{if(ids.length<=max)return ids;const selected=new Set();for(let axis=0;axis<3;axis++){const get=axis===0?'getX':axis===1?'getY':'getZ';const sorted=[...ids].sort((a,b)=>pos[get](a)-pos[get](b));for(const i of [...sorted.slice(0,8),...sorted.slice(-8)])selected.add(i);}for(let i=0;i<ids.length;i+=Math.max(1,Math.ceil(ids.length/(max-48))))selected.add(ids[i]);return [...selected];};
 const footIds=pools.feet.map(a=>sample(a,256));
 const headIds=sample(pools.head,512),handIds=pools.hands.map(p=>({hand:sample(p.hand,224),forearm:sample(p.forearm,96),palm:sample(p.palm,96),tips:p.tips.map(a=>sample(a,80))}));
 if(!headIds.length||handIds.some(p=>!p.hand.length||!p.palm.length||p.tips.some(a=>!a.length)))return null;
 const V=()=>new T.Vector3(),point=i=>mesh.getVertexPosition(i,V()),refresh=()=>{mesh.updateWorldMatrix(true,true);mesh.skeleton.update();};
 function head(){
  refresh();const points=headIds.filter(visible).map(point),neck=mesh.worldToLocal(neckBone.getWorldPosition(V()));
  if(!points.length)return null;
  const crown=Math.max(...points.map(p=>p.y)),height=crown-neck.y;
  if(!(height>1e-5))return null;
  const box=new T.Box3().setFromPoints(points),bands=Array.from({length:12},()=>null);
  for(const p of points){if(p.y<neck.y)continue;const j=Math.max(0,Math.min(11,Math.floor((p.y-neck.y)/height*12)));if(!bands[j])bands[j]=new T.Box3();bands[j].expandByPoint(p);}
  const depth=p=>{
   if(p.y<neck.y||p.y>crown+height*.015)return 0;
   const j=Math.max(0,Math.min(11,Math.floor((p.y-neck.y)/height*12))),b=new T.Box3();
   for(let k=Math.max(0,j-1);k<=Math.min(11,j+1);k++)if(bands[k])b.union(bands[k]);
   if(b.isEmpty())return 0;
   const m=height*.015;return Math.max(0,Math.min(p.x-b.min.x+m,b.max.x+m-p.x,p.z-b.min.z+m,b.max.z+m-p.z,crown+m-p.y));
  };
  return {crown,height,box,depth};
 }
 function hand(i,h){
  refresh();const q=handIds[i],points=q.hand.filter(visible).map(point),forearm=q.forearm.filter(visible).map(point),palm=q.palm.filter(visible).map(point),tips=q.tips.map(a=>a.filter(visible).map(point));
  if(!points.length||!palm.length||tips.some(a=>!a.length))return null;
  const center=palm.reduce((v,p)=>v.add(p),V()).multiplyScalar(1/palm.length),tipY=Math.min(...tips.map(a=>Math.max(...a.map(p=>p.y))));
  const overlaps=[...points,...forearm].map(h.depth);
  const overlap=Math.max(0,...overlaps)/h.height;
  const palmGap=(center.y-h.crown)/h.height,tipGap=(tipY-h.crown)/h.height;
  // Provisional review targets; approved camera-aligned reference remains necessary.
  const deficit=Math.max(0,-.10-palmGap)+Math.max(0,.02-tipGap);
  const tipCenter=tips.map(a=>a.reduce((v,p)=>v.add(p),V()).multiplyScalar(1/a.length)).reduce((v,p)=>v.add(p),V()).multiplyScalar(.5);
  return {center,tipCenter,palmGap,tipGap,overlap,deficit,goal:deficit<=1e-4&&overlap<=1e-4};
 }
 // Reusable foot surface audit: sampled actual sole/outer shoe, not ankle centre.
 // Anatomical toe and heel assignment still requires a character-local forward axis.
 function foot(i){refresh();const points=footIds[i].filter(visible).map(point);if(!points.length)return null;const bounds=new T.Box3().setFromPoints(points),sole=points.filter(p=>p.y<=bounds.min.y+(bounds.max.y-bounds.min.y)*.08);return {bounds,sole,points};}
 return {head,hand,foot,counts:{feet:pools.feet.map((a,i)=>({vertices:a.length,samples:footIds[i].length})),head:pools.head.length,headSamples:headIds.length,hands:pools.hands.map((p,i)=>({hand:p.hand.length,handSamples:handIds[i].hand.length,palm:p.palm.length,forearm:p.forearm.length,tips:p.tips.map(a=>a.length)}))}};
}
