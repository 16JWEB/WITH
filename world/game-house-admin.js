// High quality game house rebuild, stage 1. Admin winter only.
export const GAME_HOUSE_SPEC=Object.freeze({id:'east-north',width:9.3,depth:7.8,wallTop:4.68,ridge:7.10,roofHalfWidth:5.32,roofHalfDepth:4.82,doorZ:4.34,frontZ:6.35,doorWidth:2.12,doorHeight:2.95});
export function gameHouseDoor(p){
 const s=GAME_HOUSE_SPEC;return {id:s.id,x:p.x,z:p.z+s.doorZ,front:{x:p.x,z:p.z+s.frontZ},heading:Math.PI,side:1,labelY:3.55,pickHeight:s.doorHeight,pickWidth:s.doorWidth};
}
export function gameHouseObstacles(p){
 const s=GAME_HOUSE_SPEC,out=[];
 for(const dx of [-3.85,-2.31,-.77,.77,2.31,3.85])for(const dz of [-3.15,-1.575,0,1.575,3.15]){
  const cameraSpheres=dx===-.77&&dz===0?[
   ...[-2.65,0,2.65].flatMap(x=>[-2,2].flatMap(z=>[1.7,3.55].map(y=>({x:p.x+x,y,z:p.z+z,r:2.35})))),
   ...[-2.3,0,2.3].map(x=>({x:p.x+x,y:5.1,z:p.z,r:2.5})),{x:p.x,y:6.35,z:p.z,r:1.45}
  ]:[];
  out.push({x:p.x+dx,z:p.z+dz,r:1.18,h:s.wallTop,cameraSpheres});
 }
 return out;
}
export function buildGameHouse(T,p,compact=false){
 const s=GAME_HOUSE_SPEC,group=new T.Group();group.name='WITH Game House · stage 1';group.position.set(p.x,0,p.z);
 const standard=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
 const mats={wall:standard(0x97552e),log:standard(0xa4653a),logAlt:standard(0x90502c),beam:standard(0x704021),roof:standard(0x59392c),snow:standard(0xf4f5ff,{roughness:.86}),stone:standard(0x9298aa),brick:standard(0x94665b),door:standard(0x923a2d),doorTrim:standard(0xb67a45),glass:standard(0xffd38a,{emissive:0xffb45c,emissiveIntensity:.70,roughness:.36}),dark:standard(0x613a26),metal:standard(0xc49a53,{metalness:.5,roughness:.34})};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?12:18,compact?8:12),cyl=new T.CylinderGeometry(1,1,1,compact?10:16),dummy=new T.Object3D(),batches=new Map();
 function instance(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const id=key+(geo===box?'_box':geo===orb?'_orb':'_log');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);
 }
 const B=(key,...a)=>instance(key,box,...a),O=(key,...a)=>instance(key,orb,...a),L=(key,...a)=>instance(key,cyl,...a);
 function mesh(geo,key,x=0,y=0,z=0){const o=new T.Mesh(geo,mats[key]);o.position.set(x,y,z);o.castShadow=key!=='glass';o.receiveShadow=true;group.add(o);return o;}
 function shapeMesh(shape,key,depth,x,y,z,bevel=.035){return mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:16,steps:1}),key,x,y,z);}
 function arch(width,height){const r=width/2,q=new T.Shape();q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,height-r);q.absarc(0,height-r,r,0,Math.PI,false);q.closePath();return q;}
 // Foundation and rounded log walls. Shallow entry apron preserves flat navigation.
 B('stone',0,.16,0,9.72,.32,8.18);B('wall',0,(.32+s.wallTop)/2,0,s.width,s.wallTop-.32,s.depth);
 B('stone',0,.035,4.55,3.35,.07,1.38);B('stone',0,.065,4.20,2.94,.13,.78);
 for(let row=0;row<13;row++){const y=.51+row*.325,k=row%3===0?'logAlt':'log';
  for(const face of [-1,1]){
   L(k,0,y,face*3.91,.178,9.36,.115,0,0,Math.PI/2);
   L(k,face*4.66,y,0,.115,7.85,.178,Math.PI/2,0,0);
  }
 }
 for(const x of [-4.60,4.60])for(const z of [-3.85,3.85]){B('beam',x,2.48,z,.23,4.34,.23);B('doorTrim',x,.39,z,.32,.14,.32);}
 // Curved, solid gable and bevelled roof profiles, separately layered timber and snow.
 const roofY=x=>s.ridge-2.60*Math.pow(Math.abs(x)/s.roofHalfWidth,1.14);
 const gable=new T.Shape();gable.moveTo(-4.65,s.wallTop-.12);gable.lineTo(4.65,s.wallTop-.12);
 for(let i=0;i<=40;i++){const x=4.65-i*9.3/40;gable.lineTo(x,roofY(x)-.16);}gable.closePath();shapeMesh(gable,'wall',7.8,0,0,-3.9,0);
 for(let row=0;row<7;row++){const y=4.78+row*.30,half=s.roofHalfWidth*Math.pow(Math.max(0,(s.ridge-y-.14)/2.60),1/1.14);
  if(half>.25)for(const face of [-1,1])L(row%3===0?'logAlt':'log',0,y,face*3.92,.163,2*Math.min(4.6,half),.105,0,0,Math.PI/2);
 }
 function roofProfile(offset,thickness,key,depth){
  const q=new T.Shape();for(let i=0;i<=64;i++){const x=-s.roofHalfWidth+i*2*s.roofHalfWidth/64,y=roofY(x)+offset;if(i===0)q.moveTo(x,y);else q.lineTo(x,y);}
  for(let i=64;i>=0;i--){const x=-s.roofHalfWidth+i*2*s.roofHalfWidth/64;q.lineTo(x,roofY(x)+offset-thickness);}q.closePath();
  return shapeMesh(q,key,depth,0,0,-depth/2,key==='snow'?.10:.045);
 }
 roofProfile(.04,.23,'roof',9.36);roofProfile(.30,.30,'snow',9.55);
 for(const face of [-1,1])for(let i=0;i<24;i++){
  const x=-5.25+i*10.5/24,x2=x+10.5/24,mid=(x+x2)/2,y=(roofY(x)+roofY(x2))/2,angle=Math.atan2(roofY(x2)-roofY(x),x2-x);
  B('beam',mid,y-.13,face*4.72,Math.hypot(x2-x,roofY(x2)-roofY(x))+.035,.19,.15,0,0,angle);
  O('snow',mid,y+.19,face*4.79,.34,.20,.22,0,0,angle);
 }
 for(const side of [-1,1]){B('beam',side*5.18,roofY(5.18)-.15,0,.17,.23,9.4);
  for(let i=0;i<18;i++)O('snow',side*5.22,roofY(5.22)+.18,-4.58+i*9.16/17,.25,.20,.37);
 }
 // Masonry chimney and snow cap with inset mouth.
 const cx=-2.8,cz=-1.45,base=roofY(cx)-.12,top=7.58;
 B('brick',cx,(base+top)/2,cz,.93,top-base,.92);
 for(let y=base+.24;y<top-.16;y+=.30)B('stone',cx,y,cz,.97,.035,.96);
 B('brick',cx,top-.06,cz,1.12,.22,1.1);B('dark',cx,top+.055,cz,.71,.035,.70);
 for(const dx of [-.46,.46])O('snow',cx+dx,top+.12,cz,.19,.12,.61);
 for(const dz of [-.47,.47])O('snow',cx,top+.12,cz+dz,.52,.12,.17);
 // Large framed windows on all four sides, warm inset glazing and snow sills.
 function window(x,y,z){
  const face=z>0?1:-1;
  B('dark',x,y,z,2.60,2.08,.16);B('glass',x,y,z+face*.105,2.30,1.81,.09);
  for(const dx of [-1.23,0,1.23])B('beam',x+dx,y,z+face*.19,dx===0?.09:.17,2.06,.17);
  for(const dy of [-.96,0,.96])B('doorTrim',x,y+dy,z+face*.18,2.54,dy===0?.09:.16,.17);
  B('beam',x,y-1.10,z+face*.20,2.75,.18,.43);O('snow',x,y-1.02,z+face*.25,1.37,.105,.24);
 }
 for(const z of [-4.02,4.02])for(const x of [-2.93,2.93])window(x,2.20,z);
 for(const side of [-1,1])for(const z of [-1.75,1.75]){
  const x=side*4.76;B('dark',x,2.18,z,.15,2.04,2.12);B('glass',x+side*.10,2.18,z,.075,1.79,1.88);
  for(const dz of [-1.01,0,1.01])B('beam',x+side*.16,2.18,z+dz,.15,2.04,dz===0?.09:.15);
  for(const dy of [-.94,0,.94])B('doorTrim',x+side*.16,2.18+dy,z,.16,dy===0?.09:.14,2.10);
  B('beam',x+side*.20,1.11,z,.42,.18,2.28);O('snow',x+side*.22,1.19,z,.23,.10,1.11);
 }
 // Arched red door, layered frame, inset arched glazing and brass knob.
 shapeMesh(arch(2.38,3.17),'beam',.12,0,.24,3.99,.065);shapeMesh(arch(2.12,2.95),'doorTrim',.10,0,.29,4.07,.045);
 shapeMesh(arch(1.86,2.76),'door',.08,0,.34,4.14,.035);shapeMesh(arch(1.04,1.12),'glass',.045,0,1.66,4.24,.018);
 B('doorTrim',0,2.10,4.31,.075,.91,.06);B('doorTrim',0,2.08,4.31,1.04,.075,.06);
 for(const x of [-.60,-.30,.30,.60])B('beam',x,.96,4.245,.029,1.19,.035);
 O('metal',-.65,1.36,4.31,.09,.09,.075);
 // Upper facade is reserved for the stage 3 marquee.
 for(const {key,geo,items} of batches.values()){
  const o=new T.InstancedMesh(geo,mats[key],items.length);o.name='Game house '+key;o.castShadow=key!=='glass';o.receiveShadow=true;
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);});
  o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();group.add(o);
 }
 return {root:group,obstacles:gameHouseObstacles(p),door:gameHouseDoor(p)};
}
