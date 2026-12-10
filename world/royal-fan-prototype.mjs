// WITH Royal Usagi — isolated prototype; no production registration.
// Native +Z front. Fan pose outputs are independent of robe and head items.
export const ROYAL_FAN_TIMING=Object.freeze({"wait":8,"raise":0.45,"open":0.35,"stroke":0.8,"count":4,"tap":0.35,"close":0.22,"lower":0.55,"spread":2.57610597594363});
export function sampleRoyalFan(t,c=ROYAL_FAN_TIMING){
 const sat=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=sat(x);return x*x*(3-2*x);};
 const start=c.raise+c.open, end=start+c.stroke*c.count, hit=end+c.tap, shut=hit+c.close, total=shut+c.lower;
 if(t<0||t>=total)return {phase:'rest',open:0,raise:0,wave:0,opposite:0,stroke:0,active:false};
 if(t<c.raise)return {phase:'raise',open:0,raise:smooth(t/c.raise),wave:0,opposite:0,stroke:0,active:true};
 if(t<start)return {phase:'open',open:smooth((t-c.raise)/c.open),raise:1,wave:0,opposite:0,stroke:0,active:true};
 if(t<end){const u=(t-start)/c.stroke,k=Math.floor(u);return {phase:'fan',open:1,raise:1,wave:Math.sin(Math.PI*(u-k))**2,opposite:0,stroke:k+1,active:true};}
 // Single-handed snap: fold first, then sharply flick the closed shaft upward.
 if(t<hit){const u=(t-end)/c.tap,fold=smooth(u/.68),snap=smooth((u-.48)/.52);
  return {phase:'snap',open:1-fold,raise:1,wave:0,opposite:0,snap,stroke:c.count,active:true};}
 if(t<shut){const u=(t-hit)/c.close;return {phase:'close',open:0,raise:1,wave:0,opposite:0,snap:1+.07*Math.sin(Math.PI*u),stroke:c.count,active:true};}
 const q=1-smooth((t-shut)/c.lower);return {phase:'lower',open:0,raise:q,wave:0,opposite:0,snap:1,stroke:c.count,active:true};
}

export function createRoyalFanIdle(){return {waited:0,time:-1};}

export function stepRoyalFanIdle(state,dt,{equipped=false,stationary=false,blocked=false}={},c=ROYAL_FAN_TIMING){
 if(!equipped||!stationary||blocked){state.waited=0;state.time=-1;return sampleRoyalFan(-1,c);}
 dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;
 if(state.time<0){state.waited+=dt;if(state.waited+1e-9<c.wait)return sampleRoyalFan(-1,c);state.time=Math.max(0,state.waited-c.wait);state.waited=0;}else state.time+=dt;
 const p=sampleRoyalFan(state.time,c);if(!p.active){state.time=-1;state.waited=0;}return p;
}

