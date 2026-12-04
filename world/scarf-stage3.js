// Stage 3 admin comparison — plain hanging cloth; no texture or animation.
export function scarfStage3Data(bodySurface,compact=false){
 const rows=compact?32:48,section=compact?20:28,parts=[];
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const sp=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p);
 function front(y,x){const rx=bodySurface(y,Math.PI/2)[0];return bodySurface(y,Math.asin(Math.max(-.985,Math.min(.985,x/rx))))[2];}
 for(const [side,x0,y0,length,half] of [[0,.125,.650,.405,.115],[1,.369,.670,.390,.108]]){
  const positions=[],indices=[];
  for(let i=0;i<=rows;i++){
   const u=i/rows,y=y0-u*length,x=x0+(side?.008:-.006)*smooth(u),root=smooth(u/.22),end=1-smooth((u-.91)/.09);
   // Flat broad cloth with rounded sewn corners, not tapered cords.
   const width=half*(.88+.12*root)*(.82+.18*end),thick=.018*(.45+.55*root)*(.55+.45*end);
   const center=front(y,x);
   const zmid=center+.005+.009*root+thick+(1-root)*(side?.010:.003);
   for(let j=0;j<section;j++){
    const t=j/section*Math.PI*2,dx=width*sp(Math.sin(t),.48),xx=x+dx;
    const contour=front(y,xx)-center;
    // A gently curved sheet: inner face clears fur, exterior remains broad and flat.
    const z=Math.max(front(y,xx)+.003+thick, zmid+contour*.68)+thick*sp(Math.cos(t),.55);
    positions.push(xx,y,z);
   }
  }
  for(let i=0;i<rows;i++)for(let j=0;j<section;j++){const a=i*section+j,b=a+section,c=i*section+(j+1)%section,d=c+section;indices.push(a,b,c,b,d,c);}
  for(let j=1;j<section-1;j++){indices.push(0,j,j+1);const a=rows*section;indices.push(a,a+j+1,a+j);}
  let volume=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3,p=positions;volume+=(p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]))/6;}
  if(volume<0)for(let i=0;i<indices.length;i+=3)[indices[i+1],indices[i+2]]=[indices[i+2],indices[i+1]];
  parts.push({positions,indices,rows,section});
 }
 return parts;
}
export function buildStage3(T,bodySurface,compact,buildBase){
 const group=buildBase(T,bodySurface,compact);group.name='Avatar · scarf shape test stage 3';
 const mat=new T.MeshStandardMaterial({color:0xa9343b,roughness:.96,metalness:0});
 for(const [i,d] of scarfStage3Data(bodySurface,compact).entries()){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.name='Stage 3 — flat hanging cloth '+(i+1);mesh.castShadow=false;mesh.receiveShadow=false;group.add(mesh);
 }
 return group;
}
