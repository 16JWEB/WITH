// Load the externally prepared Python-authored costume asset. No mesh sculpting here.
// Bind the authored sleeves and shoe covers to the existing Usagi skeletons.
export const DINO_ITEM=Object.freeze({id:'usagi-dino-original',slot:'costume',name:'아기 공룡 전신옷',shortName:'아기 공룡',icon:'🦕',description:'포근한 민트색 아기 공룡 후드와 통통한 꼬리. 우사기 전용.'});
const staticNames=['Mint_Tailored_OnePiece','Soft_Face_Opening_Binding','Cream_Plush_Scalloped_Crown','Plush_Dino_Snout','L_Bead_Eye','L_Stitched_Cheek','R_Bead_Eye','R_Stitched_Cheek','Mint_Dino_Tail'];
const fits={'L_Sleeve':'L arm skin','R_Sleeve':'R arm skin','L_Foot_Cover':'L leg skin','R_Foot_Cover':'R leg skin'};
const hiddenNames=['Ear L','Ear R','Tail'];
const savedVisibility=new WeakMap(),runtimeBindings=new WeakMap();
export async function loadDinoAsset(){
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const gltf=await new GLTFLoader().loadAsync(new URL('./assets/usagi-dino-original.glb?v=1',import.meta.url).href);
 const items=new Map();gltf.scene.traverse(n=>{if(n.isMesh)items.set(n.name,n);});
 for(const name of [...staticNames,...Object.keys(fits)])if(!items.get(name)?.geometry)throw Error('Missing authored costume part '+name);
 for(const name of Object.keys(fits)){const m=items.get(name);if(!m.geometry.getAttribute('skinIndex')||!m.geometry.getAttribute('skinWeight'))throw Error('Missing authored limb weights '+name);}
 return items;
}
export function createDinoCostume(T,model,asset){
 const root=new T.Group();root.name='Usagi Original Dino Outfit';root.userData.danceAttachment='costume';root.userData.dinoCostume=true;runtimeBindings.set(root,[]);
 const material=m=>Array.isArray(m)?m.map(x=>x.clone()):m.clone();
 try{
  for(const name of staticNames){
   const source=asset.get(name),mesh=new T.Mesh(source.geometry.clone(),material(source.material));mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=false;root.add(mesh);
  }
  for(const [name,sourceName] of Object.entries(fits)){
   const original=model.getObjectByName(sourceName),authored=asset.get(name);
   if(!original?.isSkinnedMesh||original.skeleton.bones.length!==3)throw Error('Missing original Usagi limb '+sourceName);
   const mesh=new T.SkinnedMesh(authored.geometry.clone(),material(authored.material));mesh.name=name;
   mesh.position.copy(original.parent.position);mesh.quaternion.copy(original.parent.quaternion);mesh.scale.copy(original.parent.scale);
   mesh.bind(original.skeleton,original.bindMatrix);mesh.bindMode=original.bindMode;mesh.frustumCulled=false;mesh.castShadow=false;mesh.receiveShadow=false;root.add(mesh);
   runtimeBindings.get(root).push({mesh,original});
  }
  model.add(root);root.visible=false;return root;
 }catch(error){root.traverse(n=>{if(n.geometry)n.geometry.dispose();if(n.material)for(const m of Array.isArray(n.material)?n.material:[n.material])m.dispose();});throw error;}
}
export function syncDinoCostume(model,root,active){
 if(!model)return;
 active=!!root&&!!active;
 if(root)root.visible=active;
 if(active){
  let before=savedVisibility.get(model);
  if(!before){before=new Map();for(const name of hiddenNames){const n=model.getObjectByName(name);if(n)before.set(n,n.visible);}savedVisibility.set(model,before);}
  for(const n of before.keys())n.visible=false;
  for(const {mesh,original} of runtimeBindings.get(root)??[]){mesh.position.copy(original.parent.position);mesh.quaternion.copy(original.parent.quaternion);mesh.scale.copy(original.parent.scale);}
 }else{
  const before=savedVisibility.get(model);if(before){for(const [n,v] of before)n.visible=v;savedVisibility.delete(model);}
 }
}
