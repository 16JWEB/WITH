// A05e synthetic digit and adjacent web weight reference; no topology generation.
export function handFieldMath(){
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function digitField(t,ids){
  if(!Number.isFinite(t)||!Array.isArray(ids)||ids.length!==4||new Set(ids).size!==4||ids.some(x=>typeof x!=="string"||!x))throw Error("invalid digit field");
  const x=Math.max(0,Math.min(3,t)),i=Math.min(2,Math.floor(x)),a=smooth(x-i);
  return [{joint:ids[i],weight:1-a},{joint:ids[i+1],weight:a}].filter(v=>v.weight>0);
 }
 function webField(a,b,blend,anchor){
  if(!Number.isFinite(blend)||blend<0||blend>1||typeof anchor!=="string"||!anchor)throw Error("invalid web blend");
  const map=new Map();for(const [list,k] of [[a,1-smooth(blend)],[b,smooth(blend)]]){if(!Array.isArray(list)||list.some(v=>!v||typeof v.joint!=="string"||!Number.isFinite(v.weight)||v.weight<0)||Math.abs(list.reduce((s,v)=>s+v.weight,0)-1)>1e-9)throw Error("invalid weights");for(const v of list)map.set(v.joint,(map.get(v.joint)??0)+v.weight*k);}
  return [...map].filter(([,w])=>w>0).map(([joint,weight])=>({joint,weight}));
 }
 return {smooth,digitField,webField};
}
export function createHandDeformation(def,skeleton,m,g){
 const w=skeleton.forward(),digits=["thumb","index","middle","ring","pinky"],valid=(side,digit)=>["L","R"].includes(side)&&digits.includes(digit);
 function weights({side,digit,position}){
  if(!valid(side,digit)||!m.finite(position,3))throw Error("invalid digit sample");
  const ids=[ "hand"+side,...[1,2,3].map(i=>digit+i+side)],a=w[ids[1]].position,b=w[ids[2]].position,c=w[ids[3]].position,axis=m.sub(b,a),length=m.len(axis);
  if(length<1e-10)throw Error("degenerate digit");
  const u=m.scale(axis,1/length),x=m.dot(m.sub(position,a),u)/length;
  // Palm-to-proximal transition extends behind the first joint; distal transition follows actual second segment length.
  const distal=m.dot(m.sub(c,a),u)/length;
  if(distal<=1+1e-8)throw Error("degenerate distal projection");
  const t=x<=0?1+x/.65:x<=1?1+x:2+(x-1)/(distal-1);
  return g.digitField(t,ids);
 }
 function web({side,digitA,digitB,position,blend}){
  if(!valid(side,digitA)||!valid(side,digitB)||Math.abs(digits.indexOf(digitA)-digits.indexOf(digitB))!==1)throw Error("adjacent digits required");
  return g.webField(weights({side,digit:digitA,position}),weights({side,digit:digitB,position}),blend,"hand"+side);
 }
 return {weights,web,meshVerified:false};
}
