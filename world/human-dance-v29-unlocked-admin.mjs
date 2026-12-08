// Source-bound diagnostic, not a released dance. V27 remains unchanged.
import {createV29Raw} from './human-dance-v29-raw-admin.mjs';
export function createV29Unlocked(T,source){
 const data=structuredClone(source),inferredAnkles=[];
 // Folded boot is occluded. Explicit approximate projected ankle hypotheses, not detection.
 for(const [f,p] of Object.entries(data.anchors))if(+f>=470&&+f<=494&&p[11]===null){
  p[11]=[p[10][0]-8,p[10][1]+34];inferredAnkles.push(+f);
 }
 const raw=createV29Raw(T,data),target=raw.target,r=target.rig,bones=r.skeleton.bones;
 const V=()=>new T.Vector3(),Q=()=>new T.Quaternion(),names=bones.map(b=>b.name),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const rest=bones.map(b=>({p:b.position.clone(),s:b.scale.clone()})),links=bones.map(b=>b.parent?.isBone?[b,b.parent,b.position.length()]:null).filter(Boolean);
 const mesh=target.mesh,attr=mesh.geometry.attributes.position,verts=V();
 const tracks=[];let maxRawStep=0,maxCorrection=0;
 // Symmetric, offline quaternion rate control, no accumulated playback state.
 const limit=7*Math.PI/180;
 function cap(a,b){const d=a.angleTo(b);return a.clone().slerp(b,d>limit?limit/d:1).normalize();}
 function sole(){let low=Infinity;for(let i=0;i<attr.count;i++){mesh.applyBoneTransform(i,verts.fromBufferAttribute(attr,i)).applyMatrix4(mesh.matrixWorld);low=Math.min(low,verts.y);}return low;}
 function update(){target.group.updateMatrixWorld(true);r.skeleton.update();}
 for(const [start,end] of raw.segments){
  const rows=[];let prev=null;
  for(let f=start;f<=end;f+=.25){
   const state=raw.apply(f),q=bones.map(b=>b.quaternion.clone());
   // Small shoulder girdle isolation proxy derived from existing upper-chest roll, not measured yaw.
   const chest=r.bones.upperChest.quaternion,roll=new T.Euler().setFromQuaternion(chest).z;
   for(const side of ['L','R']){const n=names.indexOf('clavicle'+side);if(n>=0)q[n].multiply(Q().setFromAxisAngle(V().set(0,0,1),clamp(roll*.30,-.08,.08)));}
   if(prev)q.forEach((v,i)=>maxRawStep=Math.max(maxRawStep,v.angleTo(prev[i])));
   prev=q;rows.push({f,q,root:target.group.position.clone(),jump:state.jump,state});
  }
  // Forward and backward pass, then a final forward guarantee. Endpoints may change.
  const fw=rows.map(row=>row.q.map(v=>v.clone()));
  for(let k=1;k<fw.length;k++)fw[k]=fw[k].map((v,i)=>cap(fw[k-1][i],v));
  for(let k=fw.length-2;k>=0;k--)fw[k]=fw[k].map((v,i)=>cap(fw[k+1][i],v));
  for(let k=1;k<fw.length;k++)fw[k]=fw[k].map((v,i)=>cap(fw[k-1][i],v));
  rows.forEach((row,k)=>{row.filtered=fw[k];row.q.forEach((q,i)=>maxCorrection=Math.max(maxCorrection,q.angleTo(fw[k][i])));});
  tracks.push({start,end,rows});
 }
 function apply(f){
  const tr=tracks.find(t=>f>=t.start&&f<=t.end);if(!tr)throw Error('unreviewed gap');
  const x=(f-tr.start)*4,k=Math.floor(x),u=x-k,a=tr.rows[k],c=tr.rows[Math.min(k+1,tr.rows.length-1)];
  bones.forEach((b,i)=>b.quaternion.slerpQuaternions(a.filtered[i],c.filtered[i],u));
  target.group.position.lerpVectors(a.root,c.root,u);target.group.position.y=0;update();
  // Actual mesh clearance; jump is source-screen proxy, not physical contact.
  const jump=(1-u)*a.jump+u*c.jump;target.group.position.y=jump-sole();update();
  const minY=sole(),lengthError=Math.max(...links.map(([b,p,l])=>Math.abs(b.getWorldPosition(V()).distanceTo(p.getWorldPosition(V()))-l)));
  if(bones.some((b,i)=>!b.position.equals(rest[i].p)||!b.scale.equals(rest[i].s)))throw Error('rest offsets changed');
  return {...a.state,frame:f,jump,minY,lengthError,rootX:target.group.position.x,inferredAnkleWindow:f>=470&&f<=494};
 }
 return {target,apply,segments:raw.segments,scale:raw.scale,inferredAnkles,maxRawStepDegrees:maxRawStep*180/Math.PI,maxCorrectionDegrees:maxCorrection*180/Math.PI,dispose:raw.dispose};
}
