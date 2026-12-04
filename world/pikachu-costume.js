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
