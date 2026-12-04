// Stage 7: static contact shade and matte wool, on the unchanged stage-6 geometry.
export function scarfWoolContact(positions,indices,section){
 const n=positions.length/3,rows=n/section,radius=.068,cell=radius,grid=new Map(),normals=new Float32Array(positions.length),raw=new Float32Array(n),out=new Float32Array(n);
 const key=(x,y,z)=>x+','+y+','+z;
 for(let k=0;k<indices.length;k+=3){
  const a=indices[k]*3,b=indices[k+1]*3,c=indices[k+2]*3;
  const ux=positions[b]-positions[a],uy=positions[b+1]-positions[a+1],uz=positions[b+2]-positions[a+2],vx=positions[c]-positions[a],vy=positions[c+1]-positions[a+1],vz=positions[c+2]-positions[a+2];
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
  for(const p of [a,b,c]){normals[p]+=x;normals[p+1]+=y;normals[p+2]+=z;}
 }
 for(let i=0;i<n;i++){const p=i*3,k=key(Math.floor(positions[p]/cell),Math.floor(positions[p+1]/cell),Math.floor(positions[p+2]/cell));let bucket=grid.get(k);if(!bucket){bucket=[];grid.set(k,bucket);}bucket.push(i);}
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 const skip=Math.ceil((rows-1)*.032);
 for(let i=0;i<n;i++){
  const p=i*3,x=positions[p],y=positions[p+1],z=positions[p+2],cx=Math.floor(x/cell),cy=Math.floor(y/cell),cz=Math.floor(z/cell),r=Math.floor(i/section);
  const nl=Math.hypot(normals[p],normals[p+1],normals[p+2])||1;
  let oc=0;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){
   const bucket=grid.get(key(cx+a,cy+b,cz+c));if(!bucket)continue;
   for(const j of bucket){if(Math.abs(Math.floor(j/section)-r)<=skip)continue;
    const q=j*3,dx=positions[q]-x,dy=positions[q+1]-y,dz=positions[q+2]-z,d2=dx*dx+dy*dy+dz*dz;
    if(d2>=radius*radius||d2<1e-10)continue;
    const d=Math.sqrt(d2),facing=(dx*normals[p]+dy*normals[p+1]+dz*normals[p+2])/(d*nl);
    oc=Math.max(oc,(1-smooth(d/radius))*smooth((facing+.10)/.85));
   }
  }
  raw[i]=oc;
 }
 // Smooth around and along the cloth, preserving the original vertex/index buffers.
 for(let i=0;i<n;i++){
  const row=Math.floor(i/section),j=i%section;let sum=0,w=0;
  for(let a=-2;a<=2;a++)for(let b=-1;b<=1;b++){
   const r=Math.max(0,Math.min(rows-1,row+a)),k=(j+b+section)%section,weight=(3-Math.abs(a))*(2-Math.abs(b));sum+=raw[r*section+k]*weight;w+=weight;
  }
  out[i]=1-.18*sum/w;
 }
 return out;
}
export function buildWoolScarf(T,bodySurface,compact,buildDesign){
 const group=buildDesign(T,bodySurface,compact),mesh=group.children[0],g=mesh.geometry,material=mesh.material;
 g.setAttribute('scarfContact',new T.Float32BufferAttribute(scarfWoolContact(g.getAttribute('position').array,g.index.array,compact?24:32),1));
 const designHook=material.onBeforeCompile;
 material.roughness=1;material.metalness=0;
 material.onBeforeCompile=function(shader,renderer){
  designHook.call(this,shader,renderer);
  shader.vertexShader='attribute float scarfContact;\nvarying float vScarfContact;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvScarfContact = scarfContact;');
  shader.fragmentShader='varying float vScarfContact;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nfloat scarfAO = clamp(vScarfContact, 0.82, 1.0);\nreflectedLight.indirectDiffuse *= 1.08 * scarfAO;\nreflectedLight.directDiffuse *= mix(1.0, scarfAO, 0.42);\nreflectedLight.directSpecular *= 0.48;\nreflectedLight.indirectSpecular *= 0.60;');
 };
 material.customProgramCacheKey=()=> 'with-scarf-wool-seven-v1';material.needsUpdate=true;
 mesh.name='Stage 7 — matte wool and contact shade';group.name='Avatar · wool lighting test';return group;
}
