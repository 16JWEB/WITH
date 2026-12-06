// Stage 6: independent premium game hall, admin winter game house only.
// All existing cabinet coordinates, room identity and saved checkpoints stay unchanged.
import {gameHouseWoodPixels} from './game-house-admin.js?v=6';
export const GAME_HALL_SPEC=Object.freeze({half:15,height:14.5,limit:14,doorZ:14.52,doorFrontZ:13.8,spawnZ:12.4});
export const GAME_HALL_SLOTS=Object.freeze([
 Object.freeze({id:'abc',x:11.6,z:-5,active:true}),
 Object.freeze({id:'word-catch',x:11.6,z:5,active:true}),
 Object.freeze({id:'word-matching',active:false,reserved:true}),
 Object.freeze({id:'word-defense',active:false,reserved:true})
]);
export function gameHallDoor(id){return {id,x:0,z:GAME_HALL_SPEC.doorZ,front:{x:0,z:GAME_HALL_SPEC.doorFrontZ},heading:0,side:-1,labelY:3.10,pickWidth:2.24,pickHeight:3.12,pickBase:.03};}
export function gameHallCameraLimit(origin,dx,dy,dz,wanted){
 const wall=GAME_HALL_SPEC.half-.43,ceiling=GAME_HALL_SPEC.height-.76;
 let max=wanted;
 for(const [p,d,b] of [[origin.x,dx,wall],[origin.z,dz,wall]]){if(d>.00001)max=Math.min(max,(b-p)/d);else if(d<-.00001)max=Math.min(max,(-b-p)/d);}
 if(dy>.00001)max=Math.min(max,(ceiling-origin.y)/dy);
 return Math.max(.18,max);
}
export function buildGameHall(T,compact=false){
 const s=GAME_HALL_SPEC,root=new T.Group();root.name='WITH · premium winter game hall stage 7';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.72,...extra});
 const lit=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const px=gameHouseWoodPixels(compact?256:512,false);
 function tex(data,srgb,rx,ry){const t=new T.DataTexture(data,px.size,px.size,T.RGBAFormat);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=compact?2:4;t.needsUpdate=true;return t;}
 const wood={map:tex(px.color,true,6,1),bumpMap:tex(px.height,false,6,1),bumpScale:.022};
 const shortWood={map:tex(px.color,true,2,1),bumpMap:tex(px.height,false,2,1),bumpScale:.020};
 const mats={wall:mat(0xb47743,shortWood),plank:mat(0xb98550,wood),plankAlt:mat(0xa97445,wood),beam:mat(0x714326,shortWood),trim:mat(0x86502e,shortWood),ceiling:mat(0xab7547,shortWood),door:mat(0x963c30,shortWood),gold:mat(0xd2a04d,{metalness:.38,roughness:.4}),dark:mat(0x39291e),glass:mat(0xffd999,{emissive:0xffbb65,emissiveIntensity:.72,roughness:.38}),snow:mat(0xe8edff),windowSky:mat(0xc6dfff,{emissive:0x91b5de,emissiveIntensity:.24,roughness:.43}),glow:lit(0xffdf9b)};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?10:16,compact?6:10),dummy=new T.Object3D(),batches=new Map();
 function part(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const id=key+(geo===box?'B':'S');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);
 }
 const B=(key,...a)=>part(key,box,...a),O=(key,...a)=>part(key,orb,...a);
 function mesh(name,geo,key,x,y,z){const a=new T.Mesh(geo,mats[key]);a.name=name;a.position.set(x,y,z);a.receiveShadow=true;root.add(a);return a;}
 function shape(name,q,key,x,y,z,depth,bevel=.04){return mesh(name,new T.ExtrudeGeometry(q,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:3,curveSegments:compact?10:18,steps:1}),key,x,y,z);}
 function arch(w,h){const r=w/2,q=new T.Shape();q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,h-r);q.absarc(0,h-r,r,0,Math.PI,false);q.closePath();return q;}
 // Non-coplanar floor layers; plank tops exactly at the navigation height y=0.
 B('plankAlt',0,-.14,0,30.35,.20,30.35);
 for(let j=0;j<60;j++)for(let i=0;i<3;i++){
  const z=-14.75+j*.50,offset=j%2?.34:0;
  const edges=[-14.99,-5+offset,5+offset,14.99],a=edges[i],b=edges[i+1];
  B((i+j)%4===0?'plankAlt':'plank',(a+b)/2,-.017,z,b-a-.018,.034,.488);
 }
 for(const sign of [-1,1]){
  B('wall',sign*15.07,s.height/2,0,.20,s.height,30);
  B('wall',0,s.height/2,sign*15.07,30.35,s.height,.20);
  for(let j=0;j<32;j++){const y=.26+j*.445;B('trim',sign*14.95,y,0,.032,.035,29.90);B('trim',0,y,sign*14.95,29.90,.035,.032);}
  B('beam',sign*14.79,.22,0,.24,.44,29.9);B('beam',0,.22,sign*14.79,29.9,.44,.24);
  for(const z of [-14.6,-7.4,0,7.4,14.6])B('beam',sign*14.79,s.height/2,z,.27,s.height,.34);
  for(const y of [5.15,10.4,14.15]){B('beam',sign*14.78,y,0,.29,.31,29.8);B('beam',0,y,sign*14.78,29.8,.31,.29);}
 }
 B('ceiling',0,s.height+.05,0,30.4,.20,30.4);
 for(let i=-3;i<=3;i++){const z=i*4.3;B('beam',0,14.08,z,29.8,.52,.32);B('trim',0,13.79,z,29.8,.12,.45);}
 for(const x of [-7.4,0,7.4])B('beam',x,14.08,0,.38,.50,29.8);
 // Tall curved entry at the existing room's south-facing exit, aligned with the new door target.
 const entry=shape('Arched exit surround',arch(2.24,3.12),'beam',0,.03,14.75,.15,.045);entry.rotation.y=Math.PI;
 const door=shape('Red arched exit',arch(1.72,2.70),'door',0,.08,14.62,.095,.035);door.rotation.y=Math.PI;
 const glass=shape('Exit arched upper glazing',arch(.92,.92),'glass',0,1.69,14.52,.04,.018);glass.rotation.y=Math.PI;
 B('trim',0,2.10,14.44,.07,.80,.06);B('trim',0,2.04,14.44,.94,.07,.06);O('gold',.56,1.20,14.47,.08,.08,.08);
 // Broad recessed winter windows with 3D timber jambs, blue snowy lower panes and warm upper panes.
 for(const x of [-10,-4,4,10]){
  B('dark',x,3.4,-14.93,3.72,4.05,.12);B('windowSky',x,3.4,-14.80,3.42,3.72,.11);
  B('glass',x,4.18,-14.70,3.28,1.88,.065);B('snow',x,2.02,-14.68,3.30,.51,.085);
  for(const dx of [-1.75,0,1.75])B('beam',x+dx,3.4,-14.57,.14,4.02,.24);
  for(const dy of [-1.96,0,1.96])B('trim',x,3.4+dy,-14.56,3.68,.15,.26);
  B('beam',x,1.30,-14.45,3.9,.19,.45);
 }
 // Keep the exposed timber walls free of colored decorative panels.
 // Expose the continuous timber floor throughout the game hall.
 // Hanging warm brass fixtures, emissive geometry with only one non-shadow-casting light.
 for(const x of [-7.4,0,7.4])for(const z of [-6.5,6.5]){
  B('beam',x,12.36,z,.09,3.30,.09);B('gold',x,10.67,z,.76,.16,.76);
  B('glass',x,10.31,z,.54,.57,.54);B('gold',x,9.96,z,.71,.14,.71);
  for(const dx of [-.28,.28])for(const dz of [-.28,.28])B('gold',x+dx,10.31,z+dz,.045,.59,.045);
  O('glow',x,10.31,z,.22,.22,.22);
 }
 for(const side of [-1,1])for(const z of [-11,-5.5,0,5.5,11]){
  B('gold',side*14.57,4.62,z,.13,.50,.47);B('glass',side*14.43,4.54,z,.30,.40,.31);B('gold',side*14.43,4.80,z,.40,.10,.41);B('gold',side*14.43,4.29,z,.36,.10,.36);
 }
 const light=new T.PointLight(0xffcf94,95,36,2);light.position.set(0,8.3,0);light.castShadow=false;root.add(light);
 // High central decorative sign and wall-mounted symbols; no font or asset requests.
 const cv=document.createElement('canvas');cv.width=1024;cv.height=256;const ctx=cv.getContext('2d');
 ctx.fillStyle='#704629';ctx.fillRect(0,0,1024,256);ctx.strokeStyle='#e7b76a';ctx.lineWidth=12;ctx.strokeRect(8,8,1008,240);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff2d5';ctx.font='bold 90px sans-serif';ctx.fillText('WITH GAME HOUSE',512,107);ctx.font='bold 34px sans-serif';ctx.fillStyle='#f3d9ad';ctx.fillText('LEARN  ·  PLAY  ·  GROW',512,194);
 const signTexture=new T.CanvasTexture(cv);signTexture.colorSpace=T.SRGBColorSpace;signTexture.anisotropy=compact?2:4;
 B('beam',0,6.9,-14.69,8.35,2.12,.25);
 const sign=new T.Mesh(new T.PlaneGeometry(8.10,2.025),new T.MeshBasicMaterial({map:signTexture,toneMapped:false}));sign.position.set(0,6.9,-14.54);root.add(sign);
 // Shared warm floor pools under the ceiling fixtures. No extra render pass.
 const n=64,pixels=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=Math.max(0,1-Math.hypot((i+.5)/n*2-1,(j+.5)/n*2-1)),k=(j*n+i)*4;pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=Math.round(255*a*a);}
 const poolTex=new T.DataTexture(pixels,n,n,T.RGBAFormat);poolTex.magFilter=poolTex.minFilter=T.LinearFilter;poolTex.needsUpdate=true;
 const poolMat=new T.MeshBasicMaterial({map:poolTex,color:0xffbd6c,transparent:true,opacity:.18,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),poolGeo=new T.PlaneGeometry(1,1);
 const pools=new T.InstancedMesh(poolGeo,poolMat,6);let k=0;
 for(const x of [-7.4,0,7.4])for(const z of [-6.5,6.5]){dummy.position.set(x,.021,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(9,9,1);dummy.updateMatrix();pools.setMatrixAt(k++,dummy.matrix);}
 pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();root.add(pools);
 for(const {key,geo,items} of batches.values()){
  const a=new T.InstancedMesh(geo,mats[key],items.length);a.name='Game hall '+key;a.receiveShadow=true;
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);});
  a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();root.add(a);
 }
 return {root,obstacles:[],limit:s.limit,spawn:{x:0,z:s.spawnZ,heading:Math.PI},door:gameHallDoor('east-north'),cameraLimit:gameHallCameraLimit};
}


 // Stage 1: furnished lounge and game-zone layout. Static geometry, no extra dynamic lights.
