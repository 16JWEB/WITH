// WITH Mojiri stage 3 — open blazer, plaid shirt, articulated sleeves. Administrator-only caller.
export const MOJIRI_TOP=Object.freeze({id:'mojiri-top',slot:'top',name:'모지리 재킷과 체크 셔츠',shortName:'모지리 상의',icon:'🧥',description:'관리자 테스트 · 다크그레이 세미오버핏 재킷과 체크 셔츠. 넥타이 없이 자연스러운 소매와 옷깃.'});
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function garmentSurface(sample,y,a,offset){
 const p=sample(y,a);
 return [p[0]+offset*Math.sin(a),p[1],p[2]+offset*Math.cos(a)];
}
export function shirtHem(a){return .345+.021*Math.abs(Math.sin(a))+.008*Math.cos(a);}
export function jacketHem(a){return shirtHem(a)-.026-.006*Math.abs(Math.sin(a));}
function jacketOpening(v){return .25+.30*smooth((v-.40)/.60)-.035*Math.sin(Math.PI*v);}
function jacketPoint(sample,a,y,extra=0){
 const v=clamp((y-jacketHem(a))/(.765-jacketHem(a)),0,1);
 const fullness=.043+.040*(1-v)+.018*Math.sin(Math.PI*v)+.015*Math.abs(Math.sin(a));
 return garmentSurface(sample,y,a,fullness+extra);
}
function gridData(rows,cols,point){
 const positions=[],uv=[],indices=[];
 for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
  const u=j/cols,v=i/rows,q=point(u,v);
  positions.push(q[0],q[1],q[2]);uv.push(q[3]??u,q[4]??v);
 }
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const a=i*(cols+1)+j,b=a+cols+1;indices.push(a,a+1,b,a+1,b+1,b);
 }
 return {positions,uv,indices};
}
export function mojiriTopPanels(sample,compact=false){
 const rows=compact?12:20,cols=compact?44:72,parts=[];
 const add=(name,mat,r,c,fn)=>parts.push({name,mat,...gridData(r,c,fn)});
 // Plaid underlayer ends slightly above the open blazer hem.
 add('Plaid shirt with curved untucked hem','plaid',rows,cols,(u,v)=>{
  const a=(u-.5)*TAU,hem=shirtHem(a);
  const y=mix(hem,.755,v),p=garmentSurface(sample,y,a,.027+.010*Math.sin(Math.PI*v));
  return [...p,a*1.70,y*10.0];
 });
 // One continuous open jacket, from right front through back to left front.
 add('Open slate grey jacket body','cloth',rows,cols,(u,v)=>{
  const open=jacketOpening(v),a=mix(open,TAU-open,u),hem=jacketHem(a);
  const y=mix(hem,.765,v),p=jacketPoint(sample,a,y);
  return [...p,a*2,y*11];
 });
 for(const side of [-1,1]){
  // Narrow folded facing follows the curved open edge.
  add('Folded front facing '+side,'trim',rows,3,(u,v)=>{
   const a=side*(jacketOpening(v)+u*.075),hem=jacketHem(a),y=mix(hem,.765,v);
   return [...jacketPoint(sample,a,y,.008),a*2,y*11];
  });
  // Notched broad lapel. The diagonal lower point folds into the front opening.
  add('Notched lapel '+side,'lapel',compact?10:16,5,(u,v)=>{
   const y=mix(.49,.762,v),open=jacketOpening(clamp((y-jacketHem(side*.35))/(.765-jacketHem(side*.35)),0,1));
   const width=.035+.38*Math.sin(Math.PI*v)**.8-.072*Math.exp(-(((v-.76)/.065)**2));
   const a=side*(open-.035+u*Math.max(.024,width));
   return [...jacketPoint(sample,a,y,.018+.019*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)),a*2,y*11];
  });
  // Two pointed folded plaid shirt collars; no tie.
  add('Pointed shirt collar '+side,'plaid',7,7,(u,v)=>{
   const y=mix(.64+.055*u,.772,v),a=side*mix(.045,.41,u)*(.85+.15*v);
   return [...garmentSurface(sample,y,a,.045+.015*Math.sin(Math.PI*v)),a*1.70,y*10.0];
  });
  // Welt pocket and flap, formed directly against the jacket curve.
  add('Raised pocket flap '+side,'trim',4,9,(u,v)=>{
   const a=side*mix(.74,1.17,u),y=.412+.018*(u-.5)+.033*v+.005*Math.sin(Math.PI*u);
   return [...jacketPoint(sample,a,y,.013+.006*Math.sin(Math.PI*v)),a*2,y*11];
  });
  add('Pocket welt '+side,'seam',2,8,(u,v)=>{
   const a=side*mix(.74,1.17,u),y=.411+.018*(u-.5)+.008*v;
   return [...jacketPoint(sample,a,y,.021),u,v];
  });
 }
 // Small shirt placket, with matching plaid underneath.
 add('Shirt placket','plaid',rows,3,(u,v)=>{
  const a=mix(-.040,.040,u),y=mix(.357,.733,v);
  return [...garmentSurface(sample,y,a,.041),a*1.70,y*10.0];
 });
 return parts;
}
export function sleevePlan(positions,indices){
 // Clone the actual arm skin; retain the original joint weights and vertex correspondence.
 const p=Array.from(positions),uv=new Float32Array(p.length/3*2),faces=[],cuff=[];
 const cut=.50*25/32;
 for(let i=0;i<p.length;i+=3){
  const x=p[i],y=p[i+1],z=p[i+2],t=clamp(-y/.50,0,1),r=Math.hypot(x,z/.88);
  const a=Math.atan2(z/.88,x);
  const extra=.024+.012*Math.sin(Math.PI*t)+.006*smooth((t-.61)/.17);
  if(r>1e-8){p[i]=x*(1+extra/r);p[i+2]=z*(1+extra/r);}
  uv[i/3*2]=(a+Math.PI)/TAU*3;uv[i/3*2+1]=t*4;
 }
 for(let k=0;k<indices.length;k+=3){
  const q=[indices[k],indices[k+1],indices[k+2]];
  if(q.every(i=>-p[i*3+1]<=cut+1e-6)){
   const isCuff=q.every(i=>-p[i*3+1]>=.50*23/32-1e-6);
   (isCuff?cuff:faces).push(...q);
  }
 }
 return {positions:p,uv,indices:[...faces,...cuff],bodyCount:faces.length,cuffCount:cuff.length,cut};
}
export function clothPixels(plaid,size=96){
 const data=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,thread=((x+y)%3===0?1:-1)*3+((x*17+y*11)%7-3)*.65;
  let b=plaid?54:255,blue=plaid?23:0;
  if(plaid){
   const stripe=t=>{t=Math.min(t,1-t);return t<.055?101:t<.10?22:t<.24?48:t>.43?26:0;};
   b+=stripe(u)+stripe(v);if(Math.abs(u-.33)<.012||Math.abs(v-.33)<.012)b+=45;
  }
  const k=(y*size+x)*4;
  data[k]=clamp(Math.round(b+thread-(plaid?3:10)),0,255);
  data[k+1]=clamp(Math.round(b+thread-(plaid?1:10)),0,255);
  data[k+2]=clamp(Math.round(b+blue+thread-(plaid?0:10)),0,255);
  data[k+3]=255;
 }
 return data;
}
export function createMojiriTop(T,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · mojiri-top';
 const size=compact?64:128;
 function tex(plaid){
  const t=new T.DataTexture(clothPixels(plaid,size),size,size,T.RGBAFormat,T.UnsignedByteType);
  t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=compact?1:4;t.needsUpdate=true;return t;
 }
 const fabric=tex(false),plaid=tex(true);
 const mat=(color,map=null)=>new T.MeshStandardMaterial({color,map,roughness:.94,metalness:0,side:T.DoubleSide,...(map&&!compact?{bumpMap:map,bumpScale:.0018}:{})});
 const materials={cloth:mat(0x565b65,fabric),trim:mat(0x494e58,fabric),lapel:mat(0x626773,fabric),plaid:mat(0xffffff,plaid),seam:mat(0x40454f),button:mat(0x2e3139),shirtButton:mat(0xbcb9af)};
 function mesh(g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=false;o.receiveShadow=false;root.add(o);return o;}
 for(const part of mojiriTopPanels(sample,compact)){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(part.positions,3));g.setAttribute('uv',new T.Float32BufferAttribute(part.uv,2));g.setIndex(part.indices);g.computeVertexNormals();g.computeBoundingSphere();mesh(g,materials[part.mat],part.name);
 }
 const buttonGeo=new T.SphereGeometry(1,compact?8:12,6);
 function button(a,y,shirt){
  const p=shirt?garmentSurface(sample,y,a,.048):jacketPoint(sample,a,y,.018),o=mesh(buttonGeo,shirt?materials.shirtButton:materials.button,shirt?'Shirt button':'Jacket button');
  o.position.set(...p);o.rotation.y=a;const r=shirt?.014:.028;o.scale.set(r,r,r*.32);
 }
 for(const y of [.40,.49,.58,.67,.72])button(0,y,true);
 for(const y of [.414,.515])button(.42,y,false);
 // Same skinned rig and bind transforms as the original arm; no new bones.
 for(const name of ['L arm skin','R arm skin']){
  const source=model.getObjectByName(name);
  if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Mojiri top needs original arm skeleton');
  const g=source.geometry.clone(),p=g.getAttribute('position'),plan=sleevePlan(p.array,g.index.array);
  p.array.set(plan.positions);p.needsUpdate=true;g.setAttribute('uv',new T.Float32BufferAttribute(plan.uv,2));g.setIndex(plan.indices);g.clearGroups();g.addGroup(0,plan.bodyCount,0);g.addGroup(plan.bodyCount,plan.cuffCount,1);g.computeVertexNormals();g.computeBoundingSphere();
  const sleeve=new T.SkinnedMesh(g,[materials.cloth,materials.trim]);sleeve.name='Mojiri tailored '+name[0]+' sleeve';
  sleeve.position.copy(source.parent.position);sleeve.quaternion.copy(source.parent.quaternion);sleeve.scale.copy(source.parent.scale);
  sleeve.bind(source.skeleton,source.bindMatrix);sleeve.bindMode=source.bindMode;sleeve.frustumCulled=false;sleeve.castShadow=false;sleeve.receiveShadow=false;root.add(sleeve);
 }
 return root;
}
