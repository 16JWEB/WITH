import {resolveDanceSkeleton} from './shared-dance-retarget.mjs';

const S=['L','R'];
const D=['Thumb','Index','Middle','Ring','Pinky'];
const fingers=S.flatMap(s=>D.flatMap(d=>[1,2,3].map(j=>d+j+s)));
const children=Object.fromEntries([['pelvis','chest'],['chest','neck'],['neck','head'],...S.flatMap(s=>[
 ['upperArm','lowerArm'],['lowerArm','hand'],['hand','Middle1'],['thigh','shin'],['shin','foot'],['foot','toe']
].map(([a,b])=>[a+s,b+s])),...S.flatMap(s=>D.flatMap(d=>[[d+'1'+s,d+'2'+s],[d+'2'+s,d+'3'+s]]))]);
const core=['pelvis','chest','neck','head',...S.flatMap(s=>['upperArm','lowerArm','hand','thigh','shin','foot','toe'].map(k=>k+s))];
const compactKeys=core.filter(k=>!['pelvis','chest','neck','head','toeL','toeR'].includes(k));
const proxyKeys=['pelvis','chest','head',...S.flatMap(s=>['upperArm','lowerArm','hand','thigh','shin','foot'].map(k=>k+s))];
const above=(a,b)=>{for(let x=a?.parent;x;x=x.parent)if(x===b)return true;return false;};
const finite=a=>a.every(Number.isFinite);
const round=n=>+n.toFixed(7);
const arr=v=>v.toArray().map(round);
const number=(a,b)=>a-b;
const quantile=(v,p)=>v[Math.round((v.length-1)*p)];
const err=(code,joint)=>({code,joint});

function compactMapping(rig,limbs){
 const m={};
 for(const [s,sign] of [['L',1],['R',-1]]){
  const limb=limbs?.find(l=>l.side===sign);
  for(const [i,key] of ['upperArm','lowerArm','hand'].entries()){
   const b=limb?.arm?.bones?.[i];if(b?.isBone&&above(b,rig))m[key+s]=b;
  }
  for(const [i,key] of ['thigh','shin','foot'].entries()){
   const b=limb?.leg?.bones?.[i];if(b?.isBone&&above(b,rig))m[key+s]=b;
  }
 }
 return m;
}
function mappingIssues(rig,m,explicit,family,requireFingers){
 const compact=family==='compact';
 const errors=[],warnings=[],owners=new Map(),exact=new Map();
 rig.traverse(o=>{if(o.isBone)exact.set(o.name,(exact.get(o.name)??0)+1);});
 for(const [k,raw] of Object.entries(explicit)){
  if(![...core,...fingers].includes(k)){errors.push(err('unknown_mapping_key',k));continue;}
  if(typeof raw!=='string'||!raw.trim())errors.push(err('invalid_mapping_name',k));
  else if(!m[k])errors.push(err('unknown_bone',k));
  else if((exact.get(raw)??0)>1)errors.push(err('ambiguous_bone_name',k));
 }
 for(const k of compact?compactKeys:core){
  if(!m[k])((!compact&&['neck','toeL','toeR'].includes(k))?warnings:errors).push(err('missing_joint',k));
 }
 for(const k of fingers)if(!compact&&!m[k])(requireFingers?errors:warnings).push(err('missing_finger_joint',k));
 for(const [k,b] of Object.entries(m)){
  if(owners.has(b))errors.push(err('duplicate_mapping',owners.get(b)+'/'+k));
  owners.set(b,k);
  if(!compact&&exact.get(b.name)!==1)errors.push(err('unnamed_or_duplicate_bone',k));
 }
 const links=[['chest','pelvis'],['neck','chest'],['head',m.neck?'neck':'chest']];
 for(const s of S){
  links.push(...[['lowerArm','upperArm'],['hand','lowerArm'],['shin','thigh'],['foot','shin'],['toe','foot']].map(([a,b])=>[a+s,b+s]));
  for(const digit of D)links.push([digit+'1'+s,'hand'+s],[digit+'2'+s,digit+'1'+s],[digit+'3'+s,digit+'2'+s]);
 }
 for(const [a,b] of links)if(m[a]&&m[b]&&!above(m[a],m[b])){
  // Native PMX neck/chest IK helpers may be parallel branches under the authored spine.
  // Preserve the built-in adapter; never generalize this exception to a new mapped humanoid.
  if(family==='pmx'&&a==='neck'&&b==='chest'){
   let common=m.neck.parent;
   while(common&&!above(m.chest,common)&&m.chest!==common)common=common.parent;
   if(common?.isBone){warnings.push(err('native_pmx_neck_chest_parallel',common.name));continue;}
  }
  errors.push(err('wrong_parent_chain',a+'/'+b));
 }
 return {errors,warnings};
}

