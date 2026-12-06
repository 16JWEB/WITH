// Admin-only premium arcade collection. Baked additive neon halos, animated LED accents and no extra render passes.
import {arcadeCameraLimit} from './abc-arcade-stage2.js?v=3';
// Increase the existing 1.25-scale cabinets by another 50% in every dimension.
const SCALE=1.875, GROWTH=SCALE/1.25;
const designs=[
 {id:'abc',title:'DROP THE BEAT',sub:'ABC SONG',x:-10.88,z:-9.15,heading:Math.PI/2,body:0x6536a2,accent:0xf695ed,light:'#fa87e5',ink:'#372051',icon:'♫'},
 {id:'word-matching',title:'WORD MATCHING',sub:'MATCH THE WORDS',x:10.78,z:-6.55,heading:-Math.PI/2,body:0x3063bc,accent:0x78deff,light:'#8eeaff',ink:'#172a61',icon:'★'},
 {id:'word-alchemist',title:'WORD ALCHEMIST',sub:'워드 연금술사',x:10.78,z:0,heading:-Math.PI/2,body:0x18364c,accent:0x78e4ee,light:'#b3f5fa',ink:'#142a3b',icon:'✧'},
 {id:'word-catch',title:'CATCH CATCH',sub:'MAGIC LASSO',x:-10.88,z:-2.6,heading:Math.PI/2,body:0x327c4c,accent:0xa5f8a9,light:'#a9ff9c',ink:'#235638',icon:'✦'}
];
function boundsFor(c){const east=c.heading<0,back=.78*SCALE,front=1.23*SCALE,width=3.15*SCALE,height=4.18*SCALE;return {min:[c.x-(east?front:back),0,c.z-width/2],max:[c.x+(east?back:front),height,c.z+width/2]};}
export function buildPremiumCabinets(T,{compact=false,winter=true,roomLimit=14,loungeLayout=false,gardenLayout=false}={}){
 const root=new T.Group(),obstacles=[],bounds=[],cabinetResults=[],neonUpdates=[];root.name='Admin premium arcade collection';
 const mat=(color,roughness=.4,metalness=.12)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const gold=mat(0xf5bb50,.29,.55),cream=mat(0xffe9cf,.32,.08),black=mat(0x1b1730,.42),key=mat(0xfff4e9,.35),speaker=mat(0x30253c,.63);
 const warm=new T.MeshBasicMaterial({color:0xffe6a4,toneMapped:false});
 const dummy=new T.Object3D(),sphere=new T.SphereGeometry(1,compact?8:12,compact?6:8),cylinder=new T.CylinderGeometry(1,1,1,compact?12:20),circle=new T.CircleGeometry(1,compact?16:28);
 function add(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;}
 function shape(w,h,r){const s=new T.Shape(),x=w/2,y=h/2;r=Math.min(r,x,y);s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y);return s;}
 const geometries=new Map();
 function rounded(w,h,d,r){const k=[w,h,d,r].join('/');if(geometries.has(k))return geometries.get(k);const b=Math.min(.045,d*.22),g=new T.ExtrudeGeometry(shape(w-2*b,h-2*b,r),{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:compact?2:4,curveSegments:compact?5:9,steps:1});g.translate(0,0,-(d-2*b)/2);geometries.set(k,g);return g;}
 function plate(p,m,x,y,z,w,h,d,r=.13){return add(p,rounded(w,h,d,r),m,x,y,z);}
 function group(p,x,y,z,rx=0){const g=new T.Group();g.position.set(x,y,z);g.rotation.x=rx;p.add(g);return g;}
 function artwork(p,w,h,x,y,z,draw,wide=768){const c=document.createElement('canvas');c.width=compact?Math.min(512,wide):wide;c.height=Math.max(32,Math.round(c.width*h/w));const g=c.getContext('2d');draw(g,c.width,c.height);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:2;return add(p,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,transparent:true,toneMapped:false}),x,y,z);}
 function pill(g,x,y,w,h,r,color){g.fillStyle=color;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
 function text(g,s,x,y,n,color='#fff8e5',outline=null,max=undefined){g.font='900 '+n+'px system-ui, sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';if(outline){g.strokeStyle=outline;g.lineWidth=Math.max(2,n*.12);if(max)g.strokeText(s,x,y,max);else g.strokeText(s,x,y);}g.fillStyle=color;if(max)g.fillText(s,x,y,max);else g.fillText(s,x,y);}
 function gradient(g,w,h,a,b){const gr=g.createLinearGradient(0,0,w*.2,h);gr.addColorStop(0,a);gr.addColorStop(1,b);g.fillStyle=gr;g.fillRect(0,0,w,h);}
 function star(g,x,y,r,color){g.fillStyle=color;g.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,k=i%2?r*.44:r;g.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);}g.closePath();g.fill();}
 function batch(p,geo,m,items){const a=new T.InstancedMesh(geo,m,items.length);items.forEach(([x,y,z,sx,sy,sz],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,0,0);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();a.setMatrixAt(i,dummy.matrix);});a.instanceMatrix.needsUpdate=true;a.computeBoundingSphere();p.add(a);return a;}
 // Shared neutral glow maps; color is supplied by each cabinet material.
 // Soft falloff is baked once, not calculated with per-frame canvas blur or bloom.
 const glowMaps=new Map();
 function glowMap(kind,aspect=1){
  const k=kind+'/'+aspect;if(glowMaps.has(k))return glowMaps.get(k);
  const canvas=document.createElement('canvas');canvas.width=compact?256:512;canvas.height=Math.max(48,Math.round(canvas.width/aspect));const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  if(kind==='floor'){
   const r=Math.min(w,h)*.49,gr=g.createRadialGradient(w/2,h/2,0,w/2,h/2,r);
   for(const [a,b] of [[0,.64],[.27,.45],[.57,.18],[.82,.045],[1,0]])gr.addColorStop(a,'rgba(255,255,255,'+b+')');
   g.fillStyle=gr;g.fillRect(0,0,w,h);
  }else{
   const d=Math.min(w,h),pad=d*.115,radius=d*.19;
   g.lineJoin='round';g.lineCap='round';
   for(const [width,alpha] of [[.19,.035],[.13,.07],[.085,.13],[.048,.23],[.021,.72],[.009,.97]]){
    g.strokeStyle='rgba(255,255,255,'+alpha+')';g.lineWidth=d*width;g.beginPath();g.roundRect(pad,pad,w-2*pad,h-2*pad,radius);g.stroke();
   }
  }
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=compact?1:2;glowMaps.set(k,t);return t;
 }
 function neonPanel(p,w,h,x,y,z,material,kind='frame'){
  const m=new T.MeshBasicMaterial({map:glowMap(kind,Math.round(w/h*10)/10),color:material.color,transparent:true,opacity:material.opacity,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const a=add(p,new T.PlaneGeometry(w,h),m,x,y,z);a.renderOrder=kind==='floor'?1:5;return a;
 }
 // Independent alchemy laboratory cabinet, NOT a recolored rhythm cabinet.
 // All opaque parts fit the existing collision/selection envelope (x ±1.575, z -.78…1.23, y 0…4.18).
 function buildAlchemy(p){
  const navy=mat(0x173343,.40,.18),wood=mat(0x66432c,.48,.12),brass=mat(0xc68d47,.32,.56),dark=mat(0x19232b,.46,.16),porcelain=mat(0xf3d7a0,.39,.08);
  const cyan=new T.MeshStandardMaterial({color:0x63e4e6,emissive:0x27c4c9,emissiveIntensity:.75,roughness:.23,metalness:.08});
  const amber=new T.MeshStandardMaterial({color:0xffbc50,emissive:0xf09629,emissiveIntensity:.65,roughness:.28});
  const crystalMat=new T.MeshStandardMaterial({color:0xa6f8f6,emissive:0x30c9d6,emissiveIntensity:.8,roughness:.18,flatShading:true});
  const lightC=new T.Color(0x79fff5),lightA=new T.Color(0xffcf80),lightV=new T.Color(0xd896ff),glows=[];
  const neonCore=new T.MeshBasicMaterial({color:0xcafff9,toneMapped:false}),neonViolet=new T.MeshBasicMaterial({color:0xe6baff,toneMapped:false}),neonGold=new T.MeshBasicMaterial({color:0xffdfa0,toneMapped:false});
  function orb(m,x,y,z,sx,sy,sz){const a=add(p,sphere,m,x,y,z);a.scale.set(sx,sy,sz);return a;}
  function rod(m,x,y,z,r,l,rz=0){const a=add(p,cylinder,m,x,y,z);a.scale.set(r,l,r);a.rotation.z=rz;return a;}
  function ring(m,x,y,z,r,t,rx=0){const a=add(p,new T.TorusGeometry(r,t,compact?6:9,compact?20:36),m,x,y,z);a.rotation.x=rx;return a;}
  function halo(w,h,x,y,z,col,op=.38){const a=neonPanel(p,w,h,x,y,z,{color:col,opacity:op},'floor');glows.push([a.material,op]);return a;}
  function neonLine(points,core,color,r=.018){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),false,'centripetal');const segments=compact?Math.max(8,points.length*2):Math.max(16,points.length*3);add(p,new T.TubeGeometry(curve,segments,r,compact?5:8,false),core);const m=new T.MeshBasicMaterial({color,transparent:true,opacity:.20,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const a=add(p,new T.TubeGeometry(curve,segments,r*2.6,compact?5:8,false),m);a.renderOrder=4;glows.push([m,.20]);}
  function archLine(w,h,y,z,core,color,r){const x=w/2,top=y+h-x,pts=[[-x,y,z],[-x,top,z]];for(let j=1;j<=8;j++){const a=j*Math.PI/16;pts.push([-x*Math.cos(a),top+x*Math.sin(a),z]);}for(let j=1;j<=8;j++){const a=j*Math.PI/16;pts.push([x*Math.sin(a),top+x*Math.cos(a),z]);}pts.push([x,y,z]);neonLine(pts,core,color,r);}
  function arch(w,h,d,x,y,z,m){const q=new T.Shape(),r=w/2,top=h-r;q.moveTo(-r,0);q.lineTo(r,0);q.lineTo(r,top);q.quadraticCurveTo(r,h,0,h);q.quadraticCurveTo(-r,h,-r,top);q.closePath();const g=new T.ExtrudeGeometry(q,{depth:d-.06,bevelEnabled:true,bevelThickness:.03,bevelSize:.03,bevelSegments:compact?1:3,curveSegments:compact?8:16,steps:1});g.translate(0,0,-(d-.06)/2);return add(p,g,m,x,y,z);}
  // Tapered plinth and tall domed laboratory frame; no rectangular marquee or speakers.
  plate(p,brass,0,.12,.03,2.95,.24,1.43,.15);plate(p,wood,0,.32,.02,2.67,.27,1.30,.13);
  arch(2.55,3.27,.60,0,.44,-.29,wood);arch(2.38,3.16,.21,0,.47,.075,brass);arch(2.21,3.02,.15,0,.52,.235,navy);
  for(const side of [-1,1]){
   rod(brass,side*1.24,1.78,.03,.105,2.40);rod(wood,side*1.24,1.78,.03,.072,2.18);
   for(const y of [.62,1.47,2.92]){rod(brass,side*1.24,y,.03,.15,.09);}
   // Tall illuminated elixir columns with metal caps and visible bubbles.
   const x=side*1.23,z=.36,fluid=side<0?cyan:amber,col=side<0?lightC:lightA;
   rod(dark,x,2.22,z,.20,1.28);rod(fluid,x,2.22,z+.08,.145,1.03);
   for(const y of [1.66,2.78]){rod(brass,x,y,z,.22,.10);rod(porcelain,x,y+.045,z,.155,.055);}
   for(let i=0;i<4;i++)orb(warm,x+((i%2)*2-1)*.045,1.87+i*.205,z+.214,.025,.025,.018);
   halo(.70,1.56,x,2.22,.60,col,.69);
   neonLine([[x-.16,1.75,.56],[x-.16,2.22,.56],[x-.16,2.70,.56]],side<0?neonCore:neonGold,col,.016);
   neonLine([[x+.16,1.75,.56],[x+.16,2.22,.56],[x+.16,2.70,.56]],side<0?neonCore:neonGold,col,.016);
   const tube=new T.CatmullRomCurve3([new T.Vector3(x,2.83,z),new T.Vector3(x,3.12,z),new T.Vector3(side*.86,3.29,z),new T.Vector3(side*.61,3.37,z)]);
   add(p,new T.TubeGeometry(tube,compact?8:16,.055,compact?6:9,false),brass);
   // Copper bands and ornamental side panel.
   const sideArt=artwork(p,.90,1.08,side*1.285,1.0,-.02,(g,w,h)=>{g.strokeStyle='#dfb56f';g.lineWidth=3;const x=w/2,y=h/2;for(const r of [w*.37,w*.31]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();}g.beginPath();for(let i=0;i<=6;i++){const a=i*Math.PI/3-Math.PI/2;g.lineTo(x+Math.cos(a)*w*.29,y+Math.sin(a)*w*.29);}g.stroke();star(g,x,y,w*.18,'#bdf7e9');},256);sideArt.rotation.y=side*Math.PI/2;
  }
  // Recessed arched display with parchment title integrated into the frame.
  arch(1.94,1.91,.14,0,1.51,.36,brass);arch(1.79,1.76,.10,0,1.56,.455,dark);
  // Thin luminous tubes follow the arched display and outer cabinet, not a rectangular overlay.
  archLine(1.86,1.84,1.53,.535,neonCore,lightC,.021);
  archLine(2.13,2.96,.53,.325,neonViolet,lightV,.019);
  neonLine([[-.89,1.53,.535],[0,1.53,.535],[.89,1.53,.535]],neonGold,lightA,.017);
  artwork(p,1.74,1.70,0,2.41,.514,(g,w,h)=>{
   g.save();g.beginPath();g.moveTo(0,h);g.lineTo(w,h);g.lineTo(w,h*.49);g.quadraticCurveTo(w,0,w/2,0);g.quadraticCurveTo(0,0,0,h*.49);g.closePath();g.clip();
   gradient(g,w,h,'#102b3b','#245b64');for(let i=0;i<16;i++)star(g,(i*107+18)%w,(i*83+21)%h,3+(i%3)*2,'#ffdd9288');
   text(g,'WORD',w*.5,h*.19,h*.109,'#fff0c5','#132b3a');text(g,'ALCHEMIST',w*.5,h*.30,h*.117,'#ffcb74','#132b3a',w*.91);
   text(g,'워드 연금술사',w*.5,h*.40,h*.067,'#e4ffff','#132b3a',w*.89);
   pill(g,w*.08,h*.49,w*.84,h*.13,h*.03,'#f7e7bd');text(g,'나는 음악을 좋아한다.',w*.5,h*.555,h*.062,'#29434a',null,w*.78);
   for(let i=0;i<3;i++){const x=w*(.09+i*.29);pill(g,x,h*.66,w*.25,h*.12,h*.02,'#f4d7a0');text(g,['music','I','love'][i],x+w*.125,h*.72,h*.06,'#173344');}
   text(g,'✦  SENTENCE ALCHEMY  ✦',w*.5,h*.89,h*.056,'#baf6f5',null,w*.92);g.restore();
  },768);
  // Physical cauldron console: curved bowl, glowing liquid, forged rim and handles.
  const vessel=orb(navy,0,.87,.65,1.04,.60,.49);orb(brass,0,.41,.60,.75,.13,.37);
  const rim=ring(brass,0,1.28,.65,.87,.072,Math.PI/2);rim.scale.y=.52;
  orb(cyan,0,1.272,.65,.80,.052,.40);
  const inner=ring(amber,0,1.30,.65,.69,.022,Math.PI/2);inner.scale.y=.48;
  for(const side of [-1,1]){const handle=ring(brass,side*1.02,.91,.69,.18,.045);handle.scale.y=1.35;}
  artwork(p,.78,.62,0,.82,1.144,(g,w,h)=>{const x=w/2,y=h/2;g.strokeStyle='#e8bf75';g.lineWidth=5;for(const r of [h*.44,h*.34]){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke();}star(g,x,y,h*.25,'#b9f8e8');},256);
  // A small spellbook control console with word tiles instead of a QWERTY keyboard.
  const book=group(p,0,1.39,.70,.26);
  for(const side of [-1,1]){const pg=plate(book,brass,side*.36,0,0,.73,.43,.10,.06);pg.rotation.x=-Math.PI/2;const leaf=plate(book,porcelain,side*.36,.061,0,.66,.37,.055,.04);leaf.rotation.x=-Math.PI/2;}
  const lettering=artwork(book,1.25,.34,0,.093,0,(g,w,h)=>{text(g,'WORD',w*.25,h*.36,h*.26,'#233c42');text(g,'ALCHEMY',w*.75,h*.36,h*.22,'#233c42');for(let i=0;i<4;i++){g.fillStyle='#ad835a';g.fillRect(w*(.10+i*.24),h*.68,w*.18,2);}},512);lettering.rotation.x=-Math.PI/2;
  // Large faceted crystal in an astrolabe crown; distinctive circular silhouette.
  const gemGeo=new T.OctahedronGeometry(1,0),gem=add(p,gemGeo,crystalMat,0,3.72,.30);gem.scale.set(.25,.37,.19);
  ring(brass,0,3.72,.30,.42,.045);const orbit=ring(brass,0,3.72,.30,.48,.022);orbit.rotation.y=.52;
  const crownHalo=halo(1.32,1.30,0,3.72,.56,lightC,.76);
  ring(neonCore,0,3.72,.355,.416,.013);
  const potGlow=halo(1.50,.93,0,.82,1.17,lightV,.35);ring(neonViolet,0,.82,1.165,.29,.014);
  neonLine([[-1.14,.33,.69],[0,.33,.69],[1.14,.33,.69]],neonCore,lightC,.025);
  halo(2.70,.40,0,.33,.72,lightC,.45);
  for(const side of [-1,1]){const g=add(p,gemGeo,crystalMat,side*1.06,.36,.60);g.scale.set(.13,.22,.13);g.rotation.z=side*.23;}
  const floor=halo(4.2,4.2,0,.045,.78,lightC,.36);floor.rotation.x=-Math.PI/2;
  const violetFloor=halo(3.1,3.1,0,.046,.92,lightV,.19);violetFloor.rotation.x=-Math.PI/2;
  neonUpdates.push(time=>{const pulse=.88+.12*Math.sin(time*1.8);for(const [m,a] of glows)m.opacity=a*pulse;cyan.emissiveIntensity=1.25+.20*Math.sin(time*1.8);amber.emissiveIntensity=1.05+.15*Math.sin(time*1.8+.7);crystalMat.emissiveIntensity=1.2+.2*Math.sin(time*1.8);gem.rotation.y=time*.45;});
 }
 // Independent magical library: real carved furniture, book spines, open tome and illustrated attract display.
 function buildMatchingLibrary(p){
  const walnut=mat(0x69412b,.49,.12),darkWood=mat(0x422638,.47,.13),edge=mat(0xa36b3d,.40,.16),brass=mat(0xd7a657,.30,.50),purple=mat(0x594079,.49,.10),ivory=mat(0xffe8b7,.72,.02);
  const cyan=new T.Color(0x65e8ff),violet=new T.Color(0xd68fff),amber=new T.Color(0xffcd80),glows=[];
  const jewelMat=new T.MeshStandardMaterial({color:0xd8b6ff,emissive:0x9d47f2,emissiveIntensity:.85,roughness:.22,flatShading:true});
  const grain=document.createElement('canvas');grain.width=grain.height=compact?128:256;const gc=grain.getContext('2d'),n=grain.width;
  gc.fillStyle='#e1c3a5';gc.fillRect(0,0,n,n);
  for(let i=0;i<42;i++){gc.strokeStyle=i%3?'rgba(105,62,34,.13)':'rgba(255,244,219,.28)';gc.lineWidth=1+(i%4)*.35;gc.beginPath();for(let j=0;j<=32;j++){const x=j*n/32,y=i*n/42+Math.sin(j*.26+i*.71)*2.2+Math.sin(j*.65+i)*.8;if(j===0)gc.moveTo(x,y);else gc.lineTo(x,y);}gc.stroke();}
  const grainTex=new T.CanvasTexture(grain);grainTex.colorSpace=T.SRGBColorSpace;grainTex.anisotropy=compact?1:2;walnut.map=grainTex;edge.map=grainTex;
  function glow(w,h,x,y,z,color,opacity,kind='frame'){const a=neonPanel(p,w,h,x,y,z,{color,opacity},kind);glows.push([a.material,opacity]);return a;}
  function orb(m,x,y,z,sx,sy,sz){const a=add(p,sphere,m,x,y,z);a.scale.set(sx,sy,sz);return a;}
  const box=new T.BoxGeometry(1,1,1);
  function mold(x,y,z,w,h,d){plate(p,brass,x,y,z,w,h,d,.045);}
  // Heavy library plinth and inset lower double doors.
  plate(p,brass,0,.12,.02,3.00,.24,1.44,.13);plate(p,walnut,0,.39,.02,2.85,.36,1.38,.11);
  plate(p,darkWood,0,1.72,-.27,2.86,2.68,.94,.20);
  plate(p,walnut,0,.81,.32,2.77,.80,.62,.10);
  for(const side of [-1,1]){
   plate(p,brass,side*.67,.83,.655,1.22,.63,.075,.12);plate(p,purple,side*.67,.83,.710,1.12,.53,.055,.10);
   const badge=artwork(p,.94,.42,side*.67,.83,.748,(g,w,h)=>{g.strokeStyle='#d3a55f';g.lineWidth=2;g.strokeRect(8,8,w-16,h-16);star(g,w/2,h/2,h*.26,'#f6d690');},256);
   orb(brass,side*.12,.82,.77,.037,.051,.026);
  }
  // Two bookcase towers flank the broad bilingual display; all books are instanced by material.
  const spines=[mat(0x825278),mat(0x36686d),mat(0xa36b48),mat(0x5d518b),mat(0x7d8751),mat(0x9c4f50)],bookRows=spines.map(()=>[]),bands=[],pageEnds=[];
  for(const side of [-1,1]){
   const x=side*1.205;
   plate(p,walnut,x,2.02,.08,.59,2.37,.78,.07);
   plate(p,darkWood,x,2.02,.49,.46,2.16,.07,.05);
   for(const xx of [x-.25,x+.25]){plate(p,edge,xx,2.02,.49,.085,2.33,.21,.025);mold(xx,2.02,.612,.031,2.13,.04);}
   for(let j=0;j<5;j++){
    const y=.95+j*.45;
    plate(p,edge,x,y,.48,.53,.075,.40,.025);
    for(let k=0;k<4;k++){const bx=x-.163+k*.105,bh=.25+.035*((j+k)%3),z=.56,by=y+.04+bh/2;
     bookRows[(j*3+k+(side>0?2:0))%spines.length].push([bx,by,z,.085,bh,.20]);
     pageEnds.push([bx,by+bh/2-.018,z,.063,.025,.17]);
     for(const dy of [-1,1])bands.push([bx,by+dy*bh*.33,z+.103,.075,.015,.008]);
    }
   }
   const cap=plate(p,brass,x,3.16,.13,.62,.15,.79,.07);plate(p,walnut,x,3.28,.10,.51,.12,.66,.05);
   const sideGlow=glow(.56,2.36,x,2.05,.68,side<0?cyan:violet,.85); 
   // Etched ornamental panels visible when approaching from the sides.
   const ornament=artwork(p,.72,1.38,side*1.509,1.73,-.06,(g,w,h)=>{gradient(g,w,h,'#553044','#39253d');g.strokeStyle='#d8ad69';g.lineWidth=w*.025;g.strokeRect(w*.10,h*.07,w*.80,h*.86);for(let i=0;i<7;i++){const yy=h*(.18+i*.105);star(g,w*.5,yy,w*(i===3?.21:.055),'#eec77d');}g.strokeStyle='#b98be8';g.beginPath();g.moveTo(w*.25,h*.45);g.quadraticCurveTo(w*.5,h*.16,w*.75,h*.45);g.quadraticCurveTo(w*.5,h*.84,w*.25,h*.45);g.stroke();},256);
   ornament.rotation.y=side*Math.PI/2;
   const sideHalo=glow(.93,1.64,side*1.525,1.73,-.06,side<0?cyan:violet,.65);sideHalo.rotation.y=side*Math.PI/2;
  }
  bookRows.forEach((items,i)=>batch(p,box,spines[i],items));batch(p,box,brass,bands);batch(p,box,ivory,pageEnds);
  // Parchment word cards on a deep-plum library board, not an interactive game yet.
  plate(p,brass,0,2.12,.32,1.90,1.91,.15,.18);plate(p,darkWood,0,2.12,.415,1.77,1.78,.08,.14);
  artwork(p,1.70,1.70,0,2.12,.462,(g,w,h)=>{
   gradient(g,w,h,'#40283d','#241d41');
   for(let i=0;i<25;i++)star(g,(i*113+13)%w,(i*71+19)%h,2+(i%3)*1.5,'#e8c57a70');
   const en=['Apple','Cloud','Flower','Dream'],ko=['꿈','사과','꽃','구름'];
   for(let i=0;i<4;i++){const y=h*(.13+i*.18),hh=h*.13;for(const [x,words,gl] of [[w*.035,en,'#6de7ff'],[w*.60,ko,'#dfa7ff']]){g.save();g.shadowColor=gl;g.shadowBlur=i===0&&x<w/2?14:5;pill(g,x,y,w*.365,hh,h*.035,'#fff0d5');g.shadowBlur=0;g.strokeStyle=gl;g.lineWidth=h*.008;g.beginPath();g.roundRect(x,y,w*.365,hh,h*.035);g.stroke();text(g,words[i],x+w*.1825,y+hh*.52,h*.057,'#342447',null,w*.31);g.restore();}}
   g.save();g.strokeStyle='#ffdf8c';g.shadowColor='#d7aaff';g.shadowBlur=15;g.lineWidth=h*.016;g.beginPath();g.moveTo(w*.405,h*.195);g.bezierCurveTo(w*.49,h*.195,w*.51,h*.375,w*.595,h*.375);g.stroke();g.restore();
   star(g,w*.50,h*.285,h*.027,'#fff0a8');text(g,'MAGIC LIBRARY',w*.5,h*.925,h*.065,'#ffe4a7','#241b35',w*.88);
  },1024);
  glow(2.02,2.04,0,2.12,.48,cyan,.86);
  const cornerItems=[];for(const side of [-1,1])for(const y of [1.23,3.01])cornerItems.push([side*.865,y,.49,.045,.045,.025]);batch(p,sphere,warm,cornerItems);
  // Ornate carved title, gilded corners, small crystal and luminous sign lettering.
  plate(p,brass,0,3.48,.18,2.91,.71,.27,.23);plate(p,purple,0,3.48,.335,2.72,.59,.09,.19);
  artwork(p,2.64,.55,0,3.48,.39,(g,w,h)=>{gradient(g,w,h,'#51305f','#30204c');for(const x of [w*.065,w*.935]){star(g,x,h*.46,h*.15,'#f9d88e');}text(g,'WORD MATCHING',w*.5,h*.35,h*.34,'#fff1ba','#4b2b52',w*.85);text(g,'MAGIC LIBRARY',w*.5,h*.77,h*.21,'#e4c2ff',null,w*.76);},1024);
  glow(2.98,.79,0,3.48,.41,amber,.83);glow(2.78,.66,0,3.48,.42,violet,.96);
  const jewel=add(p,new T.OctahedronGeometry(1,0),jewelMat,0,3.97,.26);jewel.scale.set(.16,.19,.12);
  glow(.65,.52,0,3.97,.41,violet,.55,'floor');
  // Lectern and sculpted open magical tome; curved top surfaces, golden page edges.
  plate(p,walnut,0,1.18,.57,2.29,.19,1.12,.11);mold(0,1.18,1.13,2.18,.075,.04);
  // Gilded carved lectern fascia and small inset star medallions within the existing silhouette.
  artwork(p,1.80,.12,0,1.17,1.154,(g,w,h)=>{gradient(g,w,h,'#49304a','#6b4330');g.strokeStyle='#d9b774';g.lineWidth=2;g.strokeRect(4,3,w-8,h-6);for(let i=0;i<9;i++)star(g,w*(.1+i*.1),h*.5,h*(i===4?.35:.17),'#ffe0a1');},512);
  const book=group(p,0,1.35,.63,.20);
  const cover=plate(book,purple,0,0,0,1.74,.88,.09,.08);cover.rotation.x=-Math.PI/2;
  function pageSurface(side,offset){const pos=[],uv=[],ix=[],cols=compact?8:14,rows=compact?4:8;
   for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const u=i/cols,v=j/rows,x=side*(.025+u*.79),y=.068+Math.sin(Math.PI*u)*.085+u*.027+offset,z=(v-.5)*.77;pos.push(x,y,z);uv.push(side<0?1-u:u,1-v);}
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+1,c=a+cols+1;if(side>0)ix.push(a,c,b,b,c,c+1);else ix.push(a,b,c,b,c+1,c);}
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;}
  const pageArt=document.createElement('canvas');pageArt.width=compact?256:512;pageArt.height=pageArt.width;const pg=pageArt.getContext('2d'),pw=pageArt.width;
  gradient(pg,pw,pw,'#fff4d6','#ebc991');pg.strokeStyle='#bb8751';pg.lineWidth=3;pg.strokeRect(pw*.09,pw*.08,pw*.82,pw*.84);star(pg,pw*.5,pw*.22,pw*.08,'#ba7e44');for(let i=0;i<6;i++){pg.fillStyle='#b99563';pg.fillRect(pw*.18,pw*(.39+i*.073),pw*(.64-(i%3)*.07),2);}
  const pt=new T.CanvasTexture(pageArt);pt.colorSpace=T.SRGBColorSpace;const pageMat=mat(0xffffff,.72,.01);pageMat.map=pt;pageMat.side=T.DoubleSide;
  for(const side of [-1,1]){const stack=plate(book,ivory,side*.417,.038,0,.80,.78,.065,.045);stack.rotation.x=-Math.PI/2;add(book,pageSurface(side,0),pageMat);const edgePage=plate(book,brass,side*.82,.067,0,.018,.75,.035,.006);edgePage.rotation.x=-Math.PI/2;}
  const spine=plate(book,brass,0,.055,0,.055,.80,.04,.012);spine.rotation.x=-Math.PI/2;
  const ribbon=plate(book,purple,.08,.049,.39,.085,.17,.012,.006);ribbon.rotation.x=-Math.PI/2;
  const bookGlow=neonPanel(book,1.82,.92,0,.185,0,{color:amber,opacity:.34},'floor');bookGlow.rotation.x=-Math.PI/2;glows.push([bookGlow.material,.34]);
  // Small side lanterns and crystal tips; no dynamic point lights or bloom passes.
  for(const side of [-1,1]){const x=side*1.25;plate(p,brass,x,1.20,.86,.20,.07,.20,.025);orb(warm,x,1.36,.86,.09,.15,.09);plate(p,brass,x,1.52,.86,.18,.07,.18,.025);glow(.42,.48,x,1.36,.98,amber,.46,'floor');}
  const floor=glow(3.70,3.70,0,.049,.75,violet,.27,'floor');floor.rotation.x=-Math.PI/2;
  neonUpdates.push(time=>{const pulse=.89+.11*Math.sin(time*1.8);for(const [m,a] of glows)m.opacity=a*pulse;jewel.rotation.y=time*.40;jewelMat.emissiveIntensity=.9+.16*Math.sin(time*1.8);});
 }
 let lastNeon=-Infinity;
 function update(time){if(time-lastNeon<(compact?.10:.045)&&time>=lastNeon)return;lastNeon=time;for(const f of neonUpdates)f(time);}
 const profile=new T.Shape();profile.moveTo(.69,.14);profile.lineTo(-.61,.14);profile.quadraticCurveTo(-.77,.15,-.79,.36);profile.lineTo(-.79,1.25);profile.quadraticCurveTo(-.8,1.36,-1.04,1.48);profile.quadraticCurveTo(-1.12,1.59,-.87,1.77);profile.lineTo(-.43,2.95);profile.quadraticCurveTo(-.41,3.20,-.19,3.20);profile.lineTo(.53,3.20);profile.quadraticCurveTo(.69,3.17,.70,2.95);profile.closePath();
 const shellGeo=new T.ExtrudeGeometry(profile,{depth:2.66,bevelEnabled:true,bevelSize:.055,bevelThickness:.055,bevelSegments:compact?2:4,curveSegments:compact?5:10});shellGeo.translate(0,0,-1.33);shellGeo.rotateY(Math.PI/2);
 for(const original of designs.filter(d=>!loungeLayout||gardenLayout||d.id==='abc'||d.id==='word-catch'||d.id==='word-alchemist'||d.id==='word-matching')){
  const design=loungeLayout&&original.id==='word-matching'?{...original,x:-11.6,z:gardenLayout?8.0:9.6,heading:Math.PI/2}:loungeLayout?{...original,x:11.6,z:original.id==='abc'?-7.0:original.id==='word-catch'?7.0:0,heading:-Math.PI/2}:original;
  // In the smaller meadow/fallback cottage, leave clearance to the timber walls.
  const c=roomLimit<13?{...design,x:Math.sign(design.x)*10,z:design.id==='abc'?-8.6:design.id==='word-catch'?-2.05:design.z}:design;
  const p=new T.Group();p.name='Premium '+c.title;p.position.set(c.x,0,c.z);p.rotation.y=c.heading;p.scale.setScalar(SCALE);root.add(p);
  const alchemy=c.id==='word-alchemist',body=mat(c.body,.30,.18),accent=mat(c.accent,.29,.15),glow=new T.MeshBasicMaterial({color:c.accent,toneMapped:false}),violet=alchemy?mat(0x542478,.26,.20):body;
  const liquidA=alchemy?new T.MeshStandardMaterial({color:0x66e6f8,emissive:0x39cbed,emissiveIntensity:.8,roughness:.24}):null,liquidB=alchemy?new T.MeshStandardMaterial({color:0xeb79fd,emissive:0xc546ed,emissiveIntensity:.85,roughness:.24}):null;
  const neonColor=new T.Color(c.id==='abc'?0xff65e9:c.id==='word-catch'?0x7dffa9:c.id==='word-alchemist'?0xff70d0:0x44c9ff),goldColor=new T.Color(0xffcf73),animated=[];
  function frame(parent,w,h,x,y,z,color=neonColor,opacity=.92){const n=neonPanel(parent,w,h,x,y,z,{color,opacity});animated.push({mat:n.material,opacity});return n;}
  if(alchemy){buildAlchemy(p);}else if(c.id==='word-matching'){buildMatchingLibrary(p);}else{
  add(p,shellGeo,body);
  // Project a faint soft color wash on the timber immediately around the cabinet, not a rug.
  const floor=neonPanel(p,3.7,3.7,0,.009,.78,{color:neonColor,opacity:.22},'floor');floor.rotation.x=-Math.PI/2;
  animated.push({mat:floor.material,opacity:.22});
  plate(p,gold,0,.13,.02,2.94,.26,1.48,.12);plate(p,body,0,.32,.03,2.82,.28,1.42,.10);
  for(const side of [-1,1]){
   const sidePanel=plate(p,gold,side*1.40,.91,.02,1.23,1.44,.12,.24);sidePanel.rotation.y=side*Math.PI/2;
   const panel=plate(p,body,side*1.48,.91,.02,1.10,1.30,.06,.22);panel.rotation.y=side*Math.PI/2;
   const art=artwork(p,.83,.86,side*1.515,.91,.02,(g,w,h)=>{if(alchemy){const x=w/2,y=h/2,r=w*.42;g.shadowColor='#e993ff';g.shadowBlur=12;g.strokeStyle='#ffd88a';g.lineWidth=3;for(const k of [1,.85]){g.beginPath();g.arc(x,y,r*k,0,Math.PI*2);g.stroke();}g.beginPath();for(let i=0;i<=5;i++){const a=-Math.PI/2+i*Math.PI*4/5;g.lineTo(x+r*.78*Math.cos(a),y+r*.78*Math.sin(a));}g.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;star(g,x+r*.94*Math.cos(a),y+r*.94*Math.sin(a),4,'#fff1ba');}g.shadowBlur=0;}else{star(g,w*.5,h*.31,h*.16,c.light);text(g,c.icon,w*.5,h*.62,h*.34,'#fff0b4',c.ink);}},256);art.rotation.y=side*Math.PI/2;
   const sideNeon=frame(p,1.20,1.43,side*1.543,.91,.02,neonColor,.9);sideNeon.rotation.y=side*Math.PI/2;
  }
  plate(p,gold,0,.79,.84,2.75,1.02,.14,.18);plate(p,violet,0,.79,.94,2.57,.85,.10,.16);
  // Speaker rings, bright center badge and a single texture with grille holes.
  artwork(p,2.44,.72,0,.79,1.001,(g,w,h)=>{for(const x of [w*.15,w*.85]){g.fillStyle='#e9ba70';g.beginPath();g.arc(x,h*.48,h*.41,0,Math.PI*2);g.fill();g.strokeStyle=c.light;g.lineWidth=h*.045;g.shadowColor=c.light;g.shadowBlur=h*.095;g.stroke();g.shadowBlur=0;g.fillStyle='#241b32';g.beginPath();g.arc(x,h*.48,h*.35,0,Math.PI*2);g.fill();for(let iy=-5;iy<=5;iy++)for(let ix=-5;ix<=5;ix++)if(ix*ix+iy*iy<=25){g.fillStyle='#d6b1c966';g.beginPath();g.arc(x+ix*h*.059,h*.48+iy*h*.059,h*.016,0,Math.PI*2);g.fill();}text(g,c.icon,x,h*.48,h*.32,c.light,'#35264b');}if(alchemy){const x=w*.5,y=h*.51,r=h*.33;g.fillStyle='#6f3194';g.strokeStyle='#ffe18c';g.lineWidth=5;g.shadowColor='#ffce73';g.shadowBlur=13;g.beginPath();g.ellipse(x,y,r,r*.72,0,0,Math.PI*2);g.fill();g.stroke();g.beginPath();g.ellipse(x,y-r*.54,r*1.05,r*.27,0,0,Math.PI*2);g.fill();g.stroke();g.shadowBlur=0;star(g,x,y+r*.12,r*.42,'#ffdf86');g.strokeStyle='#f3b2ff';g.lineWidth=4;g.beginPath();g.moveTo(x,y-r*.83);g.bezierCurveTo(x-r*.9,y-r*1.18,x+r*.9,y-r*1.28,x,y-r*1.62);g.stroke();}else{star(g,w*.5,h*.35,h*.25,'#ffe18c');text(g,'WITH',w*.5,h*.76,h*.20,'#fff3ca',c.ink);}},512);
  frame(p,2.76,1.02,0,.79,1.015,neonColor,.88);
  plate(p,glow,0,.28,.78,1.9,.046,.04,.018);
  frame(p,2.18,.22,0,.28,.815,neonColor,.9);
  const display=group(p,0,2.31,.62,-.16);
  plate(display,gold,0,0,0,2.78,1.58,.22,.22);plate(display,cream,0,0,.14,2.60,1.43,.11,.19);plate(display,black,0,0,.22,2.45,1.29,.08,.15);
  artwork(display,2.30,1.16,0,0,.267,(g,w,h)=>{
   gradient(g,w,h,c.id==='abc'?'#352384':c.id==='word-catch'?'#266da4':c.id==='word-alchemist'?'#55317d':'#23477d',c.id==='word-catch'?'#a0d8b1':'#a372c3');
   for(let i=0;i<17;i++){const x=(i*131+17)%w,y=(i*67+13)%h;star(g,x,y,2+(i%3)*2,'#fff3b875');}
   text(g,c.id==='abc'?'ABC SONG':c.title,w/2,h*.14,h*.135,'#fff6d8',c.ink,w*.92);
   if(c.id==='abc'){
    const colors=['#ff8aa7','#ffe083','#87e7ff'];for(let i=0;i<3;i++){const x=w*(.26+i*.24);pill(g,x-w*.091,h*.29,w*.182,h*.32,h*.06,colors[i]);text(g,'ABC'[i],x,h*.45,h*.24,c.ink);}
    for(let i=0;i<8;i++){const x=w*(.11+i*.11);g.fillStyle=colors[i%3];g.fillRect(x,h*.82-(i%4+1)*h*.035,w*.055,(i%4+1)*h*.035);}
    text(g,'TYPE TO THE BEAT',w/2,h*.92,h*.083,'#fff5c8',c.ink);
   }else if(c.id==='word-catch'){
    g.fillStyle='#73b482';g.beginPath();g.moveTo(0,h*.76);g.quadraticCurveTo(w*.3,h*.5,w*.55,h*.8);g.quadraticCurveTo(w*.8,h*.62,w,h*.77);g.lineTo(w,h);g.lineTo(0,h);g.fill();
    for(let i=0;i<3;i++){const x=w*(.12+i*.30),y=h*(.33+(i%2)*.15);pill(g,x,y,w*.24,h*.19,h*.035,'#fff4c9');text(g,['star','cloud','happy'][i],x+w*.12,y+h*.095,h*.096,c.ink);}
    g.strokeStyle='#ffdf91';g.lineWidth=h*.014;g.beginPath();g.moveTo(w*.51,h*.88);g.quadraticCurveTo(w*.78,h*.72,w*.53,h*.42);g.stroke();g.beginPath();g.ellipse(w*.53,h*.42,w*.15,h*.12,-.1,0,Math.PI*2);g.stroke();
    text(g,'MAGIC LASSO',w*.5,h*.91,h*.085,'#fff6d8',c.ink);
   }else if(c.id==='word-matching'){
    for(let i=0;i<3;i++){const y=h*(.27+i*.20);pill(g,w*.09,y,w*.32,h*.15,h*.03,'#d7edff');pill(g,w*.59,y,w*.32,h*.15,h*.03,'#fff1be');text(g,['apple','star','snow'][i],w*.25,y+h*.075,h*.10,c.ink);text(g,['사과','별','눈'][i],w*.75,y+h*.075,h*.10,c.ink);g.strokeStyle='#9deaff';g.lineWidth=h*.012;g.beginPath();g.moveTo(w*.41,y+h*.075);g.lineTo(w*.59,y+h*.075);g.stroke();}
    text(g,'COMING SOON',w*.5,h*.92,h*.07,'#fff5ce',c.ink);
   }else{
    // Attract-mode illustration only; the actual gameplay layout will be designed separately.
    pill(g,w*.12,h*.25,w*.76,h*.15,h*.035,'#ffeac3');text(g,'나는 음악을 좋아한다.',w*.5,h*.325,h*.087,c.ink,w*.71);
    for(let i=0;i<3;i++){const x=w*(.16+i*.24),y=h*(.46+(i===1?-.025:0));pill(g,x,y,w*.20,h*.16,h*.035,'#fff0c8');text(g,['music','I','love'][i],x+w*.10,y+h*.08,h*.09,c.ink);}
    const x=w*.5,y=h*.74,r=h*.17;g.shadowColor='#f0a0ff';g.shadowBlur=15;g.fillStyle='#562373';g.strokeStyle='#ffdf92';g.lineWidth=h*.012;g.beginPath();g.ellipse(x,y,r*1.25,r*.78,0,0,Math.PI*2);g.fill();g.stroke();g.fillStyle='#e9a9ff';g.beginPath();g.ellipse(x,y-r*.65,r*1.28,r*.25,0,0,Math.PI*2);g.fill();g.stroke();g.shadowBlur=0;star(g,x,y,r*.43,'#ffdd86');
    text(g,'COMING SOON',w*.5,h*.94,h*.071,'#fff5ce',c.ink);
   }
  });
  frame(display,2.80,1.57,0,0,.283,goldColor,.87);frame(display,2.48,1.30,0,0,.289,neonColor,.66);
  const bulbs=[];for(const side of [-1,1])for(let i=0;i<5;i++)bulbs.push([side*1.31,-.52+i*.26,.153,.036,.036,.027]);batch(display,sphere,warm,bulbs);
  const deck=group(p,0,1.58,.71,.26);const slab=plate(deck,gold,0,0,0,2.92,.91,.24,.18);slab.rotation.x=-Math.PI/2;const inset=plate(deck,violet,0,.132,0,2.71,.76,.08,.13);inset.rotation.x=-Math.PI/2;
  const deckNeon=frame(deck,2.91,.90,0,.181,0,neonColor,.85);deckNeon.rotation.x=-Math.PI/2;
  const letters=[];['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].forEach((row,j)=>[...row].forEach((ch,i)=>letters.push({ch,x:(i-(row.length-1)/2)*.193,z:-.235+j*.175})));
  const kg=rounded(.168,.143,.082,.032);kg.rotateX(-Math.PI/2);const keys=batch(deck,kg,key,letters.map(v=>[v.x,.205,v.z,1,1,1]));
  const palette=[0xffc1df,0xffe5a2,0xb4eaff,0xd8c5ff];letters.forEach((v,i)=>keys.setColorAt(i,new T.Color(palette[Math.floor(i/4)%4])));keys.instanceColor.needsUpdate=true;
  const legends=artwork(deck,2.24,.82,0,.25,0,(g,w,h)=>{for(const a of letters)text(g,a.ch,w*(a.x/2.24+.5),h*(a.z/.82+.5),h*.13,'#3b294f');},768);legends.rotation.x=-Math.PI/2;
  const space=plate(deck,accent,0,.202,.32,.88,.105,.082,.04);space.rotation.x=-Math.PI/2;
  const spaceText=artwork(deck,.80,.09,0,.247,.32,(g,w,h)=>text(g,'SPACE',w/2,h/2,h*.77,c.ink),256);spaceText.rotation.x=-Math.PI/2;
  for(const x of [-1.15,1.15]){const ring=add(deck,cylinder,gold,x,.169,.16);ring.scale.set(.128,.09,.128);const cap=add(deck,cylinder,glow,x,.226,.16);cap.scale.set(.095,.06,.095);}
  const crown=group(p,0,3.40,.41);plate(crown,gold,0,0,0,2.91,.77,.28,.29);plate(crown,violet,0,0,.16,2.70,.62,.11,.23);
  artwork(crown,2.52,.55,0,0,.219,(g,w,h)=>{gradient(g,w,h,c.ink,'#80508c');if(alchemy){text(g,'WORD',w*.5,h*.18,h*.26,'#f4ccff',c.ink);text(g,'ALCHEMIST',w*.5,h*.51,h*.35,'#ffd47a',c.ink,w*.92);text(g,c.sub,w*.5,h*.83,h*.19,'#fff1d9',c.ink,w*.83);}else{text(g,c.title,w*.5,h*.44,h*.40,'#fff4d2',c.ink,w*.90);text(g,c.sub,w*.5,h*.79,h*.18,c.light,c.ink,w*.83);}},1024);
  frame(crown,2.91,.76,0,0,.238,goldColor,.96);frame(crown,2.70,.64,0,0,.245,neonColor,.81);
  const dots=[];for(let i=0;i<11;i++)dots.push([-1.25+i*.25,.326,.18,.036,.036,.03]);for(const side of [-1,1])dots.push([side*1.38,0,.16,.044,.044,.035]);batch(crown,sphere,warm,dots);
  if(alchemy){
   // All sculpted alchemy decorations stay within the existing cabinet envelope.
   const gemGeo=new T.OctahedronGeometry(1,0),tubeGold=gold;
   const gemMat=new T.MeshStandardMaterial({color:0xd3a2ff,emissive:0x9c40e4,emissiveIntensity:.7,roughness:.21,flatShading:true});
   const orb=(m,x,y,z,sx,sy,sz)=>{const a=add(p,sphere,m,x,y,z);a.scale.set(sx,sy,sz);return a;};
   const rod=(m,x,y,z,r,length)=>{const a=add(p,cylinder,m,x,y,z);a.scale.set(r,length,r);return a;};
   const ring=(m,x,y,z,r,t)=>add(p,new T.TorusGeometry(r,t,compact?6:8,compact?16:24),m,x,y,z);
   const pot=orb(violet,0,3.91,.43,.31,.22,.20);
   const rim=ring(gold,0,4.055,.43,.245,.032);rim.rotation.x=Math.PI/2;
   const brew=orb(liquidB,0,4.054,.43,.224,.035,.15);
   for(const side of [-1,1]){
    const fluid=side<0?liquidA:liquidB,x=side*1.02;
    orb(fluid,x,3.91,.43,.175,.19,.135);rod(gold,x,4.075,.43,.09,.10);rod(fluid,x,4.055,.43,.066,.12);
    const connector=add(p,new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(x,4.11,.43),new T.Vector3(side*.78,4.13,.43),new T.Vector3(side*.62,3.95,.43)]),compact?8:14,.033,compact?6:8,false),tubeGold);
    // Visible potion cartridges on the upper side shoulders.
    for(const offset of [-.105,.105]){const tx=side*(1.18+offset),z=.62;rod(fluid,tx,3.10,z,.075,.39);for(const y of [2.88,3.32])rod(gold,tx,y,z,.098,.065);}
    for(const [dx,dy,sz] of [[0,.42,.18],[.17,.34,.12]]){const g=add(p,gemGeo,gemMat,side*(1.07+dx),dy,.80);g.scale.set(sz*.55,sz*1.5,sz*.55);g.rotation.z=side*.14;}
    const handle=ring(gold,side*.29,3.93,.47,.082,.025);
   }
   const crystal=add(deck,gemGeo,gemMat,1.15,.36,.16);crystal.scale.set(.12,.20,.12);
   const halo=neonPanel(p,.60,.42,0,4.0,.66,{color:new T.Color(0xdc82ff),opacity:.45},'floor');animated.push({mat:halo.material,opacity:.45});
   artwork(p,.32,.23,0,3.89,.644,(g,w,h)=>star(g,w/2,h/2,h*.4,'#ffdc85'),256);
  }else{
   const topper=plate(p,gold,0,3.94,.38,.56,.43,.18,.18);plate(p,body,0,3.94,.49,.46,.33,.08,.13);artwork(p,.40,.30,0,3.94,.535,(g,w,h)=>text(g,c.icon,w/2,h/2,h*.77,'#ffe4a3',c.ink),256);
  }
  // Low-cost animated rainbow equalizer, on the beat cabinet's lower plinth.
  const beatBars=c.id==='abc'?batch(p,new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),Array.from({length:12},(_,i)=>[(i-5.5)*.137,.40,.80,.082,.08,.025])):null;
  if(beatBars){const rgb=[0xff6cda,0xffad60,0xffe080,0x77e6ff,0xb78aff];for(let i=0;i<12;i++)beatBars.setColorAt(i,new T.Color(rgb[i%rgb.length]));beatBars.instanceColor.needsUpdate=true;beatBars.frustumCulled=false;}
  const phase=designs.indexOf(original)*1.39;
  neonUpdates.push(time=>{
   const pulse=.86+.14*Math.sin(time*2.1+phase);
   for(const x of animated)x.mat.opacity=x.opacity*pulse;
   if(beatBars){for(let i=0;i<12;i++){const amp=.045+.09*(.5+.5*Math.sin(time*6.8+i*.87))*(.65+.35*Math.sin(time*2.4-i*.25));dummy.position.set((i-5.5)*.137,.355+amp/2,.82);dummy.rotation.set(0,0,0);dummy.scale.set(.082,amp,.025);dummy.updateMatrix();beatBars.setMatrixAt(i,dummy.matrix);}beatBars.instanceMatrix.needsUpdate=true;}
  });
  }
  const bound=boundsFor(c),target=add(p,new T.BoxGeometry(3.15,4.18,2.01),new T.MeshBasicMaterial({visible:false}),0,2.09,.225);
  const side=c.heading<0?-1:1,front={x:c.x+side*4.30,z:c.z,heading:-c.heading},label={x:c.x+side*.65*GROWTH,y:bound.max[1]+.18,z:c.z};
  const obs=[-1.08,0,1.08].map(d=>({x:c.x+side*.22*GROWTH,z:c.z+d*GROWTH,r:1.42*GROWTH,h:bound.max[1],cameraSpheres:[.7,1.8,3,4.1].map(y=>({x:c.x,y:y*GROWTH,z:c.z+d*GROWTH,r:1.0*GROWTH}))}));
  const result={kind:c.id==='word-catch'?'catch':c.id,root:p,target,bounds:bound,label,front,obstacles:obs,keyCount:alchemy||c.id==='word-matching'?0:26,cameraLimit:(o,dx,dy,dz,w)=>arcadeCameraLimit(o,dx,dy,dz,w,bound)};cabinetResults.push(result);bounds.push(bound);obstacles.push(...obs);
 }
 root.updateMatrixWorld(true);
 update(0);
 return {root,arcade:cabinetResults.find(c=>c.kind==='abc'),catchArcade:cabinetResults.find(c=>c.kind==='catch'),bounds,obstacles,cabinetResults,update};
}
