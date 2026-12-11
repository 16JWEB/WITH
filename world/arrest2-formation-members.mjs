export function describeArrest2Clone(T,c,limbs,groundHeightAt){
 if(!c?.root?.visible||c.error)throw Error('분신 위치 또는 모델 준비 중');
 if(c.id!=='usagi'){
  const original=c.native?.mesh??c.copies.find(n=>n.isSkinnedMesh);
  if(!original)throw Error('분신 PMX 골격 없음');
  return {characterId:c.id,parent:c.root,original,groundHeightAt,prepare(){
   const props=[];c.root.traverse(n=>{if(n.name==='PMX fitted held accessory'){props.push([n,n.visible]);n.visible=false;}});
   return ()=>{for(const [n,v] of props)n.visible=v;};
  }};
 }
 const nodes=new Map(c.nodes.map((n,i)=>[n,c.copies[i]]));
 const parts=limbs.map(l=>({side:l.side,...Object.fromEntries(['arm','leg'].map(k=>{
  const p=l[k];return [k,{group:nodes.get(p.group),skin:nodes.get(p.skin),bones:p.bones.map(b=>nodes.get(b))}];
 }))}));
 if(parts.some(l=>[l.arm,l.leg].some(p=>!p.group||!p.skin||p.bones.some(b=>!b))))throw Error('분신 우사기 골격 없음');
 return {characterId:'usagi',parent:c.root,original:c.model,limbs:parts,groundHeightAt,prepare(){
  const states=[];
  function cleanup(){
   for(const s of states.reverse()){
    const {skin,wrist,children,skeleton,geometry,owned,bindMatrix,extraRoots,temporary}=s;
    try{
     const generated=skin.skeleton;
     for(const n of [...wrist.children])if(n.isBone&&!children.includes(n))n.removeFromParent();
     for(const n of extraRoots)wrist.add(n);
     skin.geometry=geometry;skin.bind(skeleton,bindMatrix);skin.updateMorphTargets();
     if(generated!==skeleton)generated.dispose();if(temporary!==generated)temporary?.dispose();
     for(const g of owned)if(g!==geometry)g.dispose();
    }catch(e){console.warn('Arrest2 clone hand cleanup',e);}
   }
   // The live driver caches hand geometry per mesh. Rebuild only these clone copies
   // before normal movement, never mutate the original player's skeleton/cache.
   c.arrest2NeedsRebuild=true;
  }
  cleanup.capture=()=>{for(const s of states)if(s.skin.geometry!==s.geometry)s.owned.add(s.skin.geometry);};
  try{
   for(const l of parts){
    const {skin,bones}=l.arm,wrist=bones[2],skeleton=skin.skeleton,geometry=skin.geometry;
    const children=[...wrist.children],extraRoots=children.filter(n=>n.isBone&&skeleton.bones.indexOf(n)>=3);
    const s={skin,wrist,children,skeleton,geometry,bindMatrix:skin.bindMatrix.clone(),extraRoots,temporary:null,owned:new Set()};states.push(s);
    for(const n of extraRoots)n.removeFromParent();
    const privateGeometry=geometry.clone();s.owned.add(privateGeometry);
    skin.geometry=privateGeometry;
    s.temporary=new T.Skeleton(bones,skeleton.boneInverses.slice(0,3).map(m=>m.clone()));
    skin.bind(s.temporary,s.bindMatrix);skin.updateMorphTargets();
   }
   return cleanup;
  }catch(e){cleanup();throw e;}
 }};
}
