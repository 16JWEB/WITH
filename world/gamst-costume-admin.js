// Gamst Usagi accessories: fitted to the native body and wrist; no character mesh edits.
export const GAMST_ITEMS=Object.freeze([
 Object.freeze({id:'gamst-goggles',slot:'face',name:'감스트 물안경',shortName:'물안경',icon:'🥽',description:'얇은 하늘색 봉제 물안경과 회청색 반투명 렌즈. 관리자 테스트.'}),
 Object.freeze({id:'gamst-watergun',slot:'hands',name:'감스트 물총',shortName:'물총',icon:'💦',description:'노랑·하늘색 장난감 물총. 관리자 테스트.'})
]);
const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createGamstItem(T,id,model,sample,compact=false,refined=true){
 const root=new T.Group();root.name='Avatar · '+id;
 const mat=(color,roughness=.64)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const blue=mat(0x299fc2,.76),edge=mat(0x2188a9,.8),yellow=mat(0xffdc83,.7),red=mat(0xe95339),orange=mat(0xf68b39);
 const mesh=(geo,material,parent=root)=>{const m=new T.Mesh(geo,material);m.castShadow=false;m.receiveShadow=false;parent.add(m);return m;};
 const n=compact?32:56,k=compact?8:12;
 if(id==='gamst-goggles'){
  const cy=refined?1.405:1.425,cx=refined?.267:.288,rx=.225,ry=.163;
  // Separate textile palette: the existing water toy retains its original materials.
  const cloth=new T.Color(0x43b0d0),clothShade=new T.Color(0x3197b5),clothLight=new T.Color(0x76c8db);
  const clothMat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0,side:T.DoubleSide});
  const textile=(a,t)=>cloth.clone().lerp(clothShade,.12+.10*Math.sin(a*13+t*9)).lerp(clothLight,.09+.08*Math.sin(a*31-t*7));
  function front(x,y){const r=Math.max(.001,Math.abs(sample(y,Math.PI/2)[0]));return sample(y,Math.asin(clamp(x/r,-.998,.998)))[2];}
  // Thin flat textile frame with a gently squared oval outline and a narrow bevel.
  // Separate the two eyepieces so the bridge and temple tabs remain readable.
  const outline=(center,a,w=0)=>{const f=v=>Math.sign(v)*Math.pow(Math.abs(v),.87);return [center+(rx+w)*f(Math.cos(a)),cy+(ry+w)*f(Math.sin(a))];};
  for(const side of [-1,1]){
   const center=side*cx,pos=[],indices=[],colors=[];
   for(let i=0;i<=n;i++){
    const a=i/n*tau;
    for(let j=0;j<=k;j++){
     const t=j/k*tau,w=.031*Math.cos(t),[x,y]=outline(center,a,w);
     pos.push(x,y,front(x,y)+.026+.012*Math.sin(t));
     const color=textile(a,t);colors.push(color.r,color.g,color.b);
     if(i<n&&j<k){const q=i*(k+1)+j;indices.push(q,q+k+1,q+1,q+1,q+k+1,q+k+2);}
    }
   }
   const rim=new T.BufferGeometry();rim.setAttribute('position',new T.Float32BufferAttribute(pos,3));rim.setIndex(indices);rim.computeVertexNormals();
   rim.setAttribute('color',new T.Float32BufferAttribute(colors,3));mesh(rim,clothMat);
   // Fine, intermittent fabric stitches around the inner edge, not a shiny plastic lip.
   const stitches=[],stitchIndex=[],count=compact?28:44;
   for(let i=0;i<count;i++){
    const a=i/count*tau,q=stitches.length/3;
    for(const [da,dw] of [[-.025,-.002],[.025,-.002],[.025,.002],[-.025,.002]]){
     const t=a+da,w=-.020+dw,[x,y]=outline(center,t,w);
     stitches.push(x,y,front(x,y)+.038);
    }
    stitchIndex.push(q,q+1,q+2,q,q+2,q+3);
   }
   const seam=new T.BufferGeometry();seam.setAttribute('position',new T.Float32BufferAttribute(stitches,3));seam.setIndex(stitchIndex);seam.computeVertexNormals();
   mesh(seam,new T.MeshBasicMaterial({color:0x348fa8,side:T.DoubleSide}));
   // Concentric surface samples keep the transparent lens above the curved cheek/eye surface.
   // A single triangle fan can cut through the convex face between center and rim.
   const p=[center,cy,front(center,cy)+.034],idx=[],rings=compact?4:7;
   const centerTint=new T.Color(0x9ccbd0),outerTint=new T.Color(0x639ca8),lensColors=[centerTint.r,centerTint.g,centerTint.b];
   for(let ring=1;ring<=rings;ring++){
    const radius=ring/rings,start=1+(ring-1)*n;
    for(let i=0;i<n;i++){
     const a=i/n*tau,[ox,oy]=outline(center,a,-.027),x=center+(ox-center)*radius,y=cy+(oy-cy)*radius;
     p.push(x,y,front(x,y)+.034);
     const tint=centerTint.clone().lerp(outerTint,Math.pow(radius,3)*.8);lensColors.push(tint.r,tint.g,tint.b);
     const j=start+i,next=start+(i+1)%n;
     if(ring===1)idx.push(0,j,next);
     else idx.push(j-n,j,next,j-n,next,next-n);
    }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
   // Unlit tint stays visibly sky-blue under bright daylight and the preview's tone mapping.
   // Keep depth testing on so the frame occludes the lens and rear views never show it through the head.
   g.setAttribute('color',new T.Float32BufferAttribute(lensColors,3));
   const lens=mesh(g,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.50,toneMapped:false,depthWrite:false,depthTest:true,side:T.DoubleSide}));lens.name='Gamst sky-blue tinted lens';lens.renderOrder=3;
  }
  // A flat, narrow arch rather than a round knot across the nose.
  const bridgePos=[],bridgeIdx=[];
  for(let i=0;i<=16;i++){const q=i/16,x=(q-.5)*2*(cx-rx+.012),y=cy+.018*Math.sin(Math.PI*q);for(const dy of [-.017,.017])bridgePos.push(x,y+dy,front(x,y+dy)+.036);if(i<16){const j=i*2;bridgeIdx.push(j,j+1,j+2,j+1,j+3,j+2);}}
  const bridgeGeo=new T.BufferGeometry();bridgeGeo.setAttribute('position',new T.Float32BufferAttribute(bridgePos,3));bridgeGeo.setIndex(bridgeIdx);bridgeGeo.computeVertexNormals();const tabMat=mat(0x43b0d0,1);tabMat.side=T.DoubleSide;mesh(bridgeGeo,tabMat);
  // Visible flat temple tabs taper from each rim into the narrower textile band.
  const templeX=cx+rx+.018,templeAngle=Math.asin(clamp((templeX+.085)/Math.abs(sample(cy,Math.PI/2)[0]),0,.98));
  for(const side of [-1,1]){const p=[],idx=[];for(let i=0;i<=12;i++){const q=i/12,x=side*(templeX+.085*q),half=.027+.009*q;for(const dy of [-half,half])p.push(x,cy+dy,front(x,cy+dy)+.037-.010*q);if(i<12){const j=i*2;idx.push(j,j+1,j+2,j+1,j+3,j+2);}}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(idx);geo.computeVertexNormals();mesh(geo,tabMat);}
  // Strap follows the rear half and connects to the outside edges of each lens.
  const pos=[],indices=[],strapColors=[],a0=templeAngle;
  for(let i=0;i<=n;i++){const a=a0+(tau-2*a0)*i/n;for(const dy of [-.037,.037]){const b=sample(cy+dy,a);pos.push(b[0]+.021*Math.sin(a),b[1],b[2]+.021*Math.cos(a));const tint=textile(a,dy*10);strapColors.push(tint.r,tint.g,tint.b);}if(i<n){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}}
  const strap=new T.BufferGeometry();strap.setAttribute('position',new T.Float32BufferAttribute(pos,3));strap.setIndex(indices);strap.computeVertexNormals();strap.setAttribute('color',new T.Float32BufferAttribute(strapColors,3));mesh(strap,clothMat);
  model.add(root);
 }else if(id==='gamst-watergun'){
  // The reference's toy is held at the character's right paw (viewer left).
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');
  if(!wrist)throw new Error('Gamst watergun: wrist missing');
  const toy=new T.Group();root.add(toy);// Keep the old grip contact in wrist space while widening and tilting the toy.
  const gripAnchor=new T.Vector3(.065,-.005,-.105);
  toy.position.set(-.074,.025,.18);toy.rotation.set(.06,0,-.46);toy.scale.setScalar(1.34);toy.updateMatrix();
  const contact=gripAnchor.clone().applyMatrix4(toy.matrix);
  toy.rotation.set(.06,0,-.65);toy.scale.set(1.53,1.45,1.45);toy.updateMatrix();
  toy.position.add(contact.sub(gripAnchor.clone().applyMatrix4(toy.matrix)));
  const ball=(x,y,z,sx,sy,sz,m)=>{const a=mesh(new T.SphereGeometry(1,compact?16:24,compact?10:16),m,toy);a.position.set(x,y,z);a.scale.set(sx,sy,sz);return a;};
  const cylinder=(x,y,z,r1,r2,h,m)=>{const a=mesh(new T.CylinderGeometry(r1,r2,h,compact?12:20),m,toy);a.position.set(x,y,z);return a;};
  // Rounded reservoir, contrasting middle bands and a small orange nozzle.
  ball(0,-.13,0,.203,.225,.155,yellow);
  // Surface-following band on the rounded tank, avoiding a floating straight cylinder.
  const bandPos=[],bandIdx=[],segments=compact?24:40;
  for(let j=0;j<=4;j++){
   const y=-.163+j*.071/4,q=(y+.13)/.225,f=Math.sqrt(Math.max(0,1-q*q));
   for(let i=0;i<=segments;i++){const a=i/segments*tau;bandPos.push((.203*f+.005)*Math.cos(a),y,(.155*f+.005)*Math.sin(a));if(j<4&&i<segments){const v=j*(segments+1)+i;bandIdx.push(v,v+1,v+segments+1,v+1,v+segments+2,v+segments+1);}}
  }
  const bandGeo=new T.BufferGeometry();bandGeo.setAttribute('position',new T.Float32BufferAttribute(bandPos,3));bandGeo.setIndex(bandIdx);bandGeo.computeVertexNormals();const bandMat=blue.clone();bandMat.side=T.DoubleSide;mesh(bandGeo,bandMat,toy);
  ball(0,.075,0,.13,.17,.112,blue);
  cylinder(0,.21,0,.09,.12,.09,yellow);
  ball(.13,.045,-.018,.066,.10,.065,red);
  const grip=cylinder(.065,-.005,-.105,.043,.050,.17,red);grip.rotation.z=-.4;
  // Rounded grip caps avoid sharp cylinder edges on the native paw.
  ball(.065+.085*Math.sin(.4),.080,-.105,.043,.032,.043,red);
  ball(.065-.085*Math.sin(.4),-.090,-.105,.050,.032,.050,red);
  ball(.173,-.19,.018,.115,.090,.092,blue);
  const barrel=cylinder(.205,-.19,.018,.056,.065,.10,blue);barrel.rotation.z=Math.PI/2;
  // Make the toy nozzle legible in the small mobile preview without scaling the entire accessory.
  const collar=cylinder(.225,-.19,.018,.052,.052,.045,yellow);collar.rotation.z=Math.PI/2;
  const tip=cylinder(.277,-.19,.018,.039,.043,.078,orange);tip.rotation.z=Math.PI/2;
  const cap=cylinder(.321,-.19,.018,.029,.037,.015,red);cap.rotation.z=Math.PI/2;
  wrist.add(root);
 }else throw new Error('Unknown Gamst accessory');
 return root;
}
