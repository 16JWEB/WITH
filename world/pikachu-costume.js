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
 const yellow=[1,.646,.048],black=[.035,.028,.025];
 function point(q,a){const cap=Math.sqrt(Math.max(0,1-Math.pow(2*q-1,4))),taper=1-.44*q,rx=.205*cap*taper,rz=.157*cap*(1-.37*q);return [side*.235*q*q+rx*Math.sin(a),.02+1.14*q,rz*Math.cos(a)-.035*q*q];}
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
 const suitMaterials=new WeakMap(),suitRigState=new WeakMap();
 const clamp01=v=>Math.max(0,Math.min(1,v));
 const smooth01=v=>{v=clamp01(v);return v*v*(3-2*v);};
 export function createPikachuSuit(T,sample,compact=false){
  const root=new T.Group();root.name='Avatar · Pikachu full costume';
  const yellow=new T.Color(0xffd143),cream=new T.Color(0xffebaf),brown=new T.Color(0x9a582c),gold=new T.Color(0xdba12d);
  const cloth=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.93,metalness:0,side:T.DoubleSide});
  const trim=new T.MeshStandardMaterial({color:0xf0b82b,roughness:.91});
  const dark=new T.MeshStandardMaterial({color:0x38251d,roughness:.94});
  const red=new T.MeshStandardMaterial({color:0xe84a3d,roughness:.92});
  const plain=new T.MeshStandardMaterial({color:0xffd143,roughness:.94});
  const earMat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.93});
  const seg=compact?64:96,rows=compact?72:112,lo=.108,hi=2.12,cy=1.38,ry=.48,rx=.90;
  const cut=y=>{const r=sample(y,Math.PI/2)[0];return r>0?Math.asin(Math.min(.98,rx*Math.sqrt(Math.max(0,1-((y-cy)/ry)**2))/r)):0;};
  const outer=(y,a)=>{const v=sample(y,a),pad=.035+.035*smooth01((y-.12)/.25)+.018*smooth01((y-.85)/.35),taper=smooth01((y-lo)/.12)*(1-smooth01((y-2.06)/.06));return [v[0]+pad*taper*Math.sin(a),y+.055*smooth01((y-1.75)/.37)-.012*(1-smooth01((y-lo)/.12)),v[2]+pad*taper*Math.cos(a)];};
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
  const cap=(i,y,reverse)=>{const at=p.length/3;p.push(0,y,0);rgb.push(y<.3?yellow.r:gold.r,y<.3?yellow.g:gold.g,y<.3?yellow.b:gold.b);for(let j=0;j<seg;j++){const a=rings[i].start+j;idx.push(...(reverse?[at,a+1,a]:[a,a+1,at]));}};
  cap(0,lo-.012,true);cap(rings.length-1,hi+.055,false);
  costumeMesh(T,root,geometry(T,{p,idx,rgb,rings,seg}),cloth,'Pikachu continuous padded suit');
  function tube(points,r,mat,name,closed=false){const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)),closed,'centripetal');return costumeMesh(T,root,new T.TubeGeometry(curve,compact?40:72,r,compact?6:10,closed),mat,name);}
  const rim=[];for(let i=0;i<seg;i++){const a=2*Math.PI*i/seg,y=cy+ry*Math.cos(a);rim.push(outer(y,Math.sign(Math.sin(a))*cut(y)));}
  tube(rim,.042,trim,'Padded rolled hood opening',true);
  const zip=[];for(let i=0;i<=20;i++){const y=.24+.62*i/20,v=outer(y,0);v[2]+=.008;zip.push(v);}
  tube(zip,.009,trim,'Fine front zipper seam');
  function patch(x,y,sx,sy,mat,name){
   const a=Math.asin(Math.max(-.97,Math.min(.97,x/Math.max(.01,sample(y,Math.PI/2)[0])))),v=outer(y,a);
   const m=costumeMesh(T,root,new T.SphereGeometry(1,compact?16:24,12),mat,name);m.position.set(...v);m.position.z+=.009;m.scale.set(sx,sy,.018);m.rotation.y=a*.70;return m;
  }
  for(const side of [-1,1]){
   patch(side*.20,1.958,.073,.062,dark,'Hood embroidered eye');
   patch(side*.48,1.884,.091,.075,red,'Hood embroidered cheek');
   const ear=new T.Group();ear.name='Pikachu ear anchor '+(side<0?0:1);root.add(ear);
   costumeMesh(T,ear,geometry(T,earData(side,compact)),earMat,'Pikachu tapered black tipped ear');
  }
  const mouth=[];for(let i=0;i<=12;i++){const x=-.085+.17*i/12,y=1.904+.022*Math.cos(x/.085*Math.PI*2),a=Math.asin(x/Math.max(.01,sample(y,Math.PI/2)[0])),v=outer(y,a);v[2]+=.012;mouth.push(v);}
  tube(mouth,.009,dark,'Hood embroidered smile');
  function bolt(points,depth,bevel,mat,name,parent=root){const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:compact?2:4,steps:1,curveSegments:4});g.translate(0,0,-depth/2);return costumeMesh(T,parent,g,mat,name);}
  const pull=bolt([[0,.065],[-.045,-.005],[-.008,-.005],[-.027,-.067],[.049,.015],[.010,.015]],.016,.007,trim,'Lightning zipper pull');pull.position.set(0,.81,outer(.81,0)[2]+.029);
  const tail=new T.Group();tail.name='Pikachu padded tail';tail.position.set(.04,.44,-.66);tail.rotation.y=-.22;root.add(tail);
  const base=bolt([[-.08,-.035],[.12,-.055],[.31,.14],[.20,.29],[.03,.14]],.12,.038,new T.MeshStandardMaterial({color:0x8d502a,roughness:.94}),'Brown tail root',tail);
  bolt([[.21,.13],[.36,.23],[.24,.39],[.54,.66],[.45,.81],[.94,1.08],[1.10,.69],[.71,.54],[.81,.38],[.46,.28],[.58,.09],[.31,.02]],.13,.048,plain,'Rounded lightning tail',tail);
  suitMaterials.set(root,{T,yellow});
  return root;
 }
 // Sleeve and trouser colours are evaluated in bind-pose coordinates, so the existing
 // skinning and foot-contact geometry are untouched. Preserve original materials per rig.
 function sleeveMaterial(T,original,arm){
  const mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.91,metalness:0});
  const skin=original.color.clone(),yellow=new T.Color(0xffd143),cuff=new T.Color(0xeab22b);
  mat.onBeforeCompile=shader=>{
   shader.uniforms.suitSkin={value:skin};shader.uniforms.suitYellow={value:yellow};shader.uniforms.suitCuff={value:cuff};
   shader.vertexShader='varying float vSuitY;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSuitY = position.y;');
   shader.fragmentShader='varying float vSuitY; uniform vec3 suitSkin; uniform vec3 suitYellow; uniform vec3 suitCuff;\n'+shader.fragmentShader;
   const edge=arm?-.35:-.285;
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat fabric = smoothstep('+String(edge-.008)+','+String(edge+.008)+',vSuitY); float cuff = (1.0-smoothstep('+String(edge+.018)+','+String(edge+.035)+',vSuitY))*fabric; diffuseColor.rgb = mix(suitSkin,mix(suitYellow,suitCuff,cuff),fabric);');
  };
  mat.customProgramCacheKey=()=>arm?'with-pika-arm-v1':'with-pika-leg-v1';return mat;
 }
 export function syncPikachuSuit(T,model,suit,on){
  let state=suitRigState.get(model);
  if(!state){const parts=['L arm skin','R arm skin','L leg skin','R leg skin'].map(name=>model.getObjectByName(name)).filter(Boolean);state={parts:parts.map(p=>({p,original:p.material,wear:null})),tail:model.getObjectByName('Tail'),ears:['Ear L','Ear R'].map(n=>model.getObjectByName(n)),active:false};suitRigState.set(model,state);}
  on=!!(on&&suit);
  if(state.active!==on){for(const entry of state.parts){if(on&&!entry.wear)entry.wear=sleeveMaterial(T,entry.original,entry.p.name.includes('arm'));entry.p.material=on?entry.wear:entry.original;}if(state.tail)state.tail.visible=!on;state.active=on;}
  syncPikachuHood(model,suit,on);
  if(on)for(let i=0;i<2;i++){const cover=suit.getObjectByName('Pikachu ear anchor '+i);if(cover){const side=i===0?-1:1;cover.position.x+=side*.20;cover.position.y+=.025;cover.rotateZ(-side*.19);}}
 }
