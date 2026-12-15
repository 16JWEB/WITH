// A/B only: fixed gold jump ring plus a short, solid gold swivel barrel and wine-silk fringe.
// The stock fan does not construct these objects; ordinary motion still rotates only the swivel.
export function addStyledFanTassel(T,{add,root,gold,bright,compact=false}){
 const eyelet=new T.Group();eyelet.name='Royal fan fixed tassel knot';root.add(eyelet);eyelet.position.y=-.020;
 const bridge=add(new T.CylinderGeometry(.0062,.0068,.012,14),gold,eyelet);
 bridge.name='Gold eyelet soldered to handle';bridge.position.y=-.0066;
 const ring=add(new T.TorusGeometry(.013,.00255,8,28),gold,eyelet);
 ring.name='Fixed solid gold jump ring';ring.position.y=-.0206;
 const hinge=new T.Group();hinge.name='Royal fan tassel swivel';eyelet.add(hinge);hinge.position.y=-.0337;
 // A small linked gold collar intersects the fixed ring and the taper barrel, with no red cord.
 const link=add(new T.TorusGeometry(.0041,.0015,7,12),bright,hinge);
 link.name='Gold swivel link under fixed ring';link.rotation.y=Math.PI/2;link.position.y=-.0008;
 const ferrule=add(new T.CylinderGeometry(.0077,.0096,.017,16),gold,hinge);
 ferrule.name='Engraved gold ferrule';ferrule.position.y=-.0143;
 for(let row=0;row<4;row++){
  const band=add(new T.TorusGeometry(.0077+row*.00052,.00101,5,16),bright,hinge);
  band.rotation.x=Math.PI/2; band.position.y=-.0085-row*.0040;
 }
 const thread=new T.BufferGeometry(),pos=[],rgb=[],index=[];
 const shade=[0x651020,0x811629,0x6e101f,0x921e35,0x59101e,0xa0283f,0x76152a].map(x=>new T.Color(x));
 const strands=compact?52:72,rows=11;
 // A full flared bundle; groove geometry gives many densely packed silk strands in one draw.
 for(let row=0;row<=rows;row++){
  const f=row/rows;
  for(let j=0;j<=strands*3;j++){
   const k=Math.floor(j/3),a=j/(strands*3)*Math.PI*2,wave=j%3===1?1:.12;
   const r=.0085+.0101*Math.pow(f,.74)+.0010*Math.sin(f*Math.PI)+wave*(.0005+.00062*f);
   const y=-.0222-.104*f+(Math.sin(k*1.64)*.0025+Math.cos(k*.72)*.0015)*Math.pow(f,8);
   const twist=a+.053*f+.022*Math.sin(a*2+f*4)*f;
   pos.push(Math.cos(twist)*r,y,Math.sin(twist)*r*.88);
   const col=shade[k%shade.length],v=(.73+.27*wave)*(1-.095*f);
   rgb.push(col.r*v,col.g*v,col.b*v);
   if(row<rows&&j<strands*3){const at=row*(strands*3+1)+j,b=at+strands*3+1;index.push(at,b,at+1,at+1,b,b+1);}
  }
 }
 thread.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 thread.setAttribute('color',new T.Float32BufferAttribute(rgb,3));thread.setIndex(index);thread.computeVertexNormals();
 const silk=new T.MeshPhysicalMaterial({vertexColors:true,side:T.DoubleSide,roughness:.61,sheen:.87,sheenColor:0x6f2038,sheenRoughness:.75,emissive:0x34101b,emissiveIntensity:.23});
 const fiber=add(thread,silk,hinge);fiber.name='Full wine-red flared silk tassel';
 const tip=add(new T.SphereGeometry(.017,20,8),new T.MeshStandardMaterial({color:0x4c091b,roughness:.76}),hinge);
 tip.name='Dark silk bundle backing';tip.scale.set(.98,.13,.83);tip.position.y=-.124;
 return hinge;
}

