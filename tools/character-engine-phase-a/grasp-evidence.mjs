// A09d8: immutable capsule/contact selection evidence, no external dependencies.
export function freezeGraspEvidence(capsule,contactDigits){
 const finite=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite),digits=["thumb","index","middle","ring","pinky"];
 if(!capsule||!finite(capsule.a)||!finite(capsule.b)||!Number.isFinite(capsule.radius)||capsule.radius<=0||!contactDigits||typeof contactDigits!=="object"||Array.isArray(contactDigits))throw Error("invalid grasp evidence");
 const sides=Object.keys(contactDigits).sort();
 if(!sides.length||sides.some(s=>!["L","R"].includes(s)||!Array.isArray(contactDigits[s])||!contactDigits[s].length||new Set(contactDigits[s]).size!==contactDigits[s].length||contactDigits[s].some(d=>!digits.includes(d))))throw Error("invalid contact evidence");
 return Object.freeze({capsule:Object.freeze({a:Object.freeze([...capsule.a]),b:Object.freeze([...capsule.b]),radius:capsule.radius}),contactDigits:Object.freeze(Object.fromEntries(sides.map(s=>[s,Object.freeze([...contactDigits[s]].sort())])))});
}
export function graspEvidenceMatches(a,b,epsilon=1e-9){
 if(!Number.isFinite(epsilon)||epsilon<0)throw Error("invalid evidence tolerance");
 const x=freezeGraspEvidence(a.capsule,a.contactDigits),y=freezeGraspEvidence(b.capsule,b.contactDigits);
 const distance=(u,v)=>Math.hypot(...u.map((n,i)=>n-v[i]));
 const sameAxis=(distance(x.capsule.a,y.capsule.a)<=epsilon&&distance(x.capsule.b,y.capsule.b)<=epsilon)||(distance(x.capsule.a,y.capsule.b)<=epsilon&&distance(x.capsule.b,y.capsule.a)<=epsilon);
 return sameAxis&&Math.abs(x.capsule.radius-y.capsule.radius)<=epsilon&&JSON.stringify(x.contactDigits)===JSON.stringify(y.contactDigits);
}
