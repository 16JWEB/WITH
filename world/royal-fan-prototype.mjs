import {addRoyalFanRibStack} from './royal-fan-rib-stack.mjs?v=1';
import {addStyledFanTassel} from './royal-fan-tassel-styled.mjs?v=r4-shop1';
import {createRoyalFanContinuousLeaf} from './royal-fan-continuous-leaf.mjs?v=v-crease1';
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
 // A deliberate lift, rapid diagonal downstroke, contact, and small rebound.
 if(t<hit){
  const u=(t-end)/c.tap,prep=smooth(u/.40),strike=smooth((u-.40)/.31),contact=smooth((u-.71)/.29);
  return {phase:'tap',open:1-.83*contact,raise:1,wave:0,opposite:prep,prep,strike,contact,rebound:0,stroke:c.count,active:true};
 }
 if(t<shut){const u=(t-hit)/c.close;return {phase:'close',open:.17*(1-smooth(u/.42)),raise:1,wave:0,opposite:1,prep:1,strike:1,contact:1,rebound:Math.sin(Math.PI*u)*.025,stroke:c.count,active:true};}
 const q=1-smooth((t-shut)/c.lower);return {phase:'lower',open:0,raise:q,wave:0,opposite:q,prep:1,strike:1,contact:1,rebound:0,stroke:c.count,active:true};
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
 for(const [at,color] of [[0,'#c08a04'],[.16,'#ffcc19'],[.34,'#ffe665'],[.52,'#ffd01a'],[.72,'#fff2a0'],[.88,'#ffd52c'],[1,'#c79007']])gold.addColorStop(at,color);
 const silk=c.createRadialGradient(0,0,130,0,0,R);silk.addColorStop(0,'#191015');silk.addColorStop(.5,'#09080c');silk.addColorStop(1,'#1a1117');
 const pt=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
 const arc=(r,a=-A,b=A)=>c.arc(0,0,r,a-Math.PI/2,b-Math.PI/2);
 const stroke=(w,draw,color=gold)=>{c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=w;c.stroke();};
 c.lineCap='round';c.lineJoin='round';
 c.beginPath();arc(R);c.lineTo(...pt(A,135));c.arc(0,0,135,A-Math.PI/2,-A-Math.PI/2,true);c.closePath();c.fillStyle=silk;c.fill();
 c.save();c.clip();
 // Thin silk folds first; the bright embroidery remains on top.
 for(let i=0;i<100;i++){const a=-A+2*A*i/99;stroke(i%5===0?1.5:.55,p=>{p.moveTo(...pt(a,137));p.lineTo(...pt(a,492));},i%5===0?'#3b2b29':'#281e23');}
 const leaf=(x,y,a,l,w)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w,-l*.48,0,-l);c.quadraticCurveTo(w,-l*.48,0,0);c.fillStyle=gold;c.fill();stroke(1.15,p=>{p.moveTo(0,-2);p.lineTo(0,-l*.88);},'#b5850c');c.restore();};
 const blossom=(x,y,r)=>{c.save();c.translate(x,y);for(let k=0;k<5;k++){c.save();c.rotate(k*Math.PI*2/5);c.beginPath();c.ellipse(0,-r*.56,r*.38,r*.56,0,0,Math.PI*2);c.fillStyle=gold;c.fill();stroke(.85,p=>{p.moveTo(0,-r*.18);p.lineTo(0,-r*.84);},'#c2920b');c.restore();}c.beginPath();c.arc(0,0,r*.23,0,Math.PI*2);c.fillStyle='#fff1b4';c.fill();c.restore();};
 const mum=(x,y,r)=>{c.save();c.translate(x,y);for(const [ratio,count] of [[1,22],[.76,19],[.52,14],[.29,9]]){for(let k=0;k<count;k++){c.save();c.rotate((k+.35*ratio)*Math.PI*2/count);c.beginPath();c.ellipse(0,-r*ratio*.59,r*ratio*.15,r*ratio*.49,.14,0,Math.PI*2);c.fillStyle=gold;c.fill();c.strokeStyle='#a67608';c.lineWidth=.65;c.stroke();c.restore();}}c.beginPath();c.arc(0,0,r*.105,0,Math.PI*2);c.fillStyle='#fff0a3';c.fill();c.restore();};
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
 for(let i=0;i<26;i++){const a=-A+(i+.5)*2*A/26;c.save();c.rotate(a);c.translate(0,-488);stroke(1.4,p=>{p.moveTo(-10,0);p.quadraticCurveTo(-6,-6,0,0);p.quadraticCurveTo(6,6,10,0);p.moveTo(-5,0);p.lineTo(0,-4);p.lineTo(5,0);p.lineTo(0,4);p.closePath();},'#bd8b0d');c.restore();}
 c.restore();
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?1:4;return tex;
}

