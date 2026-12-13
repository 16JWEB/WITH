// Released Wind Garden game house; independent of winter and admin-only rooms.
import {GAME_HALL_SPEC,gameHallDoor,gameHallCameraLimit} from './game-house-room-release.js?v=hall60-2';
import {arcadeCameraLimit} from './abc-arcade-stage2.js?v=3';
export function buildMeadowGameRoom(T,compact=false){
 const root=new T.Group(),obstacles=[],bounds=[],benches=[],benchTargets=[];root.name='WITH · Wind Garden game house';
 const s=GAME_HALL_SPEC,mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.78,...extra}),lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const mats={oak:mat(0xc79c65),edge:mat(0x90643e),floor:mat(0xd9b987,{roughness:.56}),floor2:mat(0xcdaa79,{roughness:.59}),cream:mat(0xf3e9d1),sage:mat(0x98b394),sage2:mat(0x63876b),linen:mat(0xf7f0df),gold:mat(0xb99959,{metalness:.4,roughness:.43}),dark:mat(0x53513c),leaf:mat(0x6d9b56),leaf2:mat(0x97bd6b),soil:mat(0x624a34),rose:mat(0xdca5b5),petal:mat(0xffe8c2),lavender:mat(0xb3a5d6),glow:lit(0xffedc7)};
 const box=new T.BoxGeometry(1,1,1),sphere=new T.SphereGeometry(1,compact?8:14,compact?6:10),cyl=new T.CylinderGeometry(1,1,1,compact?10:18),dummy=new T.Object3D(),batches=new Map();
 let zoneX=0,zoneZ=0;
 function put(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){x+=zoneX;z+=zoneZ;const k=key+':'+geo.uuid;if(!batches.has(k))batches.set(k,{key,geo,items:[]});batches.get(k).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);}
 const B=(k,...a)=>put(k,box,...a),O=(k,...a)=>put(k,sphere,...a),C=(k,...a)=>put(k,cyl,...a);
 function solid(x,z,w,d,h,camera=true){x+=zoneX;z+=zoneZ;if(camera)bounds.push({min:[x-w/2,0,z-d/2],max:[x+w/2,h,z+d/2]});const n=Math.max(1,Math.ceil(Math.max(w,d)/Math.min(w,d)));for(let i=0;i<n;i++){const f=(i+.5)/n-.5;obstacles.push({x:x+(w>d?f*w:0),z:z+(d>=w?f*d:0),r:Math.hypot(Math.min(w,d)/2,Math.max(w,d)/n/2),h});}}
 function art(w,h,draw){const cv=document.createElement('canvas');cv.width=compact?Math.min(w,512):w;cv.height=Math.round(cv.width*h/w);const c=cv.getContext('2d');if(!c)return null;draw(c,cv.width,cv.height);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:4;return t;}
 function picture(name,tex,w,h,x,y,z,ry=0,rx=0,floor=false){if(!tex)return;const m=new T.Mesh(new T.PlaneGeometry(w,h),floor?new T.MeshStandardMaterial({map:tex,roughness:.95}):new T.MeshBasicMaterial({map:tex,toneMapped:false}));m.name=name;m.position.set(x,y,z);m.rotation.set(rx,ry,0);root.add(m);}
 // Continuous plank floor, white plaster, sage wainscoting and pale oak ceiling.
 B('floor2',0,-.15,0,60.35,.20,60.35);
 for(let j=0;j<120;j++){const z=-29.75+j*.5,off=j%2?.6:0,edges=[-29.99,-20+off,-10+off,0+off,10+off,20+off,29.99];for(let i=0;i<6;i++)B((i+j)%5===0?'floor2':'floor',(edges[i]+edges[i+1])/2,-.02,z,edges[i+1]-edges[i]-.018,.04,.485);}
 for(const side of [-1,1]){
  B('cream',side*30.07,7.25,0,.2,14.5,60.2);B('cream',0,7.25,side*30.07,60.2,14.5,.2);
  B('sage',side*29.91,1.37,0,.12,2.74,59.8);B('sage',0,1.37,side*29.91,59.8,2.74,.12);
  for(const y of [.18,2.78,10.65]){B('oak',side*29.77,y,0,.2,.22,59.8);B('oak',0,y,side*29.77,59.8,.22,.2);}
  for(let j=0;j<30;j++){const p=-29+j*2;B('sage2',side*29.82,1.4,p,.035,2.56,.055);B('sage2',p,1.4,side*29.82,.055,2.56,.035);}
  for(const z of [-29.5,-22.2,-14.8,-7.4,0,7.4,14.8,22.2,29.5])B('oak',side*29.73,7.15,z,.31,14.3,.36);
 }
 B('cream',0,14.6,0,60.4,.2,60.4);for(let j=-6;j<=6;j++)B('oak',0,14.03,j*4.3,59.8,.55,.37);
 for(const x of [-22.2,-14.8,-7.4,0,7.4,14.8,22.2])B('edge',x,14.05,0,.32,.42,59.8);
 // Wide garden window artwork with layered hills, windmill, meadow flowers.
 const scenery=art(768,512,(c,w,h)=>{const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#9ed7ed');sky.addColorStop(.63,'#e7f3e0');sky.addColorStop(1,'#f9f0cc');c.fillStyle=sky;c.fillRect(0,0,w,h);
 for(let i=0;i<5;i++){c.fillStyle='rgba(255,255,255,.74)';c.beginPath();c.ellipse(w*(.11+i*.21),h*(.15+(i%2)*.09),w*.10,h*.032,0,0,Math.PI*2);c.fill();}
 for(let j=0;j<3;j++){c.fillStyle=['#a9c9a0','#83b68b','#a4c67e'][j];c.beginPath();c.moveTo(0,h);for(let i=0;i<=60;i++)c.lineTo(w*i/60,h*(.51+j*.12+.06*Math.sin(i*.14+j*2)+.03*Math.cos(i*.23)));c.lineTo(w,h);c.closePath();c.fill();}
 const x=w*.72,y=h*.55;c.fillStyle='#f3e3c5';c.beginPath();c.moveTo(x-w*.037,y+h*.14);c.lineTo(x+w*.037,y+h*.14);c.lineTo(x+w*.024,y-h*.085);c.lineTo(x-w*.024,y-h*.085);c.fill();c.fillStyle='#88644d';c.beginPath();c.moveTo(x-w*.038,y-h*.08);c.lineTo(x,y-h*.13);c.lineTo(x+w*.038,y-h*.08);c.fill();c.save();c.translate(x,y-h*.05);c.rotate(-.35);for(let k=0;k<4;k++){c.rotate(Math.PI/2);c.fillStyle='#fff4da';c.fillRect(-w*.009,-h*.15,w*.018,h*.13);c.strokeStyle='#927353';c.lineWidth=2;c.strokeRect(-w*.009,-h*.15,w*.018,h*.13);}c.restore();
 for(let i=0;i<180;i++){const x=((i*137+23)%997)/997*w,y=h*(.78+((i*83)%251)/251*.22);c.fillStyle=['#fff0c5','#eab0bd','#d2b5e9'][i%3];c.beginPath();c.arc(x,y,Math.max(1,h*.0035),0,Math.PI*2);c.fill();}});
 for(const x of [-10,-4,4,10]){
  B('edge',x,4,-29.84,4.05,5.18,.24);picture('Garden view',scenery,3.65,4.78,x,4,-29.65);
  for(const dx of [-1.9,0,1.9])B('oak',x+dx,4,-29.48,.12,5.02,.25);
  for(const dy of [-2.47,0,2.47])B('oak',x,4+dy,-29.47,4.04,.14,.25);
  B('oak',x,1.4,-29.39,4.27,.2,.49);
  for(const side of [-1,1])for(let j=0;j<7;j++){const z=-29.17+.07*Math.sin(j*1.8);B('linen',x+side*(1.87-j*.08),4,z,.105,4.75,.14);}
 }
 // Arched-looking exit framed by oak and sage; exact original hall exit coordinates.
 B('edge',0,1.59,29.76,2.24,3.12,.20);B('sage2',0,1.43,29.58,1.76,2.8,.12);O('gold',.56,1.18,29.47,.08,.08,.08);
 B('linen',0,2.22,29.47,1.12,.62,.065);B('oak',0,2.22,29.42,.07,.63,.08);
 // Sign and rugs share one canvas per artwork.
 const sign=art(1024,300,(c,w,h)=>{c.fillStyle='#456a53';c.fillRect(0,0,w,h);c.strokeStyle='#d8c18a';c.lineWidth=w*.008;c.strokeRect(w*.025,h*.075,w*.95,h*.85);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff4d8';c.font='bold '+w*.057+'px sans-serif';c.fillText('WITH GARDEN HOUSE',w/2,h*.43);c.font='bold '+w*.026+'px sans-serif';c.fillText('LEARN  ·  PLAY  ·  BLOOM',w/2,h*.72);});
 B('oak',0,8.15,-29.76,10.3,3,.22);picture('Garden house sign',sign,10,2.8,0,8.15,-29.60);
 const rug=art(512,512,(c,w,h)=>{c.fillStyle='#d8e4c9';c.fillRect(0,0,w,h);c.strokeStyle='#63886c';c.lineWidth=w*.018;c.strokeRect(w*.04,h*.04,w*.92,h*.92);c.strokeStyle='#a5b98a';c.lineWidth=w*.008;c.strokeRect(w*.08,h*.08,w*.84,h*.84);for(let i=0;i<16;i++){c.save();c.translate(w*.5,h*.5);c.rotate(i*Math.PI/8);c.fillStyle=i%2?'#8dad89':'#f5ead0';c.beginPath();c.ellipse(0,-h*.28,w*.026,h*.08,0,0,Math.PI*2);c.fill();c.restore();}c.textAlign='center';c.textBaseline='middle';c.fillStyle='#52765a';c.font='bold '+w*.15+'px sans-serif';c.fillText('W',w/2,h/2);});
 picture('Botanical lounge rug',rug,8.2,8.2,-24.4,.016,-1,0,-Math.PI/2,true);
 zoneX=-15;
 // Reading sofa and seat targets, kept away from east arcade row.
 B('oak',-12.7,.38,-1,2.45,.52,6.4);B('sage2',-13.45,1.30,-1,.65,1.80,6.3);
 for(const z of [-3,-1,1]){B('linen',-12.12,.83,z,1.95,.48,1.92);O('sage',-12.89,1.48,z,.44,.78,.96);O('rose',-12.45,1.42,z+.52,.32,.42,.32);}
 for(const z of [-4.05,2.05]){B('oak',-12.7,.85,z,2.3,.8,.48);B('linen',-12.7,1.27,z,2.2,.32,.55);}
 solid(-12.7,-1,2.9,6.5,2.25,false);bounds.push({min:[-28.83,0,-4.25],max:[-27.95,2.25,2.25]});for(const z of [-4.05,2.05])bounds.push({min:[-28.85,0,z-.3],max:[-26.55,1.45,z+.3]});
 const pickMat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 for(const [n,z] of [-3,-1,1].entries()){const id='garden-sofa-'+n;benches.push({id,kind:'sofa',x:-12.12,z,y:0,yaw:Math.PI/2,seatY:1.07,front:{x:-10.15,z},frontRange:3.4,seatOffset:.18,allowVault:false});const p=new T.Mesh(new T.BoxGeometry(2.55,2.22,1.98),pickMat);p.position.set(-12.6,1.12,z);p.userData.benchId=id;root.add(p);benchTargets.push(p);}
 for(const b of benches){b.x-=15;b.front.x-=15;}for(const p of benchTargets)p.position.x-=15;
 // Coffee table, book shelf and low garden console.
 C('oak',-7.6,.83,-1,1.12,.19,1.65);C('edge',-7.6,.40,-1,.14,.72,.14);C('oak',-7.6,.08,-1,.63,.13,.63);solid(-7.6,-1,2.25,3.3,1.15);
 B('lavender',-7.9,.98,-1.6,.65,.12,.82);B('linen',-7.9,1.05,-1.6,.57,.04,.72);C('cream',-7.35,1.12,-.4,.24,.30,.24);O('rose',-7.35,1.43,-.4,.22,.22,.22);
 B('oak',-13.7,2.1,-9.5,.48,4.2,4.8);for(const z of [-11.83,-7.17])B('edge',-13.08,2.1,z,1.25,4.2,.22);for(let j=0;j<5;j++){const y=.23+j*.95;B('oak',-13.08,y,-9.5,1.35,.15,4.8);for(let k=0;k<9;k++){if((j+k)%5===0)continue;const h=.48+.12*((j+k)%3);B(['sage2','rose','lavender','linen','gold'][(j+k)%5],-13.0,y+.08+h/2,-11.35+k*.43,.58,h,.26);}}solid(-13.2,-9.5,1.7,5,4.35);
 zoneX=0;zoneZ=-15;
 B('oak',0,.61,-13.68,12.1,1.17,1.15);B('cream',0,.63,-13.03,11.9,.84,.08);for(let k=-5;k<=5;k+=2){B('sage',k,.63,-12.96,1.75,.72,.07);O('gold',k,.66,-12.88,.07,.07,.07);}solid(0,-13.68,12.3,1.4,1.3);
 function plant(x,z,y=0,size=1,flower=false){C('cream',x,y+.37*size,z,.54*size,.74*size,.54*size);C('soil',x,y+.75*size,z,.48*size,.045,.48*size);for(let i=0;i<11;i++){const a=i*2.399963,r=(.27+i%3*.13)*size,h=(.9+i%4*.19)*size;O(i%2?'leaf':'leaf2',x+Math.cos(a)*r,y+h,z+Math.sin(a)*r,.22*size,.48*size,.16*size,Math.sin(a)*.58,a,Math.cos(a)*.58);if(flower&&i%3===0){const xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r,yy=y+h+.36*size;for(let p=0;p<5;p++){const b=p*Math.PI*2/5;O(i%2?'rose':'lavender',xx+Math.cos(b)*.11*size,yy,zz+Math.sin(b)*.11*size,.11*size,.065*size,.11*size);}O('petal',xx,yy+.04,zz,.07*size,.07*size,.07*size);}}}
 zoneZ=0;
 for(const [x,z] of [[-8.2,28.1],[-28.1,-6.1],[5.5,28.1],[-5.5,28.1]]){plant(x,z,0,1.25,true);solid(x,z,1.5,1.5,2.6);}
 for(const x of [-4.8,0,4.8])plant(x,-28.6,1.24,.65,true);
 // Glass globe pendant lights, gentle daylight, no shadow-casting point lights.
 for(const x of [-19,0,19])for(const z of [-15,15]){C('gold',x,12.1,z,.035,3.6,.035);C('gold',x,10.27,z,.27,.14,.27);O('linen',x,9.93,z,.44,.48,.44);O('glow',x,9.92,z,.29,.31,.29);C('gold',x,9.46,z,.22,.085,.22);}
 const light=new T.PointLight(0xffe9c7,165,65,2);light.position.set(0,8.5,0);root.add(light);
 for(const {key,geo,items} of batches.values()){const m=new T.InstancedMesh(geo,mats[key],items.length);m.name='Garden '+key;items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();root.add(m);}
 root.updateMatrixWorld(true);
 return {root,obstacles,benches,benchTargets,shellHalf:s.half-.43,shellCeiling:s.height-.76,limit:s.limit,spawn:{x:0,z:s.spawnZ,heading:Math.PI},door:gameHallDoor('east-north'),cameraLimit:(o,dx,dy,dz,w)=>bounds.reduce((lim,b)=>arcadeCameraLimit(o,dx,dy,dz,lim,b),gameHallCameraLimit(o,dx,dy,dz,w))};
}
