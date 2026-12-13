// Stage 6: independent premium game hall, admin winter game house only.
// Room footprint doubled per axis; furniture scale and room identity stay unchanged.
import {gameHouseWoodPixels} from './game-house-admin.js?v=6';
export const GAME_HALL_SPEC=Object.freeze({half:30,height:14.5,limit:29,doorZ:29.52,doorFrontZ:28.8,spawnZ:27.4});
export const GAME_HALL_SLOTS=Object.freeze([
 Object.freeze({id:'abc',x:26.6,z:-10.5,active:true}),
 Object.freeze({id:'word-catch',x:26.6,z:3.5,active:true}),
 Object.freeze({id:'word-matching',x:26.6,z:10.5,active:true}),
 Object.freeze({id:'word-alchemist',x:26.6,z:-3.5,active:true})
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
 const mats={wall:mat(0xb47743,shortWood),plank:mat(0xb98550,{...wood,roughness:.43,metalness:.025}),plankAlt:mat(0xa97445,{...wood,roughness:.47,metalness:.025}),beam:mat(0x714326,shortWood),trim:mat(0x86502e,shortWood),ceiling:mat(0xab7547,shortWood),door:mat(0x963c30,shortWood),gold:mat(0xd2a04d,{metalness:.38,roughness:.4}),dark:mat(0x39291e),glass:mat(0xffd999,{emissive:0xffbb65,emissiveIntensity:.72,roughness:.38}),snow:mat(0xe8edff),windowSky:mat(0xc6dfff,{emissive:0x91b5de,emissiveIntensity:.24,roughness:.43}),glow:lit(0xffdf9b)};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?10:16,compact?6:10),dummy=new T.Object3D(),batches=new Map();
 function part(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
  const id=key+(geo===box?'B':'S');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);
 }
 const B=(key,...a)=>part(key,box,...a),O=(key,...a)=>part(key,orb,...a);
 function mesh(name,geo,key,x,y,z){const a=new T.Mesh(geo,mats[key]);a.name=name;a.position.set(x,y,z);a.receiveShadow=true;root.add(a);return a;}
 function shape(name,q,key,x,y,z,depth,bevel=.04){return mesh(name,new T.ExtrudeGeometry(q,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:3,curveSegments:compact?10:18,steps:1}),key,x,y,z);}
 function arch(w,h){const r=w/2,q=new T.Shape();q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,h-r);q.absarc(0,h-r,r,0,Math.PI,false);q.closePath();return q;}
 // Non-coplanar floor layers; plank tops exactly at the navigation height y=0.
 B('plankAlt',0,-.14,0,60.35,.20,60.35);
 for(let j=0;j<120;j++)for(let i=0;i<6;i++){
  const z=-29.75+j*.50,offset=j%2?.34:0;
  const edges=[-29.99,-20+offset,-10+offset,0+offset,10+offset,20+offset,29.99],a=edges[i],b=edges[i+1];
  B((i+j)%4===0?'plankAlt':'plank',(a+b)/2,-.017,z,b-a-.018,.034,.488);
 }
 for(const sign of [-1,1]){
  B('wall',sign*30.07,s.height/2,0,.20,s.height,60);
  B('wall',0,s.height/2,sign*30.07,60.35,s.height,.20);
  for(let j=0;j<32;j++){const y=.26+j*.445;B('trim',sign*29.95,y,0,.032,.035,59.9);B('trim',0,y,sign*29.95,59.9,.035,.032);}
  B('beam',sign*29.79,.22,0,.24,.44,59.9);B('beam',0,.22,sign*29.79,59.9,.44,.24);
  for(const z of [-29.6,-22.2,-14.8,-7.4,0,7.4,14.8,22.2,29.6])B('beam',sign*29.79,s.height/2,z,.27,s.height,.34);
  for(const y of [5.15,10.4,14.15]){B('beam',sign*29.78,y,0,.29,.31,59.8);B('beam',0,y,sign*29.78,59.8,.31,.29);}
 }
 B('ceiling',0,s.height+.05,0,60.4,.20,60.4);
 for(let i=-6;i<=6;i++){const z=i*4.3;B('beam',0,14.08,z,59.8,.52,.32);B('trim',0,13.79,z,59.8,.12,.45);}
 for(const x of [-22.2,-14.8,-7.4,0,7.4,14.8,22.2])B('beam',x,14.08,0,.38,.50,59.8);
 // Tall curved entry at the existing room's south-facing exit, aligned with the new door target.
 const entry=shape('Arched exit surround',arch(2.24,3.12),'beam',0,.03,29.75,.15,.045);entry.rotation.y=Math.PI;
 const door=shape('Red arched exit',arch(1.72,2.70),'door',0,.08,29.62,.095,.035);door.rotation.y=Math.PI;
 const glass=shape('Exit arched upper glazing',arch(.92,.92),'glass',0,1.69,29.52,.04,.018);glass.rotation.y=Math.PI;
 B('trim',0,2.10,29.44,.07,.80,.06);B('trim',0,2.04,29.44,.94,.07,.06);O('gold',.56,1.20,29.47,.08,.08,.08);
 // Broad recessed winter windows with 3D timber jambs, blue snowy lower panes and warm upper panes.
 for(const x of [-10,-4,4,10]){
  B('dark',x,3.4,-29.93,3.72,4.05,.12);B('windowSky',x,3.4,-29.80,3.42,3.72,.11);
  B('glass',x,4.18,-29.70,3.28,1.88,.065);B('snow',x,2.02,-29.68,3.30,.51,.085);
  for(const dx of [-1.75,0,1.75])B('beam',x+dx,3.4,-29.57,.14,4.02,.24);
  for(const dy of [-1.96,0,1.96])B('trim',x,3.4+dy,-29.56,3.68,.15,.26);
  B('beam',x,1.30,-29.45,3.9,.19,.45);
 }
 // Keep the exposed timber walls free of colored decorative panels.
 // Expose the continuous timber floor throughout the game hall.
 // Hanging warm brass fixtures, emissive geometry with only one non-shadow-casting light.
 for(const x of [-19,0,19])for(const z of [-15,15]){
  B('beam',x,12.36,z,.09,3.30,.09);B('gold',x,10.67,z,.76,.16,.76);
  B('glass',x,10.31,z,.54,.57,.54);B('gold',x,9.96,z,.71,.14,.71);
  for(const dx of [-.28,.28])for(const dz of [-.28,.28])B('gold',x+dx,10.31,z+dz,.045,.59,.045);
  O('glow',x,10.31,z,.22,.22,.22);
 }
 for(const side of [-1,1])for(const z of [-22,-11,0,11,22]){
  B('gold',side*29.57,4.62,z,.13,.50,.47);B('glass',side*29.43,4.54,z,.30,.40,.31);B('gold',side*29.43,4.80,z,.40,.10,.41);B('gold',side*29.43,4.29,z,.36,.10,.36);
 }
 const light=new T.PointLight(0xffca86,220,65,2);light.position.set(0,8.3,0);light.castShadow=false;root.add(light);
 // High central decorative sign and wall-mounted symbols; no font or asset requests.
 const cv=document.createElement('canvas');cv.width=1024;cv.height=320;const ctx=cv.getContext('2d');
 // Carved dark wood plaque with softly luminous double gilded molding.
 function outline(c,inset){const l=inset,t=inset+22,r=1024-inset,b=320-inset-14;c.beginPath();c.moveTo(l+90,t);c.lineTo(r-90,t);c.quadraticCurveTo(r-55,t,r-48,t+32);c.quadraticCurveTo(r,t+40,r,b-46);c.quadraticCurveTo(r-48,b-30,r-72,b);c.lineTo(l+72,b);c.quadraticCurveTo(l+48,b-30,l,b-46);c.quadraticCurveTo(l,t+40,l+48,t+32);c.quadraticCurveTo(l+55,t,l+90,t);c.closePath();}
 const plaque=ctx.createLinearGradient(0,0,0,320);plaque.addColorStop(0,'#654126');plaque.addColorStop(.5,'#382418');plaque.addColorStop(1,'#57321e');outline(ctx,17);ctx.fillStyle=plaque;ctx.fill();ctx.shadowColor='#ffb340';ctx.shadowBlur=21;ctx.strokeStyle='#ffcc70';ctx.lineWidth=13;ctx.stroke();ctx.shadowBlur=0;outline(ctx,37);ctx.strokeStyle='#ffe6a0';ctx.lineWidth=3;ctx.stroke();
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#ffb85b';ctx.shadowBlur=13;ctx.fillStyle='#fff3d6';ctx.font='bold 78px sans-serif';ctx.fillText('WITH GAME HOUSE',512,146,850);ctx.shadowBlur=6;ctx.font='bold 31px sans-serif';ctx.fillText('✦  LEARN  ·  PLAY  ·  GROW  ✦',512,222,770);ctx.shadowBlur=0;
 for(const side of [-1,1])for(let j=0;j<5;j++){ctx.save();ctx.translate(512+side*(388+10*Math.sin(j*.5)),185+j*14);ctx.rotate(side*(.7+j*.12));ctx.fillStyle='#e9bb66';ctx.beginPath();ctx.ellipse(0,0,6,17,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 const signTexture=new T.CanvasTexture(cv);signTexture.colorSpace=T.SRGBColorSpace;signTexture.anisotropy=compact?2:4;
 B('beam',0,7.14,-29.78,10.35,2.88,.18);
 const sign=new T.Mesh(new T.PlaneGeometry(10.45,3.27),new T.MeshBasicMaterial({map:signTexture,transparent:true,alphaTest:.05,toneMapped:false}));sign.position.set(0,7.14,-29.64);root.add(sign);
 // Shared warm floor pools under the ceiling fixtures. No extra render pass.
 const n=64,pixels=new Uint8Array(n*n*4);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=Math.max(0,1-Math.hypot((i+.5)/n*2-1,(j+.5)/n*2-1)),k=(j*n+i)*4;pixels[k]=pixels[k+1]=pixels[k+2]=255;pixels[k+3]=Math.round(255*a*a);}
 const poolTex=new T.DataTexture(pixels,n,n,T.RGBAFormat);poolTex.magFilter=poolTex.minFilter=T.LinearFilter;poolTex.needsUpdate=true;
 const poolMat=new T.MeshBasicMaterial({map:poolTex,color:0xffbd6c,transparent:true,opacity:.12,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),poolGeo=new T.PlaneGeometry(1,1);
 const pools=new T.InstancedMesh(poolGeo,poolMat,6);let k=0;
 for(const x of [-19,0,19])for(const z of [-15,15]){dummy.position.set(x,.021,z);dummy.rotation.set(-Math.PI/2,0,0);dummy.scale.set(9,9,1);dummy.updateMatrix();pools.setMatrixAt(k++,dummy.matrix);}
 pools.instanceMatrix.needsUpdate=true;pools.computeBoundingSphere();root.add(pools);
 for(const {key,geo,items} of batches.values()){
  const a=new T.InstancedMesh(geo,mats[key],items.length);a.name='Game hall '+key;a.receiveShadow=true;
  items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);});
  a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();root.add(a);
 }
 root.add(buildGameHallFestivalLighting(T,compact));
 return {root,obstacles:[],shellHalf:s.half-.43,shellCeiling:s.height-.76,limit:s.limit,spawn:{x:0,z:s.spawnZ,heading:Math.PI},door:gameHallDoor('east-north'),cameraLimit:gameHallCameraLimit};
}


 // Stage 1: furnished lounge and game-zone layout. Static geometry, no extra dynamic lights.
