// Independent Moon Guardian cosmetics. Native Usagi coordinates, +Z front.
export const MOON_ITEMS=Object.freeze([
{id:'moon-hair',slot:'head',name:'세일러문 헤어',icon:'🌙',description:'황금색 양갈래 번 헤어와 붉은 보석 티아라.'},
{id:'moon-wand',slot:'hands',name:'문 스틱',icon:'🌙',description:'황금 초승달, 분홍 손잡이와 빛나는 수정.'},
{id:'moon-blouse',slot:'top',name:'세일러 블라우스',icon:'🎀',description:'흰색 상의, 파란 세일러 칼라와 붉은 리본.'},
{id:'moon-skirt',slot:'bottom',name:'세일러 치마',icon:'👗',description:'파란 주름 치마와 황금 테두리.'},
{id:'moon-boots',slot:'feet',name:'세일러문 부츠',icon:'👢',description:'붉은 부츠와 아이보리 테두리.'}
].map(Object.freeze));
const tau=Math.PI*2;
export function createMoonItem(T,id,model,sample,compact=false){
 const root=new T.Group();root.name='Avatar · '+id;
 const n=compact?20:32,k=compact?10:16;
 const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 const mat=(color,roughness=.48,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const satin=(color,roughness=.46)=>new T.MeshPhysicalMaterial({color,roughness,metalness:0,sheen:0.38,sheenColor:new T.Color(0xffffff),sheenRoughness:.65});
 const hair=new T.MeshPhysicalMaterial({color:0xeeb542,roughness:.48,metalness:0,sheen:.27,sheenColor:new T.Color(0xffdf8c),sheenRoughness:.57,clearcoat:.14,clearcoatRoughness:.49}),light=mat(0xf5cb72,.49),gold=mat(0xffc45c,.27,.56),red=satin(0xc0193a,.41),blue=satin(0x163caa,.48),white=satin(0xfff8ee,.63),pink=mat(0xed4994,.34),gem=new T.MeshStandardMaterial({color:0xff78c9,emissive:0xbd176a,emissiveIntensity:.35,roughness:.2});
 const mesh=(g,m,p=root)=>{const o=new T.Mesh(g,m);p.add(o);return o;};
 const ell=(x,y,z,sx,sy,sz,m,p=root)=>{const o=mesh(new T.SphereGeometry(1,n,k),m,p);o.position.set(x,y,z);o.scale.set(sx,sy,sz);return o;};
 const tube=(pts,r,m,p=root)=>mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>new T.Vector3(...v))),compact?18:32,r,8,false),m,p);
 const surface=(rows,cols,point,m,p=root)=>{const pos=[],idx=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)pos.push(...point(i/rows,j/cols*tau));for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;idx.push(a,a+1,b,a+1,b+1,b);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();m.side=T.DoubleSide;return mesh(g,m,p);};
 const fit=(y,a,lift)=>{const p=sample(y,a);return [p[0]+lift*Math.sin(a),y,p[2]+lift*Math.cos(a)];};
 function crescent(r,p){const s=new T.Shape();s.moveTo(0,r);s.bezierCurveTo(-r*1.2,r,-r*1.2,-r,0,-r);s.bezierCurveTo(r*.55,-r,r*.88,-r*.48,r*.86,-r*.03);s.bezierCurveTo(r*.45,-r*.58,-r*.48,-r*.46,-r*.48,r*.12);s.bezierCurveTo(-r*.48,r*.66,-r*.14,r*.90,0,r);s.closePath();return mesh(new T.ExtrudeGeometry(s,{depth:r*.14,bevelEnabled:true,bevelSize:r*.035,bevelThickness:r*.035,bevelSegments:2,steps:1,curveSegments:n}),gold,p);}
 if(id==='moon-hair'){
  // V14: overlapping heart fringe, cheek-framing locks, close-fit tiara, lifted pigtails.
  // The native ear mesh and ear animation are untouched.
  const crownWeight=y=>smooth((y-1.84)/.28);
  const crownFit=(y,a,lift)=>{
   const p=fit(y,a,lift);
   p[1]+=.145*crownWeight(y);
   return p;
  };
  const rearWeight=a=>smooth((.35-Math.cos(a))/1.35);
  const hairPoint=(v,a,extra=0)=>{
   const rear=rearWeight(a),front=Math.max(0,Math.cos(a));
   // Extend the back hair to the lower head/upper back, without lowering the front hairline.
   const line=1.40+.53*front-.55*rear+.018*rear*Math.cos(a*8)+.018*front*Math.cos(a*9);
   const y=2.12-(2.12-line)*v;
   const fullness=Math.sin(Math.PI*v)**.7;
   const flow=a+.16*Math.sin(Math.PI*v)*Math.sin(a);
   // At the crown pole the radial offset must be zero, but its vertical
   // offset stays positive: the scalp and hair can never share a top vertex.
   const crownRound=.045*crownWeight(y)*Math.sin(Math.PI*Math.min(1,v*2.5));
   const lift=(.034+.063*fullness+.052*rear*fullness+.048*rear*Math.sin(Math.PI*v/2)+.014*rear*smooth((v-.65)/.30)+(.004+.008*rear)*Math.cos(flow*24)*fullness+extra)*smooth(Math.min(1,v*12))+crownRound;
   return crownFit(y,a,lift);
  };
  // The crown and back are one connected fitted shell, with a single closed top pole.
  const crownRows=compact?36:56,crownCols=compact?112:192;
  const crownPos=hairPoint(0,0),crownIdx=[];
  for(let i=1;i<=crownRows;i++)for(let j=0;j<=crownCols;j++)crownPos.push(...hairPoint(i/crownRows,j/crownCols*tau));
  for(let j=0;j<crownCols;j++)crownIdx.push(0,2+j,1+j);
  for(let i=0;i<crownRows-1;i++)for(let j=0;j<crownCols;j++){
   const a=1+i*(crownCols+1)+j,b=a+crownCols+1;crownIdx.push(a,a+1,b,a+1,b+1,b);
  }
  const crownGeo=new T.BufferGeometry();crownGeo.setAttribute('position',new T.Float32BufferAttribute(crownPos,3));crownGeo.setIndex(crownIdx);crownGeo.computeVertexNormals();crownGeo.computeBoundingSphere();
  hair.side=T.DoubleSide;
  mesh(crownGeo,hair).name='Closed rounded golden crown and rear hair shell';
  const midGold=mat(0xeab043,.52),strandGold=mat(0xf0be57,.51),shadowGold=mat(0xc68a2d,.53);
  const jewel=new T.MeshPhysicalMaterial({color:0xcc153e,roughness:.20,metalness:.08,clearcoat:1,clearcoatRoughness:.13});
  const jewelryGold=new T.MeshPhysicalMaterial({color:0xffcf69,metalness:.7,roughness:.25,clearcoat:.45});
  function jewelSeat(x,y,z,r,p=root,oval=1){
   const setting=new T.Group();setting.position.set(x,y,z);p.add(setting);
   setting.name='Raised gold and ruby setting';
   ell(0,0,-r*.09,r*1.13,r*1.13*oval,r*.29,jewelryGold,setting);
   const bezel=mesh(new T.TorusGeometry(r*.92,r*.115,8,n),jewelryGold,setting);
   bezel.scale.y=oval;bezel.position.z=r*.19;bezel.name='Rounded gold bezel';
   const inner=mesh(new T.TorusGeometry(r*.79,r*.035,6,n),gold,setting);
   inner.scale.y=oval;inner.position.z=r*.26;
   const stone=mesh(new T.IcosahedronGeometry(r*.79,2),jewel,setting);
   stone.scale.set(1,oval,.65);stone.position.z=r*.22;stone.name='Domed faceted crimson ruby';
   return setting;
  }
  // Narrow fitted flowing strands break up the broad crown while covering the ear-root region.
  for(let j=0;j<14;j++){
   const center=j*tau/14;
   const lock=surface(compact?16:24,8,(v,a)=>{
    const u=a/tau,progress=.035+.48*v;
    const az=center+.17*Math.sin(Math.PI*v)+(u-.5)*(.24+.06*Math.sin(Math.PI*v));
    return hairPoint(progress,az,.009*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.003);
   },hair);
   lock.name='Fine crown flow '+j;
  }
  for(let j=0;j<13;j++){
   const center=Math.PI+(j-6)*.205;
   const lock=surface(compact?18:28,12,(v,angle)=>{
    const u=angle/tau,progress=.25+.75*v;
    const width=(.12+.055*Math.sin(Math.PI*v))*(1-.44*v);
    const az=center+.10*Math.sin(Math.PI*v)*Math.sin(center)+(u-.5)*width*2;
    return hairPoint(progress,az,.018*Math.sin(Math.PI*u)**1.1*Math.sin(Math.PI*v)**.85+.004);
   },hair);
   lock.name='Extended curved rear hair lock '+j;
  }
  for(const sign of [-1,1]){
   // High, separate rounded odango buns. The rabbit ears remain native and unobstructed.
   const bx=sign*.64,by=2.095,bz=.025;
   const bunPoint=(v,a,lift=0)=>{
    const t=Math.PI*v,phi=a+sign*.72*Math.sin(t),r=1+.024*Math.cos(phi*8+sign*t*4);
    return [bx+(.255+lift)*Math.sin(t)*Math.cos(a)*r,by+(.265+lift)*Math.cos(t),bz+(.245+lift)*Math.sin(t)*Math.sin(a)*r];
   };
   surface(compact?24:36,compact?40:64,(v,a)=>bunPoint(v,a),hair).name='High rounded odango bun';
   // A molded spiral runs across each bun; avoid detached wire-like strands.
   for(let j=0;j<8;j++){
    surface(compact?14:22,6,(v,a)=>{
     const u=a/tau,t=.08+.84*v,phi=j*tau/8+sign*1.55*v+(u-.5)*.28;
     return bunPoint(t,phi,.004+.008*Math.sin(Math.PI*u)*Math.sin(Math.PI*v));
    },hair).name='Sculpted bun spiral '+j;
   }
   const ornament=jewelSeat(bx+sign*.034,by+.028,bz+.246,.111);
   ornament.rotation.y=sign*.14;ornament.rotation.z=-sign*.04;
   // Tapered S-curve tails are rooted behind each bun, with a compact profile for the rabbit.
   const tail=new T.Group();tail.position.set(sign*.76,2.105,-.105);tail.userData.moonTail=sign;root.add(tail);
   const c=new T.CatmullRomCurve3([[0,0,0],[sign*.21,.09,-.045],[sign*.41,.025,-.12],[sign*.52,-.23,-.16],[sign*.46,-.55,-.15],[sign*.36,-.93,-.12],[sign*.32,-1.28,-.01],[sign*.39,-1.69,.10],[sign*.55,-1.63,.20]].map(v=>new T.Vector3(...v))),steps=compact?28:48,frames=c.computeFrenetFrames(steps,false);
   const tailPoint=(v,a,extra=0)=>{
    const i=Math.round(v*steps),r=(.185*(1-v)**.60+.006)*(1+.060*Math.cos(a*7))+extra;
    return c.getPointAt(v).addScaledVector(frames.normals[i],Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r*.82).toArray();
   };
   surface(steps,compact?16:24,(v,a)=>tailPoint(v,a),hair,tail).name='Lifted outward S curve pigtail';
   // Broad low-relief molded ribbons, rather than long floating highlight tubes.
   for(let j=0;j<5;j++){
    surface(steps,6,(v,a)=>{
     const t=a/tau,phi=j*tau/5+(t-.5)*.34+.18*Math.sin(Math.PI*v);
     return tailPoint(v,phi,.006*Math.sin(Math.PI*t)*Math.sin(Math.PI*v));
    },hair,tail).name='Pigtail flowing sculpt '+j;
   }
   // Distinct rounded fringe lobes: fitted curved volumes instead of a straight cap edge.
   for(let j=0;j<4;j++){
    const az=sign*(.075+j*.205),endY=[1.765,1.735,1.715,1.665][j];
    const bang=surface(compact?20:32,20,(v,a)=>{
     const t=a/tau,w=(.13+.12*Math.sin(Math.PI*v))*(1-.94*Math.pow(v,2));
     const y=2.08-(2.08-endY)*v+.038*Math.sin(Math.PI*t)*Math.sin(Math.PI*v);
     const angle=az+sign*(.25*Math.sin(Math.PI*v*.82)+.045*v)+(t-.5)*2*w;
     const lift=.043+.105*Math.sin(Math.PI*v)**.72*Math.sin(Math.PI*t)**.72;
     return crownFit(y,angle,lift+.022*crownWeight(y));
    },hair);
    bang.name='V14 rounded separated heart fringe '+sign+' '+j;
   }
   // Cheek framing locks curve in from the temples and taper above the lower face.
   for(let j=0;j<3;j++){
    surface(compact?18:28,16,(v,a)=>{
     const u=a/tau,center=sign*(1.08+j*.15+.17*Math.sin(Math.PI*v)-.25*v*v);
     const w=(.13+.06*Math.sin(Math.PI*v))*(1-.94*v*v);
     const y=1.94-(.54-.07*j)*v;
     const lift=.045+.074*Math.sin(Math.PI*v)**.7*Math.sin(Math.PI*u)**.8;
     return crownFit(y,center+(u-.5)*2*w,lift);
    },hair).name='V14 cheek framing side lock '+sign+' '+j;
   }
  }
  // Follow the actual forehead surface; narrow tips disappear beneath the fringe.
  const tiara=(u,v,lift=0)=>{
   const edge=Math.abs(2*u-1),a=(u-.5)*1.48;
   const y=1.716+.163*edge**1.28+(v-.5)*(.062-.046*edge);
   return fit(y,a,.023+lift);
  };
  surface(40,10,(u,a)=>tiara(u,a/tau,.006),jewelryGold).name='V14 fitted V tiara';
  surface(40,3,(u,a)=>tiara(u,0,-.006+.012*a/tau),gold).name='Tiara lower bevel';
  surface(40,3,(u,a)=>tiara(u,1,-.006+.012*a/tau),gold).name='Tiara upper bevel';
  for(const v of [0,1]){const pts=[];for(let j=0;j<=32;j++)pts.push(tiara(j/32,v,.009));tube(pts,.004,gold);}
  const [jx,jy,jz]=fit(1.716,0,.045);jewelSeat(jx,jy,jz,.066,root,1.20);
 }else if(id==='moon-wand'){
  const wrist=model.getObjectByName('L arm')?.getObjectByName('Wrist');if(!wrist)throw Error('Moon wand wrist unavailable');
  const wand=new T.Group();wand.name='Moon Stick · sculpted crescent';root.add(wand);
  // Native wrist attachment: aim the crest forward, outward and slightly down.
  // A fixed rest correction retains live arm movement without touching the face.
  const axis=new T.Vector3(-.40,-.23,.887).normalize();
  const xAxis=new T.Vector3(1,0,0).addScaledVector(axis,-axis.x).normalize();
  const zAxis=new T.Vector3().crossVectors(xAxis,axis).normalize();
  const desired=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(xAxis,axis,zAxis));
  const neutral=new T.Quaternion().setFromEuler(new T.Euler(0,0,-22*Math.PI/180,'ZXY')).multiply(new T.Quaternion().setFromEuler(new T.Euler(-8*Math.PI/180,0,0)));
  wand.quaternion.copy(neutral.invert()).multiply(desired);
  // Flip the crescent face 180 degrees around the grip/shaft axis; retain the grip and aim.
  wand.quaternion.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI));
  const wandScale=.90,pawContact=new T.Vector3(-.040,-.072,.060),handleCenter=new T.Vector3(0,.12,0);
  wand.scale.setScalar(wandScale);
  wand.position.copy(pawContact).sub(handleCenter.multiplyScalar(wandScale).applyQuaternion(wand.quaternion));
  // Reuse the original continuous-paw grip sculpt; only one hands-slot accessory can be visible.
  root.userData.nativeGripCenter=pawContact.toArray();
  root.userData.nativeGripAxis=new T.Vector3(0,1,0).applyQuaternion(wand.quaternion).normalize().toArray();
  root.userData.nativeGripRadius=.050*wandScale;
  const polished=new T.MeshPhysicalMaterial({color:0xffc34f,metalness:.24,roughness:.25,clearcoat:.65,clearcoatRoughness:.24});
  const rim=mat(0xe4a12f,.32,.3),creamGold=mat(0xffe6a0,.36,.15);
  const handleMaterial=new T.MeshPhysicalMaterial({color:0xef519c,metalness:.05,roughness:.25,clearcoat:.85,clearcoatRoughness:.18});
  const ruby=new T.MeshPhysicalMaterial({color:0xc91e65,roughness:.2,clearcoat:1,emissive:0x620b32,emissiveIntensity:.16});
  const violet=new T.MeshPhysicalMaterial({color:0xa444d4,roughness:.23,clearcoat:.9});
  const extr=(shape,depth,bevel,material)=>mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:3,bevelThickness:bevel,bevelSize:bevel,steps:1,curveSegments:compact?18:32}),material,wand);
  const cylinder=(y,top,bottom,h,m)=>{const o=mesh(new T.CylinderGeometry(top,bottom,h,n),m,wand);o.position.y=y;return o;};
  const ring=(y,r,t,m)=>{const o=mesh(new T.TorusGeometry(r,t,8,n),m,wand);o.rotation.x=Math.PI/2;o.position.y=y;return o;};
  // Tapered pink lacquer grip, thick rounded gold pommel and raised collar rings.
  cylinder(.18,.052,.047,.60,handleMaterial);
  cylinder(.49,.076,.061,.062,polished);ring(.465,.064,.009,rim);ring(.52,.073,.009,creamGold);
  cylinder(-.12,.066,.056,.052,polished);ring(-.092,.064,.009,creamGold);
  ell(0,-.173,0,.065,.075,.065,polished,wand);
  // A single solid crescent, open to the upper left. Bottom of moon joins the crest.
  const shape=new T.Shape();shape.moveTo(-.268,.212);
  shape.bezierCurveTo(-.256,.082,-.125,-.017,.022,0);
  shape.bezierCurveTo(.235,.015,.352,.188,.311,.361);
  shape.bezierCurveTo(.281,.485,.167,.557,.040,.534);
  shape.bezierCurveTo(.179,.482,.235,.354,.181,.242);
  shape.bezierCurveTo(.109,.095,-.132,.074,-.268,.212);shape.closePath();
  const moon=extr(shape,.048,.009,polished);moon.name='Single upright crescent';moon.position.set(0,.657,-.024);
  // Bright inset line follows the outer curve instead of an extra disconnected crescent.
  const outline=[[-.240,.168],[-.166,.073],[-.055,.025],[.075,.025],[.204,.089],[.279,.204],[.285,.337],[.230,.446],[.140,.507]];
  for(const z of [-.036,.084])tube(outline.map(([x,y])=>[x,y+.657,z-.024]),.006,creamGold,wand);
  // Pink medallion, gold inner bezel, violet center and symmetrical feathered crest.
  ell(0,.576,0,.107,.110,.048,handleMaterial,wand);
  for(const side of [-1,1]){
   const z=side*.045;
   ell(0,.578,z,.084,.086,.022,polished,wand);ell(0,.585,side*.063,.052,.052,.018,violet,wand);
   for(const sign of [-1,1])for(let j=0;j<3;j++){
    const feather=ell(sign*(.076+j*.022),.640+j*.020,z,.066,.021,.019,polished,wand);
    feather.rotation.z=sign*(.22+j*.12);
   }
   ell(0,.652,z,.047,.048,.023,creamGold,wand);ell(0,.653,side*.066,.033,.035,.016,ruby,wand);
  }
  // Crystal sits in the hollow of the crescent, not outside its silhouette.
  ell(-.014,.774,0,.064,.023,.050,polished,wand);
  const crystalMaterial=new T.MeshPhysicalMaterial({color:0xd6b8ff,roughness:.18,metalness:.04,clearcoat:1,emissive:0xc3a0ff,emissiveIntensity:.52,flatShading:true});
  const crystal=mesh(new T.IcosahedronGeometry(.078,1),crystalMaterial,wand);crystal.name='Faceted lavender crystal';crystal.position.set(-.014,.849,0);
  const facets=new T.LineSegments(new T.EdgesGeometry(crystal.geometry,8),new T.LineBasicMaterial({color:0x9a75bf,transparent:true,opacity:.46}));crystal.add(facets);
  // Gold star badge on both sides of the shaft, plus a smaller embossed star above.
  function starBadge(y,r,z){const star=new T.Shape();for(let j=0;j<10;j++){const a=Math.PI/2+j*Math.PI/5,rr=j%2?r*.43:r,x=Math.cos(a)*rr,yy=Math.sin(a)*rr;if(j===0)star.moveTo(x,yy);else star.lineTo(x,yy);}star.closePath();const badge=extr(star,.008,.003,polished);badge.position.set(0,y,z);if(z<0)badge.rotation.y=Math.PI;return badge;}
  for(const sign of [-1,1]){starBadge(-.015,.043,sign*.047);starBadge(.345,.020,sign*.050);}
  // A single steady local lavender light, exactly at the crystal's center.
  // Parent to the crystal so it follows the native wrist in previews and in-world.
  const crystalLight=new T.PointLight(0xd8b9ff,.42,.72,2);
  crystalLight.name='Moon crystal lavender point light';
  crystalLight.position.set(0,0,0);
  crystalLight.castShadow=false;
  crystal.add(crystalLight);
  root.userData.moonCrystalLight=crystalLight;
  wrist.add(root);return root;
 }else if(id==='moon-blouse'){
  // 20% longer blouse, extending down while retaining the shoulder line.
  surface(24,n*2,(v,a)=>fit(.492+.288*v,a,.046+.015*Math.sin(v*Math.PI)+.005*Math.cos(a*8)*Math.sin(v*Math.PI)),white).name='Tailored ivory blouse';
  surface(3,n*2,(v,a)=>fit(.492+.018*v,a,.043),white);
  const collarY=(v,a)=>.77-v*(.075+.14*Math.pow(Math.max(0,Math.cos(a)),3)+.06*Math.max(0,-Math.cos(a)));
  const collarPoint=(v,a,extra=0)=>fit(collarY(v,a),a,.071+.012*Math.sin(Math.PI*v)+extra);
  surface(16,n*2,(v,a)=>collarPoint(v,a),blue).name='Raised navy sailor collar';
  for(const v of [.65,.83])surface(2,n*2,(t,a)=>collarPoint(v+t*.06,a,.004),white);
  surface(2,n*2,(t,a)=>collarPoint(1,a,-.010+.014*t),blue).name='Folded collar edge';
  const z=sample(.59,0)[2]+.135;
  for(const sign of [-1,1]){
   const shape=new T.Shape();shape.moveTo(0,0);shape.bezierCurveTo(.12,.11,.26,.16,.30,.11);shape.bezierCurveTo(.34,.055,.32,-.10,.27,-.12);shape.bezierCurveTo(.17,-.13,.08,-.06,0,0);shape.closePath();
   const bow=mesh(new T.ExtrudeGeometry(shape,{depth:.034,bevelEnabled:true,bevelThickness:.018,bevelSize:.018,bevelSegments:3,steps:1,curveSegments:12}),red);bow.position.set(0,.59,z);bow.scale.set(sign*1.08,1.12,1.05);
   const tail=new T.Shape();tail.moveTo(-.035,0);tail.lineTo(.055,0);tail.lineTo(.09,-.085);tail.lineTo(.03,-.071);tail.lineTo(-.015,-.105);tail.closePath();
   const ribbon=mesh(new T.ExtrudeGeometry(tail,{depth:.018,bevelEnabled:true,bevelThickness:.007,bevelSize:.007,bevelSegments:2,steps:1}),red);ribbon.position.set(sign*.035,.55,z-.014);ribbon.scale.x=sign;
   tube([[sign*.04,.59,z+.059],[sign*.13,.615,z+.054],[sign*.24,.64,z+.047]],.007,mat(0xe74560));
  }
  const heart=new T.Shape();heart.moveTo(0,-.072);heart.bezierCurveTo(-.14,.027,-.07,.13,0,.067);heart.bezierCurveTo(.07,.13,.14,.027,0,-.072);
  const heartMesh=(m,scale,depth)=>{const o=mesh(new T.ExtrudeGeometry(heart,{depth:.012,bevelEnabled:true,bevelSize:.009,bevelThickness:.008,bevelSegments:2,steps:1,curveSegments:12}),m);o.position.set(0,.59,z+depth);o.scale.setScalar(scale);};
  heartMesh(gold,1,.060);heartMesh(gem,.74,.082);
  // Preserve native arm skin weights for the puff sleeves, including independent cuff colors.
  for(const name of ['L arm skin','R arm skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Moon blouse requires articulated arms');
   const g=source.geometry.clone(),p=g.attributes.position,ix=g.index.array,faces=[],colors=new Float32Array(p.count*3),cut=.50*12/32;
   for(let i=0;i<ix.length;i+=3){const f=[ix[i],ix[i+1],ix[i+2]];if(f.every(j=>-p.getY(j)<=cut+1e-6))faces.push(...f);}
   if(!faces.length)throw Error('Moon blouse sleeve rings missing');
   const ivory=new T.Color(0xfff7ed),navy=new T.Color(0x2349ad);
   for(const i of new Set(faces)){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),v=Math.max(0,Math.min(1,-y/cut)),r=Math.hypot(x,z),d=.020+.032*Math.sin(Math.PI*v);if(r>1e-7)p.setXYZ(i,x*(1+d/r),y,z*(1+d/r));(v>.85?navy:ivory).toArray(colors,i*3);}
   p.needsUpdate=true;g.setIndex(faces);g.clearGroups();g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();
   const sleeve=new T.SkinnedMesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.62,side:T.DoubleSide}));sleeve.name='Moon puff sleeve '+name[0];sleeve.position.copy(source.parent.position);sleeve.quaternion.copy(source.parent.quaternion);sleeve.scale.copy(source.parent.scale);sleeve.bind(source.skeleton,source.bindMatrix);sleeve.bindMode=source.bindMode;sleeve.frustumCulled=false;root.add(sleeve);
  }
 }else if(id==='moon-skirt'){
  // High-waisted sailor mini: preserve native legs and show the whole boot silhouette.
  // Sample the real body at each height so a narrow skirt cannot intersect the belly.
  // 20% longer skirt, with the waist aligned to the extended blouse.
  const waist=.512,hem=.350,skirt=(v,a,lift=0)=>{
   const y=waist+(hem-waist)*v+.004*v*Math.cos(a*16);
   const pleat=(2/Math.PI)*Math.asin(.97*Math.sin(a*16));
   const p=sample(y,a),w=sample(waist,a),flare=.044+.105*v+.043*smooth(v)*pleat+lift;
   return [Math.sign(Math.sin(a))*Math.max(Math.abs(p[0]),Math.abs(w[0])*(.98+.025*v))+flare*Math.sin(a),y,Math.sign(Math.cos(a))*Math.max(Math.abs(p[2]),Math.abs(w[2])*(.98+.025*v))+flare*Math.cos(a)];
  };
  const segs=compact?96:160;
  const pleats=surface(24,segs,(v,a)=>skirt(v,a),blue);pleats.name='Deep folded sailor pleats';
  const colors=[];for(let i=0;i<=24;i++)for(let j=0;j<=segs;j++){const v=i/24,a=j/segs*tau,f=(.5+.5*Math.cos(a*16))*smooth(v);const c=new T.Color(0xffffff).lerp(new T.Color(0x9ca9d1),.28*f);colors.push(c.r,c.g,c.b);}
  pleats.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));pleats.material=blue.clone();pleats.material.vertexColors=true;
  surface(3,segs,(v,a)=>skirt(.91+.09*v,a,.006),gold).name='Fine gold hem';
  surface(3,segs,(v,a)=>skirt(1,a,-.010+.016*v),blue);
  surface(4,n*2,(v,a)=>fit(waist-.025+.034*v,a,.063),blue).name='Separate high waist band';
  surface(2,n*2,(v,a)=>fit(waist+.006+.004*v,a,.068),gold).name='Fine waist piping';
 }else if(id==='moon-boots'){
  for(const name of ['L leg skin','R leg skin']){
   const source=model.getObjectByName(name);if(!source?.isSkinnedMesh||!source.geometry.index)throw Error('Moon boots require articulated paws');
   const geo=source.geometry.clone(),pos=geo.attributes.position,indices=geo.index.array,faces=[],cut=-.43*13/32;
   for(let i=0;i<indices.length;i+=3){const f=[indices[i],indices[i+1],indices[i+2]];if(f.every(j=>pos.getY(j)<=cut+1e-6))faces.push(...f);}
   if(!faces.length)throw Error('Moon boots: no foot rings');
   const colors=new Float32Array(pos.count*3),cuff=new T.Color(0xfff2db),body=new T.Color(0xc72243),sole=new T.Color(0x862036),moonGold=new T.Color(0xffcc65);
   for(const i of new Set(faces)){const y=pos.getY(i),x=pos.getX(i),z=pos.getZ(i),t=Math.min(1,Math.max(0,(cut-y)/(cut+.43)));const q=smooth((-y/.43-.58)/.42),toe=.036*q,dz=z-toe,radial=Math.hypot(x,dz),scale=radial>1e-7?1.15+.015/radial:1;pos.setXYZ(i,x*scale,y-.007*smooth(t),toe+dz*scale+.012*smooth(t));const yy=(t-.28)*.22,outer=Math.hypot(x,yy),inner=Math.hypot(x,yy-.025),moon=dz>.035&&outer<.047&&inner>.030;(t<.13?cuff:t>.88?sole:moon?moonGold:body).toArray(colors,i*3);}
   pos.needsUpdate=true;geo.setIndex(faces);geo.clearGroups();geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();geo.computeBoundingSphere();
   const o=new T.SkinnedMesh(geo,new T.MeshPhysicalMaterial({vertexColors:true,roughness:.32,clearcoat:.55,clearcoatRoughness:.3,side:T.DoubleSide}));o.name='Moon boot '+name[0];o.position.copy(source.parent.position);o.quaternion.copy(source.parent.quaternion);o.scale.copy(source.parent.scale);o.bind(source.skeleton,source.bindMatrix);o.bindMode=source.bindMode;o.frustumCulled=false;root.add(o);
  }
 }else throw Error('Unknown Moon cosmetic '+id);
 model.add(root);return root;
}
export function stepMoonHair(root,dt,drive,calm){if(!root?.visible)return;const k=1-Math.exp(-Math.max(0,Math.min(.04,dt))*8);root.userData.phase=((root.userData.phase||0)+dt*(2+drive*5))%tau;for(const tail of root.children){const sign=tail.userData.moonTail;if(!sign)continue;const target=calm?0:-.13*drive;tail.rotation.x+=(target-tail.rotation.x)*k;tail.rotation.z+=( (calm?0:sign*Math.sin(root.userData.phase)*.045*drive)-tail.rotation.z)*k;}}

// Keep the public update hook compatible with existing world/preview callers.
 // The crystal light is steady: no sparkle, pulsing, motes or animated intensity.
export function stepMoonWand(root,dt){
 return Boolean(root?.visible&&root.userData.moonCrystalLight);
}
