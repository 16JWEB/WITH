// Gamst Usagi accessories: fitted to the native body and wrist; no character mesh edits.
export const GAMST_ITEMS=Object.freeze([
 Object.freeze({id:'gamst-goggles',slot:'face',name:'감스트 물안경',shortName:'물안경',icon:'🥽',description:'입체 하늘색 테두리와 회청색 반투명 렌즈, 작은 중앙 코 연결부와 밀착 고무띠. 1,000 위드코인.'}),
 Object.freeze({id:'gamst-watergun',slot:'hands',name:'감스트 물총',shortName:'물총',icon:'💦',description:'노랑·하늘색 장난감 물총. 손목에 밀착되는 착용형 액세서리.'})
]);
const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createGamstItem(T,id,model,sample,compact=false,refined=true){
 const root=new T.Group();root.name='Avatar · '+id;root.userData.danceAttachment=id==='gamst-goggles'?'face':'hands';
 const mat=(color,roughness=.64)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const blue=mat(0x299fc2,.76),edge=mat(0x2188a9,.8),yellow=mat(0xffdc83,.7),red=mat(0xe95339),orange=mat(0xf68b39);
 const mesh=(geo,material,parent=root)=>{const m=new T.Mesh(geo,material);m.castShadow=false;m.receiveShadow=false;parent.add(m);return m;};
 const n=compact?32:56,k=compact?8:12;
 if(id==='gamst-goggles'){
  // A thin sewn accessory with independently projecting clear swimming-goggle lenses.
  // Preserve the V8 silhouette; do not return to circular tube cross-sections.
  const cy=refined?1.405:1.425,cx=refined?.283:.304,rx=.225,ry=.163;
  const cloth=new T.Color(0x49afd0),dark=new T.Color(0x3694b0),light=new T.Color(0x68bed6);
  const fabric=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const textile=(a,w)=>cloth.clone().lerp(dark,.07+.04*Math.sin(a*21+w*90)).lerp(light,.05+.04*Math.cos(a*29-w*80));
  // Small radial offsets are in model units. The thin rim has a maximum lift of .024.
  const project=(y,a,lift)=>{const p=sample(y,a);return [p[0]+lift*Math.sin(a),p[1],p[2]+lift*Math.cos(a)];};
  const front=(x,y,lift)=>{const radius=Math.max(.001,Math.abs(sample(y,Math.PI/2)[0]));return project(y,Math.asin(clamp(x/radius,-.998,.998)),lift);};
  const outline=(center,a,w=0)=>{const f=v=>Math.sign(v)*Math.pow(Math.abs(v),.91);return [center+(rx+w)*f(Math.cos(a)),cy+(ry+w)*f(Math.sin(a))];};
  const segments=compact?64:96,rows=compact?5:8;
  function sheet(label,pos,indices,colors,material=fabric){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(indices);
   if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
   const m=mesh(g,material);m.name=label;return m;
  }
  const grid=(label,nu,nv,point,tint,material=fabric)=>{
   const p=[],idx=[],colors=[];
   for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
    const u=i/nu,v=j/nv;p.push(...point(u,v));const col=tint(u,v);colors.push(col.r,col.g,col.b);
    if(i<nu&&j<nv){const q=i*(nv+1)+j;idx.push(q,q+1,q+nv+1,q+1,q+nv+2,q+nv+1);}
   }
   return sheet(label,p,idx,colors,material);
  };
  // Each piece has a shallow front surface and a real side wall. The band
  // stays flexible around the head and does not look like a rigid temple arm.
  const edgeTint=(u,v)=>textile(u*tau,v*.06).lerp(dark,.28);
  const a0=Math.asin(clamp((cx+rx-.008)/Math.abs(sample(cy,Math.PI/2)[0]),0,.98));
  // Closed, rounded rectangular silicone band: retain the original .083 width
  // and conform to the scalp at every sample. V14 reduces radial thickness by 40%.
  const strapSections=compact?16:24,strapPos=[],strapIdx=[],strapColors=[];
  const strapMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:0});
  const rubberBase=new T.Color(0x49afd0),rubberEdge=new T.Color(0x3694b0);
  const rounded=x=>Math.sign(x)*Math.pow(Math.abs(x),.50);
  const strapPoint=(u,theta)=>project(cy+.0415*rounded(Math.sin(theta)),a0+(tau-2*a0)*u,.015+.009*rounded(Math.cos(theta)));
  for(let i=0;i<=segments;i++){
   const u=i/segments;
   for(let j=0;j<strapSections;j++){
    const theta=j/strapSections*tau;
    strapPos.push(...strapPoint(u,theta));
    const tint=rubberBase.clone().lerp(rubberEdge,.10+.16*Math.abs(Math.sin(theta))+.10*Math.max(0,-Math.cos(theta)));
    strapColors.push(tint.r,tint.g,tint.b);
    if(i<segments){const q=i*strapSections+j,r=i*strapSections+(j+1)%strapSections;strapIdx.push(q,q+strapSections,r,r,q+strapSections,r+strapSections);}
   }
  }
  // Seal both ends at the existing frame connection; no exposed hollow edges.
  for(const end of [0,1]){
   const center=strapPos.length/3,ring=end*segments*strapSections;
   strapPos.push(...project(cy,a0+(tau-2*a0)*end,.015));
   strapColors.push(rubberBase.r,rubberBase.g,rubberBase.b);
   for(let j=0;j<strapSections;j++){
    const q=ring+j,r=ring+(j+1)%strapSections;
    if(end===0)strapIdx.push(center,q,r);else strapIdx.push(center,r,q);
   }
  }
  sheet('Volumetric rounded silicone head strap',strapPos,strapIdx,strapColors,strapMaterial);
  // A tiny raised cyan bridge only between the two eyepieces.
  const bridgeWidth=2*(cx-(rx+.042)+.018),bridgePoint=(u,v,lift)=>{const x=(u-.5)*bridgeWidth,y=cy+.006*Math.sin(Math.PI*u)+(v-.5)*.027;return front(x,y,lift);};
  grid('Small raised cyan central nose bridge',24,5,(u,v)=>bridgePoint(u,v,.034+.005*Math.sin(Math.PI*v)),(u,v)=>textile(u*tau,v*.030));
  for(const side of [0,1])grid('Central bridge edge '+side,24,3,(u,v)=>bridgePoint(u,side,.012+.022*v),edgeTint);
  for(const side of [-1,1]){
   const center=side*cx;
   // V14: widen the rim outward 20% and raise its wall thickness 20%; keep lens aperture fixed.
   const rimPoint=(u,v,lift)=>{const [x,y]=outline(center,u*tau,-.030+.072*v);return front(x,y,lift);};
   const rimLift=v=>.0276+.006*Math.min(1,v*5,(1-v)*5);
   grid('Thin sewn eyepiece',segments,rows,(u,v)=>rimPoint(u,v,rimLift(v)),(u,v)=>textile(u*tau,v*.072).lerp(dark,.11*(1-Math.min(1,v*5,(1-v)*5))));
   for(const edge of [0,1])grid('Eyepiece sidewall '+edge,segments,2,(u,v)=>rimPoint(u,edge,.012+.0156*v),edgeTint);
   // Flat stitch markings, not raised thread geometry.
   const stitchColor=new T.Color(0x398fa9),p=[],idx=[],colors=[],count=compact?32:48;
   for(let i=0;i<count;i++){
    const q=p.length/3,a=i/count*tau;
    for(const [da,dw] of [[-.023,-.0015],[.023,-.0015],[.023,.0015],[-.023,.0015]]){
     const [x,y]=outline(center,a+da,-.0168+dw);p.push(...front(x,y,rimLift((.030-.0168+dw)/.072)+.001));colors.push(stitchColor.r,stitchColor.g,stitchColor.b);
    }
    idx.push(q,q+1,q+2,q,q+2,q+3);
   }
   sheet('Printed stitch detail',p,idx,colors);
   // Independent molded lens: a raised edge, shallow domed optical face and clear sidewall.
   // Keep the fabric frame dimensions and the native eye/crease positions unchanged.
   const lensEdge=.046,lensCrown=.026;
   const lensLift=t=>lensEdge+lensCrown*(1-t*t);
   const middle=new T.Color(0x9ccbd0),outer=new T.Color(0x679fa9);
   const lp=front(center,cy,lensLift(0)),li=[],lc=[middle.r,middle.g,middle.b],rings=compact?8:12;
   for(let j=1;j<=rings;j++)for(let i=0;i<segments;i++){
    const t=j/rings,a=i/segments*tau,[ox,oy]=outline(center,a,-.029);
    lp.push(...front(center+(ox-center)*t,cy+(oy-cy)*t,lensLift(t)));
    const color=middle.clone().lerp(outer,Math.pow(t,3)*.75);lc.push(color.r,color.g,color.b);
    const q=1+(j-1)*segments+i,next=1+(j-1)*segments+(i+1)%segments;
    if(j===1)li.push(0,q,next);else li.push(q-segments,q,next,q-segments,next,next-segments);
   }
   const lens=sheet('Raised molded blue-gray optical lens',lp,li,lc,new T.MeshPhysicalMaterial({vertexColors:true,transparent:true,opacity:.38,roughness:.21,metalness:0,clearcoat:.65,clearcoatRoughness:.17,ior:1.46,toneMapped:false,depthWrite:false,depthTest:true,side:T.FrontSide}));lens.renderOrder=4;
   // A short clear blue wall connects the optical face to its textile seat.
   const wall=grid('Clear lens mounting wall',segments,3,(u,v)=>{const [x,y]=outline(center,u*tau,-.029);return front(x,y,.023+(lensEdge-.023)*v);},(u,v)=>outer.clone().lerp(middle,v*.55),new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.48,toneMapped:false,depthWrite:false,depthTest:true,side:T.DoubleSide}));wall.renderOrder=3;
   // Pressure shading must read as squeezed fabric around the eye rather
   // than isolated black tattoos. Blend a broad contact shadow into two
   // tapered eyelid folds, preserving the original animated eye texture.
   const foldMat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:1,toneMapped:false,depthWrite:false,depthTest:true,side:T.DoubleSide});
   const foldInk=new T.Color(0x55443a),shadowInk=new T.Color(0x796653);
   function pressurePatch(name,nu,nv,point,alpha,color,order){
    const p=[],idx=[],rgba=[];
    for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
     const u=i/nu,v=j/nv;p.push(...point(u,v));rgba.push(color.r,color.g,color.b,alpha(u,v));
     if(i<nu&&j<nv){const q=i*(nv+1)+j;idx.push(q,q+1,q+nv+1,q+1,q+nv+2,q+nv+1);}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));geo.setIndex(idx);geo.computeVertexNormals();
    const patch=mesh(geo,foldMat);patch.name=name;patch.renderOrder=order;
   }
   // Broad, feathered crescent inside the outer seal; no hard outline.
   pressurePatch('Soft outer seal contact shadow '+side,40,8,(u,v)=>{
    const a=(u-.5)*1.65,w=-.067+.035*v;
    return front(center+side*(rx+w)*Math.cos(a),cy+(ry+w)*Math.sin(a),.008);
   },(u,v)=>.30*Math.pow(Math.sin(Math.PI*u),.8)*Math.sin(Math.PI*v),shadowInk,1);
   // Two curved folds radiate from the outer eyelid toward the compressed
   // cheek. The proximal ends meet the natural pupil/eye boundary visually.
   const eyeScale=refined?1:1.10;
   const folds=[
    [[.092,.040],[.124,.052],[.164,.068],.013],
    [[.094,-.037],[.132,-.045],[.164,-.061],.014]
   ];
   for(const [i,[p0,p1,p2,width]] of folds.entries()){
    pressurePatch('Soft tapered eye pressure fold '+side+' '+i,24,8,(u,v)=>{
     const t=1-u,x=t*t*p0[0]+2*t*u*p1[0]+u*u*p2[0],y=t*t*p0[1]+2*t*u*p1[1]+u*u*p2[1];
     const dx=2*t*(p1[0]-p0[0])+2*u*(p2[0]-p1[0]),dy=2*t*(p1[1]-p0[1])+2*u*(p2[1]-p1[1]),len=Math.hypot(dx,dy)||1;
     const w=(2*v-1)*width*(.45+.55*Math.sin(Math.PI*u));
     return front(center+side*(x*eyeScale-dy/len*w),cy+y+dx/len*w,.009);
    },(u,v)=>.76*Math.pow(Math.sin(Math.PI*u),.65)*Math.pow(Math.sin(Math.PI*v),2),foldInk,2);
   }

  }
  model.add(root);
 }else if(id==='gamst-watergun'){
  // The reference's toy is held at the character's right paw (viewer left).
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');
  if(!wrist)throw new Error('Gamst watergun: wrist missing');
  // Wrist-relative toy: outward muzzle follows the paw, with a 56-degree downward tilt at rest.
  // The grip origin is in wrist space, so the gun follows the hand during motion.
  const toy=new T.Group();toy.name='Wrist fitted reference watergun';root.add(toy);
  // Restore V16 neutral horizontal orientation, then lower the outward (-X) muzzle by 56 degrees.
  // This is a fixed wrist-local offset, so the gun still inherits live arm and wrist motion.
  const neutralShoulder=new T.Quaternion().setFromEuler(new T.Euler(0,0,-22*Math.PI/180,'ZXY'));
  const neutralElbow=new T.Quaternion().setFromEuler(new T.Euler(-8*Math.PI/180,0,0));
  const downward=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),56*Math.PI/180);
  toy.quaternion.copy(neutralShoulder.multiply(neutralElbow)).invert().multiply(downward);
  const toyScale=1.18*.85;toy.scale.setScalar(toyScale);
  // With the muzzle pointed down, lower the entire accessory, including the grip.
  // The distal paw is .112 units long below the wrist. Seat the grip near its
  // lower rounded end, retaining an overlap between the handle and the paw.
  const pawContact=new T.Vector3(-.036,-.072,.048);
  const handleCenter=new T.Vector3(.015,-.020,0);
  toy.position.copy(pawContact).sub(handleCenter.multiplyScalar(toyScale).applyQuaternion(toy.quaternion));
  const ball=(x,y,z,sx,sy,sz,m)=>{const a=mesh(new T.SphereGeometry(1,compact?16:24,compact?10:16),m,toy);a.position.set(x,y,z);a.scale.set(sx,sy,sz);return a;};
  const cylinder=(x,y,z,r1,r2,h,m)=>{const a=mesh(new T.CylinderGeometry(r1,r2,h,compact?12:20),m,toy);a.position.set(x,y,z);return a;};
  const tankX=-.125,tankY=.145,rx=.192,ry=.112,rz=.100;
  const reservoir=ball(tankX,tankY,0,rx,ry,rz,yellow);reservoir.name='Rounded yellow horizontal reservoir';
  // Two fitted blue bands: one at the muzzle neck and one across the tank equator.
  const stripePos=[],stripeIdx=[],segments=compact?24:40;
  for(let j=0;j<=4;j++){
   const theta=-.18+.36*j/4;
   for(let i=0;i<=segments;i++){
    const a=i/segments*tau;
    stripePos.push(tankX+(rx+.004)*Math.cos(a)*Math.cos(theta),tankY+(ry+.004)*Math.sin(theta),(rz+.004)*Math.sin(a)*Math.cos(theta));
    if(j<4&&i<segments){const q=j*(segments+1)+i;stripeIdx.push(q,q+1,q+segments+1,q+1,q+segments+2,q+segments+1);}
   }
  }
  const stripeGeo=new T.BufferGeometry();stripeGeo.setAttribute('position',new T.Float32BufferAttribute(stripePos,3));stripeGeo.setIndex(stripeIdx);stripeGeo.computeVertexNormals();const stripeMat=blue.clone();stripeMat.side=T.DoubleSide;mesh(stripeGeo,stripeMat,toy).name='Sky blue tank belt';
  const neck=ball(-.265,tankY,0,.057,.097,.088,blue);neck.name='Blue muzzle neck';
  const barrel=cylinder(-.304,tankY,0,.057,.062,.075,yellow);barrel.rotation.z=Math.PI/2;
  const tip=cylinder(-.351,tankY,0,.034,.040,.038,orange);tip.rotation.z=Math.PI/2;tip.name='Outward orange nozzle following paw angle';
  const muzzle=cylinder(-.368,tankY,0,.017,.017,.008,edge);muzzle.rotation.z=Math.PI/2;
  // Rounded upper grip neck overlaps both the handle and tank, avoiding a detached appearance.
  ball(-.018,.088,0,.065,.065,.056,blue).name='Integrated handle-to-tank joint';
  const grip=cylinder(.015,-.020,0,.048,.050,.165,blue);grip.rotation.z=.22;grip.name='Paw-held grip';
  ball(.033,-.096,0,.050,.032,.049,blue);
  ball(-.002,.064,0,.050,.041,.049,blue);
  const trigger=ball(-.045,.049,.010,.030,.040,.027,red);trigger.name='Red trigger beside grip';
  // Store the grip pose in wrist-local space; the native arm skin is deformed
  // by syncGamstGrip, never by adding extra hand meshes to the accessory.
  root.userData.nativeGripCenter=pawContact.toArray();
  root.userData.nativeGripRadius=.050*toyScale;
  root.userData.nativeGripAxis=new T.Vector3(0,1,0).applyAxisAngle(new T.Vector3(0,0,1),.22).applyQuaternion(toy.quaternion).normalize().toArray();
  wrist.add(root);
 }else throw new Error('Unknown Gamst accessory');
 return root;
}

