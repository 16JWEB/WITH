// WITH Royal Usagi — isolated prototype; no production registration.
// Native +Z front. Fan pose outputs are independent of robe and head items.
export const ROYAL_FAN_TIMING=Object.freeze({"wait":10,"raise":0.45,"open":0.35,"stroke":0.8,"count":4,"tap":0.35,"close":0.22,"lower":0.55,"spread":2.57610597594363});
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
 const cv=document.createElement('canvas');cv.width=cv.height=compact?512:1024;
 const c=cv.getContext('2d');c.scale(cv.width/1024,cv.height/1024);
 c.fillStyle='#19151c';c.fillRect(0,0,1024,1024);
 const gold=c.createLinearGradient(140,140,880,830);gold.addColorStop(0,'#a87732');gold.addColorStop(.25,'#f5d98a');gold.addColorStop(.48,'#b98b42');gold.addColorStop(.72,'#ffe6a0');gold.addColorStop(1,'#bf914a');
 c.lineCap='round';c.lineJoin='round';
 const stroke=(w,draw,color=gold)=>{c.beginPath();draw(c);c.strokeStyle=color;c.lineWidth=w;c.stroke();};
 const leaf=(x,y,a,l,w)=>{c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-w,-l*.48,0,-l);c.quadraticCurveTo(w,-l*.45,0,0);c.fillStyle=gold;c.fill();stroke(1,p=>{p.moveTo(0,-3);p.lineTo(0,-l*.88);},'#7e5526');c.restore();};
 const flower=(x,y,r,count)=>{c.save();c.translate(x,y);for(let k=0;k<count;k++){c.save();c.rotate(k*Math.PI*2/count);c.beginPath();c.ellipse(0,-r*.65,r*.32,r*.64,0,0,Math.PI*2);c.strokeStyle=gold;c.lineWidth=2.8;c.stroke();c.restore();}c.beginPath();c.arc(0,0,r*.19,0,Math.PI*2);c.fillStyle=gold;c.fill();c.restore();};
 // Artwork is drawn in the visible upper semicircular band (v increases toward the outside).
 // Plum blossoms, left: branching wood and five-petal flowers.
 stroke(9,p=>{p.moveTo(250,750);p.quadraticCurveTo(183,590,133,380);p.moveTo(203,593);p.quadraticCurveTo(250,510,279,381);p.moveTo(172,520);p.lineTo(98,500);});
 for(const [x,y,r] of [[133,380,25],[279,381,23],[98,500,22],[185,550,21],[245,472,19],[153,451,16],[224,616,17]])flower(x,y,r,5);
 // Orchid: long curved leaves and a delicately bowed flowering stem.
 for(let k=0;k<7;k++){const a=k-3;stroke(4,p=>{p.moveTo(396,645);p.bezierCurveTo(382+a*25,450,343+a*42,253+Math.abs(a)*36,369+a*32,212+Math.abs(a)*42);});}
 stroke(4,p=>{p.moveTo(396,635);p.quadraticCurveTo(469,400,416,191);});
 for(const [x,y] of [[416,191],[442,276],[437,354]])flower(x,y,23,5);
 // Chrysanthemum: layered radial petals and serrated leaves.
 for(const [x,y,r] of [[590,205,38],[670,307,32],[572,385,28]]){stroke(4,p=>{p.moveTo(610,675);p.quadraticCurveTo(x+25,y+125,x,y);});flower(x,y,r,16);flower(x,y,r*.65,12);flower(x,y,r*.34,9);}
 for(const [x,y,a] of [[602,494,-.9],[627,553,.8],[589,578,-1],[649,435,.7]])leaf(x,y,a,65,20);
 // Bamboo: jointed stems and groups of narrow lanceolate leaves.
 for(const [x,y,tilt] of [[783,660,-64],[868,715,-12]]){
  stroke(9,p=>{p.moveTo(x,y);p.lineTo(x+tilt,330);});
  for(let k=0;k<4;k++){const t=(k+1)/5,xx=x+tilt*t,yy=y+(330-y)*t;stroke(4,p=>{p.moveTo(xx-11,yy);p.lineTo(xx+11,yy);});for(let l=0;l<3;l++){leaf(xx,yy,(-1)**k*(.65+l*.45),48+l*9,8);}}
 }
 // Fine radial silk grain and gold outer borders, matching the actual UV coordinate convention.
 for(let i=0;i<80;i++){const ang=(i/79-.5)*2.576;stroke(.65,p=>{p.moveTo(512+Math.sin(ang)*150,1024-Math.cos(ang)*300);p.lineTo(512+Math.sin(ang)*500,1024-Math.cos(ang)*1000);},'#32292b');}
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=compact?1:4;return tex;
}