export function buildGameHallLounge(T,compact=false){
 const root=new T.Group(),obstacles=[],bounds=[],benches=[],benchTargets=[];root.name='WITH game hall · lounge';
 const mat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.76,...extra});
 const mats={oak:mat(0x92603a),dark:mat(0x593624),cream:mat(0xf2dfbd),linen:mat(0xe7cfaa),red:mat(0x9c343d),gold:mat(0xd6a454,{metalness:.35,roughness:.38}),green:mat(0x42704b),leaf:mat(0x609450),pot:mat(0xe7dfca),soil:mat(0x493c2a),light:new T.MeshBasicMaterial({color:0xffdfa0,toneMapped:false}),blue:mat(0x46718d),book:mat(0xb78246)};
 const box=new T.BoxGeometry(1,1,1),orb=new T.SphereGeometry(1,compact?10:16,compact?7:12),dummy=new T.Object3D(),batches=new Map();
 const q=new T.Shape(),r=.14;q.moveTo(-.5+r,-.5);q.lineTo(.5-r,-.5);q.quadraticCurveTo(.5,-.5,.5,-.5+r);q.lineTo(.5,.5-r);q.quadraticCurveTo(.5,.5,.5-r,.5);q.lineTo(-.5+r,.5);q.quadraticCurveTo(-.5,.5,-.5,.5-r);q.lineTo(-.5,-.5+r);q.quadraticCurveTo(-.5,-.5,-.5+r,-.5);
 const rounded=new T.ExtrudeGeometry(q,{depth:.84,bevelEnabled:true,bevelSize:.065,bevelThickness:.08,bevelSegments:compact?2:4,curveSegments:compact?5:9,steps:1});rounded.translate(0,0,-.42);rounded.computeBoundingBox();const bb=rounded.boundingBox,dim=bb.getSize(new T.Vector3());rounded.scale(1/dim.x,1/dim.y,1/dim.z);
 // Repeating fine linen texture shared by upholstery and cushions.
 const cloth=document.createElement('canvas');cloth.width=cloth.height=128;const cc=cloth.getContext('2d');if(cc){cc.fillStyle='#ddd4c5';cc.fillRect(0,0,128,128);for(let j=0;j<128;j+=4){cc.fillStyle='rgba(255,255,255,.19)';cc.fillRect(0,j,128,1);cc.fillStyle='rgba(65,45,30,.10)';cc.fillRect(j,0,1,128);}const ct=new T.CanvasTexture(cloth);ct.colorSpace=T.SRGBColorSpace;ct.wrapS=ct.wrapT=T.RepeatWrapping;ct.repeat.set(3,3);for(const key of ['cream','linen','red']){mats[key].map=ct;mats[key].roughness=.93;}}
 const R=(key,...a)=>put(key,rounded,...a);
 let zoneX=0,zoneZ=0;
 function put(key,geo,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){x+=zoneX;z+=zoneZ;const id=key+(geo===box?'b':geo===rounded?'r':'o');if(!batches.has(id))batches.set(id,{key,geo,items:[]});batches.get(id).items.push([x,y,z,sx,sy,sz,rx,ry,rz]);}
 const B=(key,...a)=>put(key,box,...a),O=(key,...a)=>put(key,orb,...a);
 function solid(x,z,w,d,h){x+=zoneX;z+=zoneZ;bounds.push({min:[x-w/2,0,z-d/2],max:[x+w/2,h,z+d/2]});const n=Math.max(1,Math.ceil(Math.max(w,d)/Math.min(w,d)));for(let j=0;j<n;j++){const f=(j+.5)/n-.5;obstacles.push({x:x+(w>d?f*w:0),z:z+(d>=w?f*d:0),r:Math.hypot(Math.min(w,d)/2,Math.max(w,d)/n/2),h});}}
 function planeTexture(name,x,z,w,d,draw){const cv=document.createElement('canvas');cv.width=compact?512:768;cv.height=compact?512:768;const c=cv.getContext('2d');if(!c)return;draw(c,cv.width,cv.height);c.globalCompositeOperation='source-atop';let seed=91;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);for(let j=0;j<cv.height;j+=2){c.fillStyle=j%4?'rgba(40,18,12,.06)':'rgba(255,238,206,.09)';c.fillRect(0,j,cv.width,1);}for(let j=0;j<(compact?4000:10000);j++){c.fillStyle=j%2?'rgba(255,235,202,.12)':'rgba(37,13,12,.12)';c.fillRect(rand()*cv.width,rand()*cv.height,1+rand()*2,1);}c.globalCompositeOperation='source-over';const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:4;const m=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshStandardMaterial({map:t,transparent:false,alphaTest:.15,roughness:1,depthWrite:true}));m.name=name;m.rotation.x=-Math.PI/2;m.position.set(x,.026,z);root.add(m);}
 function star(c,x,y,r){c.beginPath();for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,k=j%2?r*.45:r;c.lineTo(x+k*Math.cos(a),y+k*Math.sin(a));}c.closePath();}
 planeTexture('Central WITH medallion rug',0,0,10.5,10.5,(c,w,h)=>{const x=w/2,y=h/2;c.fillStyle='#88333c';c.beginPath();c.arc(x,y,w*.47,0,Math.PI*2);c.fill();for(const k of [.45,.415]){c.strokeStyle='#e7c48a';c.lineWidth=w*.009;c.beginPath();c.arc(x,y,w*k,0,Math.PI*2);c.stroke();}star(c,x,y,w*.22);c.strokeStyle='#efd298';c.lineWidth=w*.012;c.stroke();c.fillStyle='#efd298';c.textAlign='center';c.textBaseline='middle';c.font='bold '+w*.19+'px sans-serif';c.fillText('W',x,y);for(let j=0;j<12;j++){const a=j*Math.PI/6;star(c,x+w*.36*Math.cos(a),y+w*.36*Math.sin(a),w*.018);c.fill();}});
 function rectangularRug(name,x,z,w,d,base){planeTexture(name,x,z,w,d,(c,W,H)=>{c.fillStyle=base;c.fillRect(0,0,W,H);c.strokeStyle='#e0b878';c.lineWidth=12;c.strokeRect(14,14,W-28,H-28);c.lineWidth=4;c.strokeRect(30,30,W-60,H-60);});}
 rectangularRug('Lounge woven carpet',-25.1,-1,7.8,8.5,'#b58b69');rectangularRug('Arcade runner',26.1,0,6.7,18.2,'#77303d');
 zoneX=-15;
 // Cream upholstered sofa, facing into the room. Soft cushions, wooden legs and red accent pillows.
 R('oak',-12.75,.43,-1,2.4,.42,6.4);R('cream',-13.04,1.26,-1,.68,1.65,6.04);R('oak',-13.65,.98,-1,.42,1.5,6.4);
 for(const x of [-13.55,-11.85])for(const z of [-3.75,1.75])R('dark',x,.18,z,.23,.35,.24);
 for(const z of [-3.0,-1,1]){R('linen',-12.13,.84,z,1.89,.47,1.92);R('cream',-12.83,1.52,z,.67,1.38,1.92,0,0,-.10);for(const k of [-.48,.48])O('linen',-12.49,1.58,z+k,.055,.075,.075);}
 for(const z of [-4.04,2.04]){R('oak',-12.65,.78,z,2.33,.65,.45);R('cream',-12.65,1.18,z,2.17,.45,.63);}
 for(const [z,a] of [[-3.72,-.16],[1.72,.16]]){R('red',-12.65,1.40,z,.40,.70,.66,a,0,.16);O('gold',-12.43,1.41,z,.045,.07,.07);}
 // Red upholstered ottoman, outside the main entrance path.
 R('red',-10.6,.47,3.8,1.45,.84,1.45);R('gold',-10.6,.12,3.8,1.33,.10,1.33);solid(-10.6,3.8,1.45,1.45,.94);
 solid(-12.7,-1,2.9,6.5,2.2);
 bounds.pop();
 const camBox=(x,y,z,w,h,d)=>bounds.push({min:[x+zoneX-w/2,y-h/2,z+zoneZ-d/2],max:[x+zoneX+w/2,y+h/2,z+zoneZ+d/2]});
 camBox(-13.32,1.18,-1,1.03,2.26,6.4);for(const z of [-4.04,2.04])camBox(-12.65,.85,z,2.34,1.43,.64);
 const pickMat=new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
 for(const [n,z] of [-1].entries()){
  const id='hall-sofa-'+n,seat={id,kind:'sofa',x:-12.13,z,y:0,yaw:Math.PI/2,seatY:1.075,front:{x:-10.15,z},frontRange:3.4,seatOffset:.18,allowVault:false,seatHalf:2.6,seatSlots:[-2,-1,0,1,2]};
  benches.push(seat);const pick=new T.Mesh(new T.BoxGeometry(2.55,2.22,6.04),pickMat);pick.position.set(-12.6,1.12,z);pick.userData.benchId=id;root.add(pick);benchTargets.push(pick);
 }
 const stool={id:'hall-stool',kind:'stool',x:-10.6,z:3.8,y:0,yaw:Math.PI/2,seatY:.89,front:{x:-8.75,z:3.8},frontRange:3.4,seatOffset:0,allowVault:false};benches.push(stool);
 const stoolPick=new T.Mesh(new T.BoxGeometry(1.55,1.06,1.55),pickMat);stoolPick.position.set(-10.6,.53,3.8);stoolPick.userData.benchId=stool.id;root.add(stoolPick);benchTargets.push(stoolPick);
 // Low oval-style coffee table with lantern and books.
 R('oak',-7.55,.86,-1,1.75,.24,3.1);for(const x of [-8.2,-6.9])for(const z of [-2.15,.15])R('dark',x,.40,z,.18,.75,.18,0,0,(x<-7.55?.08:-.08));
 B('red',-7.95,1.03,-1.7,.58,.10,.82);B('cream',-7.95,1.09,-1.7,.48,.04,.72);B('gold',-7.22,1.04,-.32,.48,.15,.48);B('light',-7.22,1.38,-.32,.32,.52,.32);B('gold',-7.22,1.70,-.32,.48,.12,.48);
 solid(-7.55,-1,1.85,3.2,1.75);
 // Bookshelf along the left wall, no obstruction to the room entry or arcade approach.
 R('dark',-13.80,2.1,-9.5,.44,4.2,4.8);for(const z of [-11.83,-7.17])R('oak',-13.16,2.1,z,1.2,4.2,.25);R('oak',-13.15,4.23,-9.5,1.52,.26,5.0);R('oak',-13.15,.18,-9.5,1.52,.30,5.0);
 for(let j=0;j<5;j++){const y=.28+j*.89;B('oak',-13.16,y,-9.5,1.35,.15,4.8);for(let k=0;k<10;k++){if((j===3&&k>=5)||(j===1&&k<3))continue;const z=-11.51+k*.41,h=.42+.13*((k+j)%3);B(['red','blue','green','book','cream'][(k+j)%5],-13.18,y+.09+h/2,z,.62,h,.26);B('gold',-12.85,y+.18,z,.018,.045,.22);}}
 O('cream',-13.0,3.45,-8.4,.30,.30,.30);for(const z of [-8.54,-8.26])O('cream',-13.0,3.83,z,.12,.31,.12);R('red',-13.1,1.43,-11.0,.62,.52,.62);B('gold',-12.77,1.43,-11.0,.035,.52,.12);solid(-13.2,-9.5,1.6,5.0,4.4);
 function plant(x,z){R('pot',x,.47,z,.89,.94,.89);B('soil',x,.96,z,.75,.05,.75);B('dark',x,1.52,z,.12,1.12,.12);for(let k=0;k<9;k++){const a=k*2.399963,rad=.44+(k%3)*.12;O(k%2?'leaf':'green',x+Math.cos(a)*rad,1.45+(k%4)*.24,z+Math.sin(a)*rad,.48,.21,.31,0,-a,.32);}solid(x,z,1.35,1.35,2.45);}
 plant(-13.1,4.6);plant(-12.9,-6.2);
 for(const b of benches){b.x-=15;b.front.x-=15;}for(const p of benchTargets)p.position.x-=15;
 zoneX=0;zoneZ=-15;
 // Window scenery is a shared painted backdrop, not a second world render.
 function artwork(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;const c=cv.getContext('2d');if(!c)return null;draw(c,w,h);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:4;return t;}
 const scenery=artwork(512,512,(c,w,h)=>{const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#253a72');sky.addColorStop(.66,'#637fa9');sky.addColorStop(1,'#c2d3e8');c.fillStyle=sky;c.fillRect(0,0,w,h);for(let i=0;i<100;i++){const x=(i*137+19)%w,y=(i*71+37)%h;c.fillStyle=i%5?'#d7e6ff':'#ffffff';c.beginPath();c.arc(x,y,i%5?1.3:2.4,0,Math.PI*2);c.fill();}for(let j=0;j<5;j++){const x=j*145-40,y=218+(j%3)*43;c.fillStyle='#536a92';c.beginPath();c.moveTo(x-90,440);c.lineTo(x,y);c.lineTo(x+105,440);c.fill();c.fillStyle='#d4e6f5';c.beginPath();c.moveTo(x-32,y+70);c.lineTo(x,y);c.lineTo(x+35,y+75);c.lineTo(x+3,y+57);c.fill();}c.fillStyle='#d9e7f5';c.fillRect(0,395,w,117);for(let i=0;i<9;i++){const x=(i*83+26)%w,y=357+(i%3)*24;c.fillStyle='#52678c';c.fillRect(x-19,y,38,35);c.beginPath();c.moveTo(x-24,y);c.lineTo(x,y-22);c.lineTo(x+24,y);c.fill();c.fillStyle='#ffcf81';c.fillRect(x-10,y+9,8,10);c.fillRect(x+3,y+9,8,10);}});
 const skyMat=scenery?new T.MeshBasicMaterial({map:scenery,toneMapped:false}):null;
 const curtainMat=mat(0xf0d9b0,{side:T.DoubleSide,roughness:1});if(mats.cream.map)curtainMat.map=mats.cream.map;
 function curtain(x,side){const p=[],uv=[],ix=[],cols=compact?12:20,rows=compact?12:20;for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){const t=j/rows,u=k/cols,wide=1.10-.70*Math.exp(-Math.pow((t-.66)/.22,2)),edge=side*(1.72-wide*(1-u));p.push(x+edge,5.46-4.18*t+.045*Math.sin(u*6*Math.PI)*t,-29.24+.12*Math.sin(u*8*Math.PI)+.055*Math.sin(t*Math.PI));uv.push(u,t);}for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){const a=j*(cols+1)+k,b=a+1,d=a+cols+1;ix.push(a,b,d,b,d+1,d);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();root.add(new T.Mesh(g,curtainMat));R('red',x+side*1.53,2.71,-14.15,.49,.18,.30);O('gold',x+side*1.5,2.52,-13.97,.07,.17,.07);}
 for(const x of [-10,-4,4,10]){if(skyMat){const pane=new T.Mesh(new T.PlaneGeometry(3.28,3.72),skyMat);pane.position.set(x,3.4,-29.605);root.add(pane);}curtain(x,-1);curtain(x,1);B('gold',x,5.55,-14.18,3.85,.10,.10);O('red',x-.23,5.51,-14.04,.30,.18,.12,0,0,.30);O('red',x+.23,5.51,-14.04,.30,.18,.12,0,0,-.30);O('gold',x,5.51,-13.98,.10,.10,.09);}
 // Low console below the central windows; keep window sill and exit clear.
 R('oak',0,.67,-13.67,12.4,1.16,1.18);R('dark',0,.64,-13.02,12.05,.82,.08);R('oak',0,1.28,-13.65,12.65,.15,1.38);
 for(const x of [-5.0,-3.0,-1.0,1.0,3.0,5.0]){R('linen',x,.65,-12.96,1.69,.68,.14);O('gold',x,.67,-12.84,.10,.07,.07);}
 for(const x of [-4.8,4.8]){R('red',x,1.66,-13.57,.72,.61,.62);B('gold',x,1.67,-13.24,.13,.62,.04);B('gold',x,1.98,-13.57,.13,.04,.64);O('gold',x,2.07,-13.57,.19,.09,.12);}
 O('cream',0,1.76,-13.58,.41,.41,.41);O('gold',0,1.40,-13.58,.43,.10,.43);
 solid(0,-13.67,12.65,1.4,1.40);
 zoneZ=0;zoneX=-15;
 // Embroidered shield pennants with rabbit emblem and laurel-like border.
 const pennant=artwork(384,512,(c,w,h)=>{c.beginPath();c.moveTo(24,18);c.lineTo(w-24,18);c.lineTo(w-24,h*.72);c.lineTo(w/2,h-20);c.lineTo(24,h*.72);c.closePath();c.fillStyle='#8b303a';c.fill();c.strokeStyle='#e9c27b';c.lineWidth=10;c.stroke();c.fillStyle='#f4dfb4';for(const x of [w*.43,w*.57]){c.beginPath();c.ellipse(x,h*.29,18,55,0,0,Math.PI*2);c.fill();}c.beginPath();c.ellipse(w/2,h*.43,67,53,0,0,Math.PI*2);c.fill();c.fillStyle='#6b3a36';for(const x of [w*.45,w*.55]){c.beginPath();c.arc(x,h*.43,5,0,Math.PI*2);c.fill();}c.fillStyle='#f5dca0';c.font='bold 65px sans-serif';c.textAlign='center';c.fillText('W',w/2,h*.69);for(const side of [-1,1])for(let j=0;j<6;j++){const a=j*.15; c.save();c.translate(w/2+side*(95+20*Math.sin(a)),h*.55+j*13);c.rotate(side*(.6+a));c.beginPath();c.ellipse(0,0,8,18,0,0,Math.PI*2);c.fill();c.restore();}});
 if(pennant){const pm=new T.MeshBasicMaterial({map:pennant,transparent:true,alphaTest:.2,toneMapped:false});for(const z of [-5.2,5.9]){const p=new T.Mesh(new T.PlaneGeometry(2.15,3.05),pm);p.rotation.y=Math.PI/2;p.position.set(-29.43,6.47,z);root.add(p);B('gold',-14.37,8.0,z,.15,.13,2.35);}}
 zoneX=0;for(const z of [-26,-18,-10,-2,6,14,22,28]){O('light',-29.36,8.25,z,.12,.12,.12);O('light',29.36,8.25,z,.12,.12,.12);}
 for(const {key,geo,items} of batches.values()){const mesh=new T.InstancedMesh(geo,mats[key],items.length);items.forEach(([x,y,z,sx,sy,sz,rx,ry,rz],j)=>{dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);}
 root.updateMatrixWorld(true);
 return {root,obstacles,bounds,benches,benchTargets};
}

/** Stage 3: warm festival illumination. All decorations are static and collision-free. */
export function buildGameHallFestivalLighting(T,compact=false){
 const root=new T.Group();root.name='Game hall · golden festival lighting';
 const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),cableEnds=[],bulbs=[],goldParts=[],starPositions=[];
 const basic=c=>new T.MeshBasicMaterial({color:c,toneMapped:false});
 const warm=basic(0xffe1a0),silver=basic(0xfff3d2),gold=new T.MeshStandardMaterial({color:0xc59242,metalness:.4,roughness:.46});
 const cableMat=new T.MeshStandardMaterial({color:0x78502c,roughness:.86});
 const sphere=new T.SphereGeometry(1,compact?8:12,compact?6:8),cylinder=new T.CylinderGeometry(1,1,1,compact?6:10),box=new T.BoxGeometry(1,1,1);
 function instance(name,geo,mat,items,write){if(!items.length)return;const m=new T.InstancedMesh(geo,mat,items.length);m.name=name;items.forEach((v,i)=>{dummy.position.set(0,0,0);dummy.quaternion.identity();dummy.scale.set(1,1,1);write(v,dummy);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();root.add(m);return m;}
 function cable(a,b,r=.035){cableEnds.push({a,b,r});}
 function bulb(x,y,z,size=.105,cool=false){bulbs.push({x,y,z,size,cool});}
 function swag(a,b,sag){const distance=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.max(8,Math.ceil(distance/(compact?.61:.43)));let last=null;for(let j=0;j<=n;j++){const t=j/n,v=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t];if(last)cable(last,v);if(j<n||!last)bulb(v[0],v[1]-.065,v[2],.10,j%5===2);last=v;}}
 // Garlands follow the rear windows and side timber beams, with deliberate draping.
 const rear=[-29,-20,-10,-4,4,10,20,29];for(let i=0;i<rear.length-1;i++)swag([rear[i],5.94,-28.98],[rear[i+1],5.94,-28.98],.64);
 for(const side of [-1,1]){const x=side*29.08,anchors=[-28.8,-21,-14,-7,0,7,14,21,28.8];for(let j=0;j<anchors.length-1;j++)swag([x,8.18,anchors[j]],[x,8.18,anchors[j+1]],.83);}
 // Sculpted double-sided pendant stars; hanging cords attach to the existing ceiling.
 function starShape(r){const s=new T.Shape();for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,k=i%2?r*.47:r,x=k*Math.cos(a),y=k*Math.sin(a);if(i===0)s.moveTo(x,y);else s.lineTo(x,y);}s.closePath();return s;}
 const shellGeo=new T.ExtrudeGeometry(starShape(1),{depth:.16,bevelEnabled:true,bevelSize:.045,bevelThickness:.045,bevelSegments:compact?1:2,steps:1,curveSegments:1});shellGeo.translate(0,0,-.08);
 const faceGeo=new T.ShapeGeometry(starShape(.83));const faceMat=new T.MeshBasicMaterial({color:0xffe5a8,side:T.DoubleSide,toneMapped:false});
 for(const [x,y,z,r] of [[-8.5,8.65,-8.2,1.12],[8.5,8.65,-8.2,1.12],[-8.5,8.8,7.6,.88],[8.5,8.8,7.6,.88],[0,9.5,-.5,1.05]]){
  starPositions.push({x,y,z,r});cable([x,13.82,z],[x,y+r,z],.045);goldParts.push([x,y+r+.10,z,.23,.19,.23]);bulb(x,y,z,r*.43,false);
 }
 // Signature star above the illuminated sign and small brass window-sill stars.
 starPositions.push({x:0,y:9.18,z:-29.16,r:.78});bulb(0,9.18,-29.16,.27,false);
 for(const x of [-10,-4,4,10]){starPositions.push({x,y:1.74,z:-29.04,r:.28});bulb(x,1.74,-29.04,.13,false);}
 instance('Brass pendant stars',shellGeo,gold,starPositions,(v,d)=>{d.position.set(v.x,v.y,v.z);d.scale.setScalar(v.r);});
 const faces=starPositions.flatMap(v=>[-1,1].map(side=>({...v,side})));
 instance('Luminous pendant star faces',faceGeo,faceMat,faces,(v,d)=>{d.position.set(v.x,v.y,v.z+v.side*v.r*.135);d.rotation.y=v.side<0?Math.PI:0;d.scale.setScalar(v.r);});
 instance('Garland cables and pendant cords',cylinder,cableMat,cableEnds,(v,d)=>{const a=new T.Vector3(...v.a),b=new T.Vector3(...v.b),axis=b.clone().sub(a);d.position.copy(a.add(b).multiplyScalar(.5));d.quaternion.setFromUnitVectors(up,axis.clone().normalize());d.scale.set(v.r,axis.length(),v.r);});
 instance('Warm festive bulbs',sphere,warm,bulbs.filter(v=>!v.cool),(v,d)=>{d.position.set(v.x,v.y,v.z);d.scale.setScalar(v.size);});
 instance('Ivory festive bulbs',sphere,silver,bulbs.filter(v=>v.cool),(v,d)=>{d.position.set(v.x,v.y,v.z);d.scale.setScalar(v.size);});
 // Indirect LED trim follows the actual book shelves, console and window sills.
 const strips=[];for(let j=0;j<5;j++)strips.push([-27.43,.40+j*.89,-9.5,.065,.065,4.42]);
 strips.push([0,1.17,-27.91,12.2,.055,.055]);for(const x of [-10,-4,4,10])strips.push([x,1.36,-29.18,3.52,.055,.08]);
 strips.push([-29.21,10.19,0,.07,.075,58],[29.21,10.19,0,.07,.075,58],[0,10.19,-29.21,58,.075,.07]);
 instance('Concealed golden light strips',box,warm,strips,(v,d)=>{d.position.set(...v.slice(0,3));d.scale.set(...v.slice(3));});
 instance('Pendant brass fittings',box,gold,goldParts,(v,d)=>{d.position.set(...v.slice(0,3));d.scale.set(...v.slice(3));});
 // Shared soft glow texture rendered as one points batch, no bloom pipeline.
 const p=new T.BufferGeometry();p.setAttribute('position',new T.Float32BufferAttribute(bulbs.flatMap(v=>[v.x,v.y,v.z]),3));p.setAttribute('size',new T.Float32BufferAttribute(bulbs.map(v=>v.size),1));p.computeBoundingSphere();
 const glowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false,
 vertexShader:`attribute float size;varying float alpha;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(size*760./max(1.,-mv.z),3.,${compact?'48.':'78.'});alpha=.85;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying float alpha;void main(){float r=length(gl_PointCoord*2.-1.);float a=(exp(-r*r*4.)*.34+exp(-r*r*18.)*.28)*(1.-smoothstep(.65,1.,r))*alpha;gl_FragColor=vec4(1.,.68,.28,a);}`});
 const halos=new T.Points(p,glowMat);halos.name='Soft golden bulb halos';root.add(halos);
 // Baked floor reflection: single transparent texture, below the rugs, no mirror/extra camera.
 const cv=document.createElement('canvas');cv.width=cv.height=compact?256:512;const c=cv.getContext('2d');
 if(c){const n=cv.width;function pool(x,z,rx,rz,opacity){c.save();c.translate((x +30)/60*n,(z +30)/60*n);c.scale(rx/60*n,rz/60*n);const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'rgba(255,190,100,'+opacity+')');g.addColorStop(.38,'rgba(255,161,67,'+(opacity*.48)+')');g.addColorStop(1,'rgba(255,151,58,0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();}
 for(const v of starPositions)pool(v.x,v.z,2.9,4.0,.30);
 for(const x of [-10,-4,4,10]){pool(x,-26.5,2.5,5.4,.36);for(const dx of [-.74,.74])for(const dz of [-.7,.7]){c.save();c.translate((x+dx +30)/60*n,(-25.4+dz +30)/60*n);c.transform(1,0,.30,1,0,0);const w=n*.034,h=n*.057;const g=c.createLinearGradient(0,-h/2,0,h/2);g.addColorStop(0,'rgba(255,224,159,.03)');g.addColorStop(.36,'rgba(255,219,148,.18)');g.addColorStop(1,'rgba(255,187,90,.015)');c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);c.restore();}}
 pool(-22.55,-1,2.0,2.8,.26);pool(26.6,-7,3.1,3.7,.24);pool(26.6,0,3.1,3.7,.24);pool(26.6,7,3.1,3.7,.24);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.magFilter=T.LinearFilter;const reflection=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshBasicMaterial({map:tex,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));reflection.rotation.x=-Math.PI/2;reflection.position.y=.015;reflection.name='Baked timber reflection and window light';root.add(reflection);}
 root.userData.lightingStats={bulbs:bulbs.length,stars:starPositions.length,extraPointLights:0,batches:root.children.length};return root;
}
