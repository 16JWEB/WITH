// WITH Mojiri stage 4 — relaxed beige shorts. Administrator-only caller, original leg rig.
export const MOJIRI_BOTTOM=Object.freeze({id:'mojiri-bottom',slot:'bottom',name:'모지리 베이지 반바지',shortName:'모지리 반바지',icon:'🩳',description:'관리자 테스트 · 밝은 베이지 반바지, 허리선, 주머니, 봉제선과 접힌 밑단.'});
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function hipPoint(sample,y,a,extra=0){
 // Fuller visible shorts below the shirt, taper to a tucked waistband above it.
 const ease=.013+.048*(1-smooth((y-.205)/.14));
 const p=sample(y,a),o=ease+extra;
 return [p[0]+o*Math.sin(a),y,p[2]+o*Math.cos(a)];
}
export function shortsPanels(sample,compact=false){
 const parts=[],rows=compact?12:20,cols=compact?48:80;
 function grid(name,mat,r,c,fn){
  const positions=[],uv=[],indices=[];
  for(let i=0;i<=r;i++)for(let j=0;j<=c;j++){
   const u=j/c,v=i/r,p=fn(u,v);positions.push(...p.slice(0,3));uv.push(p[3]??u,p[4]??v);
  }
  for(let i=0;i<r;i++)for(let j=0;j<c;j++){const a=i*(c+1)+j,b=a+c+1;indices.push(a,a+1,b,a+1,b+1,b);}
  parts.push({name,mat,positions,uv,indices});
 }
 grid('Fitted hip and seat','cloth',rows,cols,(u,v)=>{
  const a=(u-.5)*TAU;
  const low=.111+.045*Math.abs(Math.sin(a)),y=mix(low,.385,v);
  return [...hipPoint(sample,y,a),a*1.8,y*10];
 });
 grid('Tailored waistband','band',4,cols,(u,v)=>{
  const a=(u-.5)*TAU,y=mix(.349,.385,v);
  return [...hipPoint(sample,y,a,.006),a*1.8,y*10];
 });
 for(const side of [-1,1]){
  grid('Slanted pocket '+side,'seam',9,3,(u,v)=>{
   const a=side*mix(.60,1.24,v)+.017*(u-.5),y=mix(.327,.235,v);
   return [...hipPoint(sample,y,a,.006),u,v];
  });
  grid('Pocket topstitch '+side,'stitch',9,2,(u,v)=>{
   const a=side*mix(.64,1.28,v)+.011*(u-.5),y=mix(.326,.236,v);
   return [...hipPoint(sample,y,a,.007),u,v];
  });
 }
 grid('Front fly seam','stitch',9,2,(u,v)=>{
  const a=.042+.023*Math.sin(Math.PI*v)+.012*(u-.5),y=mix(.21,.348,v);
  return [...hipPoint(sample,y,a,.005),u,v];
 });
 grid('Back center seam','stitch',rows,2,(u,v)=>{
  const a=Math.PI+.013*(u-.5),y=mix(.143,.347,v);
  return [...hipPoint(sample,y,a,.005),u,v];
 });
 return parts;
}
export function shortsLegPlan(positions,indices,skinIndices,skinWeights,side){
 const p=[],uv=[],colors=[],si=[],sw=[],out=[],cuff=[],hem=[];
 const stride=25,cutRing=20,cut=.43*cutRing/32,count=1+cutRing*stride;
 if(positions.length/3<count||skinIndices.length!==positions.length/3*4||skinWeights.length!==skinIndices.length)throw Error('Unsupported leg topology');
 function add(i,inner=false){
  const x=positions[i*3],y=positions[i*3+1],z=positions[i*3+2];
  const t=clamp(-y/.43,0,1),j=i===0?0:(i-1)%stride,a=j/24*TAU;
  const toe=.036*smooth((t-.58)/.42);
  const r=Math.hypot(x,(z-toe)/1.02);
  // Straight, relaxed leg with a slight pressed crease. Keep each cuff clear of its neighbour.
  const fullness=.045+.016*Math.sin(Math.PI*t)+.009*smooth((t-.49)/.135);
  const fold=.004*Math.cos(2*a)*smooth(t/.3),radius=r+(inner?.004:fullness+fold);
  const scale=r>1e-8?radius/r:1;
  p.push(x*scale,y+(inner?.014:0),toe+(z-toe)*scale);
  uv.push(j/24*2.5,t*4);
  const outside=side*Math.cos(a),seam=smooth((outside-.91)/.09),crease=.018*Math.cos(2*a);
  const tone=inner?.78:1-.12*seam+crease;
  colors.push(tone,tone,tone);
  for(let k=0;k<4;k++){si.push(skinIndices[i*4+k]);sw.push(skinWeights[i*4+k]);}
 }
 for(let i=0;i<count;i++)add(i);
 for(let k=0;k<indices.length;k+=3){
  const tri=[indices[k],indices[k+1],indices[k+2]];
  if(tri.every(i=>i<count)){
   const folded=tri.every(i=>-positions[i*3+1]>=.43*18/32-1e-6);
   (folded?cuff:out).push(...tri);
  }
 }
 const last=1+(cutRing-1)*stride,inner=p.length/3;
 for(let j=0;j<stride;j++)add(last+j,true);
 for(let j=0;j<24;j++){const a=last+j,b=a+1,c=inner+j,d=c+1;hem.push(a,b,c,b,d,c);}
 return {positions:p,uv,colors,skinIndices:si,skinWeights:sw,indices:[...out,...cuff,...hem],bodyCount:out.length,cuffCount:cuff.length,hemCount:hem.length,cut};
}
export function fabricPixels(size){
 const out=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const twill=((x+y)%4===0?3:-1)+((x*13+y*7)%5-2)*.8,k=(y*size+x)*4;
  out[k]=out[k+1]=out[k+2]=clamp(Math.round(246+twill),0,255);out[k+3]=255;
 }
 return out;
}
export function createMojiriBottom(T,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · mojiri-bottom';
 const size=compact?64:128,tex=new T.DataTexture(fabricPixels(size),size,size,T.RGBAFormat,T.UnsignedByteType);
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=compact?1:4;tex.needsUpdate=true;
 const mat=(color,vertexColors=false)=>new T.MeshStandardMaterial({color,map:tex,vertexColors,roughness:.95,metalness:0,side:T.DoubleSide,...(!compact?{bumpMap:tex,bumpScale:.0015}:{})});
 const materials={cloth:mat(0xe0d3bc),band:mat(0xd2c3aa),seam:mat(0xa89a84),stitch:mat(0xc2b39a),leg:mat(0xe0d3bc,true),cuff:mat(0xd7c9b1,true),inner:mat(0xc6b79f,true)};
 function geometry(d){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(d.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(d.uv,2));g.setIndex(d.indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
 }
 function attach(mesh,name){mesh.name=name;mesh.castShadow=false;mesh.receiveShadow=false;root.add(mesh);}
 // Merge the small static panels by material, reducing draw calls.
 for(const key of ['cloth','band','seam','stitch']){
  const merged={positions:[],uv:[],indices:[]};
  for(const d of shortsPanels(sample,compact).filter(p=>p.mat===key)){
   const offset=merged.positions.length/3;
   merged.positions.push(...d.positions);merged.uv.push(...d.uv);merged.indices.push(...d.indices.map(i=>i+offset));
  }
  if(merged.indices.length)attach(new T.Mesh(geometry(merged),materials[key]),'Mojiri shorts '+key);
 }
 for(const [name,side] of [['L leg skin',-1],['R leg skin',1]]){
  const source=model.getObjectByName(name);
  if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Mojiri shorts need original leg skeleton');
  const g0=source.geometry,plan=shortsLegPlan(g0.attributes.position.array,g0.index.array,g0.attributes.skinIndex.array,g0.attributes.skinWeight.array,side),g=geometry(plan);
  g.setAttribute('color',new T.Float32BufferAttribute(plan.colors,3));g.setAttribute('skinIndex',new T.Uint16BufferAttribute(plan.skinIndices,4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(plan.skinWeights,4));
  g.addGroup(0,plan.bodyCount,0);g.addGroup(plan.bodyCount,plan.cuffCount,1);g.addGroup(plan.bodyCount+plan.cuffCount,plan.hemCount,2);
  const normal=g.attributes.normal;
  for(let r=0;r<20;r++){const a=1+r*25,b=a+24,x=normal.getX(a)+normal.getX(b),y=normal.getY(a)+normal.getY(b),z=normal.getZ(a)+normal.getZ(b),l=Math.hypot(x,y,z)||1;normal.setXYZ(a,x/l,y/l,z/l);normal.setXYZ(b,x/l,y/l,z/l);}
  normal.needsUpdate=true;
  const leg=new T.SkinnedMesh(g,[materials.leg,materials.cuff,materials.inner]);
  leg.position.copy(source.parent.position);leg.quaternion.copy(source.parent.quaternion);leg.scale.copy(source.parent.scale);
  leg.bind(source.skeleton,source.bindMatrix);leg.bindMode=source.bindMode;leg.frustumCulled=false;
  attach(leg,'Mojiri shorts '+name[0]+' articulated leg');
 }
 return root;
}