export function measureDanceRig(T,rig,{family='humanoid',mapping={},limbs,requireFingers=true}={}){
 if(!rig?.isObject3D||!['humanoid','pmx','compact'].includes(family))throw TypeError('Invalid rig/family');
 const compact=family==='compact',explicit=compact?{}:{...mapping,...rig.userData.motionBones};
 const m=compact?compactMapping(rig,limbs):resolveDanceSkeleton(rig,mapping).mapping;
 const {errors,warnings}=mappingIssues(rig,m,explicit,family,requireFingers);
 rig.parent?.updateWorldMatrix(true,false);rig.updateMatrixWorld(true);
 const iv=rig.matrixWorld.clone().invert(),world=new T.Vector3(),pLocal=b=>b.getWorldPosition(new T.Vector3()).applyMatrix4(iv);
 const local=Object.fromEntries(Object.entries(m).map(([k,b])=>[k,pLocal(b)]));
 const axes=Object.create(null),frames=Object.create(null),lengths=Object.create(null);
 for(const [k,b] of Object.entries(m)){
  const child=m[children[k]],aim=new T.Vector3(),x=new T.Vector3(1,0,0),y=new T.Vector3(0,1,0),z=new T.Vector3(0,0,1);
  const normalized=b.quaternion.clone().normalize(),sceneBind=b.getWorldQuaternion(new T.Quaternion());
  if(child){
   aim.copy(b.worldToLocal(child.getWorldPosition(world)));
   const length=local[k].distanceTo(local[children[k]]);
   if(length<=1e-6||!Number.isFinite(length)){errors.push(err('zero_or_invalid_bone_span',k));}
   else{axes[k]=arr(aim.normalize());lengths[k]=round(length);}
  }else if(fingers.includes(k)&&k.at(-2)==='3'){
   const prev=m[k.slice(0,-2)+'2'+k.at(-1)];
   if(prev){aim.copy(prev.getWorldPosition(world));aim.sub(b.getWorldPosition(new T.Vector3())).negate().applyQuaternion(sceneBind.clone().invert());if(aim.length()>1e-6)axes[k]=arr(aim.normalize());}
  }
  const pos=arr(local[k]),rest=arr(normalized);
  if(!finite(pos)||!finite(rest)||Math.abs(b.quaternion.lengthSq()-1)>1e-3)errors.push(err('invalid_bind_transform',k));
  frames[k]={origin:pos,localRestQuaternion:rest,parentBasis:[arr(x.applyQuaternion(normalized)),arr(y.applyQuaternion(normalized)),arr(z.applyQuaternion(normalized))]};
 }
 // Identify the closest mapped ancestor for a weighted joint; authored skin, not L/R names,
 // separates the feet and avoids projecting capes/skirts onto the contact plane.
 const mapped=new Map(Object.entries(m).map(([k,b])=>[b,k]));
 const ancestry=new WeakMap();
 function owner(b){if(!b)return null;if(ancestry.has(b))return ancestry.get(b);const v=mapped.get(b)??owner(b.parent);ancestry.set(b,v);return v;}
 const radius=Object.fromEntries(proxyKeys.map(k=>[k,[]])),sole={L:[],R:[]},axisLength={};
 const min=new T.Vector3(Infinity,Infinity,Infinity),max=new T.Vector3(-Infinity,-Infinity,-Infinity);
 const v=new T.Vector3(),worldPos=new T.Vector3(),tmp=new T.Vector3(),delta=new T.Vector3();
 const ankleInverse=Object.fromEntries(S.filter(s=>m['foot'+s]).map(s=>[s,m['foot'+s].matrixWorld.clone().invert()]));
 const collisionChild={pelvis:'chest',chest:'neck',...Object.fromEntries(S.flatMap(s=>
  [['upperArm','lowerArm'],['lowerArm','hand'],['thigh','shin'],['shin','foot'],['hand','Middle1'],['foot','toe']]
    .map(([a,b])=>[a+s,b+s])))};
 for(const k of proxyKeys){
  const a=local[k],b=local[collisionChild[k]];if(a&&b)axisLength[k]=b.clone().sub(a);
 }
 let vertices=0,boneCount=0;
 rig.traverse(mesh=>{
  if(mesh.isBone)boneCount++;
  const g=mesh.geometry,p=g?.attributes?.position,ix=g?.attributes?.skinIndex,w=g?.attributes?.skinWeight;
  if(!mesh.isSkinnedMesh||!p||!ix||!w||!mesh.skeleton)return;
  // Ignore hidden geometry and material-only accessories if not present in skin.
  for(let obj=mesh;obj;obj=obj.parent){if(obj.visible===false)return;if(obj===rig)break;}
  const boneKeys=mesh.skeleton.bones.map(owner);
  for(let i=0;i<p.count;i++){
   const influences=[ix.getX(i),ix.getY(i),ix.getZ(i),ix.getW(i)];
   const weights=[w.getX(i),w.getY(i),w.getZ(i),w.getW(i)];
   let strongest=-1,value=0,fwL=0,fwR=0;
   for(let j=0;j<4;j++){
    const key=boneKeys[influences[j]],wv=weights[j];if(!key||!Number.isFinite(wv))continue;
    if(wv>value){value=wv;strongest=influences[j];}
    if(key==='footL'||key==='toeL')fwL+=wv;
    if(key==='footR'||key==='toeR')fwR+=wv;
   }
   mesh.getVertexPosition(i,worldPos).applyMatrix4(mesh.matrixWorld);v.copy(worldPos).applyMatrix4(iv);
   if(!Number.isFinite(v.lengthSq()))continue;
   vertices++;min.min(v);max.max(v);
   for(const [s,fw] of [['L',fwL],['R',fwR]])if(fw>=.60&&ankleInverse[s])sole[s].push({p:arr(tmp.copy(worldPos).applyMatrix4(ankleInverse[s])),y:v.y});
   const k=boneKeys[strongest],a=local[k],dir=axisLength[k];
   if(value>=.55&&radius[k]&&a){
    delta.copy(v).sub(a);
    // Distances to bounded skin proxies are diagnostics; not collision proof.
    if(dir?.lengthSq()>1e-8)delta.addScaledVector(dir,-Math.max(0,Math.min(1,delta.dot(dir)/dir.lengthSq())));
    radius[k].push(delta.length());
   }
  }
 });
 const soles={};
 for(const s of S){
  if(sole[s].length){
   sole[s].sort((a,b)=>a.y-b.y);
   const low=sole[s][0],bottom=sole[s].filter(p=>p.y<=low.y+Math.max(.0001,(max.y-min.y)*.015));
   soles[s]={ankleLocal:low.p,yInRig:round(low.y),weightedVertices:sole[s].length,
    supportPoints:[...new Map([low,...bottom.slice(1,8),bottom.at(-1)].map(q=>[q.p.join(','),q.p])).values()]};
  }else warnings.push(err('no_weighted_sole_vertices','foot'+s));
 }
 const collision={};
 for(const k of proxyKeys)if(radius[k].length>=5){
  const r=radius[k].sort(number);
  collision[k]={from:k,to:axisLength[k]?collisionChild[k]:k,radiusP85:round(quantile(r,.85)),sampleCount:r.length};
 }
 const between=(a,b)=>local[a]&&local[b]?round(local[a].distanceTo(local[b])):null;
 const geometry=vertices?{scope:compact?'visible-skinned-limbs':'visible-skinned-mesh',vertices,height:round(max.y-min.y),bounds:{min:arr(min),max:arr(max)}}:null;
 if(!geometry&&!compact)warnings.push(err('no_skinned_vertices','rig'));
 const body={unit:'rig-local',height:compact?null:geometry?.height??null,boneCount,shoulderWidth:between('upperArmL','upperArmR'),hipWidth:between('thighL','thighR'),
  legL:lengths.thighL!=null&&lengths.shinL!=null?round(lengths.thighL+lengths.shinL):null,
  legR:lengths.thighR!=null&&lengths.shinR!=null?round(lengths.thighR+lengths.shinR):null,
  armL:lengths.upperArmL!=null&&lengths.lowerArmL!=null?round(lengths.upperArmL+lengths.lowerArmL):null,
  armR:lengths.upperArmR!=null&&lengths.lowerArmR!=null?round(lengths.upperArmR+lengths.lowerArmR):null,
  lengths};
 const forward=new T.Vector3();
 for(const s of S)if(local['foot'+s]&&local['toe'+s]){
  const f=local['toe'+s].clone().sub(local['foot'+s]);f.y=0;
  if(f.lengthSq()>1e-8)forward.add(f.normalize());
 }
 let forwardMethod='average ankle-to-toe rays projected onto rig ground plane';
 if(!compact&&forward.lengthSq()<1e-8&&local.thighL&&local.thighR){
  forward.copy(local.thighL).sub(local.thighR).cross(new T.Vector3(0,1,0));
  forwardMethod='pelvis left/right crossed with rig up; requires orientation review';
  warnings.push(err('forward_from_hips_not_toes','rig'));
 }
 if(!compact&&forward.lengthSq()>1e-8)axes.forward=arr(forward.normalize());
 const fingerMapping=Object.fromEntries(fingers.filter(k=>m[k]).map(k=>[k,m[k].name]));
 return {schemaVersion:1,family,compatible:errors.length===0,errors,warnings,geometry,body,frames,axes,forwardMethod,
  mapping:compact?{}:Object.fromEntries(Object.entries(m).map(([k,b])=>[k,b.name])),
  fingers:{mode:compact?'round-articulated-paw':'canonical-30',mapped:Object.keys(fingerMapping).length,mapping:fingerMapping},
  contact:{coordinateSystem:'ankle-local',method:'>=0.60 ankle/toe skin weight; lowest rig-Y bind-pose surface',soles},
  clearance:{method:'visible-skin dominant influence; 85th percentile distance to rest bone segment',proxies:collision}};
}



export function assertMeasuredDanceRigBinding(profile,rig){
 if(profile.schemaVersion!==1)return;

 const {mapping:observed}=resolveDanceSkeleton(rig,profile.mapping);
 const {errors}=mappingIssues(rig,observed,profile.mapping,'humanoid',true);
 for(const [k,name] of Object.entries(profile.mapping)){
  if(observed[k]?.name!==name)errors.push(err('registered_bone_does_not_match_asset',k));
 }
 if(errors.length)throw Error('Measured profile does not match playback asset: '+JSON.stringify(errors));

}
