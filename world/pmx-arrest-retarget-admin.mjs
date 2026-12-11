// Silent semantic retarget adapter for the replaceable ARREST source pose.
// Source delta quaternions are shared by all members; native lengths never change.
const core=[['pelvis','腰'],['spine','上半身'],['spine2','上半身2'],['chest','上半身3'],['neck','首'],['head','頭']];
const mappings=[...core];for(const [s,j] of [['L','左'],['R','右']]){for(const [a,b] of [['clavicle','肩'],['upperArm','腕'],['forearm','ひじ'],['hand','手首'],['thigh','足D'],['shin','ひざD'],['foot','足首D'],['toe','足先EX']])mappings.push([a+s,j+b]);for(const [f,d] of [['thumb','親指'],['index','人指'],['middle','中指'],['ring','薬指'],['pinky','小指']])for(let k=1;k<=3;k++)mappings.push([f+k+s,j+d+'０１２３'[f==='thumb'?k-1:k]]);}
export function captureArrestSource(T,human){
 human.group.updateMatrixWorld(true);
 const bones=human.rig.bones,rest=new Map(),Q=()=>new T.Quaternion();
 for(const [name] of mappings){const b=bones[name];if(b&&!rest.has(name))rest.set(name,b.getWorldQuaternion(Q()).invert());}
 return ()=>{human.group.updateMatrixWorld(true);const pose={};for(const [name,r] of rest){const q=bones[name].getWorldQuaternion(Q()).multiply(r).normalize();pose[name]=Object.freeze(q.toArray());}return Object.freeze(pose);};
}
export function createPmxArrestSampler(T,{mesh,group}){
 const bones=mesh.skeleton.bones,Q=()=>new T.Quaternion(),byName=new Map(bones.map(b=>[b.name,b])),find=n=>byName.get(n)||byName.get(n.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296)));
 group.updateWorldMatrix(true,true);const base=mesh.getWorldQuaternion(Q()).invert(),map=[],saved=bones.map(b=>({b,p:b.position.clone(),q:b.quaternion.clone(),s:b.scale.clone()})),gP=group.position.clone(),gQ=group.quaternion.clone();
 for(const [name,j] of mappings){const b=find(j);if(b)map.push({name,b,rest:b.getWorldQuaternion(Q()).premultiply(base).normalize()});}
 const required=['pelvis','spine','head','upperArmL','upperArmR','forearmL','forearmR','handL','handR','thighL','thighR','shinL','shinR','footL','footR'];if(required.some(n=>!map.some(m=>m.name===n)))throw Error('ARREST required native bone missing');
 const depth=b=>{let n=0;while(b.parent?.isBone){n++;b=b.parent;}return n;};map.sort((a,b)=>depth(a.b)-depth(b.b));const meshQ=Q(),parentQ=Q(),delta=Q(),want=Q();
 function restore(){for(const p of saved){p.b.position.copy(p.p);p.b.quaternion.copy(p.q);p.b.scale.copy(p.s);}group.position.copy(gP);group.quaternion.copy(gQ);group.updateWorldMatrix(true,true);}
 function sample(pose){if(!pose||required.some(n=>!Array.isArray(pose[n])||pose[n].length!==4||!pose[n].every(Number.isFinite)))return false;group.updateWorldMatrix(true,true);mesh.getWorldQuaternion(meshQ);for(const {name,b,rest} of map){const q=pose[name];if(!q)continue;if(q.length!==4||!q.every(Number.isFinite))continue;delta.set(q[0],-q[1],-q[2],q[3]).normalize();want.copy(meshQ).multiply(delta).multiply(rest);b.parent.getWorldQuaternion(parentQ);b.quaternion.copy(parentQ.invert().multiply(want)).normalize();b.updateWorldMatrix(false,true);}mesh.skeleton.update();return true;}
 return {sample,restore,dispose:restore,get mappedBones(){return map.length;}};
}
