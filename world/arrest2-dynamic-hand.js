// USAGI DYNAMIC HAND / stage 2. Admin only, built on the existing V3 arm surface.
// The deployed arm is untouched. No external hand assets or floating finger meshes.
export const DIGITS=Object.freeze(['thumb','index','middle','ring','pinky']);
export const HAND_POSES=Object.freeze(['neutral','open','ok','point','cross']);
const sat=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
const smooth=v=>{v=sat(v);return v*v*(3-2*v);};
export function createDynamicHand(T,arm,side,{continuous=false}={}){
 if(![-1,1].includes(side)||arm.bones.length!==3||arm.skin.skeleton.bones.length!==3)throw Error('V3 arm / side required');
 const skin=arm.skin,original=skin.geometry,baseBones=arm.bones,wrist=baseBones[2];
 const rounded=skin.userData.roundedDigitTopology===true;
 if(rounded)continuous=false;
 const xyz=Array.from(original.attributes.position.array),target=xyz.slice(),indices=Array.from(original.index.array),si=Array.from(original.attributes.skinIndex.array),sw=Array.from(original.attributes.skinWeight.array);
 // Match rig-v3's fixed ring topology. Refuse incompatible geometry rather than corrupt it.
 if(original.attributes.position.count!==777||indices.length!==4464)throw Error('Unexpected V3 arm topology: '+original.attributes.position.count+'/'+indices.length);
 const vertex=(r,j)=>1+(r-1)*25+j,vec=i=>new T.Vector3(...xyz.slice(i*3,i*3+3));
 const remove=new Set(),extra=[],digits=[],patchVertices=[],inflationDeltas=[],down=new T.Vector3(0,-1,0),wristY=-.388;
 const mirrorStart=j=>side===1?j:12-j-2;
 const patches=[{name:'thumb',r:23,j:1,len:.071,rad:.035},{name:'index',r:27,j:1,len:.075,rad:.034},{name:'middle',r:27,j:4,len:.080,rad:.035},{name:'ring',r:27,j:7,len:.075,rad:.033},{name:'pinky',r:27,j:10,len:.061,rad:.030}];
 if(rounded){
  // Short rounded fingers with real ring topology and a broad connected base.
  const lengths=[.075,.090,.090,.079,.067];
  patches.forEach((patch,i)=>{patch.len=lengths[i];patch.rad*=.93;});
 }else if(continuous){
  const lengths=[.080,.105,.105,.073,.084];
  patches.forEach((patch,i)=>{patch.len=lengths[i];});
 }
 function addVertex(neutral,extended,b0,b1,mix,attach=0){
  const i=xyz.length/3;xyz.push(...neutral.toArray());target.push(...extended.toArray());
  si.push(b0,b1,2,0);sw.push((1-mix)*(1-attach),mix*(1-attach),attach,0);return i;
 }
 for(const p of patches){
  const r=p.r,j=mirrorStart(p.j),boundary=[vertex(r,j),vertex(r,j+1),vertex(r,j+2),vertex(r+1,j+2),vertex(r+2,j+2),vertex(r+2,j+1),vertex(r+2,j),vertex(r+1,j)];
  const center=vec(vertex(r+1,j+1));
  const root=center.clone();root.y-=wristY;
  const bones=Array.from({length:3},(_,i)=>{const b=new T.Bone();b.name=(side<0?'L':'R')+'_'+p.name+'_'+(i+1);return b;});
  const bidx=3+digits.length*3;wrist.add(bones[0]);bones[0].position.copy(root);
  for(let i=1;i<3;i++){bones[i-1].add(bones[i]);bones[i].position.y=-p.len/3;}
  if(continuous){
   // Keep the fist's original indices. Move only the vertices around each
   // fingertip, with the edges of the patch still weighted to the wrist.
   const row=r+1,column=j+1,thumb=p.name==='thumb';
   const affected=[],inflation=[];
   for(let dy=-2;dy<=2;dy++)for(let dx=-1;dx<=1;dx++){
    const col=column+dx;
    const id=vertex(row+dy,col);
    affected.push(id);
    // Rounded broad crown: adjacent columns reach almost the same height.
    const axial=[.30,.85,1,.98,.62][dy+2],influence=axial*(dx===0?1:.94);
    const tip=influence*influence;
    const k=id*3,w=id*4;
    target[k]+=thumb?side*.045*influence:0;
    target[k+1]-=p.len*influence;
    // Expand the existing skin sideways around the crown, not separate finger geometry.
    const crown=Math.sin(Math.PI*(dy+2)/4),sideWidth=.24*crown;
    // A radial bulge in the original palm cross-section, independent of axial stretch.
    const radial=new T.Vector3(center.x,0,center.z).normalize();
    const bx=(xyz[k]-center.x)*sideWidth+radial.x*.012*crown;
    const bz=(xyz[k+2]-center.z)*sideWidth+radial.z*.012*crown;
    inflation.push({id,x:bx,y:0,z:bz});
    target[k+2]+=.014*influence;
    si.splice(w,4,2,bidx,bidx+1,bidx+2);
    sw.splice(w,4,1-influence,influence*(1-influence),tip*(1-tip),tip*tip);
    // The radial UV seam duplicates columns 0 and 24. They are the same
    // point on the closed arm, so the pinky must deform both identically.
    if(col===0||col===24){
     const twin=vertex(row+dy,col===0?24:0),tk=twin*3,tw=twin*4;
     affected.push(twin);inflation.push({id:twin,x:bx,y:0,z:bz});
     for(let axis=0;axis<3;axis++)target[tk+axis]=xyz[tk+axis]+(target[k+axis]-xyz[k+axis]);
     for(let j=0;j<4;j++){si[tw+j]=si[w+j];sw[tw+j]=sw[w+j];}
    }
   }
   patchVertices.push(affected);inflationDeltas.push(inflation);
   digits.push({name:p.name,root,bones,length:p.len});
   continue;
  }
  for(let a=r;a<r+2;a++)for(let b=j;b<j+2;b++)remove.add(24*3+((a-1)*24+b)*6);
  let prev=boundary;
  // Rings become rounded branches of the palm, sharing its boundary indices.
  // Morph target starts at the original palm patch, then grows outward.
  const start=Math.atan2(vec(boundary[0]).z-center.z,vec(boundary[0]).x-center.x);
  for(const f of [.10,.20,.34,.50,.65,.78,.88,.95,.985]){
   const ring=[],radius=p.rad*Math.sqrt(Math.max(0,1-Math.pow(Math.max(0,(f-.22)/.78),2)))*(.88+.12*Math.sin(Math.PI*f)),q=f*3,lo=Math.min(2,Math.max(0,Math.floor(q-.5))),hi=Math.min(2,lo+1),w=hi===lo?0:smooth(q-lo-.5);
   for(let k=0;k<8;k++){
    const a=start+k*Math.PI/4,open=center.clone().add(new T.Vector3(Math.cos(a)*radius,-p.len*f,Math.sin(a)*radius));
    const closed=rounded?vec(boundary[k]).lerp(center,f).lerp(open,.36):vec(boundary[k]).lerp(center,f);ring.push(addVertex(closed,open,bidx+lo,bidx+hi,w,rounded?(f<.25?.46*(1-f/.25):0):f===.16?.28:0));
   }
   for(let k=0;k<8;k++){const n=(k+1)%8;extra.push(prev[k],prev[n],ring[k],prev[n],ring[n],ring[k]);}prev=ring;
  }
  const tip=addVertex(rounded?center.clone().addScaledVector(down,p.len*.36):center,center.clone().addScaledVector(down,p.len),bidx+2,bidx+2,0);
  for(let k=0;k<8;k++)extra.push(prev[k],prev[(k+1)%8],tip);
  digits.push({name:p.name,root,bones,length:p.len,tipIndex:tip});
 }
 const next=[];for(let i=0;i<indices.length;){if(remove.has(i)){i+=6;continue;}next.push(indices[i],indices[i+1],indices[i+2]);i+=3;}next.push(...extra);
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(si,4));geo.setAttribute('skinWeight',new T.Float32BufferAttribute(sw,4));geo.setIndex(next);
 geo.morphAttributes.position=[new T.Float32BufferAttribute(target,3)];geo.computeVertexNormals();
 // Open-target normals and finite neutral normals for collapsed vertices.
 const tmp=geo.clone();tmp.setAttribute('position',new T.Float32BufferAttribute(target,3));tmp.computeVertexNormals();
 const normal=geo.attributes.normal,openNormal=tmp.attributes.normal;
 for(let i=0;i<normal.count;i++)if(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))<.1)normal.setXYZ(i,openNormal.getX(i),openNormal.getY(i),openNormal.getZ(i));
 // Weld the duplicated longitudinal seam normals, while keeping topology and UV-free skin unchanged.
 for(let r=1;r<32;r++)for(const attr of [normal,openNormal]){const a=vertex(r,0),b=vertex(r,24),v=new T.Vector3().fromBufferAttribute(attr,a).add(new T.Vector3().fromBufferAttribute(attr,b)).normalize();attr.setXYZ(a,v.x,v.y,v.z);attr.setXYZ(b,v.x,v.y,v.z);}
 geo.morphAttributes.normal=[openNormal.clone()];tmp.dispose();
 if(continuous){
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=patchVertices.map(ids=>{
   const delta=new Float32Array(xyz.length);
   for(const id of ids)for(let axis=0;axis<3;axis++){
    const i=id*3+axis;
    delta[i]=target[i]-xyz[i];
   }
   return new T.Float32BufferAttribute(delta,3);
  });
  // Independent volume targets allow the rounded skin to expand before extending.
  for(const patch of inflationDeltas){const d=new Float32Array(xyz.length);for(const v of patch){d[v.id*3]=v.x;d[v.id*3+1]=v.y;d[v.id*3+2]=v.z;}geo.morphAttributes.position.push(new T.Float32BufferAttribute(d,3));}
  // Recompute smooth normals for each relative shape instead of retaining fist shading.
  geo.morphAttributes.normal=geo.morphAttributes.position.map(delta=>{
   const g=new T.BufferGeometry(),p=new Float32Array(xyz.length);
   for(let i=0;i<p.length;i++)p[i]=xyz[i]+delta.array[i];
   g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(next);g.computeVertexNormals();
   const n=g.attributes.normal;
   for(let r=1;r<32;r++){const a=vertex(r,0),b=vertex(r,24),v=new T.Vector3().fromBufferAttribute(n,a).add(new T.Vector3().fromBufferAttribute(n,b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);}
   const d=new Float32Array(n.array.length);for(let i=0;i<d.length;i++)d[i]=n.array[i]-normal.array[i];g.dispose();return new T.Float32BufferAttribute(d,3);
  });
 }
 geo.computeBoundingSphere();
 const neutralPositions=continuous?original.attributes.position.array.slice():null;
 let upperExtension=0;
 function setUpperExtension(extension){
  if(!continuous||extension===upperExtension)return;
  upperExtension=extension;
  const originalPosition=original.attributes.position,position=geo.attributes.position;
  const weights=original.attributes.skinWeight;
  for(let i=0;i<originalPosition.count;i++){
   const at=i*3+1,travel=Math.min(1,Math.max(0,-neutralPositions[at]/.219));
   const offset=extension*(weights.getY(i)+weights.getZ(i)-travel);
   originalPosition.setY(i,neutralPositions[at]+offset);
   position.setY(i,neutralPositions[at]+offset);
  }
  originalPosition.needsUpdate=position.needsUpdate=true;
 }
 // Preserve original bind matrices for legacy bones; bind new bones at rest.
 skin.updateWorldMatrix(true,true);
 const oldSkeleton=skin.skeleton,newBones=digits.flatMap(d=>d.bones);
 // The live avatar is already translated/rotated in the world. New fingers
 // must share the original wrist's bind coordinate system, not today's world pose.
 const wristBind=oldSkeleton.boneInverses[2].clone().invert();
 const currentWristInverse=wrist.matrixWorld.clone().invert();
 const inverses=[...oldSkeleton.boneInverses.map(m=>m.clone()),...newBones.map(b=>wristBind.clone().multiply(currentWristInverse).multiply(b.matrixWorld).invert())];
 const bindMatrix=skin.bindMatrix.clone(),skeleton=new T.Skeleton([...baseBones,...newBones],inverses);
 // Keep the tone on the animated paw only. Use bind-space height so a
 // reoriented wrist still shades the same portion of the existing fur.
 let pawMaterial=null,furMaterial=null;
 function updatePawTone(enabled){
  if(!enabled){
   if(pawMaterial&&skin.material===pawMaterial)skin.material=furMaterial;
   return;
  }
  if(skin.material!==pawMaterial&&skin.material?.name!=='Usagi satin fur')return;
  if(!pawMaterial||skin.material!==pawMaterial&&skin.material!==furMaterial){
   pawMaterial?.dispose();
   furMaterial=skin.material;pawMaterial=furMaterial.clone();
   pawMaterial.onBeforeCompile=(shader,renderer)=>{
    furMaterial.onBeforeCompile.call(furMaterial,shader,renderer);
    shader.vertexShader='varying float usagiPawTone;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nusagiPawTone=smoothstep(.370,.468,-position.y);');
    shader.fragmentShader='varying float usagiPawTone;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(1.),vec3(.84,.79,.73),usagiPawTone);');
   };
   pawMaterial.customProgramCacheKey=()=> furMaterial.customProgramCacheKey()+':with-usagi-paw-tone-v1';
  }
  pawMaterial.color.copy(furMaterial.color);pawMaterial.roughness=furMaterial.roughness;
  skin.material=pawMaterial;
 }
 function attach(){for(const d of digits)if(d.bones[0].parent!==wrist)wrist.add(d.bones[0]);skin.bind(skeleton,bindMatrix);}
 function detach(){
  updatePawTone(false);
  if(skin.skeleton!==skeleton)return;
  setUpperExtension(0);reset();skin.bind(oldSkeleton,bindMatrix);
  for(const d of digits)d.bones[0].removeFromParent();
  skin.updateMatrixWorld(true);
 }
 function dispose(){detach();pawMaterial?.dispose();geo.dispose();skeleton.dispose();}
 attach();
 let active=false,amount=0;const current=Array.from({length:15},()=>new T.Quaternion());
 const cache={};
 function solve(d,goal,pole,depth=.012){
  const step=d.length/3,root=d.root.clone(),pts=[root.clone(),root.clone().add(new T.Vector3(pole*.025,-step*.8,depth)),root.clone().add(new T.Vector3(pole*.026,-step*1.7,depth*1.16)),root.clone().addScaledVector(down,d.length)];
  const delta=goal.clone().sub(root),dist=delta.length(),g=dist>d.length*.995?root.clone().addScaledVector(delta,d.length*.995/dist):goal.clone();
  for(let i=0;i<36;i++){
   pts[3].copy(g);for(let j=2;j>=0;j--)pts[j].sub(pts[j+1]).normalize().multiplyScalar(step).add(pts[j+1]);
   pts[0].copy(root);for(let j=1;j<=3;j++)pts[j].sub(pts[j-1]).normalize().multiplyScalar(step).add(pts[j-1]);
  }
  const out=[];let previous=new T.Quaternion();
  for(let i=0;i<3;i++){const q=new T.Quaternion().setFromUnitVectors(down,pts[i+1].clone().sub(pts[i]).normalize());out.push(previous.clone().invert().multiply(q));previous=q;}
  return out;
 }
 // Build the two ring arcs in the palm-facing plane. Opposing bend poles
 // separate the knuckles instead of collapsing both chains onto the same path.
 function ringArc(d,goal,other){
  const step=d.length/3,root=d.root.clone(),axis=goal.clone().sub(root).normalize();
  const pole=root.clone().sub(other);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
  const p=[root.clone(),root.clone().lerp(goal,1/3).addScaledVector(pole,step*.9),root.clone().lerp(goal,2/3).addScaledVector(pole,step*.9),goal.clone()];
  for(let k=0;k<100;k++){p[3].copy(goal);for(let j=2;j>=0;j--)p[j].sub(p[j+1]).normalize().multiplyScalar(step).add(p[j+1]);p[0].copy(root);for(let j=1;j<=3;j++)p[j].sub(p[j-1]).normalize().multiplyScalar(step).add(p[j-1]);}
  let prev=new T.Quaternion();return p.slice(0,3).map((v,i)=>{const q=new T.Quaternion().setFromUnitVectors(down,p[i+1].clone().sub(v).normalize()),local=prev.clone().invert().multiply(q);prev=q;return local;});
 }
 function pose(name){
  if(cache[name])return cache[name];if(!HAND_POSES.includes(name))name='neutral';
  const qs=digits.map((d,i)=>{
   const a=[side*.70,side*.20,0,-side*.16,-side*.36][i],q=new T.Quaternion().setFromUnitVectors(down,new T.Vector3(a,-1,i===0?.12:.05).normalize());
   if(name==='neutral')return [new T.Quaternion(),new T.Quaternion(),new T.Quaternion()];
   const curl=name==='point'&&i!==1||name==='cross'&&i!==1&&i!==2;
   const r=x=>new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),x);
   return curl?[q.multiply(r(-.55)),r(-1.05),r(-.85)]:[q,r(-.06),r(-.06)];
  });
  if(name==='ok'){
   const a=digits[0],b=digits[1],mid=a.root.clone().add(b.root).multiplyScalar(.5),axis=b.root.clone().sub(a.root).normalize();
   const outward=new T.Vector3(side,0,0);outward.addScaledVector(axis,-outward.dot(axis)).normalize();
   const goal=mid.clone().addScaledVector(outward,.040);
   qs[0]=ringArc(a,goal,b.root);qs[1]=ringArc(b,goal,a.root);
  }else if(name==='cross'){
   const a=digits[1],b=digits[2],mid=a.root.clone().add(b.root).multiplyScalar(.5);
   qs[1]=solve(a,mid.clone().add(new T.Vector3(-side*.022,-.052,.049)),side,.043);
   qs[2]=solve(b,mid.clone().add(new T.Vector3(side*.022,-.052,-.049)),-side,-.043);
  }
  return cache[name]={amount:name==='neutral'?0:1,quats:qs.flat()};
 }
 function render(value,qs){
  amount=sat(value);const enabled=amount>1e-5;
  if(enabled!==active||skin.geometry!==(enabled?geo:original)){active=enabled;skin.geometry=active?geo:original;skin.updateMorphTargets();}
  let k=0;for(const d of digits)for(const b of d.bones){current[k].copy(qs[k]);b.quaternion.identity().slerp(current[k++],smooth(amount/.60));}
  updateShape(amount);
 }
 function updateShape(value){
  if(continuous)updatePawTone(skin.geometry===geo&&value>1e-5);
  if(skin.geometry!==geo)return;
  if(!continuous){skin.morphTargetInfluences[0]=value;return;}
  for(const [i,digit] of digits.entries()){
   const curl=digit.bones.reduce((sum,b)=>sum+Math.abs(b.quaternion.x),0);
   const extension=smooth(value)*(1-.89*smooth(curl/.80));
   const volume=smooth(value/.65)*(1-.55*smooth(curl/.80));
   skin.morphTargetInfluences[i]=extension;
   skin.morphTargetInfluences[i+digits.length]=volume;
  }
 }
 function blend(from,to,t){const a=pose(from),b=pose(to),f=smooth(t);render(a.amount+(b.amount-a.amount)*f,a.quats.map((q,i)=>q.clone().slerp(b.quats[i],f)));}
 function advance(name,dt){const p=pose(name),f=1-Math.exp(-Math.max(0,Math.min(.1,dt))*20),value=amount+(p.amount-amount)*f;render(Math.abs(value-p.amount)<1e-4?p.amount:value,current.map((q,i)=>q.clone().slerp(p.quats[i],f)));}
 function applyJointPose(value,angles){
  if(!Array.isArray(angles)||angles.length!==15||angles.some(a=>!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)))throw Error('15 independent XYZ joint angles required');
  const clamp=x=>Math.max(-1.75,Math.min(1.75,x));
  render(value,angles.map(a=>new T.Quaternion().setFromEuler(new T.Euler(...a.map(clamp)))));
 }
 function applyJointQuaternions(value,quats){if(!Array.isArray(quats)||quats.length!==15||quats.some(q=>!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite)||Math.hypot(...q)<1e-8))throw Error('15 joint quaternions required');const id=new T.Quaternion();render(value,quats.map(q=>{const v=new T.Quaternion().fromArray(q).normalize();return id.clone().slerp(v,Math.min(1,1.9/Math.max(1e-8,id.angleTo(v))));}));}
 function reset(){const p=pose('neutral');render(0,p.quats);}
 function tipWorld(name){const d=digits.find(d=>d.name===name);skin.updateWorldMatrix(true,true);return d.bones[2].localToWorld(new T.Vector3(0,-d.length/3,0));}
 function inspectDigits(){skin.updateMatrixWorld(true);const a=digits[1],b=digits[2];const chain=d=>[d.bones[1].getWorldPosition(new T.Vector3()),d.bones[2].getWorldPosition(new T.Vector3()),tipWorld(d.name)];const x=chain(a),y=chain(b);let gap=Infinity;for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<=8;k++)for(let m=0;m<=8;m++)gap=Math.min(gap,x[i].clone().lerp(x[i+1],k/8).distanceTo(y[j].clone().lerp(y[j+1],m/8)));const aa=chain(digits[0]),bb=chain(digits[1]);const ringMidGap=aa[0].distanceTo(bb[0]);return {ringMidGap,okTipGap:tipWorld('thumb').distanceTo(tipWorld('index')),crossCenterlineGap:gap,indexTip:tipWorld('index').toArray(),middleTip:tipWorld('middle').toArray()};}
 reset();return {digits,blend,advance,applyJointPose,applyJointQuaternions,reset,tipWorld,inspectDigits,setUpperExtension,updateShape,attach,detach,dispose,get amount(){return amount;},get geometry(){return geo;}};
}

// FIRESTARTER and Arrest can use the same avatar. Reuse one finger set per
// native arm and remove its temporary binding when playback stops.
const liveHands=new WeakMap();
export function attachLiveUsagiHand(T,arm,side){
 const {skin}=arm;
 let saved=liveHands.get(skin);
 const rounded=skin.userData.roundedDigitTopology===true;
 if(saved?.original!==skin.geometry||saved?.rounded!==rounded){
  saved?.hand.dispose();
  const original=skin.geometry;
  saved={original,rounded,hand:createDynamicHand(T,arm,side,{continuous:true})};
  liveHands.set(skin,saved);
 }else saved.hand.attach();
 return saved.hand;
}
