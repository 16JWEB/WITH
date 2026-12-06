// Stage 2 · admin meadow only. Procedural materials, smooth lathe surfaces, instanced timber detail.
export function windmillSpec(){
 return {height:18,baseRadius:3.65,bodyRadius:3.25,hubHeight:12,hubZ:3.45,bladeRadius:6,bladeCount:4,rotationSpeed:.24,profile:[[3.25,.64],[3.23,3.25],[3.08,3.65],[2.84,5.2],[2.65,7.5],[2.47,10],[2.35,12.5],[2.36,13.65]],roof:[[2.65,13.55],[2.78,13.7],[2.74,13.95],[2.45,14.25],[2.15,14.9],[1.65,15.85],[1.12,16.65],[.62,17.25],[.16,17.72],[.06,17.82]]};
}
export function buildDutchWindmill(T,{x,z,y,compact=false}){
 const spec=windmillSpec(),root=new T.Group(),rotor=new T.Group(),tau=Math.PI*2;
 root.name='Dutch windmill · timber smock and brick base';root.position.set(x,y,z);
 let seed=24791;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 function tex(kind){
  const size=compact?256:512,c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');
  g.scale(size/512,size/512);
  if(kind==='brick'){
   g.fillStyle='#bba78f';g.fillRect(0,0,512,512);
   for(let row=0;row<16;row++)for(let col=-1;col<8;col++){const bx=col*64+(row%2)*32,by=row*32;const n=rnd();g.fillStyle=`hsl(${17+n*13},${30+n*14}%,${41+n*15}%)`;g.fillRect(bx+2,by+2,60,28);g.fillStyle='rgba(255,224,190,.16)';g.fillRect(bx+3,by+3,58,2);g.fillStyle='rgba(72,40,28,.20)';g.fillRect(bx+3,by+27,58,2);}
  }else if(kind==='roof'){
   g.fillStyle='#514337';g.fillRect(0,0,512,512);
   for(let row=0;row<24;row++)for(let col=-1;col<16;col++){const bx=col*32+(row%2)*16,by=row*22;g.fillStyle=`hsl(${24+rnd()*12},${16+rnd()*14}%,${24+rnd()*14}%)`;g.fillRect(bx+1,by+1,30,20);g.fillStyle='rgba(16,12,9,.25)';g.fillRect(bx+1,by+19,30,2);}
  }else{
   g.fillStyle='#a77c50';g.fillRect(0,0,512,512);
   for(let i=0;i<16;i++){const bx=i*32;g.fillStyle=`hsl(${30+rnd()*9},${28+rnd()*18}%,${48+rnd()*15}%)`;g.fillRect(bx,0,31,512);g.fillStyle='rgba(53,32,16,.27)';g.fillRect(bx,0,1.7,512);}
   for(let i=0;i<360;i++){const xx=rnd()*512,yy=rnd()*512;g.strokeStyle=rnd()<.5?'rgba(67,43,24,.11)':'rgba(255,227,166,.15)';g.lineWidth=.5+rnd()*1.2;g.beginPath();g.moveTo(xx,yy);g.bezierCurveTo(xx+3,yy+30,xx-3,yy+70,xx,yy+120);g.stroke();}
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=compact?2:4;return t;
 }
 const woodMap=tex('wood'),brickMap=tex('brick'),roofMap=tex('roof');
 const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.85,...extra});
 const mats={brick:std(0xf3dfc8,{map:brickMap,...(!compact?{bumpMap:brickMap,bumpScale:.075}:{})}),wood:std(0xd5b98d,{map:woodMap,...(!compact?{bumpMap:woodMap,bumpScale:.032}:{})}),roof:std(0xa99b86,{map:roofMap,...(!compact?{bumpMap:roofMap,bumpScale:.048}:{})}),trim:std(0x62492f),cream:std(0xffefd1),green:std(0x486c51),glass:std(0x598898,{roughness:.31,metalness:.12}),stone:std(0xb9afa0),iron:std(0x3e4140,{metalness:.45,roughness:.49}),cloth:std(0xe7d3a8,{side:T.DoubleSide,roughness:1}),black:std(0x382d24)};
 const box=new T.BoxGeometry(1,1,1),cyl=new T.CylinderGeometry(1,1,1,compact?12:20),ball=new T.SphereGeometry(1,compact?12:20,12),dummy=new T.Object3D();
 function mesh(g,m,x,y,z,parent=root,sx=1,sy=1,sz=1){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function lathe(profile,m){const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(p[0],p[1])),compact?40:64);return mesh(g,m,0,0,0);}
 function ring(radius,tube,y,m){const g=new T.TorusGeometry(radius,tube,compact?6:10,compact?40:64);const o=mesh(g,m,0,y,0);o.rotation.x=Math.PI/2;return o;}
 const staticParts=new Map(),bladeParts=new Map();
 function part(map,m,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){if(!map.has(m))map.set(m,[]);map.get(m).push([x,y,z,sx,sy,sz,rx,ry,rz]);}
 function flush(map,parent){for(const [m,rows] of map){const b=new T.InstancedMesh(box,m,rows.length);b.castShadow=true;b.receiveShadow=true;rows.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();b.setMatrixAt(i,dummy.matrix);});b.instanceMatrix.needsUpdate=true;b.computeBoundingSphere();parent.add(b);}}
 // Curved brick plinth, stepped stone sill, gently tapering wooden tower and shingled cap.
 lathe([[0,.02],[3.48,.02],[3.65,.16],[3.65,.38],[3.46,.52],[3.25,.64]],mats.stone);
 lathe([[3.25,.60],[3.25,3.20],[3.21,3.32]],mats.brick);
 ring(3.25,.10,3.28,mats.stone);ring(3.27,.085,.69,mats.stone);
 lathe(spec.profile.filter(p=>p[1]>=3.25),mats.wood);
 ring(3.10,.075,3.65,mats.trim);ring(2.84,.07,5.20,mats.trim);ring(2.47,.075,10,mats.trim);ring(2.39,.105,13.58,mats.trim);
 lathe(spec.roof,mats.roof);ring(2.72,.10,13.77,mats.cream);
 mesh(ball,mats.iron,0,17.85,0,root,.15,.15,.15);
 // Vertical timber ribs follow the smock's varying radius rather than a straight cylinder.
 const sides=compact?12:16;
 for(let k=0;k<sides;k++){const a=k*tau/sides;for(let j=2;j<spec.profile.length-1;j++){const [r0,y0]=spec.profile[j],[r1,y1]=spec.profile[j+1];const mid=(r0+r1)/2+.025,delta=r1-r0;part(staticParts,mats.trim,Math.sin(a)*mid,(y0+y1)/2,Math.cos(a)*mid,.085,Math.hypot(delta,y1-y0),.11,Math.atan2(delta,y1-y0),a,0);}}
 function panel(a,y,r,w,h,door=false){
  const p=new Map();part(p,mats.trim,0,0,0,w+.24,h+.22,.14);
  part(p,door?mats.green:mats.glass,0,0,.095,w,h,.10);
  const f=door?mats.cream:mats.green;
  for(const u of [-1,1]){part(p,f,u*w*.50,0,.18,.105,h+.12,.11);part(p,f,0,u*h*.50,.18,w+.13,.105,.11);}
  if(door){for(let i=-2;i<=2;i++)part(p,mats.trim,i*w/5,0,.153,.025,h*.93,.018);part(p,mats.cream,0,h*.24,.18,w,.10,.1);part(p,mats.cream,0,-h*.25,.18,w,.10,.1);part(p,mats.iron,w*.30,-.10,.25,.09,.09,.10);}
  else{part(p,mats.cream,0,0,.18,.085,h,.10);part(p,mats.cream,0,0,.18,w,.085,.10);part(p,mats.cream,0,-h*.55,.17,w+.30,.14,.33);
   for(const u of [-1,1]){part(p,mats.green,u*(w*.5+.27),0,.09,.40,h,.10);part(p,mats.cream,u*(w*.5+.27),h*.34,.16,.40,.06,.07);part(p,mats.cream,u*(w*.5+.27),-h*.34,.16,.40,.06,.07);}}
  // Merge all window and door trim into the shared static material batches.
  const sa=Math.sin(a),ca=Math.cos(a);
  for(const [m,rows] of p)for(const [px,py,pz,sx,sy,sz,rx,ry,rz] of rows)part(staticParts,m,sa*(r+pz)+ca*px,y+py,ca*(r+pz)-sa*px,sx,sy,sz,rx,ry+a,rz);
 }
 panel(0,1.39,3.24,1.50,2.45,true);
 for(const a of [Math.PI/2,Math.PI,Math.PI*1.5])panel(a,1.75,3.24,.87,1.03);
 for(const a of [Math.PI/2,Math.PI,Math.PI*1.5,0])panel(a,6.35,2.78,1.0,1.38);
 for(const a of [Math.PI/2,Math.PI,Math.PI*1.5])panel(a,10.65,2.45,.70,.94);
 // Small brick arch above door, pale keystone and threshold; all within the collision footprint.
 for(let i=0;i<9;i++){const a=Math.PI*i/8;part(staticParts,i===4?mats.stone:mats.brick,Math.cos(a)*.91,2.65+Math.sin(a)*.45,3.30,.19,.28,.21,0,0,a-Math.PI/2);}
 part(staticParts,mats.stone,0,.18,3.39,1.9,.26,.48);
 // Four real lattice sails; all tips stay within a six-unit swept radius.
 rotor.name='Four wooden lattice sails';rotor.position.set(0,spec.hubHeight,spec.hubZ);root.add(rotor);
 for(let k=0;k<4;k++){
  const a=k*Math.PI/2,arm=new T.Group();arm.rotation.z=a;rotor.add(arm);
  const rows=new Map(),p=(m,x,y,z,sx,sy,sz,rz=0)=>part(rows,m,x,y,z,sx,sy,sz,0,0,rz);
  p(mats.trim,0,3.12,0,.22,5.48,.25);
  p(mats.cream,.72,3.82,.03,.11,3.65,.14);
  p(mats.trim,-.10,3.82,.03,.11,3.65,.14);
  for(let j=0;j<=11;j++)p(mats.trim,.31,2.0+j*.33,.045,.86,.075,.12);
  p(mats.cream,.30,3.84,.05,.065,3.65,.10);
  // Small sailcloth panel leaves most of the wooden lattice visibly open.
  p(mats.cloth,.31,4.84,-.045,.76,1.55,.045);
  p(mats.trim,.30,5.70,.02,.86,.10,.17);
  flush(rows,arm);
 }
 const shaft=mesh(cyl,mats.iron,0,spec.hubHeight,2.99,root,.24,1.18,.24);shaft.rotation.x=Math.PI/2;
 mesh(ball,mats.cream,0,0,.20,rotor,.46,.46,.25);mesh(ball,mats.iron,0,0,.39,rotor,.21,.21,.12);
 flush(staticParts,root);
 // Engine navigation is 2D: only solid building footprint blocks ground routes.
 // Camera spheres are world-space, including a conservative high-altitude swept sail envelope.
 const cameraSpheres=[];
 for(const [h,r] of [[.7,3.65],[2.4,3.25],[4.1,3.0],[6.6,2.8],[9,2.55],[11.5,2.45],[13.8,2.75],[15.5,1.9],[17,1.05]])cameraSpheres.push({x,y:y+h,z,r});
 for(const dx of [-4,-2,0,2,4])for(const dy of [-4,-2,0,2,4])if(Math.hypot(dx,dy)<=5.8)cameraSpheres.push({x:x+dx,y:y+spec.hubHeight+dy,z:z+spec.hubZ,r:1.7});
 for(const [dx,dy] of [[5,0],[-5,0],[0,5],[0,-5]])cameraSpheres.push({x:x+dx,y:y+spec.hubHeight+dy,z:z+spec.hubZ,r:1.25});
 // Door threshold protrudes slightly; use a separate circle to avoid overly blocking the plateau.
 const obstacles=[{x,z,r:3.66,h:18,cameraSpheres},{x,z:z+3.42,r:.76,h:.4,cameraSpheres:[]}];
 return {root,obstacles,rotor,spec,update(t){rotor.rotation.z=(t*spec.rotationSpeed)%(tau);}};
}