export function createRoyalFanMesh(T,{compact=false,texture=null,design=null}={}){
 const root=new T.Group();root.name='Royal golden Four Gentlemen folding fan V19 · embroidered gold filigree';
 const styled=design?.materials(T,compact,texture);
 // Saturated yellow gold with controlled highlights; keep diffuse response in dim world lighting.
 const gold=styled?.gold??new T.MeshPhysicalMaterial({color:0xffd329,metalness:.66,roughness:.23,clearcoat:.48,clearcoatRoughness:.19,emissive:0xa87b08,emissiveIntensity:.23});
 const lacquer=styled?.lacquer??new T.MeshPhysicalMaterial({color:0x20171d,roughness:.45,clearcoat:.42,clearcoatRoughness:.36});
 const silk=styled?null:(texture??royalFourGentlemenTexture(T,compact));
 const paper=styled?.paper??new T.MeshStandardMaterial({color:0xffffff,map:silk,emissive:0xffffff,emissiveMap:silk,emissiveIntensity:.35,side:T.DoubleSide,roughness:.63});
 const red=new T.MeshStandardMaterial({color:styled?0xa6182d:0xc52238,roughness:.62});
 const n=styled?(compact?18:22):(compact?14:20),r=.39,inner=.105,panels=[],ribs=[],spread=ROYAL_FAN_TIMING.spread;
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 const continuous=styled&&design.continuousLeaf===true?createRoyalFanContinuousLeaf(T,{root,material:paper,ribs:n,compact,spread,radius:r,innerRadius:inner}):null;
 // A/B decoration follows the exact folding leaf, not the camera/screen.
 // A slight depth offset clears the shaft while keeping cloth, rails and rim intact.
 const motif=continuous&&styled.motifLayer?add(continuous.mesh.geometry,styled.motifLayer):null;
 if(motif){motif.position.z=.0021;motif.frustumCulled=false;motif.name='Front silk motif above gold ribs';}
 // Back-side artwork keeps the same folds and lays on the viewer side of the rear ribs.
 const rearMotif=motif?(()=>{
  const material=motif.material.clone();
  material.side=T.BackSide;
  material.onBeforeCompile=motif.material.onBeforeCompile;
  material.customProgramCacheKey=motif.material.customProgramCacheKey;
  const mesh=add(motif.geometry,material);
  mesh.position.z=-motif.position.z;mesh.frustumCulled=false;mesh.name='Rear silk motif above gold ribs';
  return mesh;
 })():null;
 for(let i=0;i<=n;i++){
  const pivot=new T.Group();root.add(pivot);const edge=i===0||i===n;
  // Each guard/rib is a continuous tapered solid from the common hinge to the tip.
  // The exposed golden rib roots form the grip; there is no separate handle.
  const w=edge?.014:.006,shape=new T.Shape();
  if(styled){
   const half=edge?.014:.00175;
   shape.moveTo(-.003,-.018);shape.quadraticCurveTo(-half*.76,.023,-half,.062);
   shape.bezierCurveTo(-half*1.11,.17,-half*.84,.33,-half*.70,r-.004);
   shape.quadraticCurveTo(0,r+.001,half*.70,r-.004);
   shape.bezierCurveTo(half*.84,.33,half*1.11,.17,half,.062);
   shape.quadraticCurveTo(half*.76,.023,.003,-.018);shape.closePath();
  }else{
  shape.moveTo(-.009,-.020);shape.quadraticCurveTo(-.013,.009,-.011,.035);
  shape.lineTo(-w,.095);shape.lineTo(-w*.70,r-.008);
  shape.quadraticCurveTo(0,r+.005,w*.70,r-.008);shape.lineTo(w,.095);
  shape.lineTo(.011,.035);shape.quadraticCurveTo(.013,.009,.009,-.020);shape.closePath();}
  const thickness=edge?.008:.002;
  const rib=add(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:!!styled,bevelThickness:styled?.00035:0,bevelSize:styled?.00045:0,bevelSegments:1,curveSegments:styled?5:4}),gold,pivot);
  rib.position.z=-thickness/2;rib.name=edge?'Continuous gold outer guard and grip':'Continuous gold rib root and shaft';
  if(styled&&!edge){
   const flute=new T.Shape();flute.moveTo(-.00135,.017);flute.bezierCurveTo(-.0022,.048,-.0043,.086,-.0044,.111);
   flute.quadraticCurveTo(0,.132,.0044,.111);flute.bezierCurveTo(.0043,.086,.0022,.048,.00135,.017);flute.closePath();
   const g=new T.ExtrudeGeometry(flute,{depth:.003,bevelEnabled:true,bevelThickness:.00036,bevelSize:.00025,bevelSegments:1,curveSegments:5});
   const ferrule=add(g,styled.engraved,pivot);ferrule.position.z=-.0015;
   const uv=ferrule.geometry.attributes.uv,pos=ferrule.geometry.attributes.position;
   const nrm=ferrule.geometry.attributes.normal;
   for(let k=0;k<uv.count;k++)uv.setXY(k,.5+pos.getX(k)/.010,(pos.getY(k)-.015)/.111);
   uv.needsUpdate=true;
  }
  if(styled&&edge){
   const g=new T.ExtrudeGeometry(shape,{depth:.0006,bevelEnabled:false,curveSegments:7});
   const uv=g.attributes.uv,pos=g.attributes.position;
   for(let k=0;k<uv.count;k++)uv.setXY(k,.5+pos.getX(k)/.029,(pos.getY(k)+.02)/.42);
   const face=add(g,styled.guardFace,pivot);face.scale.x=.74;face.position.z=.00458;const rear=face.clone();rear.position.z=-.00518;pivot.add(rear);}
  if(!edge&&!styled){const dark=add(new T.BoxGeometry(w*1.35,r-.107,thickness+.001),lacquer,pivot);dark.position.y=(r+.107)/2;dark.name='Black finish on upper rib';}
  if(!styled){const strip=add(new T.BoxGeometry(edge?(styled?.0018:.009):.0022,r-.11,thickness+.002),gold,pivot);strip.position.y=(r+.11)/2;}
  ribs.push(pivot);
 }
 // Each leaf has a curved outer edge, separate pleat ridge, and UVs fixed to the open layout.
 const subdivisions=4,rows=5;
 for(let i=0;!continuous&&i<n;i++){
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
 // Closed leaf: black lacquer on both broad faces; gold only on narrow rims and tip.
 const folded=new T.Group();root.add(folded);
 const coverShape=new T.Shape();coverShape.moveTo(-.021,.09);coverShape.quadraticCurveTo(-.033,.19,-.031,.36);coverShape.quadraticCurveTo(0,.403,.031,.36);coverShape.quadraticCurveTo(.033,.19,.021,.09);coverShape.closePath();
 if(styled){
  // Open-ended fold: two independent broad guards flank the real nested ribs and silk.
  // No bridge, end lid, or center plug. The tips of the individual ribs remain exposed.
  const sideProfile=new T.Shape();
  sideProfile.moveTo(-.014,.038);sideProfile.bezierCurveTo(-.019,.076,-.025,.217,-.024,.367);
  sideProfile.quadraticCurveTo(-.025,.395,-.017,.395);sideProfile.lineTo(.017,.395);
  sideProfile.quadraticCurveTo(.025,.395,.024,.367);sideProfile.bezierCurveTo(.025,.217,.019,.076,.014,.038);
  sideProfile.quadraticCurveTo(0,.031,-.014,.038);sideProfile.closePath();
  const g=new T.ExtrudeGeometry(sideProfile,{depth:.003,bevelEnabled:true,bevelSize:.0012,bevelThickness:.0014,bevelSegments:2,curveSegments:9});
  for(const side of [-1,1]){
   const guard=add(g,[lacquer,gold],folded);guard.name='Independent folded lacquer guard';guard.position.z=side*(n/2*.0025+.0055)-.0015;
  }
 }else{
  const cover=add(new T.ExtrudeGeometry(coverShape,{depth:.046,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:12}),[lacquer,gold],folded);cover.position.z=-.023;
 }
 // A gold cap on the far end and two narrow side strips, never a solid gold broad face.
 if(!styled){const tip=add(new T.BoxGeometry(.054,.014,.049),gold,folded);tip.position.y=.379;}
 const ribStack=styled?addRoyalFanRibStack(T,{root,ribs,gold,compact}):null;
 if(!styled){const pin=add(new T.SphereGeometry(.030,20,12),gold);pin.scale.z=.70;}
 const ruby=styled?null:new T.MeshStandardMaterial({color:0xc91437,metalness:.18,roughness:.22,emissive:0x660019,emissiveIntensity:.18});
 if(styled)for(const side of [-1,1]){
  // Raised hammered relief plate surrounds the cabochon without touching its clear crown.
  const rosette=new T.Shape();
  for(let j=0;j<144;j++){
   const a=Math.PI*2*j/144,r=.0282+.0009*Math.cos(a*12);
   if(j===0)rosette.moveTo(Math.sin(a)*r,Math.cos(a)*r);else rosette.lineTo(Math.sin(a)*r,Math.cos(a)*r);
  }rosette.closePath();
  const hole=new T.Path();hole.absarc(0,0,.021,0,Math.PI*2,true);rosette.holes.push(hole);
  const medal=new T.ExtrudeGeometry(rosette,{depth:.00135,bevelEnabled:true,bevelSize:.00068,bevelThickness:.00042,bevelSegments:1,curveSegments:16});
  const uv=medal.attributes.uv,pos=medal.attributes.position;
  for(let j=0;j<uv.count;j++)uv.setXY(j,.5+pos.getX(j)/.061,.5+pos.getY(j)/.061);
  const face=add(medal,[styled.medallion,gold]);face.name='Relief-engraved gold rosette';face.position.z=side*.030;
  if(side<0)face.rotation.y=Math.PI;
  const band=add(new T.TorusGeometry(.0206,.001,6,24),styled.bright);band.position.z=side*.025;
  const rg=new T.BufferGeometry(),rv=[];
  for(let j=0;j<24;j++){const a=j*Math.PI/12,x=Math.sin(a)*.0242,y=Math.cos(a)*.0242,dx=Math.sin(a)*.0013,dy=Math.cos(a)*.0013;
   rv.push(x-dx,y-dy,side*.0318,x+dy*.62,y-dx*.62,side*.0318,x+dx,y+dy,side*.0325,
    x-dx,y-dy,side*.0318,x+dx,y+dy,side*.0325,x-dy*.62,y+dx*.62,side*.0318);}
  rg.setAttribute('position',new T.Float32BufferAttribute(rv,3));rg.computeVertexNormals();add(rg,styled.bright);
 }
 for(const side of [-1,1]){const bezel=add(new T.TorusGeometry(.019,.004,8,24),gold);bezel.position.z=side*(styled?.030:.023);if(!styled){const jewel=add(new T.SphereGeometry(.016,16,10),ruby);jewel.scale.z=.55;jewel.position.z=side*.025;}}
 if(styled)design.addJewel(T,add,.030);
 // A small plum blossom on both folded lacquer faces, matching the open silk motif.
 if(styled)design.decorate({T,folded,compact,guardZ:n/2*.0025+.0089});
 else for(const side of [-1,1]){for(let k=0;k<5;k++){const a=k*2*Math.PI/5;const petal=add(new T.SphereGeometry(.008,8,6),gold,folded);petal.scale.set(.7,1,.27);petal.position.set(Math.sin(a)*.010,.338+Math.cos(a)*.010,side*.027);petal.rotation.z=-a;}const heart=add(new T.SphereGeometry(.004,8,6),ruby,folded);heart.position.set(0,.338,side*.029);}
 // A/B only: the closed lacquer plates track the edge ribs and taper
 // into the open guards. Keep the exact closed ornaments and no end cap.
 const trackingGuards=continuous?[-1,1].map(side=>{
  const edge=side<0?0:n,group=new T.Group();
  group.position.z=continuous.railDepth(edge);
  for(const o of folded.children.filter(o=>Math.sign(o.position.z)===side)){
   o.position.z-=group.position.z;group.add(o);
  }
  folded.add(group);return {group,edge,side};
 }):null;
 // A/B carry the solid gold hinge link and full silk bundle; classic remains byte-for-byte visually unchanged.
 let hanging;
 if(styled)hanging=addStyledFanTassel(T,{root,add,gold,bright:styled.bright,compact});
 else{
  const eyelet=new T.Group();eyelet.name='Royal fan fixed tassel knot';root.add(eyelet);eyelet.position.y=-.020;
  const knot=add(new T.TorusGeometry(.012,.004,8,16),red,eyelet);knot.position.y=-.014;
  for(const side of [-1,1]){const loop=add(new T.TorusGeometry(.010,.003,6,14),red,eyelet);loop.position.set(side*.014,-.026,0);loop.scale.set(1,.72,1);loop.rotation.z=side*.45;}
  hanging=new T.Group();hanging.name='Royal fan tassel swivel';eyelet.add(hanging);hanging.position.y=-.025;
  const tie=add(new T.SphereGeometry(.004,8,6),red,eyelet);tie.position.copy(hanging.position);
  const cord=add(new T.CylinderGeometry(.003,.003,.062,8),red,hanging);cord.name='Royal fan anchored red cord';cord.position.y=-.027;
  const tassel=new T.Group();hanging.add(tassel);tassel.position.y=-.059;
  const cap=add(new T.SphereGeometry(.013,10,8),gold,tassel);cap.scale.y=.65;
  for(let i=0;i<(compact?14:24);i++){const angle=i*2.399,rad=.010*Math.sqrt(i/23),len=.080+(i%4)*.003;const thread=add(new T.CylinderGeometry(.0017,.0026,len,5),red,tassel);thread.position.set(Math.cos(angle)*rad,-len/2,Math.sin(angle)*rad);thread.rotation.z=Math.cos(angle)*.12;}
 }
 const down=new T.Vector3(0,-1,0),direction=down.clone(),velocity=new T.Vector3(),last=new T.Vector3(),lastVelocity=new T.Vector3(),point=new T.Vector3();let ready=false;
 function stepTassel(dt,instant=false){
  dt=Math.max(.001,Math.min(.05,Number.isFinite(dt)?dt:1/60));
  root.updateWorldMatrix(true,false);hanging.getWorldPosition(point);
  const target=down.clone(),maxSway=.18; // About 10 degrees from world down.
  if(instant){direction.copy(down);velocity.set(0,0,0);lastVelocity.set(0,0,0);}
  if(ready&&!instant){
   const travel=point.clone().sub(last);
   if(travel.length()<.45){const speed=travel.multiplyScalar(1/dt);const accel=speed.clone().sub(lastVelocity).multiplyScalar(1/dt);accel.y=0;if(accel.length()>6)accel.setLength(6);target.addScaledVector(accel,-.030).normalize();lastVelocity.copy(speed);}else{lastVelocity.set(0,0,0);velocity.set(0,0,0);}
   velocity.addScaledVector(target.clone().sub(direction),34*dt).multiplyScalar(Math.exp(-8*dt));direction.addScaledVector(velocity,dt).normalize();
   // Never let momentum lift the loose cord above its anchor.
   if(direction.y>-.45){direction.y=-.45;direction.normalize();}
  }else{direction.copy(down);velocity.set(0,0,0);lastVelocity.set(0,0,0);}
  ready=true;last.copy(point);
  const local=direction.clone().applyQuaternion(root.getWorldQuaternion(new T.Quaternion()).invert()).normalize();
  hanging.quaternion.setFromUnitVectors(down,local);
 }
 function setOpen(f){
  f=Math.max(0,Math.min(1,f));folded.visible=trackingGuards?true:f<.07;
  if(trackingGuards){
   const t=Math.max(0,Math.min(1,(f-.012)/.19)),blend=t*t*(3-2*t);
   for(const {group,edge,side} of trackingGuards){
    group.rotation.z=-continuous.ribAngle(f,edge)+continuous.ribAngle(0,edge);
    group.scale.x=1-blend;group.visible=group.scale.x>.001;
    group.position.z=continuous.railDepth(edge)-side*.0039*blend;
   }
  }
  const angle=k=>(k/n-.5)*spread*Math.max(.012,f);
  for(let i=0;i<=n;i++){ribs[i].rotation.z=-(continuous?continuous.ribAngle(f,i):angle(i));ribs[i].position.z=continuous?continuous.railDepth(i):(i-n/2)*.0025;if(styled&&(i===0||i===n))ribs[i].scale.x=.46+.54*Math.min(1, f/.25);}
  ribStack?.sync();
  if(continuous){
   continuous.setOpen(f);
   if(motif){
    // Keep the folded bundle unchanged; ease into the decorative front as it opens.
    const t=Math.max(0,Math.min(1,(f-.16)/.24));
    motif.material.opacity=t*t*(3-2*t);motif.visible=t>0;
    rearMotif.material.opacity=motif.material.opacity;rearMotif.visible=motif.visible;
   }
   return;
  }
  for(let i=0;i<n;i++){
   const {leaf,trim}=panels[i],p=leaf.geometry.attributes.position,t=trim.geometry.attributes.position;
   if(styled)trim.visible=f>=.07; // Separate silk tips stay visible; no metallic bridge across the folded mouth.
   const xyz=(rad,k)=>{const u=k/subdivisions,a=angle(i+u),z=(i+u-n/2)*.0025+Math.sin(Math.PI*u)*(styled?.0053:.0045)*f;return [Math.sin(a)*rad,Math.cos(a)*rad,z];};
   for(let j=0;j<=rows;j++)for(let k=0;k<=subdivisions;k++)p.setXYZ(j*(subdivisions+1)+k,...xyz(inner+(r-inner)*j/rows,k));
   for(let k=0;k<=subdivisions;k++)for(let j=0;j<2;j++){const v=xyz(r-(styled?.006:.012)*(1-j),k);v[2]+=.002;t.setXYZ(k*2+j,...v);}
   p.needsUpdate=t.needsUpdate=true;leaf.geometry.computeVertexNormals();trim.geometry.computeVertexNormals();
  }
 }
 setOpen(0);return {root,setOpen,stepTassel};
}
