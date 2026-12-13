// WITH FASHION stage 2 · independent admin-only boutique interior.
export const FASHION_ID='with-fashion';
// Double the original floor AREA, not the furniture, ceiling or NPC scale.
export const FASHION_AREA_SCALE=2;
const HALF=12*Math.sqrt(FASHION_AREA_SCALE),SHIFT=HALF-12;
const SPAN=2*HALF;
export const FASHION_ROOM=Object.freeze({half:HALF,height:7.8,limit:HALF-.85,cameraHalf:HALF-.15,cameraCeiling:7.60,spawn:{x:0,z:9.35+SHIFT,heading:Math.PI},door:{id:FASHION_ID,x:0,z:11.91+SHIFT,front:{x:0,z:10.65+SHIFT},side:-1,heading:0,pickWidth:3.4,pickHeight:3.65,pickBase:0}});
export function fashionDoor(shop){return {id:FASHION_ID,x:shop.x,z:shop.z+shop.d/2+.27,front:{x:shop.x,z:shop.z+shop.d/2+2.45},side:1,heading:Math.PI,pickWidth:3.5,pickHeight:3.8,pickBase:0};}
// Clerk retains the familiar central position and interaction radius.
export const FASHION_NPC=Object.freeze({x:0,z:-4,radius:3.15,label:Object.freeze({x:0,y:3.38,z:-4})});
export function nearFashionClerk(position){return !!position&&Number.isFinite(position.x)&&Number.isFinite(position.z)&&(position.x-FASHION_NPC.x)**2+(position.z-FASHION_NPC.z)**2<=FASHION_NPC.radius**2;}
export const FIXTURES=Object.freeze([
 {id:'fashion-clerk',x:FASHION_NPC.x,z:FASHION_NPC.z,w:1.70,d:1.38,h:2.96},
 {id:'dress-left-a',x:-9.1-SHIFT,z:-4.8,w:3.3,d:4.3,h:3.4},
 {id:'dress-left-b',x:-9.1-SHIFT,z:1.0,w:3.3,d:4.3,h:3.4},
 {id:'accessories',x:9.3+SHIFT,z:-4.2,w:3,d:5.7,h:3.3},
 {id:'shoes',x:9.3+SHIFT,z:2.5,w:3,d:4.5,h:2.8},
 {id:'cashier',x:-8.2-SHIFT,z:7.9+SHIFT,w:4.4,d:1.75,h:1.3},
 {id:'fitting-back',x:6.7+SHIFT,z:-10.65-SHIFT,w:5.4,d:.5,h:3.9},
 {id:'fitting-left',x:4.2+SHIFT,z:-8.8-SHIFT,w:.35,d:3.5,h:3.9},
 {id:'fitting-right',x:9.2+SHIFT,z:-8.8-SHIFT,w:.35,d:3.5,h:3.9},
 {id:'lounge',x:-6.9-SHIFT,z:-9.9-SHIFT,w:4.4,d:1.55,h:1.35}
]);
export function fixtureObstacles(f){
 const rows=[],nx=Math.max(1,Math.ceil(f.w/1.0)),nz=Math.max(1,Math.ceil(f.d/1.0));
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const dx=f.w/nx,dz=f.d/nz;rows.push({x:f.x-f.w/2+dx*(i+.5),z:f.z-f.d/2+dz*(j+.5),r:Math.hypot(dx,dz)/2,h:f.h});}
 return rows;
}
export function fashionCameraLimit(o,dx,dy,dz,wanted){
 let max=wanted;const h=FASHION_ROOM.cameraHalf,ceiling=FASHION_ROOM.cameraCeiling;
 for(const [p,d] of [[o.x,dx],[o.z,dz]]){if(d>1e-6)max=Math.min(max,(h-p)/d);else if(d< -1e-6)max=Math.min(max,(-h-p)/d);}
 if(dy>1e-6)max=Math.min(max,(ceiling-o.y)/dy);
 for(const f of FIXTURES){let lo=0,hi=max;const bounds=[[o.x,dx,f.x-f.w/2-.15,f.x+f.w/2+.15],[o.y,dy,-.1,f.h+.15],[o.z,dz,f.z-f.d/2-.15,f.z+f.d/2+.15]];
  for(const [p,d,a,b] of bounds){if(Math.abs(d)<1e-7){if(p<a||p>b){hi=-1;break;}}else{const t0=(a-p)/d,t1=(b-p)/d;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));}}
  if(hi>=lo&&hi>0&&lo>0)max=Math.min(max,Math.max(.18,lo-.12));
 }return Math.max(.18,max);
}
export function buildFashionRoom(T,{compact=false}={}){
 const root=new T.Group();root.name='WITH FASHION · Parisian boutique';
 const obstacles=FIXTURES.flatMap(fixtureObstacles),benches=[],benchTargets=[];
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.78,...extra});
 const m={ivory:mat(0xf5e7dd),cream:mat(0xfff1df),rose:mat(0xca8da3),blush:mat(0xe6bfc8),roseDark:mat(0x9f627c),gold:mat(0xc7a05e,{metalness:.55,roughness:.32}),wood:mat(0xb98965),wood2:mat(0xcfa884),wood3:mat(0xbd9777),dark:mat(0x314c44),glass:mat(0xf9dbaf,{emissive:0xe6a65d,emissiveIntensity:.4}),mirror:mat(0xc3dce3,{metalness:.65,roughness:.18}),rug:mat(0xd9b3bb),white:mat(0xfff8eb),blue:mat(0x9abfe6),lav:mat(0xb6a1dc),green:mat(0x6e9f91),red:mat(0xb75a79),black:mat(0x4a4249)};
 const boxGeo=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,compact?12:20,12),cylinder=new T.CylinderGeometry(1,1,1,compact?16:28),torus=new T.TorusGeometry(1,.075,8,compact?24:40),dummy=new T.Object3D(),batches=new Map();
 let offsetX=0,offsetZ=0;
 function put(g,k,x,y,z,sx,sy,sz,ry=0,rz=0){const key=g.uuid+k;if(!batches.has(key))batches.set(key,{g,k,rows:[]});batches.get(key).rows.push([x+offsetX,y,z+offsetZ,sx,sy,sz,ry,rz]);}
 const box=(k,x,y,z,w,h,d,ry=0,rz=0)=>put(boxGeo,k,x,y,z,w,h,d,ry,rz),ball=(k,x,y,z,r)=>put(sphere,k,x,y,z,r,r,r),cyl=(k,x,y,z,r,h)=>put(cylinder,k,x,y,z,r,h,r);
 function plaque(label,sub,x,y,z,w=5,h=.85,ry=0){const c=document.createElement('canvas');c.width=1024;c.height=256;const a=c.getContext('2d');if(!a)return;a.fillStyle='#314940';a.fillRect(0,0,1024,256);a.strokeStyle='#dcb779';a.lineWidth=7;a.strokeRect(12,12,1000,232);a.fillStyle='#ffe7bd';a.textAlign='center';a.textBaseline='middle';a.font='bold 82px Georgia,serif';a.fillText(label,512,sub?94:128,935);if(sub){a.font='35px sans-serif';a.fillText(sub,512,182,920);}const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));p.position.set(x+offsetX,y,z+offsetZ);p.rotation.y=ry;root.add(p);}
 // Single plank surface; subfloor never overlaps board top. Herringbone-inspired alternating oak.
 box('wood',0,-.15,0,SPAN+.4,.20,SPAN+.4);
 const nx=Math.ceil(SPAN/3),nz=Math.ceil(SPAN/.5),dx=SPAN/nx,dz=SPAN/nz;
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)box(['wood','wood2','wood3'][(j+2*i)%3],-HALF+(i+.5)*dx,-.025,-HALF+(j+.5)*dz,dx-.015,.05,dz-.014);
 for(const s of [-1,1]){
  box('ivory',s*(HALF+.1),3.9,0,.2,7.8,SPAN);box('ivory',0,3.9,s*(HALF+.1),SPAN+.4,7.8,.2);
  box('rose',s*(HALF-.06),.48,0,.11,.96,SPAN-.2);box('rose',0,.48,s*(HALF-.06),SPAN-.2,.96,.11);
  for(const y of [.12,1.02,5.6,7.32]){box('gold',s*(HALF-.14),y,0,.09,.065,SPAN-.2);box('gold',0,y,s*(HALF-.14),SPAN-.2,.065,.09);}
  for(const z of [-14,-7,0,7,14]){box('cream',s*(HALF-.17),3.68,z,.24,5.1,.26);box('gold',s*(HALF-.24),1.14,z,.33,.12,.36);}
  for(const x of [-14,-7,7,14])box('cream',x,3.68,s*(HALF-.17),.26,5.1,.24);
 }
 box('cream',0,7.9,0,SPAN+.4,.2,SPAN+.4);
 for(const x of [-12,-6,0,6,12])box('blush',x,7.65,0,.28,.23,SPAN-.2);
 // Inward-facing entry and decorative illuminated transom.
 offsetZ=SHIFT;
 box('dark',0,1.92,11.89,3.5,3.84,.11);
 for(const x of [-.83,.83]){box('glass',x,2.02,11.80,1.46,2.83,.06);box('gold',x,2.02,11.75,.07,2.86,.07);}
 for(const x of [-.19,.19])box('gold',x,1.55,11.70,.08,.34,.13);
 for(const x of [-1.78,1.78])box('gold',x,1.94,11.73,.14,3.88,.16);
 box('gold',0,3.89,11.73,3.72,.14,.16);plaque('EXIT','위드스퀘어',0,4.55,11.76,3.7,.85,Math.PI);
 offsetZ=-SHIFT;plaque('WITH FASHION','FASHION  ·  ACCESSORIES  ·  LIFESTYLE',0,5.1,-11.81,9.8,1.3);offsetZ=0;
 // Side-wall decorative warm windows and brass insets.
 for(const s of [-1,1])for(const z of [-10,0,10]){box('glass',s*(HALF-.24),4.3,z,.05,2.5,3.1);for(const d of [-1.58,0,1.58])box('gold',s*(HALF-.30),4.3,z+d,.08,2.65,.08);for(const y of [3.0,5.6])box('gold',s*(HALF-.30),y,z,.09,.08,3.25);}
 // Keep the central runway carpet; leave the clerk approach open.
 const runway={x:0,z:4.6+SHIFT/2,w:4.8,d:10.1+SHIFT,y:.042};
 box('rug',runway.x,.021,runway.z,runway.w,.042,runway.d);
 for(const x of [-2.24,2.24])box('gold',x,.049,runway.z,.045,.012,runway.d-.3);
 function dress(x,z,y,k,scale=1,ry=0){const g=new T.Group();g.position.set(x+offsetX,y,z+offsetZ);g.rotation.y=ry;g.scale.setScalar(scale);root.add(g);
  const shape=new T.Shape();shape.moveTo(-.27,.64);shape.quadraticCurveTo(0,.48,.27,.64);shape.lineTo(.36,.33);shape.lineTo(.25,.04);shape.quadraticCurveTo(.59,-.46,.71,-.89);shape.quadraticCurveTo(0,-1.05,-.71,-.89);shape.quadraticCurveTo(-.59,-.46,-.25,.04);shape.lineTo(-.36,.33);shape.closePath();
  const obj=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.24,bevelEnabled:true,bevelThickness:.055,bevelSize:.05,bevelSegments:compact?1:2,steps:1}),m[k]);obj.position.z=-.12;g.add(obj);
  const belt=new T.Mesh(boxGeo,m.gold);belt.scale.set(.55,.085,.36);belt.position.y=.05;g.add(belt);
  const stand=new T.Mesh(cylinder,m.gold);stand.scale.set(.065,.95,.065);stand.position.y=-1.14;g.add(stand);
  const foot=new T.Mesh(cylinder,m.gold);foot.scale.set(.35,.08,.35);foot.position.y=-1.60;g.add(foot);
 }
 // Independent boutique clerk: a cream rabbit with lavender uniform, gold brooch and name tag.
 // Open aisle in front of the NPC.
 const clerk=new T.Group();clerk.name='WITH FASHION · 점원 NPC';clerk.position.set(FASHION_NPC.x,.05,FASHION_NPC.z);root.add(clerk);
 const plush=new T.Group();clerk.add(plush);
 const npcM={fur:mat(0xffe6b5),ear:mat(0xf1b6b4),jacket:mat(0x9c84bc),lapel:mat(0xe4d4f2),skirt:mat(0x685479),dark:mat(0x453438),cheek:mat(0xf3afaa),gold:m.gold,cream:m.cream};
 function oval(parent,k,x,y,z,sx,sy,sz,rz=0){const o=new T.Mesh(sphere,npcM[k]);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.z=rz;parent.add(o);return o;}
 function detail(parent,k,x,y,z,w,h,d,rz=0){const o=new T.Mesh(boxGeo,npcM[k]);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.z=rz;parent.add(o);return o;}
 oval(plush,'fur',0,.75,0,.66,.69,.47);
 oval(plush,'jacket',0,.86,.015,.665,.55,.48);
 oval(plush,'skirt',0,.38,0,.69,.28,.49);
 for(const side of [-1,1]){
  oval(plush,'fur',side*.33,.17,.15,.28,.16,.36);
  oval(plush,'jacket',side*.64,.86,.015,.18,.36,.21,side*.22);
  oval(plush,'fur',side*.67,.62,.08,.18,.18,.19);
  detail(plush,'lapel',side*.18,1.15,.451,.15,.34,.055,-side*.44);
 }
 oval(plush,'gold',0,.94,.5,.075,.075,.045);
 oval(plush,'gold',0,.72,.49,.055,.055,.035);
 detail(plush,'gold',.30,1.02,.454,.24,.12,.04);detail(plush,'cream',.30,1.02,.478,.17,.063,.009);
 const face=new T.Group();face.position.y=1.60;plush.add(face);
 oval(face,'fur',0,0,0,.78,.63,.60);
 for(const side of [-1,1]){
  const ear=new T.Group();ear.position.set(side*.34,.44,-.015);ear.rotation.z=-side*.15;face.add(ear);
  oval(ear,'fur',0,.39,0,.205,.60,.20);
  oval(ear,'ear',0,.41,.157,.106,.43,.05);
  oval(face,'dark',side*.29,.035,.552,.069,.100,.037);
  oval(face,'cheek',side*.46,-.14,.478,.128,.066,.043);
 }
 oval(face,'dark',0,-.095,.599,.051,.036,.026);
 const smile=new T.Mesh(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(-.115,-.18,.586),new T.Vector3(0,-.26,.622),new T.Vector3(.115,-.18,.586)),compact?8:14,.018,6,false),npcM.dark);face.add(smile);
 // Small beret tilted beside one ear.
 oval(face,'jacket',-.40,.48,.06,.36,.13,.29,.21);oval(face,'gold',-.43,.59,.065,.052,.055,.05);
 const clerkName=document.createElement('canvas');clerkName.width=512;clerkName.height=128;const nc=clerkName.getContext('2d');
 if(nc){nc.fillStyle='#314940';nc.fillRect(12,12,488,104);nc.strokeStyle='#dcb779';nc.lineWidth=4;nc.strokeRect(14,14,484,100);nc.fillStyle='#fff2d7';nc.font='bold 48px sans-serif';nc.textAlign='center';nc.textBaseline='middle';nc.fillText('위드패션 점원',256,65);const tex=new T.CanvasTexture(clerkName);tex.colorSpace=T.SRGBColorSpace;const sign=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));sign.position.set(0,3.04,0);sign.scale.set(1.95,.49,1);clerk.add(sign);}
 function updateClerk(t,player){if(!Number.isFinite(t))return;plush.scale.y=1+.012*Math.sin(t*2.2);if(player&&nearFashionClerk(player)){const desired=Math.atan2(player.x-FASHION_NPC.x,player.z-FASHION_NPC.z);face.rotation.y=Math.max(-.45,Math.min(.45,desired))*.65;}else face.rotation.y=0;}

 // Two freestanding dress racks along left side, open circulation on the center side.
 offsetX=-SHIFT;
 for(const [z,colors] of [[-4.8,['blush','lav','blue']],[1,['red','white','green']]]){
  box('ivory',-9.1,.19,z,3.25,.38,4.25);box('gold',-9.1,.39,z,3.15,.07,4.15);
  for(const zz of [z-1.75,z+1.75]){box('gold',-9.1,1.65,zz,.13,2.6,.13);ball('gold',-9.1,3.0,zz,.13);}
  box('gold',-9.1,2.96,z,.12,.12,3.6);
  colors.forEach((k,i)=>dress(-9.1,z-1.25+i*1.25,1.93,k,.84,Math.PI/2));
 }
 plaque('DRESSES','의상 · 코스튬',-11.68,6.3,-2,5,.9,Math.PI/2);
 // Right display shelves with physical hat and shoe models.
 offsetX=SHIFT;
 for(const [z,depth,levels] of [[-4.2,5.7,3],[2.5,4.5,2]]){
  box('ivory',9.8,1.55,z,.28,3.1,depth);
  for(let i=0;i<levels;i++){const y=.50+i*.91;box('cream',9.25,y,z,2.9,.15,depth);box('gold',7.8,y+.02,z,.08,.12,depth);
   for(let j=0;j<3;j++){const zz=z+(j-1)*1.35,k=['rose','lav','blue'][(i+j)%3];
    if(levels===3){cyl(k,9.0,y+.14,zz,.40,.10);put(sphere,k,9.0,y+.36,zz,.29,.27,.29);}
    else{for(const d of [-.18,.18]){put(sphere,k,9.0,y+.24,zz+d,.35,.16,.14);box('gold',9.19,y+.13,zz+d,.12,.12,.18);}}
   }
  }
  for(const zz of [z-depth/2+.08,z+depth/2-.08])box('gold',9.25,1.58,zz,.12,3.1,.12);
 }
 plaque('ACCESSORIES','모자 · 신발 · 장신구',11.68,6.3,-1,6,.9,-Math.PI/2);
 // Checkout counter is a display prop until the purchasing stage.
 offsetX=-SHIFT;offsetZ=SHIFT;
 box('roseDark',-8.2,.57,7.9,4.3,1.14,1.62);box('cream',-8.2,1.19,7.9,4.55,.17,1.84);box('gold',-8.2,.18,8.75,4.25,.07,.07);
 box('dark',-7.35,1.45,7.9,.85,.36,.48);box('glass',-7.35,1.68,7.9,.78,.18,.10);
 plaque('CASHIER','상품 판매 준비 중',-8.2,2.62,8.82,3.7,.77);
 // Fitting alcove open toward the main aisle; stylized mirror (not a live reflection).
 offsetX=SHIFT;offsetZ=-SHIFT;
 for(const x of [4.2,9.2]){box('blush',x,1.95,-8.8,.35,3.9,3.5);box('gold',x,3.94,-8.8,.42,.12,3.55);}
 box('rose',6.7,1.95,-10.65,5.4,3.9,.5);box('gold',6.7,2.03,-10.32,2.25,3.6,.12);box('mirror',6.7,2.03,-10.23,2.06,3.42,.07);
 box('rug',6.7,.018,-8.7,3.6,.036,2.7);
 plaque('FITTING ROOM','미리보기 준비 중',6.7,4.55,-10.30,4.6,.85);
 // Rear lounge, decorative upholstered bench and cushions.
 offsetX=-SHIFT;offsetZ=-SHIFT;
 box('roseDark',-6.9,.31,-9.9,4.4,.62,1.48);box('blush',-6.9,.79,-9.9,4.05,.35,1.35);box('rose',-6.9,1.12,-10.49,4.4,.75,.36);
 for(const x of [-8.87,-4.93])box('rose',x,.95,-9.9,.3,.65,1.5);
 // Three chandeliers remain human scale; spread along the extended aisle.
 offsetX=0;offsetZ=0;
 for(const z of [-11,0,11]){
  cyl('gold',0,6.86,z,.07,1.5);cyl('gold',0,6.05,z,.27,.21);
  const ring=new T.Mesh(new T.TorusGeometry(1.06,.07,8,compact?24:48),m.gold);ring.rotation.x=-Math.PI/2;ring.position.set(0,5.83,z);root.add(ring);
  for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.cos(a)*1.05,zz=z+Math.sin(a)*1.05;cyl('gold',x,5.98,zz,.08,.33);ball('glass',x,6.24,zz,.14);}
  const light=new T.PointLight(0xffd6a5,compact?42:55,24,2);light.position.set(0,5.6,z);light.castShadow=false;root.add(light);
 }
 for(const {g,k,rows} of batches.values()){const b=new T.InstancedMesh(g,m[k],rows.length);b.receiveShadow=true;rows.forEach(([x,y,z,sx,sy,sz,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();root.add(b);}
 return {root,walkableSurfaces:[runway,{x:6.7+SHIFT,z:-8.7-SHIFT,w:3.6,d:2.7,y:.036}],obstacles,benches,benchTargets,limit:FASHION_ROOM.limit,shellHalf:FASHION_ROOM.cameraHalf,shellCeiling:FASHION_ROOM.cameraCeiling,spawn:{...FASHION_ROOM.spawn},door:{...FASHION_ROOM.door,front:{...FASHION_ROOM.door.front}},cameraLimit:fashionCameraLimit,npc:FASHION_NPC,nearNPC:nearFashionClerk,update:updateClerk};
}
