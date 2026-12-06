// Reference Pikachu outfit, fitted over the original Usagi face and animation rig.
// Administrator inventory only. No extra textures, render targets or collision changes.
const states=new WeakMap(),anchors=new WeakMap();
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const GOLD=0xffd51a,INK=0x211b19,RED=0xe83825,BROWN=0x874319;
function mesh(T,parent,g,m,name){const o=new T.Mesh(g,m);o.name=name;o.castShadow=false;o.receiveShadow=false;parent.add(o);return o;}
function geo(T,p,idx,colors){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}
function fabric(T,color,extra={}){return new T.MeshStandardMaterial({color,roughness:.72,metalness:0,emissive:color,emissiveIntensity:.17,...extra});}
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
function tailGeometry(T,compact){
 // Broad, flat lightning silhouette, narrow brown root, crisp corners with a tiny soft bevel.
 const pts=[[-.06,-.055],[.20,-.055],[.45,.18],[.29,.34],[.67,.57],[.56,.77],[1.37,.95],[1.42,.40],[.93,.32],[1.01,.14],[.65,-.015],[.69,-.16],[.16,-.20]];
 const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:.085,steps:1,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:compact?1:2,curveSegments:2});g.translate(0,0,-.0425);
 const p=g.getAttribute('position'),rgb=[],a=new T.Color(BROWN),b=new T.Color(GOLD);
 for(let i=0;i<p.count;i++){const c=a.clone().lerp(b,smooth((p.getX(i)-.29)/.035));rgb.push(c.r,c.g,c.b);}
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));return g;
}
export function createPikachuSuit(T,sample,compact=false){
 const root=new T.Group();root.name='Usagi wearing reference Pikachu costume';
 const yellow=fabric(T,GOLD,{side:T.DoubleSide}),black=fabric(T,INK,{roughness:.32,side:T.DoubleSide}),red=fabric(T,RED,{side:T.DoubleSide}),white=fabric(T,0xfffdf4,{roughness:.45,side:T.DoubleSide}),brown=fabric(T,BROWN,{side:T.DoubleSide});
 const vertexMat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.72,metalness:0,emissive:0x403000,emissiveIntensity:.10});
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
 // All-yellow round belly; no cream panel, zipper or separate collar.
 for(const [y,w] of [[.78,.38],[.55,.42]])patch(brown,'Brown back stripe',0,y,w,.076,true,.014);
 const tail=new T.Group();tail.name='Pikachu lightning tail';
 tail.position.set(.16,.57,outer(.57,Math.PI)[2]+.045);tail.rotation.set(-.10,-.21,-.13);root.add(tail);
 mesh(T,tail,tailGeometry(T,compact),vertexMat,'Wide yellow lightning with brown base');
 return root;
}
function getState(T,model){
 let state=states.get(model);if(state)return state;
 const parts=['L arm skin','R arm skin','L leg skin','R leg skin'].map(n=>model.getObjectByName(n)).filter(Boolean);
 const body=model.getObjectByName('Sculpted seamless head and body'),tail=model.getObjectByName('Tail');
 state={parts:parts.map(p=>({p,material:p.material,visible:p.visible})),body,bodyVisible:body?.visible,tail,tailVisible:tail?.visible,ears:['Ear L','Ear R'].map(n=>model.getObjectByName(n)),wear:null,active:false};
 states.set(model,state);return state;
}
export function syncPikachuSuit(T,model,suit,on){
 const state=getState(T,model);on=!!(on&&suit);
 if(state.active!==on){
  if(on&&!state.wear)state.wear=fabric(T,GOLD);
  for(const entry of state.parts)entry.p.material=on?state.wear:entry.material;
  if(state.body)state.body.visible=on?false:state.bodyVisible;
  if(state.tail)state.tail.visible=on?false:state.tailVisible;
  for(const ear of state.ears)if(ear)ear.visible=!on;
  state.active=on;
 }
 if(!on)return;
 const face=suit.getObjectByName('Original Usagi face insert'),source=state.body?.material;
 if(face&&source){
  const mat=face.material;
  if(!mat.userData.pikachuFace){mat.copy(source);mat.userData={...mat.userData,pikachuFace:true};mat.needsUpdate=true;}
  if(mat.map!==source.map||mat.roughnessMap!==source.roughnessMap){const changed=!!mat.map!==!!source.map||!!mat.roughnessMap!==!!source.roughnessMap;mat.map=source.map;mat.roughnessMap=source.roughnessMap;if(changed)mat.needsUpdate=true;}
 }
 let covers=anchors.get(suit);
 if(!covers){covers=[0,1].map(i=>suit.getObjectByName('Pikachu ear anchor '+i));anchors.set(suit,covers);}
 for(let i=0;i<2;i++){const a=state.ears[i]?.parent,c=covers[i],side=i===0?-1:1;if(!a||!c)continue;
  c.position.copy(a.position);c.position.x+=side*.105;c.position.y+=.065;c.position.z+=.015;
  c.quaternion.copy(a.quaternion);c.rotateZ(-side*.19);c.scale.copy(a.scale);
 }
}
