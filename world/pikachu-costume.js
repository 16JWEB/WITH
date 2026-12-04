// WITH administrator costume stage 1. Geometry is cached by caller; no textures or extra render passes.
function hoodData(sample,compact=false){
 const seg=compact?48:72, rows=compact?36:56, p=[],idx=[],rings=[],openingY=1.44,openingRY=.51,openingRX=.925,lo=.875,hi=2.12;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const edgeAngle=y=>{const w=openingRX*Math.sqrt(Math.max(0,1-((y-openingY)/openingRY)**2)),r=sample(y,Math.PI/2)[0];return r>1e-5?Math.asin(clamp(w/r,0,.97)):0;};
 const outer=(y,a)=>{const v=sample(y,a),lift=.060*Math.pow(clamp((y-1.56)/.56,0,1),1.6);return [v[0]+.055*Math.sin(a),y+lift,v[2]+.055*Math.cos(a)];};
 const ys=Array.from({length:rows},(_,i)=>lo+(hi-lo)*i/rows).concat([openingY-openingRY,openingY+openingRY]).sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-6);
 for(const y of ys){const cut=edgeAngle(y),start=p.length/3;rings.push({start,seam:cut<1e-6});for(let j=0;j<=seg;j++){const a=cut+(2*Math.PI-2*cut)*j/seg;p.push(...outer(y,a));}}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const a=rings[i].start+j,b=a+1,c=rings[i+1].start+j,d=c+1;idx.push(a,b,c,b,d,c);}
 // Cap the crown with a small rounded final ring rather than pinching into the head.
 const last=rings.at(-1).start,top=p.length/3;p.push(0,hi+.062,0);for(let j=0;j<seg;j++)idx.push(last+j,last+j+1,top);
 const rim=[],hem=[];
 for(let i=0;i<seg;i++){const a=2*Math.PI*i/seg,y=openingY+openingRY*Math.cos(a);rim.push(outer(y,Math.sign(Math.sin(a))*edgeAngle(y)));hem.push(outer(lo,a));}
 return {p,idx,rings,seg,rim,hem};
}

function earData(side,compact=false){
 const rows=compact?22:32,seg=compact?24:36,p=[],idx=[],rgb=[];
 // Tapered rounded ear cover with the black tip built into the same continuous surface.
 const yellow=[1,.651,.022],black=[.018,.013,.011];
 function point(q,a){const cap=Math.sqrt(Math.max(0,1-Math.pow(2*q-1,4))),taper=1-.34*q,rx=.242*cap*taper,rz=.182*cap*(1-.34*q);return [side*.235*q*q+rx*Math.sin(a),.02+1.14*q,rz*Math.cos(a)-.035*q*q];}
 function color(q){const t=Math.max(0,Math.min(1,(q-.675)/.035));return yellow.map((v,i)=>v+(black[i]-v)*t);}
 p.push(...point(0,0));rgb.push(...color(0));
 for(let i=1;i<rows;i++){const q=.5-.5*Math.cos(Math.PI*i/rows);for(let j=0;j<seg;j++){p.push(...point(q,2*Math.PI*j/seg));rgb.push(...color(q));}}
 const top=p.length/3;p.push(...point(1,0));rgb.push(...color(1));
 for(let j=0;j<seg;j++)idx.push(0,1+(j+1)%seg,1+j);
 for(let i=0;i<rows-2;i++)for(let j=0;j<seg;j++){const a=1+i*seg+j,b=1+i*seg+(j+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c);}
 const last=1+(rows-2)*seg;for(let j=0;j<seg;j++)idx.push(last+j,last+(j+1)%seg,top);
 return {p,idx,rgb};
}

