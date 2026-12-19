// WITH SQUARE shared admin-only exterior; branch-specific palette and placement.
export const SQUARE_SPEC=Object.freeze({x:72,z:72,half:22.5,shop:Object.freeze({x:59.8,z:60.9,w:13,d:10,h:7.8}),fountain:Object.freeze({x:72,z:76,r:4.3}),gate:Object.freeze({x:72,z:50})});
export const MEADOW_SQUARE_SPEC=Object.freeze({x:65,z:65,half:22.5,shop:Object.freeze({...SQUARE_SPEC.shop,x:SQUARE_SPEC.shop.x-7,z:SQUARE_SPEC.shop.z-7}),fountain:Object.freeze({...SQUARE_SPEC.fountain,x:65,z:69}),gate:Object.freeze({x:65,z:43})});
export const squareSpec=winter=>winter?SQUARE_SPEC:MEADOW_SQUARE_SPEC;
export function buildWithSquare(T,{compact=false,winter=true,fivePerson=false}={}){
 const root=new T.Group(),obstacles=[],benches=[],benchTargets=[],walkableSurfaces=[],S=SQUARE_SPEC;
 root.name='WITH SQUARE · '+(winter?'Christmas':'Meadow')+' fashion district';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
 const m={stone:mat(winter?0xd9d5ca:0xe8d9b8),paver:mat(winter?0xd7cfc1:0xd7c49e),rim:mat(winter?0xb4a38a:0xb49b73),wall:mat(winter?0xf5e5d5:0xffefce),plinth:mat(winter?0xc9b6a6:0xc6aa88),pink:mat(winter?0xb87c8e:0x91ae89),roof:mat(winter?0xa66c81:0x426b54),snow:mat(winter?0xf2f7ff:0x547c62),gold:mat(0xc8a05e,{metalness:.48,roughness:.36}),dark:mat(0x304b46),wood:mat(0x91684f),iron:mat(0x3c4b4d),glass:mat(0xffda9d,{emissive:0xe6a257,emissiveIntensity:winter?.65:.28,roughness:.42}),inside:mat(0x755b56),water:mat(0x8ac6dc,{metalness:.12,roughness:.22}),waterGlow:mat(0xc1e9fa,{emissive:0x559cbf,emissiveIntensity:.26}),green:mat(winter?0x48735e:0x61944b),flowerPink:mat(0xf6a7be),flowerCream:mat(0xffefb4),flowerLav:mat(0xc5a7e1),flowerCenter:mat(0xe5b84e),dress:mat(0xb4c9ed),dress2:mat(0xe5a4bc),dress3:mat(0xc9b2df)};
 const boxGeo=new T.BoxGeometry(1,1,1),cylGeo=new T.CylinderGeometry(1,1,1,compact?16:28),sphereGeo=new T.SphereGeometry(1,compact?10:16,8),coneGeo=new T.ConeGeometry(1,1,compact?12:20);
 const batches=new Map(),dummy=new T.Object3D();
 function item(g,k,x,y,z,sx,sy,sz,ry=0,rz=0,shadow=true){const key=g.uuid+':'+k+':'+shadow;if(!batches.has(key))batches.set(key,{g,k,shadow,rows:[]});batches.get(key).rows.push([x,y,z,sx,sy,sz,ry,rz]);}
 const box=(k,x,y,z,w,h,d,ry=0,rz=0,shadow=true)=>item(boxGeo,k,x,y,z,w,h,d,ry,rz,shadow);
 const cyl=(k,x,y,z,r,h)=>item(cylGeo,k,x,y,z,r,h,r);
 const ball=(k,x,y,z,r)=>item(sphereGeo,k,x,y,z,r,r,r);
 function solid(x,z,r,h,extra={}){obstacles.push({x,z,r,h,...extra});}
 function sign(parent,label,w,h,x,y,z,ry=0,sub=''){
  const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d');if(!ctx)return;
  ctx.fillStyle='#29473e';ctx.fillRect(0,0,1024,256);ctx.strokeStyle='#e0bd7b';ctx.lineWidth=8;ctx.strokeRect(14,14,996,228);ctx.lineWidth=2;ctx.strokeRect(27,27,970,202);
  ctx.fillStyle='#f7dfac';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 88px Georgia,serif';ctx.fillText(label,512,sub?102:128,930);if(sub){ctx.font='30px sans-serif';ctx.fillText(sub,512,185,880);}
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false,side:T.DoubleSide}));mesh.position.set(x,y,z);mesh.rotation.y=ry;parent.add(mesh);
 }
 // Walkable pavers: keep existing district roads and future plots open.
 function floor(k,x,y,z,w,h,d){
  box(k,x,y,z,w,h,d,0,0,false);
  walkableSurfaces.push({x:x+squareSpec(winter).x-S.x,z:z+squareSpec(winter).z-S.z,w,d,y:y+h/2});
 }
 floor('stone',72,.019,72,44,.038,44);
 floor('paver',72,.043,76,9,.028,35);
 floor('paver',72,.045,76,43,.028,8);
 box('rim',72,.065,50.4,20,.025,.24,0,0,false);
 for(let i=0;i<18;i++){let z=51+i*2.4;box('rim',67.5,.061,z,.09,.018,2.35,0,0,false);box('rim',76.5,.061,z,.09,.018,2.35,0,0,false);}
 for(let i=0;i<18;i++){let x=51+i*2.4;box('rim',x,.065,72,.09,.018,1,0,0,false);box('rim',x,.065,80,.09,.018,1,0,0,false);}
 // Four low entrance pillars and a double-sided name board, walkable opening > 9 units.
 const gx=72,gz=50;
 for(const x of [gx-5.5,gx+5.5]){
  box('plinth',x,.25,gz,1.5,.5,1.5);box('wall',x,2.1,gz,.85,3.7,.85);box('gold',x,3.95,gz,1.2,.2,1.2);ball('glass',x,4.35,gz,.35);solid(x,gz,.83,4.7);
 }
 box('dark',gx,4.25,gz,12,.95,.38);box('gold',gx,4.8,gz,12.25,.15,.45);box('gold',gx,3.7,gz,12.25,.13,.45);
 sign(root,'WITH SQUARE',11.65,.88,gx,4.25,gz+.201,0,'FASHION  ·  LIVING  ·  LIFESTYLE');
 sign(root,'WITH SQUARE',11.65,.88,gx,4.25,gz-.201,Math.PI,'FASHION  ·  LIVING  ·  LIFESTYLE');
 // Fountain: low broad bowl, ice-blue reflective water, central sculpted golden star.
 const f=S.fountain;
 cyl('rim',f.x,.22,f.z,f.r+.18,.44);cyl('stone',f.x,.50,f.z,f.r,.24);cyl('water',f.x,.64,f.z,f.r-.32,.07);
 const ring=new T.Mesh(new T.TorusGeometry(f.r-.14,.16,8,compact?36:64),m.wall);ring.rotation.x=-Math.PI/2;ring.position.set(f.x,.77,f.z);root.add(ring);
 cyl('gold',f.x,.94,f.z,.65,.6);cyl('stone',f.x,1.3,f.z,.37,.65);
 const star=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,r=i%2?.52:1.25,xx=Math.cos(a)*r,yy=Math.sin(a)*r;i?star.lineTo(xx,yy):star.moveTo(xx,yy);}star.closePath();
 const starMesh=new T.Mesh(new T.ExtrudeGeometry(star,{depth:.24,bevelEnabled:true,bevelSize:.09,bevelThickness:.07,bevelSegments:1,steps:1}),m.gold);starMesh.position.set(f.x,2.65,f.z-.12);root.add(starMesh);
 for(let i=0;i<8;i++){const a=i*Math.PI/4,x=f.x+Math.cos(a)*2.7,z=f.z+Math.sin(a)*2.7;ball('waterGlow',x,.75,z,.13);}
 solid(f.x,f.z,f.r+.14,.84,{cameraSpheres:[{x:f.x,y:2.5,z:f.z,r:1.3}]});
 // Fashion boutique: raised Parisian storefront, rose mansard roof, cream and brass details.
 const s=S.shop,cx=s.x,cz=s.z,front=cz+s.d/2;
 box('plinth',cx,.17,cz,s.w+.5,.34,s.d+.5);
 box('wall',cx,2.95,cz,s.w,5.55,s.d);
 box('plinth',cx,.58,front+.025,s.w,.6,.14);
 box('gold',cx,4.75,front+.075,s.w+.3,.11,.22);
 box('wall',cx,5.55,cz,s.w+.7,.36,s.d+.7);
 box('pink',cx,5.78,cz,s.w+.8,.22,s.d+.8);
 // Four-sided hip roof with a flat upper cap; snow sits above slopes, not coplanar.
 function hip(y,bw,bd,tw,td,h,material){
  const g=new T.BufferGeometry(),p=[-bw/2,0,-bd/2,bw/2,0,-bd/2,bw/2,0,bd/2,-bw/2,0,bd/2,-tw/2,h,-td/2,tw/2,h,-td/2,tw/2,h,td/2,-tw/2,h,td/2];
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex([0,4,5,0,5,1,1,5,6,1,6,2,2,6,7,2,7,3,3,7,4,3,4,0,4,7,6,4,6,5]);g.computeVertexNormals();const mesh=new T.Mesh(g,material);mesh.position.set(cx,y,cz);mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 }
 hip(5.87,s.w+.9,s.d+.9,s.w-3.6,s.d-3.6,1.72,m.roof);
 hip(7.60,s.w-3.45,s.d-3.45,s.w-3.8,s.d-3.8,.17,m.snow);
 for(const signX of [-1,1]){box('snow',cx,5.96,cz+signX*(s.d/2+.32),s.w+.75,.13,.26);box('snow',cx+signX*(s.w/2+.32),5.96,cz,.26,.13,s.d+.75);}
 for(const xx of [-6.05,-2.25,2.25,6.05]){
  box('plinth',cx+xx,.42,front+.18,.45,.55,.45);box('wall',cx+xx,2.68,front+.18,.26,4.15,.32);box('gold',cx+xx,4.78,front+.18,.5,.16,.46);
 }
 // Recessed-looking showcase panels with miniature dress silhouettes in front of amber glazing.
 for(const side of [-1,1]){
  const wx=cx+side*4.12;
  box('inside',wx,2.47,front+.041,3.45,3.30,.095);
  box('glass',wx,2.47,front+.105,3.22,3.07,.065);
  for(const dx of [-1.69,1.69])box('gold',wx+dx,2.47,front+.22,.10,3.32,.11);
  for(const yy of [.82,4.12])box('gold',wx,yy,front+.22,3.48,.1,.13);
  box('gold',wx,2.47,front+.23,.09,3.18,.10);
  for(const [i,dx] of [-.72,.72].entries()){
   const k=side<0?(i?'dress3':'dress2'):(i?'dress':'dress2'),x=wx+dx,z=front+.20;
   cyl('gold',x,1.15,z,.28,.10);
   box('gold',x,1.9,z,.06,1.5,.07);
   const dress=new T.Shape();dress.moveTo(-.18,.65);dress.lineTo(.18,.65);dress.lineTo(.23,.24);dress.lineTo(.55,-.65);dress.quadraticCurveTo(0,-.80,-.55,-.65);dress.lineTo(-.23,.24);dress.closePath();
   const panel=new T.Mesh(new T.ShapeGeometry(dress),m[k]);panel.position.set(x,2.25,z+.07);root.add(panel);
   box('gold',x,2.49,z+.10,.43,.07,.03);
  }
 }
 // Entrance is closed in this exterior-only stage.
 box('dark',cx,2.02,front+.11,3.48,3.72,.21);
 for(const dx of [-.8,.8]){box('glass',cx+dx,2.24,front+.26,1.38,2.95,.07);box('gold',cx+dx,2.02,front+.32,.09,3.63,.08);}
 for(const dx of [-.19,.19])box('gold',cx+dx,1.82,front+.39,.08,.44,.13);
 box('stone',cx,.13,front+.53,4.6,.25,1.0);box('stone',cx,.065,front+1.14,4.9,.13,.34);
 box('dark',cx,4.42,front+.23,5.8,.70,.30);sign(root,'WITH FASHION',5.65,.63,cx,4.42,front+.39,0);
 // Striped canopy, with real depth and slope; small side and back windows.
 for(let i=0;i<15;i++)box(i%2?'wall':'pink',cx-2.8+i*.4,3.86,front+.67,.405,.12,1.05,0,0);
 box('gold',cx,3.82,front+1.2,6.0,.09,.12);
 for(const side of [-1,1])for(const zz of [-2.7,1.5]){
  const x=cx+side*(s.w/2+.08);box('glass',x,2.75,cz+zz,.15,2.5,2.3);for(const dz of [-1.2,1.2])box('gold',x,2.75,cz+zz+dz,.20,2.65,.10);box('gold',x,4.06,cz+zz,.20,.10,2.5);
 }
 for(const dx of [-4,0,4]){box('glass',cx+dx,2.75,cz-s.d/2-.06,2.2,2.35,.12);box('gold',cx+dx,3.99,cz-s.d/2-.12,2.45,.10,.15);}
 // Dense collision footprint; camera spheres around perimeter, no invisible barrier across roads.
 for(let x=-5.7;x<=5.8;x+=1.9)for(let z=-4.1;z<=4.2;z+=1.65){
  const edge=Math.abs(x)>4.7||Math.abs(z)>3.3;
  solid(cx+x,cz+z,1.28,7.9,{cameraSpheres:edge?[{x:cx+x,y:2.4,z:cz+z,r:1.55},{x:cx+x,y:5.1,z:cz+z,r:1.65},{x:cx+x,y:7.0,z:cz+z,r:1.2}]:[]});
 }
 // Two double-sided functional benches, integrated with the existing world seat system.
 const pickMat=new T.MeshBasicMaterial({visible:false});
 for(const [i,x,z] of [[0,64.3,82.9],[1,79.7,82.9]]){
  const id='square-bench-'+i,seatY=.87,k=fivePerson?1.5:1;
  for(const dz of [-.30,-.10,.10,.30])box('wood',x,seatY-.07,z+dz,3.2*k,.14,.185);
  for(const dx of [-1.16,1.16])for(const dz of [-.29,.29])box('iron',x+dx*k,.345,z+dz,.16,.69,.16);
  box('iron',x,.59,z,2.5*k,.13,.14);
  const pick=new T.Mesh(boxGeo,pickMat);pick.scale.set(3.35*k,1.03,1.04);pick.position.set(x,.515,z);pick.userData.benchId=id;root.add(pick);benchTargets.push(pick);
  for(const off of (fivePerson?[-1.9,-.95,0,.95,1.9]:[-1.14,0,1.14]))solid(x+off,z,.59,seatY,{benchId:id,cameraSpheres:[{x:x+off,y:.52,z,r:.62}]});
  for(const yaw of [0,Math.PI])benches.push({id,x,z,yaw,seatY,...(fivePerson?{seatHalf:2.175,seatSlots:[-1.8,-.9,0,.9,1.8]}:{}),front:{x,z:z+Math.cos(yaw)*1.65}});
 }
 // Small winter planters and lanterns. Future shop quadrants remain unobstructed.
 for(const [x,z] of [[51.5,68.5],[66.4,68.5],[77.8,52.6],[77.8,89.8],[66.2,89.8]]){
  cyl('plinth',x,.32,z,.77,.64);cyl('dark',x,.67,z,.83,.16);
  if(winter){item(coneGeo,'green',x,1.45,z,.65,1.55,.65);item(coneGeo,'snow',x,1.79,z,.45,.95,.45);}
  else{item(sphereGeo,'green',x,1.0,z,.65,.47,.65);for(let j=0;j<9;j++){const a=j*Math.PI*2/9,xx=x+.49*Math.cos(a),zz=z+.49*Math.sin(a),y=1.27+.12*Math.sin(j*2);item(sphereGeo,'green',xx,y-.13,zz,.14,.23,.14);for(let k=0;k<5;k++){const b=k*Math.PI*2/5;ball(['flowerPink','flowerCream','flowerLav'][j%3],xx+Math.cos(b)*.115,y,zz+Math.sin(b)*.115,.083);}ball('flowerCenter',xx,y+.035,zz,.055);}}
  solid(x,z,.79,winter?2.25:1.5);
 }
 for(const [x,z] of [[66,51.8],[78,51.8],[62.8,72],[81.2,72],[66,91.5],[78,91.5]]){
  cyl('iron',x,.16,z,.38,.32);cyl('iron',x,1.75,z,.11,3.2);box('gold',x,3.3,z,.62,.13,.62);box('glass',x,3.6,z,.43,.52,.43);box('iron',x,3.94,z,.68,.15,.68);ball('gold',x,4.08,z,.13);solid(x,z,.39,4.2);
 }
 // Two bounded, non-shadow casting local lights; emissive windows provide the rest.
 for(const [x,y,z,intensity,distance] of [[cx,3.1,front+1.0,18,10],[72,3.0,76,10,8]]){
  const l=new T.PointLight(0xffce89,winter?intensity:intensity*.48,distance,2);l.position.set(x,y,z);l.castShadow=false;root.add(l);
 }
 for(const {g,k,shadow,rows} of batches.values()){
  const b=new T.InstancedMesh(g,m[k],rows.length);b.castShadow=shadow;b.receiveShadow=true;
  rows.forEach(([x,y,z,sx,sy,sz,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});
  b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();root.add(b);
 }
 // Translate the entire model and all navigation data consistently for the meadow branch.
 if(!winter){const dx=MEADOW_SQUARE_SPEC.x-S.x,dz=MEADOW_SQUARE_SPEC.z-S.z;root.position.set(dx,0,dz);
  for(const o of obstacles){o.x+=dx;o.z+=dz;for(const q of o.cameraSpheres||[]){q.x+=dx;q.z+=dz;}}
  for(const b of benches){b.x+=dx;b.z+=dz;b.front.x+=dx;b.front.z+=dz;}
 }
 root.updateMatrixWorld(true);
 return {root,obstacles,benches,benchTargets,walkableSurfaces,spec:squareSpec(winter),stats:{batches:batches.size,instances:[...batches.values()].reduce((n,b)=>n+b.rows.length,0)}};
}
