// Gamst Usagi accessories: fitted to the native body and wrist; no character mesh edits.
export const GAMST_ITEMS=Object.freeze([
 Object.freeze({id:'gamst-goggles',slot:'face',name:'감스트 물안경',shortName:'물안경',icon:'🥽',description:'하늘색 타원형 물안경과 투명 렌즈. 관리자 테스트.'}),
 Object.freeze({id:'gamst-watergun',slot:'hands',name:'감스트 물총',shortName:'물총',icon:'💦',description:'노랑·하늘색 장난감 물총. 관리자 테스트.'})
]);
const tau=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createGamstItem(T,id,model,sample,compact=false,refined=true){
 const root=new T.Group();root.name='Avatar · '+id;
 const mat=(color,roughness=.64)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const blue=mat(0x52c7e4),edge=mat(0x279ebf),yellow=mat(0xffe18b),red=mat(0xe95339),orange=mat(0xf68b39);
 const mesh=(geo,material,parent=root)=>{const m=new T.Mesh(geo,material);m.castShadow=false;m.receiveShadow=false;parent.add(m);return m;};
 const n=compact?32:56,k=compact?8:12;
 if(id==='gamst-goggles'){
  const cy=refined?1.405:1.425,cx=refined?.267:.288,rx=.244,ry=.191;
  function front(x,y){const r=Math.max(.001,Math.abs(sample(y,Math.PI/2)[0]));return sample(y,Math.asin(clamp(x/r,-.998,.998)))[2];}
  function tube(points,r,material){
   const curve=new T.CatmullRomCurve3(points,true,'centripetal');
   return mesh(new T.TubeGeometry(curve,n,r,k,true),material);
  }
  for(const side of [-1,1]){
   const center=side*cx,points=[];
   // Each rim follows the actual surface, not a flat plane; eyes remain the original face texture.
   for(let i=0;i<n;i++){const a=i/n*tau,x=center+rx*Math.cos(a),y=cy+ry*Math.sin(a);points.push(new T.Vector3(x,y,front(x,y)+.042));}
   tube(points,.046,blue);
   const inner=points.map(p=>{const x=center+(p.x-center)*.86,y=cy+(p.y-cy)*.86;return new T.Vector3(x,y,front(x,y)+.047);});
   tube(inner,.014,edge);
   // Small raised temple connectors distinguish the goggle frame from a simple headband.
   const x=center+side*rx*.94,y=cy+.006;
   const connector=mesh(new T.SphereGeometry(1,compact?12:20,compact?8:12),edge);
   connector.position.set(x,y,front(x,y)+.049);connector.scale.set(.052,.055,.033);
   // Concentric surface samples keep the transparent lens above the curved cheek/eye surface.
   // A single triangle fan can cut through the convex face between center and rim.
   const p=[center,cy,front(center,cy)+.042],idx=[],rings=compact?4:7;
   for(let ring=1;ring<=rings;ring++){
    const radius=.86*ring/rings,start=1+(ring-1)*n;
    for(let i=0;i<n;i++){
     const a=i/n*tau,x=center+rx*radius*Math.cos(a),y=cy+ry*radius*Math.sin(a);
     p.push(x,y,front(x,y)+.042);
     const j=start+i,next=start+(i+1)%n;
     if(ring===1)idx.push(0,j,next);
     else idx.push(j-n,j,next,j-n,next,next-n);
    }
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
   const lens=mesh(g,new T.MeshStandardMaterial({color:0xc2f1f7,transparent:true,opacity:.13,roughness:.22,depthWrite:false,side:T.DoubleSide}));lens.renderOrder=3;
  }
  const bridge=[];for(let i=0;i<=12;i++){const q=i/12,x=(q-.5)*2*(cx-rx+.015),y=cy+.025*Math.sin(Math.PI*q);bridge.push(new T.Vector3(x,y,front(x,y)+.053));}
  mesh(new T.TubeGeometry(new T.CatmullRomCurve3(bridge),12,.041,k,false),blue);
  // Strap follows the rear half and connects to the outside edges of each lens.
  const pos=[],indices=[],a0=Math.asin(clamp((cx+rx)/Math.abs(sample(cy,Math.PI/2)[0]),0,.98));
  for(let i=0;i<=n;i++){const a=a0+(tau-2*a0)*i/n;for(const dy of [-.052,.052]){const b=sample(cy+dy,a);pos.push(b[0]+.018*Math.sin(a),b[1],b[2]+.018*Math.cos(a));}if(i<n){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}}
  const strap=new T.BufferGeometry();strap.setAttribute('position',new T.Float32BufferAttribute(pos,3));strap.setIndex(indices);strap.computeVertexNormals();const strapMat=blue.clone();strapMat.side=T.DoubleSide;mesh(strap,strapMat);
  model.add(root);
 }else if(id==='gamst-watergun'){
  // The reference's toy is held at the character's right paw (viewer left).
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');
  if(!wrist)throw new Error('Gamst watergun: wrist missing');
  const toy=new T.Group();root.add(toy);toy.position.set(-.074,.025,.18);toy.rotation.set(.06,0,-.46);toy.scale.set(1.34,1.34,1.34);
  const ball=(x,y,z,sx,sy,sz,m)=>{const a=mesh(new T.SphereGeometry(1,compact?16:24,compact?10:16),m,toy);a.position.set(x,y,z);a.scale.set(sx,sy,sz);return a;};
  const cylinder=(x,y,z,r1,r2,h,m)=>{const a=mesh(new T.CylinderGeometry(r1,r2,h,compact?12:20),m,toy);a.position.set(x,y,z);return a;};
  // Rounded reservoir, contrasting middle bands and a small orange nozzle.
  ball(0,-.13,0,.185,.225,.145,yellow);
  cylinder(0,-.12,0,.184,.185,.075,blue);
  ball(0,.075,0,.13,.17,.112,blue);
  cylinder(0,.21,0,.09,.12,.09,yellow);
  ball(.13,.045,-.018,.066,.10,.065,red);
  const grip=cylinder(.065,-.005,-.105,.043,.050,.17,red);grip.rotation.z=-.4;
  // Rounded grip caps avoid sharp cylinder edges on the native paw.
  ball(.065+.085*Math.sin(.4),.080,-.105,.043,.032,.043,red);
  ball(.065-.085*Math.sin(.4),-.090,-.105,.050,.032,.050,red);
  const barrel=cylinder(.18,-.19,.018,.047,.057,.13,blue);barrel.rotation.z=Math.PI/2;
  // Make the toy nozzle legible in the small mobile preview without scaling the entire accessory.
  const collar=cylinder(.225,-.19,.018,.052,.052,.045,yellow);collar.rotation.z=Math.PI/2;
  const tip=cylinder(.277,-.19,.018,.039,.043,.078,orange);tip.rotation.z=Math.PI/2;
  const cap=cylinder(.321,-.19,.018,.029,.037,.015,red);cap.rotation.z=Math.PI/2;
  wrist.add(root);
 }else throw new Error('Unknown Gamst accessory');
 return root;
}
