// Explicit alternatives; neither establishes actual anatomical ownership. No 2D projection.
export function legacyAdapter(defs,canonical,policy){
 if(!["preserve-geometry-swap-labels","reflect-x-preserve-labels"].includes(policy))throw Error("explicit side policy required");
 if(!defs||typeof defs!=="object"||Array.isArray(defs))throw Error("invalid definitions");
 const ids=canonical.joints.map(j=>j.id),set=new Set(ids);
 if(ids.length!==67||set.size!==67)throw Error("expected human core");
 const missing=ids.filter(n=>!Object.hasOwn(defs,n));
 if(Object.keys(defs).some(n=>!set.has(n))||!(missing.length===0||missing.length===2&&missing.includes("scapulaL")&&missing.includes("scapulaR")))throw Error("unexpected legacy joint set");
 const mirror=policy==="reflect-x-preserve-labels";
 const map=n=>n===null?null:!mirror&&/[LR]$/.test(n)?n.slice(0,-1)+(n.endsWith("L")?"R":"L"):n;
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite);
 const vector=v=>{if(!finite(v,3))throw Error("invalid vector");return mirror?[-v[0],v[1],v[2]]:[...v];};
 const rotation=q=>{if(!finite(q,4))throw Error("invalid quaternion");const l=Math.hypot(...q);if(!Number.isFinite(l)||l<1e-12)throw Error("invalid quaternion norm");return (mirror?[q[0],-q[1],-q[2],q[3]]:q).map(x=>x/l);};
 const source=Object.fromEntries(Object.entries(defs).map(([n,j])=>[n,{parent:j.parent,offset:vector(j.offset),rest:rotation(j.rest??[0,0,0,1])}]));
 for(const s of ["L","R"]){
  const c="clavicle"+s,a="upperArm"+s,b="scapula"+s;
  if(!(defs[c].offset[0]*(s==="L"?-1:1)>0))throw Error("legacy side convention mismatch");
  if(missing.length){if(source[a].parent!==c)throw Error("legacy arm parent");source[b]={parent:c,offset:[0,0,0],rest:[0,0,0,1]};source[a].parent=b;}
 }
 const parents=new Map(canonical.joints.map(j=>[j.id,j.parent]));
 const joints=ids.map(n=>{const j=source[n],id=map(n),parent=map(j.parent);if(parents.get(id)!==parent)throw Error("incompatible hierarchy "+n);return {id,parent,offset:j.offset,rest:j.rest};});
 function convert(p,reverse=false){
  if(!p||typeof p!=="object"||Array.isArray(p))throw Error("invalid pose");
  const out=Object.create(null);
  for(const [n,q] of Object.entries(p)){if(!Object.hasOwn(defs,reverse?map(n):n))throw Error("unmapped joint "+n);out[map(n)]=rotation(q);}
  return out;
 }
 return {definition:{schema:"WITH_SKELETON_V1",units:"m",axes:"RH_Y_UP_Z_FORWARD",joints},toCanonicalPose:p=>convert(p),toLegacyPose:p=>convert(p,true),toCanonicalVector:vector,toLegacyVector:vector,inserted:missing.map(map),policy,anatomicalOwnershipVerified:false};
}