// Replaceable procedural gold Four Gentlemen artwork. UVs follow the open fan's polar surface.
export function royalFourGentlemenTexture(T,compact=false){
 const cv=document.createElement('canvas');cv.width=cv.height=compact?1024:2048;
 const c=cv.getContext('2d');c.scale(cv.width/1024,cv.height/1024);
 c.fillStyle='#100e15';c.fillRect(0,0,1024,1024);
 // Map to a circular physical fan face: x = 512 + sin(a)*radius,
 // y = 1024 - 2*cos(a)*radius. Avoid drawing motifs outside the visible UV sector.
 c.translate(512,1024);c.scale(1,2);
 const A=ROYAL_FAN_TIMING.spread/2,R=512;
 const gold=c.createLinearGradient(-420,-380,420,-120);
 for(const [at,color] of [[0,'#e49b32'],[.22,'#ffdd82'],[.43,'#eeb44d'],[.65,'#fff0aa'],[.83,'#f4bd57'],[1,'#e6a039']])gold.addColorStop(at,color);
 const silk=c.createRadialGradient(0,0,130,0,0,R);silk.addColorStop(0,'#22171b');silk.addColorStop(.5,'#100e15');silk.addColorStop(1,'#24171d');
 const pt=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
 const arc=(r,a=-A,b=A)=>c.arc(0,0,r,a-Math.PI/2,b-Math.PI/2);
 const stroke=(w,draw,color=gold)=>{c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=w;c.stroke();};
 c.lineCap='round';c.lineJoin='round';
 c.beginPath();arc(R);c.lineTo(...pt(A,135));c.arc(0,0,135,A-Math.PI/2,-A-Math.PI/2,true);c.closePath();c.fillStyle=silk;c.fill();
 c.save();c.clip();
 // Thin silk folds first; the bright embroidery remains on top.
 for(let i=0;i<100;i++){const a=-A+2*A*i/99;stroke(i%5===0?1.5:.55,p=>{p.moveTo(...pt(a,137));p.lineTo(...pt(a,492));},i%5===0?'#3b2b29':'#281e23');}
 const leaf=(x,y,a,l,w)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w,-l*.48,0,-l);c.quadraticCurveTo(w,-l*.48,0,0);c.fillStyle=gold;c.fill();stroke(1.15,p=>{p.moveTo(0,-2);p.lineTo(0,-l*.88);},'#98602c');c.restore();};
 const blossom=(x,y,r)=>{c.save();c.translate(x,y);for(let k=0;k<5;k++){c.save();c.rotate(k*Math.PI*2/5);c.beginPath();c.ellipse(0,-r*.56,r*.38,r*.56,0,0,Math.PI*2);c.fillStyle=gold;c.fill();stroke(.85,p=>{p.moveTo(0,-r*.18);p.lineTo(0,-r*.84);},'#b47835');c.restore();}c.beginPath();c.arc(0,0,r*.23,0,Math.PI*2);c.fillStyle='#fff1b4';c.fill();c.restore();};
 const mum=(x,y,r)=>{c.save();c.translate(x,y);for(const [ratio,count] of [[1,22],[.76,19],[.52,14],[.29,9]]){for(let k=0;k<count;k++){c.save();c.rotate((k+.35*ratio)*Math.PI*2/count);c.beginPath();c.ellipse(0,-r*ratio*.59,r*ratio*.15,r*ratio*.49,.14,0,Math.PI*2);c.fillStyle=gold;c.fill();c.strokeStyle='#94571d';c.lineWidth=.65;c.stroke();c.restore();}}c.beginPath();c.arc(0,0,r*.105,0,Math.PI*2);c.fillStyle='#fff0a3';c.fill();c.restore();};
 const branch=(angle,draw)=>{c.save();c.rotate(angle);draw();c.restore();};
 // Four clearly separated embroidered botanical subjects, ordered left to right.
 branch(-.92,()=>{
  stroke(8,p=>{p.moveTo(-12,-157);p.bezierCurveTo(14,-240,-30,-350,1,-451);p.moveTo(-9,-286);p.quadraticCurveTo(-40,-333,-70,-381);p.moveTo(-4,-337);p.quadraticCurveTo(39,-360,66,-416);p.moveTo(1,-235);p.quadraticCurveTo(45,-256,54,-300);});
  for(const [x,y,r] of [[1,-451,21],[-70,-381,21],[-40,-343,16],[66,-416,22],[38,-382,19],[54,-300,18],[-15,-410,18],[20,-438,15],[8,-320,15]])blossom(x,y,r);
  for(const [x,y,a] of [[-12,-260,-.9],[18,-362,.8],[-32,-355,-1.1],[35,-281,.8]])leaf(x,y,a,30,6);
 });
 branch(-.31,()=>{
  for(let k=0;k<9;k++){const a=k-4;stroke(4.3,p=>{p.moveTo(0,-160);p.bezierCurveTo(a*13,-230,a*20,-330, a*19,-388+Math.abs(a)*15);});leaf(a*10,-233,a*.23,58,7);}
  stroke(4.8,p=>{p.moveTo(0,-174);p.quadraticCurveTo(42,-310,17,-448);});
  for(const [x,y,r] of [[17,-448,19],[30,-407,19],[35,-366,17],[33,-328,15]])blossom(x,y,r);
 });
 branch(.31,()=>{
  for(const [x,y,r] of [[-5,-426,44],[54,-350,26],[-45,-330,25]]){stroke(5,p=>{p.moveTo(0,-163);p.quadraticCurveTo(x*.4,-280,x,y);});mum(x,y,r);}
  for(const [x,y,a] of [[-3,-240,-.95],[3,-260,.9],[-14,-295,-.9],[19,-309,.8],[25,-332,1.2]])leaf(x,y,a,48,13);
 });
 branch(.92,()=>{
  for(const [x,tilt,top] of [[-28,-17,-442],[30,12,-425]]){
   stroke(8,p=>{p.moveTo(x,-155);p.lineTo(x+tilt,top);});
   for(let k=1;k<=5;k++){const t=k/6,xx=x+tilt*t,yy=-155+(top+155)*t;stroke(3,p=>{p.moveTo(xx-8,yy);p.lineTo(xx+8,yy);},'#fff0b0');for(let j=0;j<3;j++){const side=(k+j)%2?1:-1;leaf(xx,yy,side*(.54+j*.37),41+j*8,6);}}
  }
 });
 // Filigree border, repeated diamond and curl motifs on the rim and gold inner seam.
 stroke(22,()=>arc(500));stroke(2.8,()=>arc(483),'#fff3b3');stroke(5,()=>arc(470));stroke(5,()=>arc(143));
 for(let i=0;i<26;i++){const a=-A+(i+.5)*2*A/26;c.save();c.rotate(a);c.translate(0,-488);stroke(1.4,p=>{p.moveTo(-10,0);p.quadraticCurveTo(-6,-6,0,0);p.quadraticCurveTo(6,6,10,0);p.moveTo(-5,0);p.lineTo(0,-4);p.lineTo(5,0);p.lineTo(0,4);p.closePath();},'#a96521');c.restore();}
 c.restore();
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?1:4;return tex;
}

