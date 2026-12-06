// WITH Mojiri stage 5 — black ribbed socks and round chunky shoes, original V3 leg skinning.
export const MOJIRI_FEET=Object.freeze({id:'mojiri-feet',slot:'feet',name:'모지리 검은 양말과 신발',shortName:'모지리 신발',icon:'👞',description:'관리자 테스트 · 검은 골지 양말, 둥근 앞코와 도톰한 무광 밑창.'});
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export function mojiriFootPlan(positions,skinIndices,skinWeights,compact=false){
 const stride=25,first=22,shoeStart=26,soleStart=29,last=31;
 if(positions.length!==777*3||skinIndices.length!==777*4||skinWeights.length!==777*4)throw Error('Mojiri feet require V3 leg topology');
 const p=[],uv=[],colors=[],si=[],sw=[],sock=[],shoe=[],sole=[],sourceIds=[];
 function add(id,ring,j,inside=false){
  const x=positions[id*3],y=positions[id*3+1],z=positions[id*3+2],t=-y/.43,a=j/24*TAU;
  const toe=.036*smooth((t-.58)/.42),r=Math.hypot(x,(z-toe)/1.02);
  let px=x,pz=z,py=y,tone=1;
  if(r>1e-9&&ring!==32){
   if(inside){px=x*.965;pz=toe+(z-toe)*.965;tone=.78;}
   else if(ring<shoeStart){
    const rib=.003*(.5+.5*Math.cos(12*a)),band=.004*(1-smooth((ring-first)/2));
    const f=1+(.011+rib+band)/r;px=x*f;pz=toe+(z-toe)*f;
    tone=.83+.17*(.5+.5*Math.cos(12*a));
   }else{
    const q=smooth((ring-shoeStart)/2),end=smooth((ring-29)/2),extra=.019+.024*q-.012*end;
    px=x*(1+extra/r);pz=toe+(z-toe)*(1+(extra+.009*q*Math.max(0,Math.sin(a)))/r);
    if(ring>=soleStart)py-=.0015*smooth((ring-28)/3);
    tone=ring>=soleStart?.90+.10*smooth((ring-soleStart)/2):.92+.08*Math.cos(a)*Math.cos(a);
   }
  }
  // Avoid depth fighting at the original sole pole.
  if(ring===32){px=x;pz=z;py=y-.003;tone=.90;}
  p.push(px,py,pz);uv.push(j/24,(ring-first)/6);colors.push(tone,tone,tone);sourceIds.push(id);
  for(let k=0;k<4;k++){si.push(skinIndices[id*4+k]);sw.push(skinWeights[id*4+k]);}
 }
 for(let ring=first;ring<=last;ring++)for(let j=0;j<=24;j++)add(1+(ring-1)*stride+j,ring,j);
 for(let ring=first;ring<last;ring++)for(let j=0;j<24;j++){
  const a=(ring-first)*stride+j,b=a+1,c=a+stride,d=c+1,group=ring<shoeStart?sock:ring<soleStart?shoe:sole;
  group.push(a,b,c,b,d,c);
 }
 const cap=p.length/3;add(776,32,0);
 for(let j=0;j<24;j++){const a=(last-first)*stride+j;sole.push(a,a+1,cap);}
 const inner=p.length/3;
 for(let j=0;j<=24;j++)add(1+(first-1)*stride+j,first,j,true);
 for(let j=0;j<24;j++)sock.push(j,inner+j,j+1,j+1,inner+j,inner+j+1);
 return {positions:p,uv,colors,skinIndices:si,skinWeights:sw,indices:[...sock,...shoe,...sole],sockCount:sock.length,shoeCount:shoe.length,soleCount:sole.length,sourceStart:1+(first-1)*stride,sourceIds,cap,inner,ringCount:last-first+1,first,shoeStart};
}
export function mojiriRibPixels(size){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const rib=.5+.5*Math.cos(x/size*TAU*12),thread=((y+x)%3===0?3:-2),v=Math.round(196+40*rib+thread),i=(y*size+x)*4;
  data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 return data;
}
export function createMojiriFeet(T,model,compact=false){
 const root=new T.Group();root.name='Avatar · mojiri-feet';
 const size=compact?64:128,map=new T.DataTexture(mojiriRibPixels(size),size,size,T.RGBAFormat,T.UnsignedByteType);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.anisotropy=compact?1:4;map.needsUpdate=true;
 const sockMat=new T.MeshStandardMaterial({color:0x232329,map,vertexColors:true,roughness:.98,metalness:0,side:T.DoubleSide,...(!compact?{bumpMap:map,bumpScale:.0018}:{})});
 const shoeMat=new T.MeshStandardMaterial({color:0x242326,vertexColors:true,roughness:.87,metalness:0,side:T.DoubleSide});
 const soleMat=new T.MeshStandardMaterial({color:0x141416,vertexColors:true,roughness:.99,metalness:0,side:T.DoubleSide});
 for(const name of ['L leg skin','R leg skin']){
  const source=model.getObjectByName(name);
  if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Mojiri footwear needs original leg skeleton');
  const s=source.geometry.attributes,d=mojiriFootPlan(s.position.array,s.skinIndex.array,s.skinWeight.array,compact),g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(d.colors,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(d.skinIndices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(d.skinWeights,4));g.setIndex(d.indices);
  g.addGroup(0,d.sockCount,0);g.addGroup(d.sockCount,d.shoeCount,1);g.addGroup(d.sockCount+d.shoeCount,d.soleCount,2);
  g.computeVertexNormals();const n=g.attributes.normal;
  for(const a of [...Array.from({length:d.ringCount},(_,i)=>i*25),d.inner]){
   const b=a+24,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;
   n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);
  }
  n.needsUpdate=true;g.computeBoundingSphere();
  const foot=new T.SkinnedMesh(g,[sockMat,shoeMat,soleMat]);foot.name='Mojiri rib sock and chunky shoe '+name[0];
  foot.position.copy(source.position);foot.quaternion.copy(source.quaternion);foot.scale.copy(source.scale);
  // Keep the mesh in the costume root for unified visibility and disposal. Match the source's local armature transform.
  foot.position.applyMatrix4(source.parent.matrix);foot.quaternion.premultiply(source.parent.quaternion);foot.scale.multiply(source.parent.scale);
  foot.bind(source.skeleton,source.bindMatrix);foot.bindMode=source.bindMode;foot.frustumCulled=false;foot.castShadow=false;foot.receiveShadow=false;root.add(foot);
 }
 return root;
}
