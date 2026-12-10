// A08c: semantic masks and independent quaternion overlay.
export function createBodyMask(def,skeleton,interp){
 const ids=new Set(skeleton.order),children=new Map([...ids].map(j=>[j,[]]));
 for(const j of def.joints){if(!ids.has(j.id)||j.parent!==null&&!ids.has(j.parent))throw Error("invalid mask definition");if(j.parent!==null)children.get(j.parent).push(j.id);}
 const descendants=id=>{if(!ids.has(id))return [];const out=[],stack=[id],seen=new Set();while(stack.length){const j=stack.pop();if(seen.has(j))throw Error("cyclic mask hierarchy");seen.add(j);out.push(j);stack.push(...children.get(j));}return out;};
 const group={full:[...ids],upper:descendants("spine"),lower:["root","pelvis",...descendants("thighL"),...descendants("thighR")].filter(j=>ids.has(j)),armL:descendants("clavicleL"),armR:descendants("clavicleR"),handL:descendants("handL"),handR:descendants("handR"),legL:descendants("thighL"),legR:descendants("thighR"),head:descendants("neck"),ears:[...descendants("ear1L"),...descendants("ear1R")],tail:descendants("tail1")};
 const validWeight=w=>Number.isFinite(w)&&w>=0&&w<=1;
 const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 function compile({groups=[],include=[],exclude=[],weights={}}={}){
  if(!Array.isArray(groups)||groups.some(g=>!Object.hasOwn(group,g))||![include,exclude].every(a=>Array.isArray(a)&&a.every(j=>ids.has(j)))||!weights||typeof weights!=="object"||Array.isArray(weights)||Object.entries(weights).some(([j,w])=>!ids.has(j)||!validWeight(w)))throw Error("invalid mask");
  const out=Object.create(null);
  for(const j of ids)out[j]=0;
  for(const g of groups)for(const j of group[g])out[j]=1;
  for(const j of include)out[j]=1;
  for(const [j,w] of Object.entries(weights))out[j]=w;
  for(const j of exclude)out[j]=0;
  return out;
 }
 function blend(base,overlay,{mask,weight=1,rootWeight=0,missingPolicy="reject"}={}){
  if(!mask||typeof mask!=="object"||Array.isArray(mask)||Object.entries(mask).some(([j,w])=>!ids.has(j)||!validWeight(w))||!validWeight(weight)||!validWeight(rootWeight)||!["reject","preserve-base"].includes(missingPolicy))throw Error("invalid blend");
  for(const x of [base,overlay]){
   if(!x||!vector(x.root,3)||!x.pose||typeof x.pose!=="object"||Array.isArray(x.pose)||Object.entries(x.pose).some(([j,q])=>!ids.has(j)||!vector(q,4)||!Number.isFinite(Math.hypot(...q))||Math.hypot(...q)<1e-12))throw Error("invalid pose");
  }
  const pose=Object.create(null),affected=[],missing=[];
  for(const j of ids){
   const a=base.pose[j],b=overlay.pose[j],w=(mask[j]??0)*weight;
   if(w===0){if(a)pose[j]=[...a];continue;}
   if(!a||!b){
    missing.push(j);if(missingPolicy==="reject")throw Error("missing masked joint "+j);
    if(a)pose[j]=[...a];continue;
   }
   pose[j]=interp.slerp(a,b,w);affected.push(j);
  }
  const rw=rootWeight*weight;
  return {pose,root:rw===0?[...base.root]:interp.lerp(base.root,overlay.root,rw),affected,missing,rootWeight:rw,contactVerified:false,meshVerified:false};
 }
 return {compile,blend,groups:Object.fromEntries(Object.entries(group).map(([k,v])=>[k,[...v]]))};
}