// Per-character cache: the original continuous arm geometry is never mutated.
// The gun's grip pose is a rest-space curl of the original distal arm vertices.
const gripStates=new WeakMap();
export function syncGamstGrip(T,model,accessory,baseGeometry){
 const skin=model?.getObjectByName('L arm skin');
 if(!skin?.isSkinnedMesh)return;
 let state=gripStates.get(skin);
 const active=!!(accessory?.visible&&accessory.userData.nativeGripCenter&&accessory.userData.nativeGripAxis);
 const base=baseGeometry||(state&&skin.geometry===state.curled?state.base:skin.geometry);
 if(!active){
  if(state){if(skin.geometry===state.curled)skin.geometry=base;state.curled.dispose();gripStates.delete(skin);skin.boundingBox=null;skin.boundingSphere=null;}
  return;
 }
 const key=accessory.userData.nativeGripCenter.concat(accessory.userData.nativeGripAxis,accessory.userData.nativeGripRadius||.059).join(',');
 if(state&&state.base===base&&state.key===key){skin.geometry=state.curled;return;}
 if(state){if(skin.geometry===state.curled)skin.geometry=base;state.curled.dispose();}
 const geo=base.clone(),p=geo.getAttribute('position');
 const center=new T.Vector3().fromArray(accessory.userData.nativeGripCenter);
 const axis=new T.Vector3().fromArray(accessory.userData.nativeGripAxis).normalize();
 // Arm bind-space wrist is at y=-.388 (native three-bone rig).
 const wristY=-.388;
 const radial=center.clone().negate().addScaledVector(axis,center.dot(axis)).normalize();
 const tangent=new T.Vector3(0,0,1).addScaledVector(axis,-axis.z).addScaledVector(radial,-radial.z).normalize();
 const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
 // V24: opposed mitten grip. Sculpt a small front-facing thumb region
 // and a broad four-finger region toward the back of the same continuous skin.
 // There are no independent fingers, detached hand meshes or new materials.
 const handleRadius=accessory.userData.nativeGripRadius||.059;
 const radius=handleRadius+.030; // fit the existing paw to the scaled grip
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j),depth=-y;
  if(depth<=.355)continue;
  const u=clamp((depth-.375)/.125,0,1),w=smooth(.355,.431,depth);
  const ringR=Math.hypot(x,z);
  // The front portion of the original radial ring forms a smaller thumb.
  // Taper its root and end into the original skin; the remainder is one broad mitten.
  const front=ringR>1e-6?z/ringR:0;
  const thumb=smooth(.03,.78,front)*smooth(.06,.30,u)*(1-smooth(.76,.99,u));
  const mainTheta=-2.58*u;
  const thumbTheta=1.92*smooth(.06,.70,u);
  const theta=mainTheta+(thumbTheta-mainTheta)*thumb;
  const outward=radial.clone().multiplyScalar(Math.cos(theta)).addScaledVector(tangent,Math.sin(theta));
  // Keep the thumb compact, and give the four-finger side a wide rounded profile.
  const axial=-x*(.80-.30*thumb)+.016*thumb*Math.sin(Math.PI*u);
  const thickness=z*.27*(1-.35*thumb);
  const minR=handleRadius+.007;
  const r=Math.max(minR,radius+thickness-.004*thumb);
  const c=center.clone().addScaledVector(outward,r).addScaledVector(axis,axial);
  // A shallow crease at the transition makes the two regions distinct
  // without cutting the surface or separating the wrist connection.
  const crease=Math.sin(Math.PI*thumb)**2*.008*Math.sin(Math.PI*u);
  c.addScaledVector(outward,-Math.min(crease,r-minR));
  c.y+=wristY;
  p.setXYZ(j,x+(c.x-x)*w,y+(c.y-y)*w,z+(c.z-z)*w);
 }
 p.needsUpdate=true;geo.computeVertexNormals();
 // The native arm has duplicated radial seam vertices. Re-average normals.
 const n=geo.getAttribute('normal'),v=new T.Vector3(),q=new T.Vector3();
 if(p.count===777)for(let i=0;i<31;i++){const a=1+i*25,b=a+24;v.fromBufferAttribute(n,a);q.fromBufferAttribute(n,b);v.add(q).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z);}
 n.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();
 skin.geometry=geo;skin.boundingBox=null;skin.boundingSphere=null;
 gripStates.set(skin,{base,curled:geo,key});
}
