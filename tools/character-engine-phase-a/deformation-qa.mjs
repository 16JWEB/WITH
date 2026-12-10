// A05f: original synthetic deformation quality diagnostics and deterministic weight quantization.
export function deformationQA(){
 const finite=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite),sub=(a,b)=>a.map((x,i)=>x-b[i]),len=a=>Math.hypot(...a),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 function quantize(influences,bits=8){
  if(!Number.isInteger(bits)||bits<2||bits>16||!Array.isArray(influences)||!influences.length||influences.length>8||influences.some(v=>!v||typeof v.joint!=="string"||!v.joint||!Number.isFinite(v.weight)||v.weight<0)||new Set(influences.map(v=>v.joint)).size!==influences.length)throw Error("invalid influence encoding");
  const sum=influences.reduce((s,v)=>s+v.weight,0);if(Math.abs(sum-1)>1e-8)throw Error("unnormalized weights");
  const budget=2**bits-1,rows=influences.map(v=>{const scaled=v.weight/sum*budget,value=Math.floor(scaled);return {joint:v.joint,value,remainder:scaled-value};});
  let left=budget-rows.reduce((s,v)=>s+v.value,0);
  rows.sort((a,b)=>b.remainder-a.remainder||(a.joint<b.joint?-1:a.joint>b.joint?1:0));
  for(let i=0;i<left;i++)rows[i].value++;
  const packed=rows.sort((a,b)=>b.value-a.value||(a.joint<b.joint?-1:a.joint>b.joint?1:0)).map(({joint,value})=>({joint,value}));
  const decoded=packed.filter(v=>v.value>0).map(v=>({joint:v.joint,weight:v.value/budget}));
  const l1Error=influences.reduce((s,v)=>s+Math.abs(v.weight-(decoded.find(x=>x.joint===v.joint)?.weight??0)),0);
  return {bits,budget,packed,decoded,l1Error};
 }
 function compare(reference,candidate){
  if(!Array.isArray(reference)||!Array.isArray(candidate)||reference.length!==candidate.length||!reference.length||![...reference,...candidate].every(v=>finite(v,3)))throw Error("invalid sample comparison");
  const errors=reference.map((v,i)=>len(sub(v,candidate[i]))),sorted=[...errors].sort((a,b)=>a-b);
  return {count:errors.length,maxM:sorted.at(-1),rmsM:Math.hypot(...errors)/Math.sqrt(errors.length),p95M:sorted[Math.ceil(.95*sorted.length)-1]};
 }
 function shapeMetrics(bind,posed,{edges=[],triangles=[],seams=[],minRatio=.5,maxRatio=1.5,seamTolerance=.001}={}){
  if(!Array.isArray(bind)||!Array.isArray(posed)||!bind.length||bind.length!==posed.length||![...bind,...posed].every(v=>finite(v,3))||![minRatio,maxRatio,seamTolerance].every(Number.isFinite)||minRatio<=0||minRatio>1||maxRatio<1||seamTolerance<0)throw Error("invalid deformation samples");
  const valid=(xs,n)=>Array.isArray(xs)&&xs.every(v=>Array.isArray(v)&&v.length===n&&new Set(v).size===n&&v.every(i=>Number.isInteger(i)&&i>=0&&i<bind.length));
  if(!valid(edges,2)||!valid(triangles,3)||!valid(seams,2))throw Error("invalid topology sample indices");
  const edge=(p,[a,b])=>len(sub(p[a],p[b])),area=(p,[a,b,c])=>len(cross(sub(p[b],p[a]),sub(p[c],p[a])))/2;
  function ratios(list,measure){
   let degenerateBind=0,collapsed=0,distorted=0,min=null,max=null;
   for(const pair of list){const a=measure(bind,pair),b=measure(posed,pair);if(a<1e-12){degenerateBind++;continue;}const r=b/a;min=min===null?r:Math.min(min,r);max=max===null?r:Math.max(max,r);if(b<1e-12)collapsed++;if(r<minRatio||r>maxRatio)distorted++;}
   return {count:list.length,degenerateBind,collapsed,distorted,min,max};
  }
  const gaps=seams.map(pair=>edge(posed,pair)),seamErrors=seams.map((pair,i)=>Math.abs(gaps[i]-edge(bind,pair)));
  return {edge:ratios(edges,edge),triangle:ratios(triangles,area),seam:{count:seams.length,maxGapM:gaps.length?Math.max(...gaps):null,maxChangeM:gaps.length?Math.max(...seamErrors):null,overTolerance:seamErrors.filter(x=>x>seamTolerance).length},meshVerified:false,selfIntersectionVerified:false};
 }
 return {quantize,compare,shapeMetrics};
}
