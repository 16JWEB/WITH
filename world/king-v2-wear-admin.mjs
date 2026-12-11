function attachNativeFashion(T,outfit,rig,metadata,royal){
 const slots=['HAT','ROBE','BELT','TROUSERS','L_SLEEVE','R_SLEEVE','L_BOOT','R_BOOT','FAN'];
 const byId={};
 outfit.traverse(o=>{if(o.userData.outfit_node) byId[o.userData.outfit_node]=o;});
 const nodes=Object.fromEntries(slots.map(name=>[name,byId[name]]));
 if(slots.some(name=>!nodes[name]) || metadata.appearanceMode!==9) throw Error('Wrong outfit or native body profile');
 const sourceBone=(name,side)=>metadata.parts.find(p=>p.name===name&&Math.sign(p.matrix[12])===side);
 const bone=(kind,name,side)=>rig.getObjectByName((side<0?'L':'R')+' '+kind)?.getObjectByName(name);
 const inverse=(name,side)=>new T.Matrix4().fromArray(sourceBone(name,side).matrix).invert();
 const attached=[];
 for(const side of [-1,1]){
  for(const name of ['Shoulder','Elbow','Wrist'])if(!bone('arm',name,side)||!sourceBone(name,side))throw Error('Missing native arm '+name);
  if(!bone('leg','Ankle',side)||!sourceBone('Ankle',side)||!byId[(side<0?'L':'R')+'_TROUSER'])throw Error('Missing native leg');
 }
 if(nodes.FAN.children.filter(o=>Number.isFinite(o.userData.open_angle)).length!==16)throw Error('Missing articulated fan pleats');
 function rigid(node,target=rig,neutral=null){
  if(neutral) node.applyMatrix4(neutral);
  target.add(node);
  attached.push(node);
 }
 rig.updateWorldMatrix(true,true);
 outfit.updateMatrixWorld(true,true);
 for(const key of ['HAT','ROBE','BELT']) rigid(nodes[key]);

 for(const side of [-1,1]){
  const letter=side<0?'L':'R';
  const ankle=bone('leg','Ankle',side);
  rigid(nodes[letter+'_BOOT'],ankle,inverse('Ankle',side));
  const trouser=byId[letter+'_TROUSER'];
  rigid(trouser,ankle,inverse('Ankle',side));

  const sleeve=nodes[letter+'_SLEEVE'];
  const root=new T.Group();
  root.name=letter+' sleeve · shoulder and elbow weighted';
  rigid(root);
  const names=['Shoulder','Elbow'];
  const bones=names.map(name=>bone('arm',name,side));
  const shoulder=new T.Vector3().fromArray(sourceBone('Shoulder',side).matrix,12);
  const elbow=new T.Vector3().fromArray(sourceBone('Elbow',side).matrix,12);
  const axis=elbow.clone().sub(shoulder);
  const rigBind=rig.matrixWorld.clone();
  const invBind=rigBind.clone().invert();
  const skeleton=new T.Skeleton(bones,names.map(name=>inverse(name,side).multiply(invBind)));
  const temp=new T.Vector3();
  sleeve.traverse(src=>{
   if(!src.isMesh) return;
   const geometry=src.geometry.clone().applyMatrix4(src.matrixWorld);
   const pos=geometry.getAttribute('position');
   const indices=new Uint16Array(4*pos.count);
   const weights=new Float32Array(4*pos.count);
   for(let i=0;i<pos.count;i++){
    temp.fromBufferAttribute(pos,i).sub(shoulder);
    const u=T.MathUtils.smoothstep(temp.dot(axis)/axis.lengthSq(),.66,1.38);
    indices[4*i+1]=1;
    weights[4*i]=1-u;
    weights[4*i+1]=u;
   }
   geometry.setAttribute('skinIndex',new T.BufferAttribute(indices,4));
   geometry.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
   const skin=new T.SkinnedMesh(geometry,src.material);
   skin.frustumCulled=false;
   skin.castShadow=true;
   skin.receiveShadow=true;
   root.add(skin);
   skin.bind(skeleton,rigBind);
  });
 }

 // Reuse the game's Royal idle state machine and native IK. Only swap in the authored mesh.
 const control=royal.createRoyalItem(T,'royal-fan',rig,null,true);
 const old=control.userData.fan.root;
 const fan=nodes.FAN;
 fan.position.set(0,0,0);
 fan.scale.setScalar(.82);
 fan.quaternion.copy(old.quaternion);
 control.remove(old);
 releaseObjects([old]);
 control.add(fan);
 control.position.fromArray(control.userData.nativeGripCenter)
   .sub(new T.Vector3(0,-.044,0).multiplyScalar(.82).applyQuaternion(fan.quaternion));
 attached.push(control);
 const leaves=fan.children.filter(o=>Number.isFinite(o.userData.open_angle))
                  .map(o=>[o,o.quaternion.clone()]);
 const cord=byId['Red tassel suspension'];
 const hanging=new T.Vector3(0,-1,0);
 const target=new T.Quaternion();
 const ref=new T.Vector3(0,-1,0);
 const inv=new T.Quaternion();
 const driver={
  root:fan,
  setOpen(open){
   for(const [node,opening] of leaves){
    // Fold each pleat around its own shaft while the relative stack offsets stay distinct.
    node.quaternion.identity().slerp(opening,.05+.95*T.MathUtils.clamp(open,0,1));
   }
  },
  stepTassel(dt){
   if(!cord) return;
   inv.copy(fan.getWorldQuaternion(inv)).invert();
   target.setFromUnitVectors(ref,hanging.clone().applyQuaternion(inv));
   cord.quaternion.slerp(target,1-Math.exp(-11*dt));
  }
 };
 if(leaves.length!==16) throw Error('Missing articulated fan pleats');
 control.userData.fan=driver;
 driver.setOpen(0);
 control.visible=false;
 return {
  control,
  tick(dt,eligible){
   control.visible=true;
   royal.stepRoyalItem(T,control,dt,eligible,rig);
  },
  detach(){
   royal.resetRoyalShoulders(rig);
   releaseObjects([outfit,...attached]);
   for(const node of attached) node.removeFromParent();
  }
 };
}

function releaseObjects(roots){
 const geometry=new Set(), materials=new Set(), textures=new Set();
 for(const root of roots)root.traverse(node=>{
  if(node.geometry)geometry.add(node.geometry);
  for(const mat of [node.material].flat())if(mat)materials.add(mat);
 });
 for(const mat of materials){
  for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);
  mat.dispose();
 }
 for(const tex of textures)tex.dispose();
 for(const item of geometry)item.dispose();
}

export async function loadKingV2Wear(T,rig,royal,canWear){
 if(!canWear())return null;
 const assets=new URL('./king-v2-assets/',import.meta.url);
 const [{GLTFLoader},response]=await Promise.all([
  import('three/addons/loaders/GLTFLoader.js'),
  fetch(new URL('native-bind.json',assets))
 ]);
 if(!response.ok)throw Error('King V2 binding unavailable');
 const metadata=await response.json();
 if(!canWear())return null;
 const {scene:outfit}=await new GLTFLoader().loadAsync(new URL('outfit.glb?v=2',assets).href);
 if(!canWear()){releaseObjects([outfit]);return null;}
 const existing=new Set();rig.traverse(o=>existing.add(o));
 try{return attachNativeFashion(T,outfit,rig,metadata,royal);}
 catch(error){const added=[];rig.traverse(o=>{if(!existing.has(o)&&existing.has(o.parent))added.push(o);});releaseObjects([outfit,...added]);for(const node of added)node.removeFromParent();royal.resetRoyalShoulders(rig);throw error;}
}
