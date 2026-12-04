// Stage 5C — balanced yarn image texture only; no fiber geometry or displacement.
export function scarfBalancedKnitUV(positions,section){
 const count=positions.length/3,rows=count/section,uv=new Float32Array(count*2),center=[0,0,0];
 let distance=0,previous=null;
 for(let i=0;i<rows;i++){
  const start=i*section,at=j=>positions.slice((start+j)*3,(start+j)*3+3);
  const a=at(section/4),b=at(3*section/4),width=Math.hypot(...a.map((v,k)=>v-b[k]));
  for(let k=0;k<3;k++)center[k]=(a[k]+b[k])*.5;
  if(previous)distance+=Math.hypot(...center.map((v,k)=>v-previous[k]));previous=center.slice();
  // Folded planar UV follows the fabric width on both faces. No split vertices or UV seam.
  for(let j=0;j<section;j++){
   const t=j/section*Math.PI*2,w=Math.sign(Math.sin(t))*Math.pow(Math.abs(Math.sin(t)),.66);
   uv[(start+j)*2]=(.5*width*w)/(.0225*4);
   uv[(start+j)*2+1]=distance/(.027*4);
  }
 }
 return uv;
}
export function scarfBalancedKnitPixels(size){
 const height=new Float32Array(size*size),color=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4),tau=2*Math.PI;
 const clamp=x=>Math.max(0,Math.min(1,x));
 const segments=[];
 for(const sign of [-1,1])for(let i=0;i<20;i++){
  const p=t=>[.5+sign*(.075+.245*Math.pow(1-t,.8)),t*1.14-.07];
  segments.push([p(i/20),p((i+1)/20)]);
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const X=(x+.5)*4/size,Y=(y+.5)*4/size,fx=X-Math.floor(X),fy=Y-Math.floor(Y);let d2=1;
  for(const shift of [-1,0,1])for(const [a,b] of segments){
   const dx=b[0]-a[0],dy=b[1]-a[1],px=fx-a[0],py=fy-a[1]-shift,t=clamp((px*dx+py*dy)/(dx*dx+dy*dy));
   d2=Math.min(d2,(px-dx*t)**2+(py-dy*t)**2);
  }
  // Broad, overlapping yarn lobes with no sharply cut valleys. Fine periodic fibers
  // remain visible even between stitches; no alpha cards or extra geometry.
  const ridge=Math.exp(-d2/(2*.183*.183));
  const nap=.38*Math.sin(tau*(X*5+Y*9)+.8*Math.sin(tau*Y*3))+
            .29*Math.cos(tau*(X*11-Y*4)+.7*Math.sin(tau*X*2))+
            .20*Math.sin(tau*(X*13+Y*7))+.13*Math.cos(tau*(X*3-Y*15));
  const cloud=Math.sin(tau*X/4+.6*Math.cos(tau*Y/4))*Math.cos(tau*Y/2);
  const h=.49*ridge+.012*nap+.018*cloud;
  height[y*size+x]=h;
  const light=.40+.49*ridge+.030*nap+.032*cloud,k=(y*size+x)*4;
  color[k]=Math.round(135+66*light);color[k+1]=Math.round(17+31*light);color[k+2]=Math.round(26+29*light);color[k+3]=255;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size],dx=(at(x+1,y)-at(x-1,y))*size/8*.15,dy=(at(x,y+1)-at(x,y-1))*size/8*.15,l=Math.hypot(dx,dy,1),k=(y*size+x)*4;
  normal[k]=Math.round(127.5*(1-dx/l));normal[k+1]=Math.round(127.5*(1-dy/l));normal[k+2]=Math.round(127.5*(1+1/l));normal[k+3]=255;
 }
 return {color,normal};
}
export function buildBalancedKnitScarf(T,bodySurface,compact,buildPuffy){
 const group=buildPuffy(T,bodySurface,compact),mesh=group.children[0],g=mesh.geometry;
 const section=compact?24:32;
 g.setAttribute('uv',new T.Float32BufferAttribute(scarfBalancedKnitUV(g.getAttribute('position').array,section),2));
 const size=compact?128:256,{color,normal}=scarfBalancedKnitPixels(size);
 function texture(data,srgb){const t=new T.DataTexture(data,size,size,T.RGBAFormat);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=compact?2:4;t.needsUpdate=true;return t;}
 mesh.material.dispose();mesh.material=new T.MeshStandardMaterial({color:0xffffff,map:texture(color,true),normalMap:texture(normal,false),normalScale:new T.Vector2(.75,.75),roughness:.98,metalness:0});
 mesh.name='Stage 5C — balanced knit image';group.name='Avatar · balanced knit texture test';return group;
}
