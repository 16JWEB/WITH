// Reference Pikachu outfit, fitted over the original Usagi face and animation rig.
// Administrator inventory only. No extra textures, render targets or collision changes.
const states=new WeakMap(),anchors=new WeakMap();
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const GOLD=0xffd900,INK=0x211b19,RED=0xe83825,BROWN=0x874319;
function mesh(T,parent,g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=false;o.receiveShadow=false;parent.add(o);return o;}
function geo(T,p,idx,colors){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}
// Stage 4: local, single-pass satin/mochi shading. No extra light, texture or render target.
const pikachuLight={value:0};
export function setPikachuLighting(ambient,key){
 const a=Number.isFinite(ambient)?ambient:2.1,k=Number.isFinite(key)?key:2.4;
 pikachuLight.value=clamp(((2.1-a)*.55+(2.4-k)*.45)/.96);
}
function fabric(T,color,extra={}){
 const material=new T.MeshStandardMaterial({color,roughness:.86,metalness:0,emissive:0x000000,emissiveIntensity:0,...extra});
 material.onBeforeCompile=shader=>{
  const marker='#include <opaque_fragment>';
  if(!shader.fragmentShader.includes(marker))return;
  shader.uniforms.withPikaNight=pikachuLight;
  shader.fragmentShader='uniform float withPikaNight;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace(marker,`
   // Linear RGB mask isolates the golden fabric, including vertex-colored ears/tail.
   // Red cheeks, dark tips, brown stripes and painted eyes keep their authored colors.
   vec3 pikaBase = max(diffuseColor.rgb, vec3(0.0));
   float pikaMask = smoothstep(0.48, 0.78, pikaBase.r)
     * smoothstep(0.30, 0.52, pikaBase.g)
     * (1.0 - smoothstep(0.06, 0.18, pikaBase.b));
   float pikaFacing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
   float pikaRim = (1.0-pikaFacing)*(1.0-pikaFacing);
   vec3 pikaLuma = vec3(0.2126,0.7152,0.0722);
   float pikaLightRatio = dot(max(outgoingLight,vec3(0.0)),pikaLuma)
       / max(0.12,dot(pikaBase,pikaLuma));
   // Retain real PBR light/shadow variation, but compress harsh lighting extremes.
   float pikaSoft = clamp(pikaLightRatio, 0.0, 1.8);
   float pikaForm = 0.28 + 0.61*pikaSoft + 0.19*withPikaNight;
   vec3 pikaNeutral = pikaBase * pikaForm;
   // A warm, broad, subtle edge bounce, not a glowing outline.
   pikaNeutral += pikaBase * vec3(1.0,0.91,0.48) * pikaRim * (0.055+0.035*withPikaNight);
   outgoingLight = mix(outgoingLight, pikaNeutral, pikaMask*(0.64+0.20*withPikaNight));
   `+marker);
 };
 material.customProgramCacheKey=()=> 'with-pikachu-mochi-satin-v4';
 return material;
}
function ringSurface(T,point,rows,seg,color){
 const p=[],idx=[],rgb=color?[]:null;
 function add(q,a){p.push(...point(q,a));if(color)rgb.push(...color(q));}
 add(0,0);
 for(let i=1;i<rows;i++){const q=.5-.5*Math.cos(Math.PI*i/rows);for(let j=0;j<seg;j++)add(q,2*Math.PI*j/seg);}
 const top=p.length/3;add(1,0);
 for(let j=0;j<seg;j++)idx.push(0,1+(j+1)%seg,1+j);
 for(let i=0;i<rows-2;i++)for(let j=0;j<seg;j++){const a=1+i*seg+j,b=1+i*seg+(j+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c);}
 const last=1+(rows-2)*seg;for(let j=0;j<seg;j++)idx.push(last+j,last+(j+1)%seg,top);
 return geo(T,p,idx,rgb);
}
// Stage 2: softly tapered, rounded ear with an integrated black tip and buried root.
function earGeometry(T,side,compact){
 const yellow=new T.Color(GOLD),black=new T.Color(0x18191a);
 const point=(q,a)=>{
  if(q===0)return [0,-.11,0];
  if(q===1)return [side*.15,1.03,-.045];
  const cap=Math.sqrt(Math.max(0,1-Math.pow(2*q-1,2)));
  const width=.205*cap*(1-.40*q),depth=.142*cap*(1-.35*q);
  const lean=side*(.035*q+.115*q*q);
  return [lean+width*Math.sin(a),-.11+1.14*q,depth*Math.cos(a)-.045*q*q];
 };
 return ringSurface(T,point,compact?30:46,compact?22:32,q=>{
  const c=yellow.clone().lerp(black,smooth((q-.72)/.022));
  return [c.r,c.g,c.b];
 });
}
// Stage 3: broad lightning tip, two clear steps, soft bevel and brown root.
function tailGeometry(T,compact){
 const pts=[[-.075,-.075],[.20,-.075],[.22,.16],[.46,.16],[.46,.38],[.76,.38],[.76,.68],[1.65,.50],[1.38,.12],[1.03,.20],[1.03,-.015],[.69,-.015],[.69,-.20],[.17,-.20]];
 const shape=new T.Shape(),r=.018;
 for(let i=0;i<pts.length;i++){
  const p=pts[i],prev=pts[(i+pts.length-1)%pts.length],next=pts[(i+1)%pts.length];
  const toward=v=>{const d=Math.hypot(v[0]-p[0],v[1]-p[1]),t=Math.min(.24,r/d);return [p[0]+(v[0]-p[0])*t,p[1]+(v[1]-p[1])*t];};
  const a=toward(prev),b=toward(next);if(i===0)shape.moveTo(...a);else shape.lineTo(...a);shape.quadraticCurveTo(...p,...b);
 }
 shape.closePath();
 const g=new T.ExtrudeGeometry(shape,{depth:.10,steps:1,bevelEnabled:true,bevelSize:.022,bevelThickness:.022,bevelSegments:compact?2:3,curveSegments:compact?3:5});g.translate(0,0,-.05);
 const p=g.getAttribute('position'),rgb=[],brown=new T.Color(BROWN),yellow=new T.Color(GOLD);
 for(let i=0;i<p.count;i++){const boundary=.235+.045*Math.sin((p.getY(i)+.12)*14),c=brown.clone().lerp(yellow,smooth((p.getX(i)-boundary)/.025));rgb.push(c.r,c.g,c.b);}
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return g;
}
// Original skin weights, bone lengths and vertical foot contact are unchanged.
const limbFits=new WeakMap();
function fittedLimb(source,arm){
 let cache=limbFits.get(source);if(!cache){cache={};limbFits.set(source,cache);}
 const key=arm?'arm':'leg';if(cache[key])return cache[key];
 const g=source.clone(),p=g.getAttribute('position'),length=arm?.50:.43;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=clamp(-y/length);
  const sleeve=smooth(q/.24)*(1-smooth((q-.69)/.25)),paw=smooth((q-.48)/.27)*(1-smooth((q-.94)/.06));
  const toe=arm?0:.036*smooth((q-.58)/.42);
  const sx=arm?1+.14*sleeve+.10*paw:1+.08*sleeve+.27*paw,sz=arm?1+.19*sleeve+.12*paw:1+.10*sleeve+.24*paw;
  p.setXYZ(i,x*sx,y,toe+(z-toe)*sz+(arm?.014:.047)*paw);
 }
 p.needsUpdate=true;g.computeVertexNormals();
 const n=g.getAttribute('normal'),rows=32,segs=24,stride=25;
 if(p.count===2+(rows-1)*stride){for(let i=0;i<rows-1;i++){const a=1+i*stride,b=a+segs,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(a,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}n.needsUpdate=true;}
 g.computeBoundingBox();g.computeBoundingSphere();cache[key]=g;return g;
}
function setLimbGeometry(p,g){if(p.geometry===g)return;p.geometry=g;p.boundingBox=null;p.boundingSphere=null;}
// Pose-dependent shoulder clearance: retain original bone rotations and leg contact.
function fitLimb(entry,on){
 const p=entry.p,root=entry.root;
 if(on){
  const shapeChanged=p.geometry!==entry.fitted;
  if(shapeChanged){entry.originalGeometry=p.geometry;entry.fitted=fittedLimb(p.geometry,entry.arm);setLimbGeometry(p,entry.fitted);}
  if(entry.arm&&root){
   const x=root.position.x,z=root.position.z,side=x<0?-1:1;
   if(shapeChanged||entry.appliedX===undefined||Math.abs(x-entry.appliedX)>1e-6)entry.originalX=x;
   if(entry.appliedZ===undefined||Math.abs(z-entry.appliedZ)>1e-6)entry.originalZ=z;
   const spread=side*(entry.shoulder?.rotation.z||0),pitch=entry.shoulder?.rotation.x||0;
   const tucked=1-smooth((spread+.12)/.65);
   const inward=.045*tucked;
   const forward=.055*tucked*smooth((.30-pitch)/.75);
   entry.appliedX=entry.originalX+side*(.065+inward);entry.appliedZ=entry.originalZ+forward;
   root.position.x=entry.appliedX;root.position.z=entry.appliedZ;
  }
 }else{
  if(entry.fitted&&p.geometry===entry.fitted)setLimbGeometry(p,entry.originalGeometry);
  if(entry.arm&&root){
   if(entry.appliedX!==undefined&&Math.abs(root.position.x-entry.appliedX)<1e-6)root.position.x=entry.originalX;
   if(entry.appliedZ!==undefined&&Math.abs(root.position.z-entry.appliedZ)<1e-6)root.position.z=entry.originalZ;
  }
  entry.fitted=null;entry.appliedX=entry.appliedZ=undefined;
 }
}
// Lightweight damped motion, no mesh rebuilds or per-frame allocations.
const motionStates=new WeakMap();
function motionState(suit){
 let m=motionStates.get(suit);if(!m){m={tail:suit.getObjectByName('Pikachu lightning tail'),yaw:null,phase:0,sway:0,lift:0};motionStates.set(suit,m);}return m;
}
export function stepPikachuMotion(suit,dt,speed,yaw,vertical,dash,spin,landing,calm=false){
 if(!suit?.visible)return;
 const m=motionState(suit);if(!m.tail)return;
 dt=Math.max(0,Math.min(.04,Number.isFinite(dt)?dt:0));
 const heading=Number.isFinite(yaw)?yaw:0;
 const turn=m.yaw===null||dt<=0?0:Math.atan2(Math.sin(heading-m.yaw),Math.cos(heading-m.yaw))/Math.max(dt,.008);
 m.yaw=heading;
 const run=calm?0:clamp(Number.isFinite(speed)?speed:0),v=Number.isFinite(vertical)?vertical:0;
 const k=1-Math.exp(-dt*10);
 const targetSway=calm?0:Math.max(-.12,Math.min(.12,-turn*.018))*(spin?.7:1);
 const targetLift=calm?0:Math.max(-.08,Math.min(.10,-v*.013+(dash?.035:0)-(landing?.055:0)));
 m.sway+=(targetSway-m.sway)*k;m.lift+=(targetLift-m.lift)*k;
 m.phase=(m.phase+dt*(3+6*run))%(Math.PI*2);
 const swing=Math.sin(m.phase)*(.012+.033*run),bounce=Math.cos(m.phase*2)*.022*run;
 // The positive Y angle bends the broad tip rearward, never into the torso.
 m.tail.rotation.set(-.13+m.lift+bounce,Math.max(.19,Math.min(.48,.33+m.sway+swing)),.12+m.lift*.45+swing*.55);
}
export function resetPikachuMotion(suit){
 if(!suit)return;const m=motionState(suit);m.yaw=null;m.phase=m.sway=m.lift=0;m.tail?.rotation.set(-.13,.33,.12);
}
export function createPikachuSuit(T,sample,compact=false){
 const root=new T.Group();root.name='Usagi wearing reference Pikachu costume';
 const yellow=fabric(T,GOLD,{side:T.DoubleSide}),black=fabric(T,INK,{roughness:.43,side:T.DoubleSide}),red=fabric(T,RED,{side:T.DoubleSide}),white=fabric(T,0xfffdf4,{roughness:.45,side:T.DoubleSide}),brown=fabric(T,BROWN,{side:T.DoubleSide});
 const vertexMat=fabric(T,0xffffff,{vertexColors:true,roughness:.86});
 // Stage 1: independent rounded torso and fitted hood, not an enlarged Usagi body.
 // Keep the original face as an exact UV-mapped surface inside a real fabric opening.
 const low=.20,high=2.12,faceLow=.105,center=1.40,ry=.43,rx=.90,seg=compact?48:72,rows=compact?60:88;
 const bottom=center-ry,top=center+ry;
 const ease=(y,a,b)=>smooth((y-a)/(b-a));
 const cut=y=>{
  if(y<=bottom||y>=top)return 0;
  const w=rx*Math.sqrt(Math.max(0,1-((y-center)/ry)**2));
  return Math.asin(Math.min(.94,w/Math.max(.001,sample(y,Math.PI/2)[0])));
 };
 const outer=(y,a)=>{
  const v=sample(y,a),sin=Math.sin(a),cos=Math.cos(a);
  const q=clamp((y-low)/.87),cap=Math.sqrt(Math.max(0,1-Math.pow(2*q-1,2)));
  const bodyX=.635*cap*(1-.06*q),bodyZ=.59*cap;
  const join=ease(y,.68,1.055);
  const pad=.048*(1-ease(y,2.045,high));
  let x=bodyX*sin*(1-join)+(v[0]+pad*sin)*join;
  let z=bodyZ*cos*(1-join)+(v[2]+pad*cos)*join;
  // Lift only the crown. The original opening, lining and torso remain unchanged.
  const crown=.20*ease(y,top,high);
  if(y>top){
   const blend=ease(y,top,1.885);
   const q=clamp((y-1.85)/(high-1.85));
   const crownWidth=.82*Math.sqrt(Math.max(0,1-q*q));
   const nativeWidth=sample(y,Math.PI/2)[0]+pad;
   x+=Math.max(0,crownWidth-nativeWidth)*sin*blend;
   // Broad upright forehead: keep the front depth nearly constant over the face.
   const t=clamp((y-1.895)/(high-1.895));
   const crownDepth=.79*Math.sqrt(Math.max(0,1-t*t*t*t));
   const nativeDepth=sample(y,0)[2]+pad;
   z+=Math.max(0,crownDepth-nativeDepth)*Math.pow(Math.max(0,cos),1.35)*blend;
  }
  return [x,y+crown,z];
 };
 const heights=Array.from({length:rows-1},(_,i)=>low+(high-low)*(.5-.5*Math.cos(Math.PI*(i+1)/rows))).concat([bottom,top]).sort((x,y)=>x-y).filter((v,i,z)=>i===0||v-z[i-1]>1e-6);
 const pos=[],idx=[],rings=[];
 pos.push(0,low,0);
 for(const y of heights){const c=cut(y),at=pos.length/3;rings.push({at,closed:c===0});for(let j=0;j<=seg;j++)pos.push(...outer(y,c+(2*Math.PI-2*c)*j/seg));}
 const end=pos.length/3;pos.push(0,high+.20,0);
 for(let j=0;j<seg;j++)idx.push(0,rings[0].at+j+1,rings[0].at+j);
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const a=rings[i].at+j,b=a+1,c=rings[i+1].at+j,d=c+1;idx.push(a,b,c,b,d,c);}
 for(let j=0;j<seg;j++)idx.push(rings.at(-1).at+j,rings.at(-1).at+j+1,end);
 const shell=geo(T,pos,idx),normal=shell.getAttribute('normal');
 for(const r of rings)if(r.closed){const a=r.at,b=a+seg,x=normal.getX(a)+normal.getX(b),y=normal.getY(a)+normal.getY(b),z=normal.getZ(a)+normal.getZ(b),l=Math.hypot(x,y,z)||1;normal.setXYZ(a,x/l,y/l,z/l);normal.setXYZ(b,x/l,y/l,z/l);}
 normal.needsUpdate=true;
 mesh(T,root,shell,yellow,'Stage 1 rounded torso and fitted hood');
 function tube(points,r,mat,name,closed=false){return mesh(T,root,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed,'centripetal'),compact?44:72,r,compact?6:9,closed),mat,name);}
 // The face insert uses the same analytic positions and UV mapping as the original body.
 const fp=[],fu=[],fi=[],faceRows=compact?32:48,faceSeg=compact?40:64;
 function addFace(y,a){fp.push(...sample(y,a));fu.push(.5+a/(2*Math.PI),(y-faceLow)/(high-faceLow));}
 addFace(bottom,0);
 for(let i=1;i<faceRows;i++){const y=bottom+(top-bottom)*(.5-.5*Math.cos(Math.PI*i/faceRows)),c=cut(y);for(let j=0;j<=faceSeg;j++)addFace(y,-c+2*c*j/faceSeg);}
 const last=fp.length/3;addFace(top,0);const stride=faceSeg+1;
 for(let j=0;j<faceSeg;j++)fi.push(0,1+j+1,1+j);
 for(let i=0;i<faceRows-2;i++)for(let j=0;j<faceSeg;j++){const a=1+i*stride+j,b=a+1;fi.push(a,b,a+stride,b,b+stride,a+stride);}
 for(let j=0;j<faceSeg;j++){const a=1+(faceRows-2)*stride+j;fi.push(a,a+1,last);}
 const fg=geo(T,fp,fi);fg.setAttribute('uv',new T.Float32BufferAttribute(fu,2));
 mesh(T,root,fg,new T.MeshStandardMaterial({color:0xfff6df,roughness:.8}),'Original Usagi face insert');
 // Real inner fabric thickness joins both surfaces without exposing the hidden body.
 const rp=[],ri=[],rim=[];
 for(let i=0;i<=seg;i++){const a=2*Math.PI*i/seg,y=center+ry*Math.cos(a),c=Math.sign(Math.sin(a))*cut(y),o=outer(y,c),v=sample(y,c);rp.push(...o,...v);if(i<seg)rim.push(o);}
 for(let i=0;i<seg;i++){const a=2*i;ri.push(a,a+1,a+2,a+1,a+3,a+2);}
 mesh(T,root,geo(T,rp,ri),yellow,'Soft inner hood lining');
 tube(rim,.014,yellow,'Fine fitted opening edge',true);
 // Surface-normal projection keeps facial artwork attached even in profile.
 function point(x,y,lift=.012,back=false){
  const w=Math.max(.001,outer(y,Math.PI/2)[0]),a=Math.asin(Math.max(-.985,Math.min(.985,x/w)));
  const angle=back?Math.PI-a:a,v=outer(y,angle);
  const e=.0005,pa=outer(y,angle+e),ma=outer(y,angle-e),py=outer(y+e,angle),my=outer(y-e,angle);
  const u=pa.map((n,i)=>n-ma[i]),d=py.map((n,i)=>n-my[i]);
  const n=[u[1]*d[2]-u[2]*d[1],u[2]*d[0]-u[0]*d[2],u[0]*d[1]-u[1]*d[0]],l=Math.hypot(...n)||1;
  return v.map((n0,i)=>n0+lift*n[i]/l);
 }
 function patch(mat,name,x,y,rx,ry,back=false,lift=.012,dome=.003){
  const p=[],ix=[],n=compact?24:36,k=compact?5:8;
  p.push(...point(x,y,lift+dome,back));
  for(let i=1;i<=k;i++)for(let j=0;j<n;j++){const q=i/k,a=2*Math.PI*j/n;p.push(...point(x+rx*q*Math.cos(a),y+ry*q*Math.sin(a),lift+dome*(1-q*q),back));}
  for(let j=0;j<n;j++)ix.push(0,1+j,1+(j+1)%n);
  for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){const a=1+i*n+j,b=1+i*n+(j+1)%n,c=a+n,d=b+n;ix.push(a,c,b,b,c,d);}
  if(back)for(let i=0;i<ix.length;i+=3){const b=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=b;}
  return mesh(T,root,geo(T,p,ix),mat,name);
 }
 // Reference: round upright black eyes, small nose, W smile and red cheek disks.
 for(const side of [-1,1]){
  patch(black,'Pikachu hood glossy eye',side*.275,1.985,.085,.046,false,.010,.012);
  patch(white,'Pikachu hood eye highlight',side*.275-.022,2.002,.026,.016,false,.024,.002);
  patch(white,'Pikachu hood secondary eye highlight',side*.275+.026,1.966,.010,.006,false,.023,.001);
  patch(red,'Pikachu hood red cheek',side*.49,1.915,.102,.044,false,.011,.007);
  const ear=new T.Group();ear.name='Pikachu ear anchor '+(side<0?0:1);root.add(ear);
  mesh(T,ear,earGeometry(T,side,compact),vertexMat,'Sculpted tapered black-tip ear');
 }
 patch(black,'Pikachu hood tiny nose',0,1.956,.028,.011,false,.012,.004);
 const smile=[];for(let i=0;i<=40;i++){const x=-.135+.27*i/40,y=1.912-.021*Math.sin(Math.PI*Math.abs(x)/.135);smile.push(point(x,y,.019));}
 tube(smile,.010,black,'Pikachu hood W smile');
 // Two horizontal tapered markings that hug the back.
 function stripe(y,width,height,bend){
  const p=[],ix=[],columns=compact?24:40,rows=compact?6:10;
  for(let i=0;i<=columns;i++){const u=-1+2*i/columns,x=width*u,half=height*Math.sqrt(Math.max(.001,1-Math.pow(Math.abs(u),6)));
   for(let j=0;j<=rows;j++)p.push(...point(x,y+bend*u*u+half*(-1+2*j/rows),.009,true));}
  for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){const a=i*(rows+1)+j,b=a+rows+1;ix.push(a,a+1,b,b,a+1,b+1);}
  return mesh(T,root,geo(T,p,ix),brown,'Fitted brown back stripe');
 }
 stripe(.73,.43,.054,.018);stripe(.49,.40,.062,.026);
 const tail=new T.Group();tail.name='Pikachu lightning tail';tail.position.set(.13,.56,outer(.56,Math.PI)[2]+.035);tail.rotation.set(-.13,.33,.12);root.add(tail);
 mesh(T,tail,tailGeometry(T,compact),vertexMat,'Reference broad lightning tail with brown root');
 return root;
}
function getState(T,model){
 let state=states.get(model);if(state)return state;
 const parts=['L arm skin','R arm skin','L leg skin','R leg skin'].map(n=>model.getObjectByName(n)).filter(Boolean);
 const body=model.getObjectByName('Sculpted seamless head and body'),tail=model.getObjectByName('Tail');
 state={parts:parts.map(p=>({p,material:p.material,visible:p.visible,arm:p.name.includes('arm'),root:p.parent,shoulder:p.name.includes('arm')?p.getObjectByName('Shoulder'):null,originalGeometry:p.geometry,fitted:null})),body,bodyVisible:body?.visible,tail,tailVisible:tail?.visible,ears:['Ear L','Ear R'].map(n=>model.getObjectByName(n)),wear:null,active:false};
 states.set(model,state);return state;
}
export function syncPikachuSuit(T,model,suit,on){
 const state=getState(T,model);on=!!(on&&suit);
 if(state.active!==on){
  if(on&&!state.wear)state.wear=fabric(T,GOLD);
  for(const entry of state.parts){entry.p.material=on?state.wear:entry.material;if(!on)fitLimb(entry,false);}
  if(state.body)state.body.visible=on?false:state.bodyVisible;
  if(state.tail)state.tail.visible=on?false:state.tailVisible;
  for(const ear of state.ears)if(ear)ear.visible=!on;
  state.active=on;
 }
 if(!on)return;
 for(const entry of state.parts)fitLimb(entry,true);
 let parts=anchors.get(suit);
 if(!parts){parts={face:suit.getObjectByName('Original Usagi face insert'),ears:[0,1].map(i=>suit.getObjectByName('Pikachu ear anchor '+i))};anchors.set(suit,parts);}
 const face=parts.face,source=state.body?.material;
 if(face&&source){
  const mat=face.material;
  if(!mat.userData.pikachuFace){
   mat.copy(source);
   // Material.copy does not copy custom shader callbacks in Three.js.
   mat.onBeforeCompile=source.onBeforeCompile.bind(source);
   mat.customProgramCacheKey=source.customProgramCacheKey.bind(source);
   mat.userData={...mat.userData,pikachuFace:true};mat.needsUpdate=true;
  }
  if(mat.map!==source.map||mat.roughnessMap!==source.roughnessMap){const changed=!!mat.map!==!!source.map||!!mat.roughnessMap!==!!source.roughnessMap;mat.map=source.map;mat.roughnessMap=source.roughnessMap;if(changed)mat.needsUpdate=true;}
 }
 const covers=parts.ears;
 for(let i=0;i<2;i++){const a=state.ears[i]?.parent,c=covers[i],side=i===0?-1:1;if(!a||!c)continue;
  c.position.copy(a.position);c.position.x+=side*.105;c.position.y+=.065;c.position.z+=.015;
  c.quaternion.copy(a.quaternion);c.rotateZ(-side*.19);c.scale.copy(a.scale);
 }
}