export function createRoyalFanMesh(T,{compact=false,texture=null}={}){
 const root=new T.Group();root.name='Royal golden Four Gentlemen folding fan V17';
 const gold=new T.MeshStandardMaterial({color:0xe0b65c,metalness:.58,roughness:.36});
 const lacquer=new T.MeshPhysicalMaterial({color:0x20171d,roughness:.45,clearcoat:.42,clearcoatRoughness:.36});
 const silk=texture??royalFourGentlemenTexture(T,compact);
 const paper=new T.MeshStandardMaterial({color:0xffffff,map:silk,side:T.DoubleSide,roughness:.85});
 const red=new T.MeshStandardMaterial({color:0xac213a,roughness:.81});
 const n=compact?14:20,r=.39,inner=.105,panels=[],ribs=[],spread=ROYAL_FAN_TIMING.spread;
 const add=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 for(let i=0;i<=n;i++){
  const pivot=new T.Group();root.add(pivot);const edge=i===0||i===n;
  // Each guard/rib is a continuous tapered solid from the common hinge to the tip.
  // The exposed golden rib roots form the grip; there is no separate handle.
  const w=edge?.012:.006,shape=new T.Shape();
  shape.moveTo(-.009,-.020);shape.quadraticCurveTo(-.013,.009,-.011,.035);
  shape.lineTo(-w,.095);shape.lineTo(-w*.70,r-.008);
  shape.quadraticCurveTo(0,r+.005,w*.70,r-.008);shape.lineTo(w,.095);
  shape.lineTo(.011,.035);shape.quadraticCurveTo(.013,.009,.009,-.020);shape.closePath();
  const thickness=edge?.008:.002;
  const rib=add(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:4}),gold,pivot);
  rib.position.z=-thickness/2;rib.name=edge?'Continuous gold outer guard and grip':'Continuous gold rib root and shaft';
  if(!edge){const dark=add(new T.BoxGeometry(w*1.35,r-.107,thickness+.001),lacquer,pivot);dark.position.y=(r+.107)/2;dark.name='Black finish on upper rib';}
  const strip=add(new T.BoxGeometry(edge?.006:.0018,r-.11,thickness+.002),gold,pivot);strip.position.y=(r+.11)/2;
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
 // Closed leaf: black lacquer on both broad faces; gold only on narrow rims and tip.
 const folded=new T.Group();root.add(folded);
 const coverShape=new T.Shape();coverShape.moveTo(-.021,.09);coverShape.quadraticCurveTo(-.033,.19,-.031,.36);coverShape.quadraticCurveTo(0,.403,.031,.36);coverShape.quadraticCurveTo(.033,.19,.021,.09);coverShape.closePath();
 const cover=add(new T.ExtrudeGeometry(coverShape,{depth:.046,bevelEnabled:true,bevelSize:.003,bevelThickness:.003,bevelSegments:2,curveSegments:12}),[lacquer,gold],folded);cover.position.z=-.023;
 // A gold cap on the far end and two narrow side strips, never a solid gold broad face.
 const tip=add(new T.BoxGeometry(.054,.014,.049),gold,folded);tip.position.y=.379;
 const pin=add(new T.SphereGeometry(.026,12,8),gold);pin.scale.z=.65;
 // Grip is the exposed integral rib bundle above the gold hinge.
 // A pivoted hanging cord. Direction is integrated in world space, independent of wrist roll.
 const hanging=new T.Group();root.add(hanging);hanging.position.y=-.020;
 const knot=add(new T.TorusGeometry(.016,.005,6,12),red,hanging);knot.position.y=-.014;
 const cord=add(new T.CylinderGeometry(.003,.003,.062,8),red,hanging);cord.position.y=-.052;
 const tassel=new T.Group();hanging.add(tassel);tassel.position.y=-.084;
 const cap=add(new T.SphereGeometry(.013,10,8),gold,tassel);cap.scale.y=.65;
 for(let i=0;i<9;i++){const angle=i*2.399,rad=.009*Math.sqrt(i/8);const thread=add(new T.CylinderGeometry(.0028,.0035,.067+(i%3)*.007,5),red,tassel);thread.position.set(Math.cos(angle)*rad,-.038,Math.sin(angle)*rad);thread.rotation.z=Math.cos(angle)*.14;}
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
  const angle=k=>(k/n-.5)*spread*Math.max(.012,f);
  for(let i=0;i<=n;i++){ribs[i].rotation.z=-angle(i);ribs[i].position.z=(i-n/2)*.0025;}
  for(let i=0;i<n;i++){
   const {leaf,trim}=panels[i],p=leaf.geometry.attributes.position,t=trim.geometry.attributes.position;
   const xyz=(rad,k)=>{const u=k/subdivisions,a=angle(i+u),z=(i+u-n/2)*.0025+Math.sin(Math.PI*u)*.006*f;return [Math.sin(a)*rad,Math.cos(a)*rad,z];};
   for(let j=0;j<=rows;j++)for(let k=0;k<=subdivisions;k++)p.setXYZ(j*(subdivisions+1)+k,...xyz(inner+(r-inner)*j/rows,k));
   for(let k=0;k<=subdivisions;k++)for(let j=0;j<2;j++){const v=xyz(r-.007+j*.007,k);v[2]+=.002;t.setXYZ(k*2+j,...v);}
   p.needsUpdate=t.needsUpdate=true;leaf.geometry.computeVertexNormals();trim.geometry.computeVertexNormals();
  }
 }
 setOpen(0);return {root,setOpen,stepTassel};
}
