// Stage 2: admin comparison; stage 1 base supplied by caller.
export function scarfStage2Data(bodySurface,compact=false){
 const rows=compact?64:96,section=24,positions=[],indices=[],tau=Math.PI*2;
 const signed=(x,e)=>Math.sign(x)*Math.pow(Math.abs(x),e);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 for(let i=0;i<=rows;i++){
  const u=i/rows,a=-.98+2.09*u;
  // Low left, high right; shallow curve and horizontal tangency at the tucked ends.
  const y=.603+.085*smooth(u)-.023*Math.sin(Math.PI*u);
  const dy=.085*6*u*(1-u)-.023*Math.PI*Math.cos(Math.PI*u);
  const angle=Math.atan2(dy,2.09*.65),tuck=smooth(Math.min(u,1-u)/.18);
  for(let j=0;j<section;j++){
   const t=j/section*tau,w=.068*signed(Math.sin(t),.48),q=signed(Math.cos(t),.48);
   const yy=y+w*Math.cos(angle),aa=a-w*Math.sin(angle)/.65;
   const v=Math.max(-1,Math.min(1,(yy-.632+.006*Math.cos(aa))/.073));
   // Independent exterior from stage 1, plus only a small contact allowance.
   const rx=.702+.009*v,rz=.642+.009*v;
   const b=bodySurface(yy,aa),br=Math.hypot(b[0],b[2]);
   const x=rx*Math.sin(aa),z=rz*Math.cos(aa),r=Math.hypot(x,z);
   const offset=-.024+.043*tuck+.023*q;
   const rr=Math.max(br-.005,r+offset);
   positions.push(x*rr/r,yy,z*rr/r);
  }
 }
 for(let i=0;i<rows;i++)for(let j=0;j<section;j++){
  const a=i*section+j,b=(i+1)*section+j,c=i*section+(j+1)%section,d=(i+1)*section+(j+1)%section;indices.push(a,b,c,b,d,c);
 }
 for(let j=1;j<section-1;j++){indices.push(0,j,j+1);const a=rows*section;indices.push(a,a+j+1,a+j);}
 // Consistent outward normals for closed sweep.
 let vol=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,p=positions;vol+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6;}
 if(vol<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
 return {positions,indices,rows,section};
}
export function buildStage2(T,bodySurface,compact,buildBase){
 const group=buildBase(T,bodySurface,compact);group.name='Avatar · scarf shape test stage 2';
 const d=scarfStage2Data(bodySurface,compact),g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0}));mesh.name='Stage 2 — wide diagonal fabric crossover';mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);return group;
}