export function createRoyalFanMesh(T,{compact=false,texture=null}={}){
 const root=new T.Group();root.name='Royal golden Four Gentlemen folding fan V19 · embroidered gold filigree';
 const gold=new T.MeshStandardMaterial({color:0xffcf69,metalness:.36,roughness:.30,emissive:0x8e4c0c,emissiveIntensity:.13});
 const lacquer=new T.MeshPhysicalMaterial({color:0x20171d,roughness:.45,clearcoat:.42,clearcoatRoughness:.36});
 const silk=texture??royalFourGentlemenTexture(T,compact);
 const paper=new T.MeshStandardMaterial({color:0xffffff,map:silk,emissive:0xffffff,emissiveMap:silk,emissiveIntensity:.23,side:T.DoubleSide,roughness:.72});
 const red=new T.MeshStandardMaterial({color:0xc52238,roughness:.62});
 const n=compact?14:20,r=.39,inner=.105,panels=[],ribs=[],spread=ROYAL_FAN_TIMING.spread;
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 for(let i=0;i<=n;i++){
  const pivot=new T.Group();root.add(pivot);const edge=i===0||i===n;
  // Each guard/rib is a continuous tapered solid from the common hinge to the tip.
  // The exposed golden rib roots form the grip; there is no separate handle.
  const w=edge?.014:.006,shape=new T.Shape();
  shape.moveTo(-.009,-.020);shape.quadraticCurveTo(-.013,.009,-.011,.035);
  shape.lineTo(-w,.095);shape.lineTo(-w*.70,r-.008);
  shape.quadraticCurveTo(0,r+.005,w*.70,r-.008);shape.lineTo(w,.095);
  shape.lineTo(.011,.035);shape.quadraticCurveTo(.013,.009,.009,-.020);shape.closePath();
  const thickness=edge?.008:.002;
  const rib=add(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:4}),gold,pivot);
  rib.position.z=-thickness/2;rib.name=edge?'Continuous gold outer guard and grip':'Continuous gold rib root and shaft';
  if(!edge){const dark=add(new T.BoxGeometry(w*1.35,r-.107,thickness+.001),lacquer,pivot);dark.position.y=(r+.107)/2;dark.name='Black finish on upper rib';}
  const strip=add(new T.BoxGeometry(edge?.009:.0022,r-.11,thickness+.002),gold,pivot);strip.position.y=(r+.11)/2;
  ribs.push(pivot);
 }
 // Each leaf has a curved outer edge, separate pleat ridge, and UVs fixed to the open layout.
 const subdivisions=4,rows=5;
 for(let i=0;i<n;i++){
  const g=new T.BufferGeometry(),pos=new Float32Array((subdivisions+1)*(rows+1)*3),uv=[],indices=[],border=[],a=-spread/2+i*spread/n;
  for(let j=0;j<=rows;j++)for(let k=0;k<=subdivisions;k++){
   const ang=a+(k/subdivisions)*spread/n,rad=inner+(r-inner)*j/rows;
   uv.push(.5+Math.sin(ang)*rad/(2*r),Math.cos(ang)*rad/r);
   if(j<rows&&k<subdivisions){const z=j*(subdivisions+1)+k,d=z+subdivisions+1;indices.push(z,z+1,d,z+1,d+1,d);}
  }
  for(let k=0;k<subdivisions;k++){const z=rows*(subdivisions+1)+k;border.push(z);}
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const leaf=add(g,paper);leaf.frustumCulled=false;
  const trimGeo=new T.BufferGeometry();trimGeo.setAttribute('position',new T.BufferAttribute(new Float32Array((subdivisions+1)*2*3),3));const bi=[];
  for(let k=0;k<subdivisions;k++){const z=k*2;bi.push(z,z+2,z+1,z+1,z+2,z+3);}trimGeo.setIndex(bi);
  const trim=add(trimGeo,gold);trim.material=gold.clone();trim.material.side=T.DoubleSide;trim.frustumCulled=false;panels.push({leaf,trim});
 }
 // Closed leaf: gold on the two matching marked broad-face regions.
 // Black lacquer on the narrow sides, bevels and rounded end. No overlapping gold ribs.
 const folded=new T.Group();root.add(folded);
 const coverShape=new T.Shape();coverShape.moveTo(-.021,.09);coverShape.quadraticCurveTo(-.033,.19,-.031,.36);coverShape.quadraticCurveTo(0,.403,.031,.36);coverShape.quadraticCurveTo(.033,.19,.021,.09);coverShape.closePath();
 const cover=add(new T.ExtrudeGeometry(coverShape,{depth:.046,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:12}),lacquer,folded);cover.position.z=-.023;cover.name='Black lacquer sides and rounded tip';
 // Twin inset gold faces stop before the black rounded end, with a dark edge all around.
 const faceShape=new T.Shape();faceShape.moveTo(-.018,.096);faceShape.quadraticCurveTo(-.028,.18,-.028,.283);faceShape.lineTo(.028,.283);faceShape.quadraticCurveTo(.028,.18,.018,.096);faceShape.closePath();
 const foldedGold=new T.MeshStandardMaterial({color:0xdab45e,metalness:.62,roughness:.37,side:T.DoubleSide});
 const faceGeo=new T.ShapeGeometry(faceShape,12);
 for(const side of [-1,1]){const plate=add(faceGeo,foldedGold,folded);plate.position.z=side*.0265;plate.name='Matched gold face '+side;}
 // Integral exposed rib roots: one clean folded bundle, not intersecting open leaf meshes.
 const gripShape=new T.Shape();gripShape.moveTo(-.009,-.020);gripShape.quadraticCurveTo(-.013,.009,-.011,.035);gripShape.lineTo(-.020,.095);gripShape.lineTo(.020,.095);gripShape.lineTo(.011,.035);gripShape.quadraticCurveTo(.013,.009,.009,-.020);gripShape.closePath();
 const foldedGrip=add(new T.ExtrudeGeometry(gripShape,{depth:.038,bevelEnabled:false,curveSegments:8}),foldedGold,folded);foldedGrip.position.z=-.019;foldedGrip.name='Gold folded rib roots';
 const pin=add(new T.SphereGeometry(.030,20,12),gold);pin.scale.z=.70;
 const ruby=new T.MeshStandardMaterial({color:0xc91437,metalness:.18,roughness:.22,emissive:0x660019,emissiveIntensity:.18});
 for(const side of [-1,1]){const bezel=add(new T.TorusGeometry(.019,.004,8,24),gold);bezel.position.z=side*.023;const jewel=add(new T.SphereGeometry(.016,16,10),ruby);jewel.scale.z=.55;jewel.position.z=side*.025;}
 // A small plum blossom on both folded lacquer faces, matching the open silk motif.
 for(const side of [-1,1]){for(let k=0;k<5;k++){const a=k*2*Math.PI/5;const petal=add(new T.SphereGeometry(.008,8,6),gold,folded);petal.scale.set(.7,1,.27);petal.position.set(Math.sin(a)*.010,.338+Math.cos(a)*.010,side*.027);petal.rotation.z=-a;}const heart=add(new T.SphereGeometry(.004,8,6),ruby,folded);heart.position.set(0,.338,side*.029);}
 // Grip is the exposed integral rib bundle above the gold hinge.
 // A pivoted hanging cord. Direction is integrated in world space, independent of wrist roll.
 const hanging=new T.Group();root.add(hanging);hanging.position.y=-.020;
 const knot=add(new T.TorusGeometry(.012,.004,8,16),red,hanging);knot.position.y=-.014;
 for(const side of [-1,1]){const loop=add(new T.TorusGeometry(.010,.003,6,14),red,hanging);loop.position.set(side*.014,-.026,0);loop.scale.set(1,.72,1);loop.rotation.z=side*.45;}
 const cord=add(new T.CylinderGeometry(.003,.003,.062,8),red,hanging);cord.position.y=-.052;
 const tassel=new T.Group();hanging.add(tassel);tassel.position.y=-.084;
 const cap=add(new T.SphereGeometry(.013,10,8),gold,tassel);cap.scale.y=.65;
 for(let i=0;i<(compact?14:24);i++){const angle=i*2.399,rad=.010*Math.sqrt(i/23),len=.080+(i%4)*.003;const thread=add(new T.CylinderGeometry(.0017,.0026,len,5),red,tassel);thread.position.set(Math.cos(angle)*rad,-len/2,Math.sin(angle)*rad);thread.rotation.z=Math.cos(angle)*.12;}
 const down=new T.Vector3(0,-1,0),direction=down.clone(),velocity=new T.Vector3(),last=new T.Vector3(),lastVelocity=new T.Vector3(),point=new T.Vector3();let ready=false;
 function stepTassel(dt,instant=false){
  dt=Math.max(.001,Math.min(.05,Number.isFinite(dt)?dt:1/60));
  root.updateWorldMatrix(true,false);hanging.getWorldPosition(point);
  const target=down.clone();
  if(ready&&!instant){
   const travel=point.clone().sub(last);
   if(travel.length()<.45){const speed=travel.multiplyScalar(1/dt);const accel=speed.clone().sub(lastVelocity).multiplyScalar(1/dt);if(accel.length()>9)accel.setLength(9);target.addScaledVector(accel,-.055).normalize();lastVelocity.copy(speed);}else{lastVelocity.set(0,0,0);velocity.set(0,0,0);}
   velocity.addScaledVector(target.clone().sub(direction),34*dt).multiplyScalar(Math.exp(-8*dt));direction.addScaledVector(velocity,dt).normalize();
   // Never let momentum lift the loose cord above its anchor.
   if(direction.y>-.45){direction.y=-.45;direction.normalize();}
  }else{direction.copy(down);velocity.set(0,0,0);lastVelocity.set(0,0,0);}
  ready=true;last.copy(point);
  const local=direction.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion()).invert()).normalize();
  hanging.quaternion.setFromUnitVectors(down,local);
 }
 function setOpen(f){
  f=Math.max(0,Math.min(1,f));folded.visible=f<.07;
  for(const rib of ribs)rib.visible=!folded.visible;
  for(const {leaf,trim} of panels){leaf.visible=trim.visible=!folded.visible;}
  const angle=k=>(k/n-.5)*spread*Math.max(.012,f);
  for(let i=0;i<=n;i++){ribs[i].rotation.z=-angle(i);ribs[i].position.z=(i-n/2)*.0025;}
  for(let i=0;i<n;i++){
   const {leaf,trim}=panels[i],p=leaf.geometry.attributes.position,t=trim.geometry.attributes.position;
   const xyz=(rad,k)=>{const u=k/subdivisions,a=angle(i+u),z=(i+u-n/2)*.0025+Math.sin(Math.PI*u)*.0045*f;return [Math.sin(a)*rad,Math.cos(a)*rad,z];};
   for(let j=0;j<=rows;j++)for(let k=0;k<=subdivisions;k++)p.setXYZ(j*(subdivisions+1)+k,...xyz(inner+(r-inner)*j/rows,k));
   for(let k=0;k<=subdivisions;k++)for(let j=0;j<2;j++){const v=xyz(r-.012+j*.012,k);v[2]+=.002;t.setXYZ(k*2+j,...v);}
   p.needsUpdate=t.needsUpdate=true;leaf.geometry.computeVertexNormals();trim.geometry.computeVertexNormals();
  }
 }
 setOpen(0);return {root,setOpen,stepTassel};
}
