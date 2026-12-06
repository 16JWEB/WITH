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
function earGeometry(T,side,compact){
 const yellow=new T.Color(GOLD),black=new T.Color(0x18191a);
 const point=(q,a)=>{const r=Math.pow(Math.sin(Math.PI*q),.60)*(1-.42*q);return [side*.10*q*q+.208*r*Math.sin(a),1.16*q,.115*r*Math.cos(a)];};
 // Tip boundary is part of the same surface, not an overlapping cap.
 return ringSurface(T,point,compact?26:40,compact?18:28,q=>{const c=yellow.clone().lerp(black,smooth((q-.70)/.035));return [c.r,c.g,c.b];});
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
 // A real open hood: original face, expressions and blink textures remain visible.
 const low=.105,high=2.12,center=1.385,ry=.465,rx=.985,seg=compact?48:72,rows=compact?56:84;
 const bottom=center-ry,top=center+ry;
 const ease=(y,a,b)=>smooth((y-a)/(b-a));
 const cut=y=>{
  if(y<=bottom||y>=top)return 0;
  const w=rx*Math.sqrt(Math.max(0,1-((y-center)/ry)**2));
  return Math.asin(Math.min(.985,w/Math.max(.001,sample(y,Math.PI/2)[0])));
 };
 const outer=(y,a)=>{
  const v=sample(y,a),sin=Math.sin(a),cos=Math.cos(a);
  const belly=.12*ease(y,.13,.36)*(1-ease(y,.62,.98));
  const pad=.062*ease(y,low,.25)*(1-ease(y,2.04,high));
  const crown=.105*ease(y,1.70,high);
  return [v[0]+(pad+belly)*sin,y+crown,v[2]+(pad+belly*.8)*cos];
 };
 const heights=Array.from({length:rows-1},(_,i)=>low+(high-low)*(.5-.5*Math.cos(Math.PI*(i+1)/rows))).concat([bottom,top]).sort((x,y)=>x-y).filter((v,i,z)=>i===0||v-z[i-1]>1e-6);
 const pos=[],idx=[],rings=[];
 pos.push(0,low-.008,0);
 for(const y of heights){const c=cut(y),at=pos.length/3;rings.push({at,closed:c===0});for(let j=0;j<=seg;j++)pos.push(...outer(y,c+(2*Math.PI-2*c)*j/seg));}
 const end=pos.length/3;pos.push(0,high+.105,0);
 for(let j=0;j<seg;j++)idx.push(0,rings[0].at+j+1,rings[0].at+j);
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<seg;j++){const a=rings[i].at+j,b=a+1,c=rings[i+1].at+j,d=c+1;idx.push(a,b,c,b,d,c);}
 for(let j=0;j<seg;j++)idx.push(rings.at(-1).at+j,rings.at(-1).at+j+1,end);
 const shell=geo(T,pos,idx),normal=shell.getAttribute('normal');
 for(const r of rings)if(r.closed){const a=r.at,b=a+seg,x=normal.getX(a)+normal.getX(b),y=normal.getY(a)+normal.getY(b),z=normal.getZ(a)+normal.getZ(b),l=Math.hypot(x,y,z)||1;normal.setXYZ(a,x/l,y/l,z/l);normal.setXYZ(b,x/l,y/l,z/l);}
 normal.needsUpdate=true;
 mesh(T,root,shell,yellow,'Open-face golden padded costume');
 function tube(points,r,mat,name,closed=false){return mesh(T,root,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed,'centripetal'),compact?44:72,r,compact?6:9,closed),mat,name);}
 const rim=[];for(let i=0;i<seg;i++){const a=2*Math.PI*i/seg,y=center+ry*Math.cos(a);rim.push(outer(y,Math.sign(Math.sin(a))*cut(y)));}
 tube(rim,.022,yellow,'Thin rounded hood opening',true);
 // Project the tiny Pikachu face on the crown ABOVE the separate Usagi face.
 // All patches follow the actual fitted fabric, including its curved sides.
 function point(x,y,lift=.012,back=false){
  const w=Math.max(.001,outer(y,Math.PI/2)[0]),a=Math.asin(Math.max(-.985,Math.min(.985,x/w)));
  const angle=back?Math.PI-a:a,v=outer(y,angle);
  return [v[0]+lift*Math.sin(angle),v[1],v[2]+lift*Math.cos(angle)];
 }
 function patch(mat,name,x,y,rx,ry,back=false,lift=.012){
  const p=[],ix=[],n=compact?24:36,k=compact?4:6;
  p.push(...point(x,y,lift+.003,back));
  for(let i=1;i<=k;i++)for(let j=0;j<n;j++){const q=i/k,a=2*Math.PI*j/n;p.push(...point(x+rx*q*Math.cos(a),y+ry*q*Math.sin(a),lift+.003*(1-q*q),back));}
  for(let j=0;j<n;j++)ix.push(0,1+j,1+(j+1)%n);
  for(let i=0;i<k-1;i++)for(let j=0;j<n;j++){const a=1+i*n+j,b=1+i*n+(j+1)%n,c=a+n,d=b+n;ix.push(a,c,b,b,c,d);}
  if(back)for(let i=0;i<ix.length;i+=3){const b=ix[i+1];ix[i+1]=ix[i+2];ix[i+2]=b;}
  return mesh(T,root,geo(T,p,ix),mat,name);
 }
 for(const side of [-1,1]){
  patch(black,'Pikachu hood glossy eye',side*.215,1.99,.079,.057);
  patch(white,'Pikachu hood eye highlight',side*.215-.021,2.008,.024,.019,false,.025);
  patch(red,'Pikachu hood red cheek',side*.43,1.918,.10,.057);
  const ear=new T.Group();ear.name='Pikachu ear anchor '+(side<0?0:1);root.add(ear);
  mesh(T,ear,earGeometry(T,side,compact),vertexMat,'Long tapered black-tip ear');
 }
 patch(black,'Pikachu hood tiny nose',0,1.977,.028,.015);
 const smile=[];for(let i=0;i<=28;i++){const x=-.125+.25*i/28,y=1.930-.020*Math.sin(Math.PI*Math.abs(x)/.125);smile.push(point(x,y,.024));}
 tube(smile,.011,black,'Pikachu hood W smile');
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
  if(state.body)state.body.visible=on?true:state.bodyVisible;
  if(state.tail)state.tail.visible=on?false:state.tailVisible;
  for(const ear of state.ears)if(ear)ear.visible=!on;
  state.active=on;
 }
 if(!on)return;
 let covers=anchors.get(suit);
 if(!covers){covers=[0,1].map(i=>suit.getObjectByName('Pikachu ear anchor '+i));anchors.set(suit,covers);}
 for(let i=0;i<2;i++){const a=state.ears[i]?.parent,c=covers[i],side=i===0?-1:1;if(!a||!c)continue;
  c.position.copy(a.position);c.position.x+=side*.11;c.position.y-=.01;
  c.quaternion.copy(a.quaternion);c.rotateZ(-side*.28);c.scale.copy(a.scale);
 }
}