function cheekData(sample,layout,compact=false){
 const p=[],idx=[],rows=compact?8:12,seg=compact?28:40,rx=Math.max(.17,layout.cheekRX+.014),ry=rx*.92;
 for(const side of [-1,1]){
  const x0=side*layout.cheekX,y0=layout.cheekY,start=p.length/3;
  function point(x,y){const r=sample(y,Math.PI/2)[0],a=Math.asin(Math.max(-.999,Math.min(.999,x/r))),v=sample(y,a);return [v[0],v[1],v[2]+.009];}
  p.push(...point(x0,y0));
  for(let i=1;i<=rows;i++)for(let j=0;j<seg;j++){const a=2*Math.PI*j/seg,q=i/rows;p.push(...point(x0+rx*q*Math.cos(a),y0+ry*q*Math.sin(a)));}
  for(let j=0;j<seg;j++)idx.push(start,start+1+j,start+1+(j+1)%seg);
  for(let i=0;i<rows-1;i++)for(let j=0;j<seg;j++){const a=start+1+i*seg+j,b=start+1+i*seg+(j+1)%seg,c=a+seg,d=b+seg;idx.push(a,c,b,b,c,d);}
 }
 return {p,idx};
}

function geometry(T,data){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.p,3));g.setIndex(data.idx);if(data.rgb)g.setAttribute('color',new T.Float32BufferAttribute(data.rgb,3));g.computeVertexNormals();
 if(data.rings){const n=g.getAttribute('normal');for(const {start,seam} of data.rings)if(seam){const b=start+data.seg,x=n.getX(start)+n.getX(b),y=n.getY(start)+n.getY(b),z=n.getZ(start)+n.getZ(b),l=Math.hypot(x,y,z)||1;n.setXYZ(start,x/l,y/l,z/l);n.setXYZ(b,x/l,y/l,z/l);}n.needsUpdate=true;}
 g.computeBoundingSphere();return g;
}

function costumeMesh(T,parent,geo,mat,name){const m=new T.Mesh(geo,mat);m.name=name;m.castShadow=false;m.receiveShadow=false;parent.add(m);return m;}

export function createPikachuHood(T,sample,compact=false){
 const root=new T.Group();root.name='Avatar · Pikachu hood';
 const yellow=new T.MeshStandardMaterial({color:0xffd43b,roughness:.92,metalness:0,side:T.DoubleSide}),rimMat=new T.MeshStandardMaterial({color:0xfac52b,roughness:.95,metalness:0}),earMat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.93,metalness:0});
 const data=hoodData(sample,compact);costumeMesh(T,root,geometry(T,data),yellow,'Pikachu fitted fabric shell');
 function tube(points,r,name){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),true,'centripetal');costumeMesh(T,root,new T.TubeGeometry(curve,compact?64:100,r,compact?8:12,true),rimMat,name);}
 tube(data.rim,.029,'Pikachu rounded face opening');tube(data.hem,.021,'Pikachu lower fabric hem');
 for(const [i,side] of [-1,1].entries()){const ear=new T.Group();ear.name='Pikachu ear anchor '+i;root.add(ear);costumeMesh(T,ear,geometry(T,earData(side,compact)),earMat,'Pikachu black tipped ear');}
 return root;
}

