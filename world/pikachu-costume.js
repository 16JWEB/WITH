// Reference rebuild: one yellow mascot silhouette, with the existing Usagi movement rig.
// Administrator inventory only. No extra textures, render targets or collision changes.
const states=new WeakMap(),anchors=new WeakMap();
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
const GOLD=0xffd51a,INK=0x211b19,RED=0xe83825,BROWN=0x874319;
// Independent reference silhouette: generous lower belly, shallow neck, rounded head.
const profile=[
 [.105,0,0],[.15,.32,.28],[.25,.55,.44],[.42,.73,.57],
 [.61,.77,.60],[.77,.73,.56],[.91,.65,.49],[1.02,.61,.50],
 [1.13,.70,.60],[1.29,.81,.70],[1.49,.84,.73],[1.68,.80,.70],
 [1.85,.68,.60],[1.99,.49,.45],[2.09,.25,.24],[2.13,0,0]
];
// Interpolate squared radii with monotonic cubic slopes for smooth poles.
function curve(col){
 const x=profile.map(p=>p[0]),y=profile.map(p=>p[col]**2),n=x.length;
 const h=x.slice(1).map((v,i)=>v-x[i]),d=h.map((v,i)=>(y[i+1]-y[i])/v),m=d.slice();
 m[n-1]=d[n-2];
 for(let i=1;i<n-1;i++){const a=d[i-1],b=d[i];m[i]=a*b<=0?0:(3*(h[i-1]+h[i]))/((2*h[i]+h[i-1])/a+(h[i]+2*h[i-1])/b);}
 return t=>{if(t<=x[0]||t>=x[n-1])return 0;let i=0;while(t>x[i+1])i++;const q=(t-x[i])/h[i],q2=q*q,q3=q2*q;return Math.sqrt(Math.max(0,(2*q3-3*q2+1)*y[i]+(q3-2*q2+q)*h[i]*m[i]+(-2*q3+3*q2)*y[i+1]+(q3-q2)*h[i]*m[i+1]));};
}
const width=curve(1),depth=curve(2);
function surface(y,a,lift=0){return [(width(y)+lift)*Math.sin(a),y,(depth(y)+lift)*Math.cos(a)];}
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
function facePoint(x,y,lift,back=false){
 const a=Math.asin(Math.max(-.99,Math.min(.99,x/Math.max(.001,width(y)))));
 return surface(y,back?Math.PI-a:a,lift);
}
function oval(T,parent,mat,name,x,y,rx,ry,compact,back=false,lift=.012){
 const p=[],idx=[],n=compact?24:36,rows=compact?4:6;
 p.push(...facePoint(x,y,lift+.003,back));
 for(let i=1;i<=rows;i++)for(let j=0;j<n;j++){const q=i/rows,a=2*Math.PI*j/n;p.push(...facePoint(x+rx*q*Math.cos(a),y+ry*q*Math.sin(a),lift+.003*(1-q*q),back));}
 for(let j=0;j<n;j++)idx.push(0,1+j,1+(j+1)%n);
 for(let i=0;i<rows-1;i++)for(let j=0;j<n;j++){const a=1+i*n+j,b=1+i*n+(j+1)%n,c=a+n,d=b+n;idx.push(a,c,b,b,c,d);}
 if(back)for(let i=0;i<idx.length;i+=3){const b=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=b;}
 return mesh(T,parent,geo(T,p,idx),mat,name);
}
function smile(T,parent,mat,compact){
 const pts=[];for(let i=0;i<=32;i++){const x=-.19+.38*i/32,t=Math.abs(x)/.19,y=1.292-.046*Math.sin(Math.PI*t);pts.push(new T.Vector3(...facePoint(x,y,.024)));}
 const c=new T.CatmullRomCurve3(pts);
 return mesh(T,parent,new T.TubeGeometry(c,compact?24:40,.018,compact?6:8,false),mat,'Pikachu single W smile');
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
export function createPikachuSuit(T,_sample,compact=false){
 const root=new T.Group();root.name='Pikachu reference rebuild';
 const yellow=fabric(T,GOLD),black=fabric(T,INK,{roughness:.30}),red=fabric(T,RED),white=fabric(T,0xfffdf4,{roughness:.45}),brown=fabric(T,BROWN);
 const vertexMat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.72,metalness:0});
 const body=ringSurface(T,(q,a)=>surface(.105+2.025*q,a),compact?48:72,compact?48:72);
 mesh(T,root,body,yellow,'Reference rounded head and belly');
 for(const side of [-1,1]){
  oval(T,root,black,'Glossy oval eye',side*.35,1.58,.114,.126,compact);
  oval(T,root,white,'Eye highlight',side*.35-.029,1.625,.040,.044,compact,false,.025);
  oval(T,root,white,'Small eye highlight',side*.35+.034,1.532,.014,.016,compact,false,.024);
  oval(T,root,red,'Round red cheek',side*.57,1.37,.133,.141,compact,false,.014);
  const ear=new T.Group();ear.name='Pikachu ear anchor '+(side<0?0:1);root.add(ear);
  mesh(T,ear,earGeometry(T,side,compact),vertexMat,'Long tapered black-tip ear');
 }
 oval(T,root,black,'Tiny black nose',0,1.405,.041,.025,compact);
 smile(T,root,black,compact);
 // Rounded brown back markings, visible only from the back.
 for(const [y,rx] of [[.78,.38],[.55,.42]])oval(T,root,brown,'Brown back stripe',0,y,rx,.085,compact,true,.012);
 const tail=new T.Group();tail.name='Pikachu lightning tail';tail.position.set(.16,.57,-.49);tail.rotation.set(-.10,-.21,-.13);root.add(tail);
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
 let covers=anchors.get(suit);
 if(!covers){covers=[0,1].map(i=>suit.getObjectByName('Pikachu ear anchor '+i));anchors.set(suit,covers);}
 for(let i=0;i<2;i++){const a=state.ears[i]?.parent,c=covers[i],side=i===0?-1:1;if(!a||!c)continue;
  c.position.copy(a.position);c.position.x+=side*.11;c.position.y-=.01;
  c.quaternion.copy(a.quaternion);c.rotateZ(-side*.28);c.scale.copy(a.scale);
 }
}
