// A10a: sparse semantic expression controls, independent of skeletal motion and mesh.
export function normalizeExpression(input,available){
 const names=["blinkL","blinkR","jawOpen","smileL","smileR","browRaiseL","browRaiseR"];
 if(!input||typeof input!=="object"||Array.isArray(input)||!Array.isArray(available)||new Set(available).size!==available.length||available.some(k=>!names.includes(k)))throw Error("invalid expression contract");
 const values={},unsupported=[],clamped=[];
 for(const [k,v] of Object.entries(input)){
  if(!names.includes(k)||!Number.isFinite(v))throw Error("invalid expression channel");
  if(!available.includes(k)){unsupported.push(k);continue;}
  values[k]=Math.max(0,Math.min(1,v));if(values[k]!==v)clamped.push(k);
 }
 return {values,unsupported,clamped,missing:available.filter(k=>!Object.hasOwn(values,k)),meshVerified:false};
}
