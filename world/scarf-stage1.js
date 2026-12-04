// WITH scarf redevelopment — stage 1, admin-only caller; no UV, tails or animation.
export function scarfStage1Data(bodySurface,compact=false){
 const segments=compact?64:96,section=24,positions=[],indices=[];
 const tau=Math.PI*2,pow=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
 // Sculpted outside stays independent of the character's expanding chin.
 // Only the hidden inner wall conforms to the actual torso for a contact fit.
 for(let i=0;i<segments;i++){
  const a=i/segments*tau,sa=Math.sin(a),ca=Math.cos(a);
  for(let j=0;j<section;j++){
   const t=j/section*tau,v=pow(Math.sin(t),.48),q=pow(Math.cos(t),.48);
   const y=.632+.073*v-.006*ca;
   const b=bodySurface(y,a),rad=Math.hypot(b[0],b[2]);
   const inner=[b[0]*(1-.004/rad),b[2]*(1-.004/rad)];
   const outer=[(.702+.009*v)*sa,(.642+.009*v)*ca];
   const u=(1+q)*.5;
   positions.push(inner[0]+(outer[0]-inner[0])*u,y,inner[1]+(outer[1]-inner[1])*u);
  }
 }
 for(let i=0;i<segments;i++)for(let j=0;j<section;j++){
  const a=i*section+j,b=((i+1)%segments)*section+j,c=i*section+(j+1)%section,d=((i+1)%segments)*section+(j+1)%section;
  indices.push(a,b,c,b,d,c);
 }
 return {positions,indices,segments,section};
}
export function buildScarfStage1(T,bodySurface,compact){
 const d=scarfStage1Data(bodySurface,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0}));mesh.name='Stage 1 — independent plain fabric wrap';mesh.castShadow=false;mesh.receiveShadow=false;
 const group=new T.Group();group.name='Avatar · scarf shape test stage 1';group.add(mesh);return group;
}
