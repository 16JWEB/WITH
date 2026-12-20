const entry=(id,label,mount,width,height,depth,extra={})=>Object.freeze({id,label,mount,width,height,depth,solid:true,...extra});
export const HOUSING_FURNITURE=Object.freeze({
 fireplace:entry('fireplace','벽난로','wall',2.36,2.24,.45,{mountHeight:1.21,emissive:true}),
 'lit-tree':entry('lit-tree','조명 트리','floor',2.1,3.23,2.1,{emissive:true}),
 'sage-sofa':entry('sage-sofa','세이지 2인 소파','floor',2.5,1.15,1.22,{seats:Object.freeze([
  Object.freeze({x:-.54,y:.54,z:.10}),Object.freeze({x:.54,y:.54,z:.10}),
 ])}),
 'brass-mirror':entry('brass-mirror','황동 아치 거울','floor',1.33,2.47,.57,{wallAdjacent:true,liveReflection:false}),
 'oval-rug':entry('oval-rug','크림 타원 러그','floor',3.4,.04,2.08,{solid:false}),
});

// Item origins are floor center or wall-plane mount center. +Z is the front.
// Generated material/geometry resources are owned by one handle, not the room.
export function buildHousingFurniture(T,id,{preview=false,compact=false}={}){
 const item=Object.hasOwn(HOUSING_FURNITURE,id)?HOUSING_FURNITURE[id]:null;
 if(!item)return null;
 const root=new T.Group(),resources=new Set(),animated=[];
 root.name=item.label;root.userData.housingItem=id;
 const owned=g=>(resources.add(g),g);
 const standard=(color,extra={})=>owned(new T.MeshStandardMaterial({color,roughness:.84,...extra}));
 const emissive=(color)=>owned(new T.MeshBasicMaterial({color,toneMapped:false}));
 const box=owned(new T.BoxGeometry(1,1,1));
 const ellipsoid=owned(new T.SphereGeometry(1,compact?12:20,compact?8:12));
 function part(geo,mat,x,y,z,sx=1,sy=1,sz=1,name=''){
  const mesh=new T.Mesh(geo,mat);mesh.name=name;mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
  mesh.receiveShadow=!preview;root.add(mesh);return mesh;
 }
 const slab=(mat,x,y,z,w,h,d,name)=>part(box,mat,x,y,z,w,h,d,name);
 // Rounded extruded profiles avoid the inflated appearance of blown-up spheres.
 function rounded(w,h,r,depth){
  const x=-w/2,y=-h/2,s=new T.Shape();
  s.moveTo(x+r,y);s.lineTo(-x-r,y);s.quadraticCurveTo(-x,y,-x,y+r);
  s.lineTo(-x,-y-r);s.quadraticCurveTo(-x,-y,-x-r,-y);
  s.lineTo(x+r,-y);s.quadraticCurveTo(x,-y,x,-y-r);
  s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:compact?3:6});
  g.translate(0,0,-depth/2);return owned(g);
 }
 const padded=(mat,x,y,z,w,h,d,r,name)=>part(rounded(w,h,r,d),mat,x,y,z,1,1,1,name);
 function arched(w,bottom,shoulder,depth=0){
  const r=w/2,s=new T.Shape();
  s.moveTo(-r,bottom);s.lineTo(r,bottom);s.lineTo(r,shoulder);
  s.absarc(0,shoulder,r,0,Math.PI,false);s.closePath();
  return owned(depth?new T.ExtrudeGeometry(s,{depth,curveSegments:compact?8:14,bevelEnabled:false}):new T.ShapeGeometry(s,compact?8:14));
 }
 if(id==='fireplace'){
  const cream=standard(0xeaddca),sand=standard(0xbfae99),soot=standard(0x302326),coal=standard(0x421e19);
  const glow=emissive(0xff4d1a),warm=emissive(0xffa735),core=emissive(0xffe18a);
  slab(sand,0,-1.035,.218,2.24,.10,.435,'Stone hearth');
  slab(cream,0,-.969,.211,2.30,.046,.422,'Beveled hearth lip');
  slab(cream,0,.97,.217,2.36,.15,.434,'Stone mantel');
  slab(sand,0,1.072,.22,2.24,.056,.44,'Mantel ledge');
  slab(cream,0,.72,.135,1.98,.34,.27,'Lintel');
  for(const x of [-.84,.84]){
   slab(cream,x,-.09,.14,.34,1.66,.28,'Stone pier');
   for(const y of [-.61,-.15,.31])slab(sand,x,y,.282,.31,.016,.008,'Mortar seam');
  }
  part(arched(1.40,-.946,.05),soot,0,0,.017,1,1,1,'Dark firebox recess');
  const logGeo=owned(new T.CylinderGeometry(.063,.086,1,8));
  for(const [x,y,z,r] of [[-.25,-.85,.13,1.44],[.24,-.87,.18,-1.39],[-.06,-.76,.11,1.91]]){
   part(logGeo,coal,x,y,z,1,.65,1,'Charred log').rotation.z=r;
  }
  const flameShape=new T.Shape();
  flameShape.moveTo(0,0);flameShape.bezierCurveTo(-.19,.045,-.18,.24,-.07,.36);
  flameShape.bezierCurveTo(.05,.54,-.01,.63,.08,.69);
  flameShape.bezierCurveTo(.08,.50,.24,.39,.20,.24);
  flameShape.bezierCurveTo(.17,.08,.10,.01,0,0);
  const flame=owned(new T.ShapeGeometry(flameShape,compact?4:7));
  for(const [x,y,z,s,d,m] of [[-.38,-.84,.245,.79,0,glow],[.03,-.88,.254,1.15,.5,glow],[.32,-.86,.245,.83,1,warm],[-.24,-.88,.260,.57,2,warm],[.04,-.89,.268,.56,3,core]]){
   const tip=part(flame,m,x,y,z,s,s,1,'Emissive flame');
   animated.push(t=>{tip.scale.y=s*(.90+.13*Math.sin(7.1*t+d)+.06*Math.sin(13*t+d*3));tip.rotation.z=.09*Math.sin(5*t+d);});
  }
 }else if(id==='lit-tree'){
  const bark=standard(0x69513b),clay=standard(0x9a6049),brass=standard(0xbd9252,{metalness:.22});
  const trunk=owned(new T.CylinderGeometry(.10,.15,1,10));
  const pot=owned(new T.CylinderGeometry(.39,.31,.30,compact?12:24));
  part(pot,clay,0,.15,0,1,1,1,'Terracotta tree stand');
  part(owned(new T.TorusGeometry(.39,.034,6,compact?14:28)),brass,0,.29,0,1,1,1,'Brass pot lip').rotation.x=Math.PI/2;
  part(trunk,bark,0,.56,0,1,.86,1,'Tree trunk');
  const boughMats=[0x304d41,0x395e4e,0x436b58,0x4b7660].map(c=>standard(c));
  const boughs=[[.96,.70,.99],[1.38,.71,.88],[1.79,.74,.74],[2.22,.76,.56],[2.66,.74,.40]];
  for(let i=0;i<boughs.length;i++){
   const [y,h,r]=boughs[i],sides=compact?20:32,vertices=[0,h*.65,0],indices=[];
   for(let a=0;a<sides;a++){
    const angle=2*Math.PI*a/sides,rr=r*(.96+.04*Math.sin(angle*7+i));
    vertices.push(Math.cos(angle)*rr,-h*.4+h*.055*Math.sin(angle*7+i),Math.sin(angle)*rr);
    const next=(a+1)%sides+1;indices.push(0,next,a+1);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
   part(owned(geo),boughMats[Math.min(i,boughMats.length-1)],0,y,0,1,1,1,'Evergreen bough');
  }
  const count=compact?28:49,bulbMat=emissive(0xffbc64),bulbs=new T.InstancedMesh(ellipsoid,bulbMat,count),dummy=new T.Object3D();
  bulbs.name='Warm fairy lights';
  for(let i=0;i<count;i++){
   const t=i/count,y=.74+t*2.20,a=i*1.03;
   let radius=0;for(const [cy,h,r] of boughs){
    const low=cy-h*.4,high=cy+h*.65;
    if(y>=low-.05&&y<=high)radius=Math.max(radius,r*(high-y)/(high-low));
   }
   const r=radius+.026;
   dummy.position.set(Math.cos(a)*r,y,Math.sin(a)*r);
   dummy.scale.setScalar(i%6===0?.037:.028);dummy.updateMatrix();bulbs.setMatrixAt(i,dummy.matrix);
  }
  root.add(bulbs);
  const starShape=new T.Shape();
  for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.060:.15;if(i===0)starShape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else starShape.lineTo(Math.cos(a)*r,Math.sin(a)*r);}
  starShape.closePath();
  const starMat=owned(new T.MeshBasicMaterial({color:0xffd58f,side:T.DoubleSide,toneMapped:false}));
  const star=part(owned(new T.ExtrudeGeometry(starShape,{depth:.028,bevelEnabled:false})),starMat,0,3.07,0,1,1,1,'Gold star');
  animated.push(t=>{star.scale.setScalar(1+.035*Math.sin(2*t));});
 }else if(id==='sage-sofa'){
  const cloth=standard(0x7f9582),lighter=standard(0x9bae98),piping=standard(0xb8c4ad),wood=standard(0x684b38);
  for(const x of [-.99,.99])for(const z of [-.44,.44])slab(wood,x,.091,z,.106,.182,.12,'Walnut foot');
  padded(cloth,0,.28,0,2.40,.25,1.16,.13,'Upholstered base');
  padded(cloth,0,.70,-.45,2.44,.90,.25,.10,'Seat back');
  for(const x of [-1.08,1.08])padded(cloth,x,.51,.02,.31,.63,1.17,.12,'Rounded arm');
  for(const x of [-.46,.46]){
   const seat=part(rounded(.88,1.00,.12,.15),lighter,x,.453,.026,1,1,1,'Seat cushion');
   seat.rotation.x=-Math.PI/2;
   const back=padded(lighter,x,.80,-.316,.88,.59,.17,.10,'Back cushion');back.rotation.x=-.10;
   slab(piping,x,.46,.527,.70,.015,.009,'Seat welt');
  }
 }else if(id==='brass-mirror'){
  const brass=standard(0xb99a66,{metalness:.3,roughness:.46});
  const inset=standard(0x584739);
  const glass=standard(0x8da7b6,{metalness:.15,roughness:.32});
  part(arched(1.33,.13,1.80,.067),brass,0,0,-.10,1,1,1,'Solid brass arch');
  part(arched(1.245,.175,1.80,.016),inset,0,0,-.028,1,1,1,'Arch inset');
  part(arched(1.19,.20,1.80),glass,0,0,-.009,1,1,1,'Decorative glass (no live reflection)');
  for(const x of [-.43,.43])slab(brass,x,.063,-.075,.10,.126,.38,'Mirror foot');
  const brace=slab(inset,0,.354,-.219,.056,.68,.047,'Rear brace');
  brace.rotation.x=.13;
 }else if(id==='oval-rug'){
  const beige=standard(0xc5aa86),cream=standard(0xe9dcc4),ivory=standard(0xf3e6cd);
  const oval=owned(new T.CylinderGeometry(1,1,1,compact?36:64));
  part(oval,beige,0,.010,0,1.70,.020,1.04,'Hemmed oval edge');
  part(oval,ivory,0,.021,0,1.638,.011,.988,'Light piping');
  part(oval,cream,0,.030,0,1.590,.012,.947,'Cream woven surface');
 }
 let disposed=false;
 function update(seconds){if(!disposed&&!preview&&Number.isFinite(seconds))animated.forEach(fn=>fn(seconds));}
 function dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.clear();resources.forEach(r=>r.dispose());}
 return {root,item,update,dispose};
}