export function buildGameHallLounge(T,compact=false){
 const root=new T.Group(),obstacles=[],bounds=[];root.name='WITH game hall · lounge';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.76,...extra});
 const mats={oak:mat(0x92603a),dark:mat(0x593624),cream:mat(0xf2dfbd),linen:mat(0xe7cfaa),red:mat(0x9c343d),gold:mat(0xd6a454,{metalness:.35,roughness:.38}),green:mat(0x42704b),leaf:mat(0x609450),pot:mat(0xe7dfca),soil:mat(0x493c2a),light:new T.MeshBasicMaterial({color:0xffdfa0,toneMapped:false}),blue:mat(0x46718d),book:mat(0xb78246)};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?10:16,compact?7:12),dummy=new T.Object3D(),batches=new Map();
 function put(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){const id=key+(geo===box?'b':'o');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);}
 const B=(key,...a)=>put(key,box,...a),O=(key,...a)=>put(key,orb,...a);
 function solid(x,z,w,d,h){bounds.push({min:[x-w/2,0,z-d/2],max:[x+w/2,h,z+d/2]});const n=Math.max(1,Math.ceil(Math.max(w,d)/Math.min(w,d)));for(let j=0;j<n;j++){const f=(j+.5)/n-.5;obstacles.push({x:x+(w>d?f*w:0),z:z+(d>=w?f*d:0),r:Math.hypot(Math.min(w,d)/2,Math.max(w,d)/n/2),h});}}
 function planeTexture(name,x,z,w,d,draw){const cv=document.createElement('canvas');cv.width=compact?512:768;cv.height=compact?512:768;const c=cv.getContext('2d');if(!c)return;draw(c,cv.width,cv.height);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:4;const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,transparent:true,alphaTest:.15,roughness:1,depthWrite:true}));m.name=name;m.rotation.x=-Math.PI/2;m.position.set(x,.026,z);root.add(m);}
 function star(c,x,y,r){c.beginPath();for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,k=j%2?r*.45:r;c.lineTo(x+k*Math.cos(a),y+k*Math.sin(a));}c.closePath();}
 planeTexture('Central WITH medallion rug',0,0,10.5,10.5,(c,w,h)=>{const x=w/2,y=h/2;c.fillStyle='#88333c';c.beginPath();c.arc(x,y,w*.47,0,Math.PI*2);c.fill();for(const k of [.45,.415]){c.strokeStyle='#e7c48a';c.lineWidth=w*.009;c.beginPath();c.arc(x,y,w*k,0,Math.PI*2);c.stroke();}star(c,x,y,w*.22);c.strokeStyle='#efd298';c.lineWidth=w*.012;c.stroke();c.fillStyle='#efd298';c.textAlign='center';c.textBaseline='middle';c.font='bold '+w*.19+'px sans-serif';c.fillText('W',x,y);for(let j=0;j<12;j++){const a=j*Math.PI/6;star(c,x+w*.36*Math.cos(a),y+w*.36*Math.sin(a),w*.018);c.fill();}});
 function rectangularRug(name,x,z,w,d,base){planeTexture(name,x,z,w,d,(c,W,H)=>{c.fillStyle=base;c.fillRect(0,0,W,H);c.strokeStyle='#e0b878';c.lineWidth=12;c.strokeRect(14,14,W-28,H-28);c.lineWidth=4;c.strokeRect(30,30,W-60,H-60);});}
 rectangularRug('Lounge woven carpet',-10.8,-1,6.4,8.5,'#b58b69');rectangularRug('Arcade runner',11.1,0,6.7,18.2,'#77303d');
 // Cream upholstered sofa, facing into the room. Soft cushions, wooden legs and red accent pillows.
 B('oak',-12.75,.43,-1,2.4,.55,6.4);B('cream',-12.70,1.23,-1,.52,1.68,6.15);B('oak',-13.65,1.05,-1,.43,1.65,6.4);
 for(const z of [-3.0,-1,1]){O('linen',-12.12,.88,z,1.04,.30,.96);O('cream',-12.96,1.55,z,.43,.70,.94);}
 for(const z of [-4.04,2.04]){B('oak',-12.65,.78,z,2.33,.65,.42);O('cream',-12.65,1.18,z,1.15,.24,.35);}
 for(const z of [-2.7,.8])O('red',-12.47,1.65,z,.28,.54,.58,0,0,.12);
 solid(-12.7,-1,2.9,6.5,2.2);
 // Low oval-style coffee table with lantern and books.
 B('oak',-9.15,.86,-1,1.75,.20,3.1);for(const x of [-9.8,-8.5])for(const z of [-2.15,.15])B('dark',x,.40,z,.16,.75,.16);
 B('red',-9.55,1.03,-1.7,.58,.10,.82);B('cream',-9.55,1.09,-1.7,.48,.04,.72);B('gold',-8.82,1.04,-.32,.48,.15,.48);B('light',-8.82,1.38,-.32,.32,.52,.32);B('gold',-8.82,1.70,-.32,.48,.12,.48);
 solid(-9.15,-1,1.85,3.2,1.75);
 // Bookshelf along the left wall, no obstruction to the room entry or arcade approach.
 B('dark',-13.80,2.1,-9.5,.44,4.2,4.8);for(const z of [-11.83,-7.17])B('oak',-13.16,2.1,z,1.2,4.2,.19);
 for(let j=0;j<5;j++){const y=.28+j*.89;B('oak',-13.16,y,-9.5,1.35,.15,4.8);for(let k=0;k<10;k++){const z=-11.51+k*.41,h=.42+.13*((k+j)%3);B(['red','blue','green','book','cream'][(k+j)%5],-13.18,y+.09+h/2,z,.62,h,.26);B('gold',-12.85,y+.18,z,.018,.045,.22);}}
 solid(-13.2,-9.5,1.5,4.9,4.3);
 function plant(x,z){B('pot',x,.47,z,.89,.94,.89);B('soil',x,.96,z,.75,.05,.75);B('dark',x,1.52,z,.12,1.12,.12);for(let k=0;k<9;k++){const a=k*2.399963,rad=.44+(k%3)*.12;O(k%2?'leaf':'green',x+Math.cos(a)*rad,1.45+(k%4)*.24,z+Math.sin(a)*rad,.48,.21,.31,0,-a,.32);}solid(x,z,1.35,1.35,2.45);}
 plant(-13.1,4.6);plant(-12.9,-6.2);
 // Wall pennants and festive framed stars; no new floor obstacles.
 for(const z of [-5.2,5.9]){B('red',-14.56,6.35,z,.10,2.65,1.65);B('gold',-14.46,7.73,z,.15,.13,1.94);B('gold',-14.46,5.08,z,.13,.09,1.65);O('light',-14.38,6.42,z,.12,.18,.18);}
 for(const z of [-11,-7,-3,1,5,9,13]){O('light',-14.36,8.25,z,.12,.12,.12);O('light',14.36,8.25,z,.12,.12,.12);}
 for(const {key,geo,items} of batches.values()){const mesh=new T.InstancedMesh(geo,mats[key],items.length);items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],j)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);}
 return {root,obstacles,bounds};
}