export function createPikachuCheeks(T,sample,layout,compact=false){
 const root=new T.Group();root.name='Avatar · Pikachu cheek blush';
 const mat=new T.MeshStandardMaterial({color:0xe84238,roughness:.94,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 costumeMesh(T,root,geometry(T,cheekData(sample,layout,compact)),mat,'Pikachu circular red cheeks');return root;
}

// Cache neutral rig and costume anchors; animation does not traverse the scene graph.
const baseEarCache=new WeakMap(),coverEarCache=new WeakMap();
export function syncPikachuHood(model,hood,on){
 let bases=baseEarCache.get(model);
 if(!bases){bases=['Ear L','Ear R'].map(name=>model.getObjectByName(name));baseEarCache.set(model,bases);}
 let covers=null;
 if(on&&hood){covers=coverEarCache.get(hood);if(!covers){covers=[hood.getObjectByName('Pikachu ear anchor 0'),hood.getObjectByName('Pikachu ear anchor 1')];coverEarCache.set(hood,covers);}}
 for(let i=0;i<2;i++){const base=bases[i],anchor=base?.parent,cover=covers?.[i];if(!base||!anchor)continue;base.visible=!(on&&cover);if(on&&cover){cover.position.copy(anchor.position);cover.quaternion.copy(anchor.quaternion);cover.scale.copy(anchor.scale);}}
}

 // Unified costume: continuous padded fabric shell, skinned cuffs and rounded lightning tail.
 const suitRigState=new WeakMap();
 const clamp01=v=>Math.max(0,Math.min(1,v));
 const smooth01=v=>{v=clamp01(v);return v*v*(3-2*v);};
 // A modest fabric ambient lift prevents the night palette from turning yellow into olive.
 function warmFabric(mat){mat.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight += diffuseColor.rgb * 0.30;\n#include <opaque_fragment>');};mat.customProgramCacheKey=()=> 'with-pika-fabric-v2';return mat;}
 export function createPikachuSuit(T,sample,compact=false){
  const root=new T.Group();root.name='Avatar · Pikachu full costume';
  const yellow=new T.Color(0xffd329),cream=new T.Color(0xffedba),brown=new T.Color(0x905025);
  const cloth=warmFabric(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.90,metalness:0,side:T.DoubleSide}));
  const trim=warmFabric(new T.MeshStandardMaterial({color:0xffc32b,roughness:.91}));
  const dark=warmFabric(new T.MeshStandardMaterial({color:0x251917,roughness:.82,side:T.DoubleSide}));
  const red=warmFabric(new T.MeshStandardMaterial({color:0xf43c35,roughness:.86,side:T.DoubleSide}));
  const white=warmFabric(new T.MeshStandardMaterial({color:0xfff9ec,roughness:.78,side:T.DoubleSide}));
  const earMat=warmFabric(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.90}));
  const seg=compact?64:96,rows=compact?72:112,lo=.108,hi=2.12,cy=1.345,ry=.48,rx=.90;
  const cut=y=>{const r=sample(y,Math.PI/2)[0];return r>0?Math.asin(Math.min(.98,rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2))/r)):0;};
  const outer=(y,a)=>{const v=sample(y,a),pad=.035+.035*smooth01((y-.12)/.25)+.018*smooth01((y-.85)/.35),taper=smooth01((y-lo)/.12)*(1-smooth01((y-2.06)/.06));const brow=.105*smooth01((y-1.73)/.18)*(1-smooth01((y-2.01)/.11))*Math.pow(Math.max(0,Math.cos(a)),2);return [v[0]+pad*taper*Math.sin(a),y+.055*smooth01((y-1.75)/.37)-.012*(1-smooth01((y-lo)/.12)),v[2]+pad*taper*Math.cos(a)+brow];};
  const p=[],idx=[],rgb=[],rings=[];
  const heights=Array.from({length:rows+1},(_,i)=>lo+(hi-lo)*(.5-.5*Math.cos(Math.PI*i/rows))).concat([cy-ry,cy+ry]).sort((a,b)=>a-b).filter((v,i,a)=>i===0||v-a[i-1]>1e-6);
  for(const y of heights){const c=cut(y),start=p.length/3;rings.push({start,seam:c<1e-6});for(let j=0;j<=seg;j++){
   const a=c+(2*Math.PI-2*c)*j/seg,v=outer(y,a),x=v[0],front=Math.cos(a),col=yellow.clone();
   const belly=1-smooth01((Math.hypot(x/.49,(y-.445)/.39)-.93)/.08);
   col.lerp(cream,belly*smooth01((front-.12)/.28));
   const side=smooth01((-front+.20)/.35)*smooth01((Math.abs(Math.sin(a))-.10)/.45);
   for(const center of [.36,.53]){const shape=1-smooth01((Math.hypot((y-center-.055*front)/.055,(Math.abs(Math.sin(a))-.76)/.50)-.83)/.17);col.lerp(brown,shape*side);}
   p.push(...v);rgb.push(col.r,col.g,col.b);
  }}
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const a=rings[i].start+j,b=a+1,c=rings[i+1].start+j,d=c+1;idx.push(a,b,c,b,d,c);}
  const cap=(i,y,reverse)=>{const at=p.length/3;p.push(0,y,0);rgb.push(yellow.r,yellow.g,yellow.b);for(let j=0;j<seg;j++){const a=rings[i].start+j;idx.push(...(reverse?[at,a+1,a]:[a,a+1,at]));}};
  cap(0,lo-.012,true);cap(rings.length-1,hi+.055,false);
  costumeMesh(T,root,geometry(T,{p,idx,rgb,rings,seg}),cloth,'Pikachu continuous padded suit');
  function tube(points,r,mat,name,closed=false){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),closed,'centripetal');return costumeMesh(T,root,new T.TubeGeometry(curve,compact?40:72,r,compact?6:10,closed),mat,name);}
  const rim=[];for(let i=0;i<seg;i++){const a=2*Math.PI*i/seg,y=cy+ry*Math.cos(a);rim.push(outer(y,Math.sign(Math.sin(a))*cut(y)));}
  tube(rim,.042,trim,'Padded rolled hood opening',true);
  const zip=[];for(let i=0;i<=20;i++){const y=.24+.62*i/20,v=outer(y,0);v[2]+=.008;zip.push(v);}
  tube(zip,.009,trim,'Fine front zipper seam');
  // Project artwork onto the real hood surface, not intersecting flattened spheres.
  function facePoint(x,y,lift=.022){
   const width=Math.max(.01,outer(y,Math.PI/2)[0]),angle=Math.asin(Math.max(-.995,Math.min(.995,x/width)));
   const v=outer(y,angle);v[2]+=lift;return v;
  }
  function patch(x,y,sx,sy,mat,name,offset=.022){
   const p=[],idx=[],n=compact?32:48,rings=compact?5:8;
   p.push(...facePoint(x,y,offset+.006));
   for(let i=1;i<=rings;i++)for(let j=0;j<n;j++){const q=i/rings,a=2*Math.PI*j/n;p.push(...facePoint(x+sx*q*Math.cos(a),y+sy*q*Math.sin(a),offset+.006*(1-q*q)));}
   for(let j=0;j<n;j++)idx.push(0,1+j,1+(j+1)%n);
   for(let i=0;i<rings-1;i++)for(let j=0;j<n;j++){const a=1+i*n+j,b=1+i*n+(j+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}
   return costumeMesh(T,root,geometry(T,{p,idx}),mat,name);
  }
  for(const side of [-1,1]){
   patch(side*.235,1.957,.094,.067,dark,'Hood round embroidered eye');
   patch(side*.235-.022,1.978,.023,.017,white,'Hood eye glint',.036);
   patch(side*.49,1.864,.112,.073,red,'Hood round embroidered cheek');
   const ear=new T.Group();ear.name='Pikachu ear anchor '+(side<0?0:1);root.add(ear);
   costumeMesh(T,ear,geometry(T,earData(side,compact)),earMat,'Pikachu tapered black tipped ear');
  }
  patch(0,1.942,.026,.014,dark,'Hood tiny embroidered nose');
  const mouth=[];for(let i=0;i<=32;i++){const x=-.113+.226*i/32,y=1.900-.023*Math.sin(Math.PI*Math.abs(x)/.113);mouth.push(facePoint(x,y,.028));}
  tube(mouth,.009,dark,'Hood curved embroidered smile');
  function bolt(points,depth,bevel,mat,name,parent=root){const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:4,steps:1,curveSegments:4});g.translate(0,0,-depth/2);return costumeMesh(T,parent,g,mat,name);}
  const pull=bolt([[0,.065],[-.045,-.005],[-.008,-.005],[-.027,-.067],[.049,.015],[.010,.015]],.016,.007,trim,'Lightning zipper pull');pull.position.set(0,.81,outer(.81,0)[2]+.029);
  // One padded zigzag with a continuous brown root; the tip leans rearward and sideways.
  const tail=new T.Group();tail.name='Pikachu padded tail';
  tail.position.set(.075,.43,-Math.abs(sample(.43,Math.PI)[2])-.055);
  tail.rotation.set(-.98,.28,-.12);root.add(tail);
  const outline=[[-.085,-.075],[.15,-.075],[.41,.10],[.27,.27],[.66,.48],[.54,.62],[1.08,.87],[1.23,.52],[.82,.32],[.94,.16],[.54,-.025],[.60,-.16],[.19,-.20]];
  const shape=new T.Shape(),radius=.043;
  for(let i=0;i<outline.length;i++){
   const prev=outline[(i+outline.length-1)%outline.length],cur=outline[i],next=outline[(i+1)%outline.length];
   const approach=(p)=>{const l=Math.hypot(p[0]-cur[0],p[1]-cur[1]),k=Math.min(.28,radius/l);return [cur[0]+(p[0]-cur[0])*k,cur[1]+(p[1]-cur[1])*k];};
   const a=approach(prev),b=approach(next);
   if(i===0)shape.moveTo(...a);else shape.lineTo(...a);shape.quadraticCurveTo(...cur,...b);
  }
  shape.closePath();
  const tailGeo=new T.ExtrudeGeometry(shape,{depth:.14,bevelEnabled:true,bevelThickness:.055,bevelSize:.047,bevelSegments:compact?3:5,steps:1,curveSegments:compact?5:8});
  tailGeo.translate(0,0,-.07);
  const pos=tailGeo.getAttribute('position'),colors=[];
  for(let i=0;i<pos.count;i++){const q=smooth01((pos.getX(i)-.20)/.045),color=brown.clone().lerp(yellow,q);colors.push(color.r,color.g,color.b);}
  tailGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  costumeMesh(T,tail,tailGeo,warmFabric(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.91})),'Continuous padded lightning tail');
  return root;
 }
 // Sleeve and trouser colours are evaluated in bind-pose coordinates, so the existing
 // skinning and foot-contact geometry are untouched. Preserve original materials per rig.
 function sleeveMaterial(T,original,arm){
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.91,metalness:0});
  const skin=original.color.clone(),yellow=new T.Color(0xffd329),cuff=new T.Color(0xffc32b);
  mat.onBeforeCompile=shader=>{
   shader.uniforms.suitSkin={value:skin};shader.uniforms.suitYellow={value:yellow};shader.uniforms.suitCuff={value:cuff};
   shader.vertexShader='varying float vSuitY;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSuitY = position.y;');
   shader.fragmentShader='varying float vSuitY; uniform vec3 suitSkin; uniform vec3 suitYellow; uniform vec3 suitCuff;\n'+shader.fragmentShader;
   const edge=arm?-.35:-.285;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat fabric = smoothstep('+String(edge-.008)+','+String(edge+.008)+',vSuitY); float cuff = (1.0-smoothstep('+String(edge+.018)+','+String(edge+.035)+',vSuitY))*fabric; diffuseColor.rgb = mix(suitSkin,mix(suitYellow,suitCuff,cuff),fabric);');
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight += diffuseColor.rgb * 0.30;\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey=()=>arm?'with-pika-arm-v2':'with-pika-leg-v2';return mat;
 }
 export function syncPikachuSuit(T,model,suit,on){
  let state=suitRigState.get(model);
  if(!state){const parts=['L arm skin','R arm skin','L leg skin','R leg skin'].map(name=>model.getObjectByName(name)).filter(Boolean);state={parts:parts.map(p=>({p,original:p.material,wear:null})),tail:model.getObjectByName('Tail'),ears:['Ear L','Ear R'].map(n=>model.getObjectByName(n)),active:false};suitRigState.set(model,state);}
  on=!!(on&&suit);
  if(state.active!==on){for(const entry of state.parts){if(on&&!entry.wear)entry.wear=sleeveMaterial(T,entry.original,entry.p.name.includes('arm'));entry.p.material=on?entry.wear:entry.original;}if(state.tail)state.tail.visible=!on;state.active=on;}
  syncPikachuHood(model,suit,on);
  if(on)for(let i=0;i<2;i++){const cover=suit.getObjectByName('Pikachu ear anchor '+i);if(cover){const side=i===0?-1:1;cover.position.x+=side*.20;cover.position.y+=.025;cover.rotateZ(-side*.19);}}
 }
