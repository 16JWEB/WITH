// Independent visual effects. Never changes avatar pose, timing or formation.
export function createMagicEffects(T,{scene,compact=false}){
 const max=compact?5:8,particles=compact?12:24;
 const root=new T.Group();root.name='Magic effects pool';scene.add(root);
 const ringGeo=new T.RingGeometry(.82,.88,48),starGeo=new T.OctahedronGeometry(.065,0);
 const slots=Array.from({length:max},()=>{
  const group=new T.Group();group.visible=false;root.add(group);
  const mat=new T.MeshBasicMaterial({color:0xc6a0ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const ring=new T.Mesh(ringGeo,mat);ring.rotation.x=-Math.PI/2;ring.position.y=.045;group.add(ring);
  const inner=new T.Mesh(ringGeo,mat);inner.rotation.x=-Math.PI/2;inner.scale.setScalar(.72);inner.position.y=.05;group.add(inner);
  const stars=new T.InstancedMesh(starGeo,mat,particles);stars.frustumCulled=false;group.add(stars);
  return {group,mat,ring,inner,stars,age:Infinity,duration:1,kind:'summon'};
 });
 const dummy=new T.Object3D(),position=new T.Vector3();
 function play(kind,where){
  if(!where||![where.x,where.y,where.z].every(Number.isFinite))return false;
  const s=slots.find(v=>!v.group.visible)||slots.reduce((a,b)=>a.age>b.age?a:b);
  s.kind=kind;s.duration=kind==='summon'||kind==='dismiss'?1:.6;s.age=0;
  s.group.position.copy(where);s.group.visible=true;s.mat.opacity=0;
  s.mat.color.setHex(kind==='restore'||kind==='dismiss'?0xfff7ec:0xc6a0ff);return true;
 }
 function update(dt){for(const s of slots){if(!s.group.visible)continue;s.age+=Math.max(0,dt||0);const u=Math.min(1,s.age/s.duration);if(u>=1){s.group.visible=false;continue;}s.mat.opacity=Math.sin(Math.PI*u)*.9;
  const spread=.5+u*.95;s.ring.scale.setScalar(spread);s.inner.scale.setScalar(spread*.72);
  for(let i=0;i<particles;i++){const a=i*2.399963+u*4,r=(.38+.6*Math.sin(Math.PI*u))*(.75+.25*Math.sin(i*7));const dismiss=s.kind==='dismiss';dummy.position.set(Math.cos(a)*r*(dismiss?1+u:1),.12+(i/particles)*1.75+u*.65,Math.sin(a)*r*(dismiss?1+u:1));dummy.rotation.set(a,u*5,i);dummy.scale.setScalar((.55+.65*Math.sin(i+u*8)**2)*Math.sin(Math.PI*u));dummy.updateMatrix();s.stars.setMatrixAt(i,dummy.matrix);}s.stars.instanceMatrix.needsUpdate=true;
 }}
 function clear(){for(const s of slots)s.group.visible=false;}
 function dispose(){clear();scene.remove(root);for(const s of slots){s.mat.dispose();s.stars.dispose?.();}ringGeo.dispose();starGeo.dispose();}
 return {play,update,clear,dispose,at(kind,object){if(!object)return false;object.getWorldPosition(position);return play(kind,position);}};
}
